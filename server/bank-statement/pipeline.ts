import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { createHash } from "node:crypto";

import {
  coerceExtractedCheck,
  linkChecksToLines,
  parseStatementText,
  reconcileBalances,
  statementSummaryForChat,
  type CheckImageRef,
  type ExtractedCheckForLink,
  type LinkResult,
  type ReconcileResult,
  type StatementParse,
} from "../../shared/bank-statement.ts";
import { maskAccountNumbersInText } from "../../shared/check-extract.ts";
import type { Extractor } from "../extractor/index.ts";
import type { ExtractImage } from "../extractor/types.ts";
import { documentText, DocumentTextError, pdfPagePictures } from "../document-text.ts";
import { extractCheckFields, type CheckExtractResult } from "../check-extract/pipeline.ts";
import { checkOcrConfigFromEnv, runCheckOcrSidecar } from "../check-extract/ocr-sidecar.ts";
import { extractEmbeddedPdfImages, PdfImagesError } from "./pdf-images.ts";
import { PDF_IMAGE_LIMITS } from "./pdf-images-contract.ts";
import { putStatement } from "./store.ts";

export interface IngestStatementInput {
  /** Absolute path to the PDF on disk. */
  pdfPath: string;
  /** Relative path shown in tool output / links. */
  sourcePdf: string;
  /** Directory for extracted check images (absolute). */
  imagesDir: string;
  /** Relative prefix for image paths returned to the model. */
  imagesRel: string;
  botId: string;
  threadId: string;
  runChecks?: boolean;
  ocr?: boolean;
  today?: string;
  /** Soft defaults; exceeding without an explicit raise fails (no silent truncate). */
  maxPages?: number;
  maxImages?: number;
  /** True when the caller explicitly set max_pages / max_images. */
  maxPagesExplicit?: boolean;
  maxImagesExplicit?: boolean;
  /** Injected check fields for tests (skips vision when provided per image path). */
  stubChecks?: ReadonlyMap<string, ExtractedCheckForLink>;
}

export interface IngestedCheckRow {
  source_image: string;
  /** Chat-safe fields (account masked) when extract_check ran. */
  fields: CheckExtractResult["safe_for_chat"] | null;
  confidence: CheckExtractResult["confidence"] | null;
  flags: CheckExtractResult["flags"];
  ok: boolean | null;
  error?: string;
}

export interface IngestStatementResult {
  statement_id: string;
  sha256: string;
  parse: StatementParse;
  images: CheckImageRef[];
  checks: IngestedCheckRow[];
  links: LinkResult;
  reconcile: ReconcileResult;
  scanned: boolean;
  skipped_images: number;
  page_count: number;
  summary: Record<string, unknown>;
}

const DEFAULT_MAX_PAGES = 8;

function pdfPageCount(pdfBytes: Buffer): number | null {
  const latin = pdfBytes.toString("latin1");
  const m = /\/Type\s*\/Pages\b[^>]*\/Count\s+(\d+)/.exec(latin) ?? /\/Count\s+(\d+)[^>]*\/Type\s*\/Pages\b/.exec(latin);
  return m ? Number(m[1]) : null;
}

async function statementTextFromPdf(
  pdfPath: string,
  pdfBytes: Buffer,
  options: {
    ocr?: boolean;
    signal?: AbortSignal;
    cacheDir: string;
    maxPages: number;
    maxPagesExplicit: boolean;
  },
): Promise<{ text: string; scanned: boolean; pageCount: number | null }> {
  try {
    const text = await documentText(pdfBytes, ".pdf", options.signal);
    if (text.trim()) return { text, scanned: false, pageCount: pdfPageCount(pdfBytes) };
  } catch (error) {
    if (!(error instanceof DocumentTextError) || !error.scanned) {
      if (error instanceof DocumentTextError) throw error;
      throw error;
    }
  }

  const totalPages = pdfPageCount(pdfBytes);
  if (totalPages != null && totalPages > options.maxPages && !options.maxPagesExplicit) {
    throw new DocumentTextError(
      `This scanned statement has ${totalPages} pages; the default OCR limit is ${options.maxPages}. Pass max_pages explicitly (or split the PDF). Refusing silent page truncate.`,
      true,
    );
  }

  const pages = await pdfPagePictures(pdfPath, join(options.cacheDir, "pages"), options.maxPages);
  if (!pages.length) {
    throw new DocumentTextError(
      "The PDF has no readable text layer, and page images could not be made (install Poppler pdftoppm) or OCR is unavailable. Use a text PDF or configure DUSK_CHECK_OCR.",
      true,
    );
  }
  if (totalPages != null && pages.length < totalPages && !options.maxPagesExplicit) {
    throw new DocumentTextError(
      `OCR would only cover ${pages.length} of ${totalPages} pages. Pass max_pages=${totalPages} explicitly (or split the PDF). Refusing silent page truncate.`,
      true,
    );
  }

  const ocrConfig = checkOcrConfigFromEnv();
  const wantOcr = options.ocr === true ? ocrConfig.engine !== "off" || Boolean(ocrConfig.command) : options.ocr !== false && ocrConfig.engine !== "off";
  if (!wantOcr) {
    throw new DocumentTextError(
      "The PDF looks scanned (no text layer). Set DUSK_CHECK_OCR to rapidocr, paddleocr, or ollama, or pass a text-layer statement PDF.",
      true,
    );
  }

  const parts: string[] = [];
  for (const page of pages) {
    const sidecar = await runCheckOcrSidecar(page, ocrConfig, options.signal);
    if (sidecar?.text.trim()) parts.push(sidecar.text.trim());
  }
  const text = parts.join("\n\f\n").trim();
  if (!text) {
    throw new DocumentTextError("OCR produced no text from the scanned statement pages.", true);
  }
  return { text, scanned: true, pageCount: totalPages ?? pages.length };
}

