import { existsSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { PDF_IMAGE_LIMITS, type PdfImageWorkerReply } from "./pdf-images-contract.ts";

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function rawToPng(width: number, height: number, samples: Buffer, gray = false): Buffer {
  const bpp = gray ? 1 : 3;
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * bpp);
    samples.copy(row, 1, y * width * bpp, (y + 1) * width * bpp);
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = gray ? 0 : 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function rgbaToRgb(data: Uint8Array, width: number, height: number): Buffer {
  const out = Buffer.alloc(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    out[j] = data[i]!;
    out[j + 1] = data[i + 1]!;
    out[j + 2] = data[i + 2]!;
  }
  return out;
}

const parser = await import("pdfjs-dist/legacy/build/pdf.mjs");
Object.assign(globalThis, { pdfjsWorker: await import("pdfjs-dist/legacy/build/pdf.worker.mjs") });
parentPort!.postMessage({ ready: true } satisfies PdfImageWorkerReply);

const bundledAssets = new URL("../pdf-assets/", import.meta.url);
const assets = existsSync(bundledAssets) ? bundledAssets : new URL("../../node_modules/pdfjs-dist/", import.meta.url);
const folder = (name: string) => fileURLToPath(new URL(name, assets)).replaceAll("\\", "/");

const { bytes, maxImages, filters } = workerData as {
  bytes: Uint8Array;
  maxImages: number;
  filters: { minWidth: number; minHeight: number; minAspect: number; maxAspect: number };
};

const task = parser.getDocument({
  data: bytes,
  useSystemFonts: true,
  disableFontFace: true,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  useWasm: false,
  verbosity: 0,
  cMapUrl: folder("cmaps/"),
  cMapPacked: true,
  standardFontDataUrl: folder("standard_fonts/"),
});

let reply: PdfImageWorkerReply;
try {
  const document = await task.promise;
  if (document.numPages > PDF_IMAGE_LIMITS.pages) {
    reply = { error: "pages" };
  } else {
    const images: import("./pdf-images-contract.ts").PdfImageWorkerHit[] = [];
    const skipped: { name: string; page: number; width: number; height: number; reason: string }[] = [];
    const seen = new Set<string>();

    for (let pageNum = 1; pageNum <= document.numPages; pageNum++) {
      const page = await document.getPage(pageNum);
      try {
        const ops = await page.getOperatorList();
        for (let i = 0; i < ops.fnArray.length; i++) {
          const fn = ops.fnArray[i];
          if (
            fn !== parser.OPS.paintImageXObject
            && fn !== parser.OPS.paintImageXObjectRepeat
            && fn !== parser.OPS.paintInlineImageXObject
          ) {
            continue;
          }
          const args = ops.argsArray[i] as unknown[];
          const name = typeof args[0] === "string" ? args[0] : `inline_p${pageNum}_${i}`;
          if (seen.has(`${pageNum}:${name}`)) continue;
          seen.add(`${pageNum}:${name}`);

          type ImgData = { width: number; height: number; kind?: number; data?: Uint8Array };
          const loadObj = (store: { get: (id: string, cb?: (data: ImgData) => void, err?: (e: unknown) => void) => ImgData | null }, id: string) =>
            new Promise<ImgData | null>((resolve) => {
              try {
                const sync = store.get(id);
                if (sync?.data) return resolve(sync);
              } catch {
                /* wait via callback */
              }
              try {
                store.get(id, (data) => resolve(data ?? null), () => resolve(null));
              } catch {
                resolve(null);
              }
            });

          let img: ImgData | null = null;
          if (typeof args[0] === "string") {
            img = await loadObj(page.objs, args[0]);
            if (!img?.data) img = await loadObj(page.commonObjs, args[0]);
          } else if (args[0] && typeof args[0] === "object") {
            img = args[0] as ImgData;
          }
          if (!img?.width || !img?.height || !img.data) {
            skipped.push({ name, page: pageNum, width: img?.width ?? 0, height: img?.height ?? 0, reason: "undecoded" });
            continue;
          }

          const aspect = img.width / img.height;
          if (img.width < filters.minWidth || img.height < filters.minHeight) {
            skipped.push({ name, page: pageNum, width: img.width, height: img.height, reason: "too_small" });
            continue;
          }
          if (aspect < filters.minAspect || aspect > filters.maxAspect) {
            skipped.push({ name, page: pageNum, width: img.width, height: img.height, reason: "aspect" });
            continue;
          }

          if (images.length >= maxImages) {
            skipped.push({ name, page: pageNum, width: img.width, height: img.height, reason: "over_max_images" });
            continue;
          }

          const kind = img.kind ?? 2;
          let mime: "image/png" | "image/jpeg" = "image/png";
          let encoded: Buffer;
          if (kind === 1) {
            // GRAYSCALE_1BPP — expand to 8-bit gray for PNG
            const gray = Buffer.alloc(img.width * img.height);
            // pdf.js already expands some bitmaps; if data length matches gray, use as-is
            if (img.data.length >= img.width * img.height) {
              gray.set(img.data.subarray(0, gray.length));
            } else {
              skipped.push({ name, page: pageNum, width: img.width, height: img.height, reason: "unsupported_kind" });
              continue;
            }
            encoded = rawToPng(img.width, img.height, gray, true);
          } else if (kind === 3) {
            encoded = rawToPng(img.width, img.height, rgbaToRgb(img.data, img.width, img.height), false);
          } else if (kind === 2) {
            encoded = rawToPng(img.width, img.height, Buffer.from(img.data), false);
          } else {
            skipped.push({ name, page: pageNum, width: img.width, height: img.height, reason: "unsupported_kind" });
            continue;
          }

          images.push({
            page: pageNum,
            width: img.width,
            height: img.height,
            data: encoded.toString("base64"),
            mime,
            name,
          });
        }
      } finally {
        page.cleanup();
      }
    }
    reply = { ok: true, pageCount: document.numPages, images, skipped };
  }
} catch (error) {
  reply = { error: error instanceof Error && error.name === "PasswordException" ? "password" : "corrupt" };
} finally {
  await task.destroy();
}
parentPort!.postMessage(reply);
