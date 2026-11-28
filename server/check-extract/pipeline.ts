// Vision + optional OCR sidecar → validated check fields. Never invents corrections for mismatches.
import type { Extractor } from "../extractor/index.ts";
import type { ExtractImage, FieldSchema } from "../extractor/types.ts";
import {
  CHECK_EXTRACT_FIELDS,
  checkReviewOf,
  overallConfidence,
  parseCheckFields,
  parseConfidence,
  validateCheck,
  type CheckExtraction,
  type CheckFieldConfidence,
  type CheckFields,
  type CheckFlag,
  type CheckReview,
  type ValidateCheckOptions,
} from "../../shared/check-extract.ts";
import { runCheckOcrSidecar, type CheckOcrConfig, checkOcrConfigFromEnv } from "./ocr-sidecar.ts";

export const CHECK_VISION_FIELDS = CHECK_EXTRACT_FIELDS as unknown as FieldSchema;

export interface CheckExtractInput {
  /** Absolute path to a PNG/JPEG/WebP on disk (bot folder or attachment). */
  imagePath: string;
  /** Reference shown to the person and stored in the ledger (relative path or attachment URL). */
  sourceImage: string;
  image: ExtractImage;
  existingCheckNumbers?: ValidateCheckOptions["existingCheckNumbers"];
  today?: string;
  /** Force OCR on/off for this call; default from env. */
  ocr?: boolean;
  ocrConfig?: CheckOcrConfig;
}

export interface CheckExtractResult {
  fields: CheckFields;
  confidence: CheckFieldConfidence;
  flags: CheckFlag[];
  ok: boolean;
  written_as_number: number | null;
  source_image: string;
  ocr_sidecar: CheckExtraction["ocr_sidecar"];
  review: CheckReview;
  safe_for_chat: ReturnType<typeof validateCheck>["safe"];
  confidence_overall: number | null;
}

export async function extractCheckFields(
  extractor: Pick<Extractor, "extract">,
  input: CheckExtractInput,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<{ ok: true; value: CheckExtractResult } | { ok: false; error: string; status: number }> {
  const ocrConfig = input.ocrConfig ?? checkOcrConfigFromEnv();
  const wantOcr = input.ocr === true ? ocrConfig.engine !== "off" || Boolean(ocrConfig.command) : input.ocr !== false && ocrConfig.engine !== "off";
  const sidecar = wantOcr ? await runCheckOcrSidecar(input.imagePath, ocrConfig, options.signal) : null;

  const grounding = sidecar?.text
    ? `Local OCR sidecar (${sidecar.engine}) transcribed:\n${sidecar.text}\n\nPrefer the image; use this only to cross-check. Never invent account or routing digits not visible.`
    : "Read only what is visible on the check image. Null where a field is not visible. Never invent MICR digits.";

  const result = await extractor.extract(
    "botExtract",
    CHECK_VISION_FIELDS,
    { text: grounding, images: [input.image] },
    { timeoutMs: options.timeoutMs, signal: options.signal },
  );
  if (!result.ok) {
    const off = result.reason === "disabled" || result.reason === "no_key";
    return {
      ok: false,
      status: off ? 409 : 502,
      error: off
        ? "Extraction isn't set up on this computer. Ask the person to add a free Cloudflare Workers AI key in Settings → Decision and extraction, or use a vision-capable model in chat."
        : "The extraction model could not read this check. Try a clearer photo.",
    };
  }

  const fields = parseCheckFields(result.values);
  const confidence = parseConfidence({
    payee: result.values.payee_confidence,
    amount_numeric: result.values.amount_numeric_confidence,
    amount_written: result.values.amount_written_confidence,
    date: result.values.date_confidence,
    memo: result.values.memo_confidence,
    check_number: result.values.check_number_confidence,
    payer_bank: result.values.payer_bank_confidence,
    micr_line: result.values.micr_line_confidence,
    routing_number: result.values.routing_number_confidence,
    account_number: result.values.account_number_confidence,
  });
  for (const key of Object.keys(fields) as (keyof CheckFields)[]) {
    if (confidence[key] == null && fields[key] != null) confidence[key] = 0.75;
  }

  const validation = validateCheck(fields, confidence, {
    existingCheckNumbers: input.existingCheckNumbers,
    today: input.today,
    ocrText: sidecar?.text,
  });

  const value: CheckExtractResult = {
    fields,
    confidence,
    flags: validation.flags,
    ok: validation.ok,
    written_as_number: validation.written_as_number,
    source_image: input.sourceImage,
    ocr_sidecar: sidecar ?? undefined,
    review: checkReviewOf(fields, confidence, validation.flags, input.sourceImage),
    safe_for_chat: validation.safe,
    confidence_overall: overallConfidence(confidence),
  };
  return { ok: true, value };
}
