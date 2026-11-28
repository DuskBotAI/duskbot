// PDF statement → parse table, extract check images, run check OCR pipeline, link, reconcile.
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
import { extractEmbeddedPdfImages } from "./pdf-images.ts";

export interface IngestStatementInput {
  /** Absolute path to the PDF on disk. */
  pdfPath: string;
  /** Relative path shown in tool output / links. */
  sourcePdf: string;
  /** Directory for extracted check images (absolute). */
  imagesDir: string;
  /** Relative prefix for image paths returned to the model. */
  imagesRel: string;
  runChecks?: boolean;
  ocr?: boolean;
  today?: string;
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
  parse: StatementParse;
  images: CheckImageRef[];
  checks: IngestedCheckRow[];
  links: LinkResult;
  reconcile: ReconcileResult;
  scanned: boolean;
  summary: Record<string, unknown>;
}

async function statementTextFromPdf(
  pdfPath: string,
  pdfBytes: Buffer,
  options: { ocr?: boolean; signal?: AbortSignal; cacheDir: string },
): Promise<{ text: string; scanned: boolean }> {
  try {
    const text = await documentText(pdfBytes, ".pdf", options.signal);
    if (text.trim()) return { text, scanned: false };
  } catch (error) {
    if (!(error instanceof DocumentTextError) || !error.scanned) {
      if (error instanceof DocumentTextError) throw error;
      throw error;
    }
  }

  const pages = await pdfPagePictures(pdfPath, join(options.cacheDir, "pages"), 8);
  if (!pages.length) {
    throw new DocumentTextError(
      "The PDF has no readable text layer, and page images could not be made (install Poppler pdftoppm) or OCR is unavailable. Use a text PDF or configure DUSK_CHECK_OCR.",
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
  return { text, scanned: true };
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

  const hash = createHash("sha256").update(pdfBytes.subarray(0, 64 * 1024)).digest("hex").slice(0, 12);
  const cacheDir = join(dirname(input.imagesDir), `.statement-cache-${hash}`);
  await mkdir(input.imagesDir, { recursive: true });

  let text: string;
  let scanned: boolean;
  try {
    ({ text, scanned } = await statementTextFromPdf(input.pdfPath, pdfBytes, {
      ocr: input.ocr,
      signal: options.signal,
      cacheDir,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read that PDF.";
    return { ok: false, status: 400, error: maskAccountNumbersInText(message) };
  }

  const parse = parseStatementText(text);
  const embedded = await extractEmbeddedPdfImages(pdfBytes, input.imagesDir);
  const images: CheckImageRef[] = embedded.map((img) => ({
    path: join(input.imagesRel, basename(img.path)).replaceAll("\\", "/"),
    page: img.page,
    width: img.width,
    height: img.height,
  }));

  // Persist a small sidecar index so bots can re-open extracted images later.
  await writeFile(
    join(input.imagesDir, "index.json"),
    JSON.stringify({ source_pdf: input.sourcePdf, images, scanned }, null, 2),
    "utf8",
  );

  const runChecks = input.runChecks !== false;
  const checks: IngestedCheckRow[] = [];
  const forLink: ExtractedCheckForLink[] = [];

  for (const img of embedded) {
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
  const reconcile = reconcileBalances(parse.header, parse.lines);
  const summary = statementSummaryForChat({
    parse,
    links,
    reconcile,
    checks_run: checks.filter((c) => c.fields).length,
  });

  return {
    ok: true,
    value: { parse, images, checks, links, reconcile, scanned, summary },
  };
}