function mimeOf(path: string): ExtractImage["mime"] | null {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

export async function ingestBankStatement(
  extractor: Pick<Extractor, "extract">,
  input: IngestStatementInput,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<{ ok: true; value: IngestStatementResult } | { ok: false; error: string; status: number }> {
  const pdfBytes = await readFile(input.pdfPath);
  if (!pdfBytes.subarray(0, 1024).includes(Buffer.from("%PDF-"))) {
    return { ok: false, status: 400, error: "file must be a PDF bank statement." };
  }

  const sha256 = createHash("sha256").update(pdfBytes).digest("hex");
  const cacheDir = join(dirname(input.imagesDir), `.statement-cache-${sha256}`);
  await mkdir(input.imagesDir, { recursive: true });

  const maxPages = input.maxPages ?? DEFAULT_MAX_PAGES;
  const maxImages = input.maxImages ?? PDF_IMAGE_LIMITS.defaultMaxImages;

  let text: string;
  let scanned: boolean;
  let pageCount: number | null;
  try {
    ({ text, scanned, pageCount } = await statementTextFromPdf(input.pdfPath, pdfBytes, {
      ocr: input.ocr,
      signal: options.signal,
      cacheDir,
      maxPages,
      maxPagesExplicit: input.maxPagesExplicit === true,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read that PDF.";
    return { ok: false, status: 400, error: maskAccountNumbersInText(message) };
  }

  const parse = parseStatementText(text);

  let embedded;
  try {
    embedded = await extractEmbeddedPdfImages(pdfBytes, input.imagesDir, {
      maxImages,
      signal: options.signal,
      allowTruncate: input.maxImagesExplicit === true,
    });
  } catch (error) {
    if (error instanceof PdfImagesError) {
      return { ok: false, status: 400, error: error.message };
    }
    throw error;
  }

  const images: CheckImageRef[] = embedded.images.map((img) => ({
    path: join(input.imagesRel, basename(img.path)).replaceAll("\\", "/"),
    page: img.page,
    width: img.width,
    height: img.height,
  }));

  await writeFile(
    join(input.imagesDir, "index.json"),
    JSON.stringify({
      source_pdf: input.sourcePdf,
      sha256,
      images,
      scanned,
      skipped: embedded.skipped,
      page_count: embedded.pageCount,
    }, null, 2),
    "utf8",
  );

  const runChecks = input.runChecks !== false;
  const checks: IngestedCheckRow[] = [];
  const forLink: ExtractedCheckForLink[] = [];

  for (const img of embedded.images) {
    const rel = join(input.imagesRel, basename(img.path)).replaceAll("\\", "/");
    const stub = input.stubChecks?.get(rel) ?? input.stubChecks?.get(img.path);
    if (stub) {
      forLink.push({ ...stub, source_image: rel });
      checks.push({ source_image: rel, fields: null, confidence: null, flags: [], ok: null });
      continue;
    }
    if (!runChecks) {
      forLink.push({ source_image: rel, check_number: null, amount_numeric: null, date: null });
      checks.push({ source_image: rel, fields: null, confidence: null, flags: [], ok: null });
      continue;
    }
    const mime = mimeOf(img.path);
    if (!mime) {
      checks.push({ source_image: rel, fields: null, confidence: null, flags: [], ok: false, error: "Unsupported image type from PDF." });
      continue;
    }
    const data = (await readFile(img.path)).toString("base64");
    const extracted = await extractCheckFields(
      extractor,
      {
        imagePath: img.path,
        sourceImage: rel,
        image: { mime, data },
        today: input.today,
        ocr: input.ocr,
      },
      options,
    );
    if (!extracted.ok) {
      checks.push({ source_image: rel, fields: null, confidence: null, flags: [], ok: false, error: extracted.error });
      forLink.push({ source_image: rel, check_number: null, amount_numeric: null, date: null });
      continue;
    }
    checks.push({
      source_image: rel,
      fields: extracted.value.safe_for_chat,
      confidence: extracted.value.confidence,
      flags: extracted.value.flags,
      ok: extracted.value.ok,
    });
    forLink.push(coerceExtractedCheck({ fields: extracted.value.fields }, rel));
  }

  const links = linkChecksToLines(forLink, parse.lines);
  const reconcile = reconcileBalances(parse.header, parse.lines, parse);
  const stored = putStatement({
    botId: input.botId,
    threadId: input.threadId,
    sha256,
    sourcePdf: input.sourcePdf,
    imagesDir: input.imagesDir,
    imagesRel: input.imagesRel,
    scanned,
    parse,
    images,
    checks,
    links,
    reconcile,
    skipped_images: embedded.skipped.length,
  });

  const summary = statementSummaryForChat({
    statement_id: stored.id,
    sha256,
    parse,
    links,
    reconcile,
    checks_run: checks.filter((c) => c.fields).length,
    images_count: images.length,
    skipped_images: embedded.skipped.length,
  });

  return {
    ok: true,
    value: {
      statement_id: stored.id,
      sha256,
      parse,
      images,
      checks,
      links,
      reconcile,
      scanned,
      skipped_images: embedded.skipped.length,
      page_count: pageCount ?? embedded.pageCount,
      summary,
    },
  };
}
