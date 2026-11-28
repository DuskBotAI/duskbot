import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { PDF_IMAGE_LIMITS, type PdfImageWorkerReply } from "./pdf-images-contract.ts";

export interface ExtractedPdfImage {
  path: string;
  page: number;
  width: number;
  height: number;
  mime: "image/jpeg" | "image/png";
}

export interface ExtractPdfImagesResult {
  images: ExtractedPdfImage[];
  skipped: { name: string; page: number; width: number; height: number; reason: string }[];
  pageCount: number;
  /** True when candidate check-like images exceeded maxImages (none were silently dropped without counting). */
  truncated: boolean;
}

export class PdfImagesError extends Error {
  code: "corrupt" | "password" | "pages" | "busy" | "limit" | "truncated";
  constructor(message: string, code: "corrupt" | "password" | "pages" | "busy" | "limit" | "truncated" = "corrupt") {
    super(message);
    this.code = code;
  }
}

let active = 0;

async function runWorker(pdfBytes: Buffer, maxImages: number, signal?: AbortSignal): Promise<Extract<PdfImageWorkerReply, { ok: true }>> {
  if (pdfBytes.length > PDF_IMAGE_LIMITS.fileBytes) {
    throw new PdfImagesError("The PDF is over 25 MB. Split it into smaller PDFs.", "limit");
  }
  if (signal?.aborted) throw new PdfImagesError("PDF image extraction was cancelled.");
  if (active >= 2) throw new PdfImagesError("PDF image extraction is busy. Try again shortly.", "busy");
  active++;
  let worker: Worker | undefined;
  try {
    const data = Uint8Array.from(pdfBytes);
    const source = new URL("./pdf-images.worker.ts", import.meta.url);
    worker = new Worker(existsSync(source) ? source : new URL("./pdf-images.worker.js", import.meta.url), {
      workerData: {
        bytes: data,
        maxImages,
        filters: {
          minWidth: PDF_IMAGE_LIMITS.minWidth,
          minHeight: PDF_IMAGE_LIMITS.minHeight,
          minAspect: PDF_IMAGE_LIMITS.minAspect,
          maxAspect: PDF_IMAGE_LIMITS.maxAspect,
        },
      },
      transferList: [data.buffer],
      execArgv: [],
      resourceLimits: { maxOldGenerationSizeMb: 192, maxYoungGenerationSizeMb: 32, stackSizeMb: 4 },
      stdout: true,
      stderr: true,
    });
    worker.stdout.resume();
    worker.stderr.resume();
    const parser = worker;
    return await new Promise<Extract<PdfImageWorkerReply, { ok: true }>>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error, value?: Extract<PdfImageWorkerReply, { ok: true }>) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", cancelled);
        if (error) reject(error);
        else resolve(value!);
      };
      const cancelled = () => finish(new PdfImagesError("PDF image extraction was cancelled."));
      const tooLong = () => finish(new PdfImagesError("Reading PDF images took too long. Split it into smaller PDFs."));
      let timer = setTimeout(tooLong, PDF_IMAGE_LIMITS.startMs);
      signal?.addEventListener("abort", cancelled, { once: true });
      parser.on("message", (reply: PdfImageWorkerReply) => {
        if ("ready" in reply) {
          clearTimeout(timer);
          timer = setTimeout(tooLong, PDF_IMAGE_LIMITS.timeoutMs);
        } else if ("error" in reply) {
          const messages = {
            corrupt: "That PDF could not be read for embedded images.",
            password: "The PDF is password protected. Save an unlocked copy first.",
            pages: "The PDF has more than 500 pages. Split it into smaller PDFs.",
            busy: "PDF image extraction is busy. Try again shortly.",
            limit: "PDF image extraction hit a size limit.",
          } as const;
          finish(new PdfImagesError(messages[reply.error], reply.error));
        } else if (reply.ok) {
          finish(undefined, reply);
        }
      });
      parser.once("error", () => finish(new PdfImagesError("Reading PDF images exceeded its memory limit or could not finish.")));
      parser.once("exit", () => finish(new PdfImagesError("That PDF could not be read for embedded images.")));
      if (signal?.aborted) cancelled();
    });
  } finally {
    if (worker) await worker.terminate();
    active--;
  }
}

/**
 * Extract check-sized embedded images via pdf.js in a limited worker.
 * Tiny logos and wrong-aspect images are skipped with reasons (not silent).
 * When more than `maxImages` candidates pass filters, `truncated` is true — callers must not silently vision-process a partial set.
 */
export async function extractEmbeddedPdfImages(
  pdfBytes: Buffer,
  outDir: string,
  options: { maxImages?: number; signal?: AbortSignal; allowTruncate?: boolean } = {},
): Promise<ExtractPdfImagesResult> {
  const maxImages = options.maxImages ?? PDF_IMAGE_LIMITS.defaultMaxImages;
  if (maxImages < 1 && !options.allowTruncate) {
    throw new PdfImagesError(
      "max_images must be at least 1, or pass allowTruncate only in tests. Refusing silent partial vision.",
      "truncated",
    );
  }
  await mkdir(outDir, { recursive: true });
  const reply = await runWorker(pdfBytes, Math.max(maxImages, 1) + 1, options.signal);
  const over = reply.images.length > maxImages || reply.skipped.some((s) => s.reason === "over_max_images");
  const keep = reply.images.slice(0, Math.max(0, maxImages));
  const truncated = over || (maxImages < 1 && reply.images.length > 0);
  if (truncated && !options.allowTruncate) {
    throw new PdfImagesError(
      `This statement has more than ${maxImages} check-sized embedded images. Pass max_images explicitly (or split the PDF). Refusing silent partial vision.`,
      "truncated",
    );
  }

  const images: ExtractedPdfImage[] = [];
  let n = 0;
  for (const hit of keep) {
    n += 1;
    const ext = hit.mime === "image/jpeg" ? "jpg" : "png";
    const name = `check-${String(n).padStart(2, "0")}.${ext}`;
    const path = join(outDir, name);
    await writeFile(path, Buffer.from(hit.data, "base64"));
    images.push({
      path,
      page: hit.page,
      width: hit.width,
      height: hit.height,
      mime: hit.mime,
    });
  }

  return {
    images,
    skipped: reply.skipped,
    pageCount: reply.pageCount,
    truncated,
  };
}
