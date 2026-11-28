import type { Extractor } from "../extractor/index.ts";
import type { ExtractImage, FieldSchema } from "../extractor/types.ts";
import {
  CHECK_EXTRACT_FIELDS,
  checkReviewOf,
  overallConfidence,
  parseCheckFields,
  parseConfidence,
  parseWrittenAmount,
  privacyDisclosure,
  validateCheck,
  type CheckExtraction,
  type CheckFieldConfidence,
  type CheckFields,
  type CheckFlag,
  type CheckLedgerEntry,
  type CheckReview,
  type ValidateCheckOptions,
} from "../../shared/check-extract.ts";
import { runCheckOcrSidecar, type CheckOcrConfig, checkOcrConfigFromEnv, type CheckOcrOutcome } from "./ocr-sidecar.ts";
import { checkLocalOnlyFromEnv, privacyModeForProvider } from "./store.ts";

export const CHECK_VISION_FIELDS = CHECK_EXTRACT_FIELDS as unknown as FieldSchema;

export interface CheckExtractInput {
  imagePath: string;
  sourceImage: string;
  image: ExtractImage;
  existingEntries?: CheckLedgerEntry[];
  existingCheckNumbers?: ValidateCheckOptions["existingCheckNumbers"];
  today?: string;
  ocr?: boolean;
  ocrConfig?: CheckOcrConfig;
  /** When true, refuse non-local extractors. */
  localOnly?: boolean;
  /** Extractor provider id for privacy disclosure (workersai / openrouter / gateway / …). */
  extractorProvider?: string;
  extraction_id?: string;
}

export interface CheckExtractResult {
  fields: CheckFields;
  confidence: CheckFieldConfidence;
  flags: CheckFlag[];
  ok: boolean;
  written_as_cents: number | null;
  /** @deprecated Prefer written_as_cents; dollars for older callers. */
  written_as_number: number | null;
  source_image: string;
  ocr_sidecar: CheckOcrOutcome;
  review: CheckReview;
  safe_for_chat: ReturnType<typeof validateCheck>["safe"];
  confidence_overall: number | null;
  privacy: NonNullable<CheckReview["privacy"]>;
  extraction_id?: string;
}

const VISION_ONLY_PROMPT =
  "Read only what is visible on the check image. Null where a field is not visible. Never invent MICR digits. Do not use any other text source.";

function secondReaderFromOcr(text: string): ValidateCheckOptions["secondReader"] {
  const hints: NonNullable<ValidateCheckOptions["secondReader"]> = {};
  const checkNo = text.match(/\b(?:check\s*(?:no\.?|#)?\s*)(\d{1,10})\b/iu)
    ?? text.match(/\b#\s*(\d{3,10})\b/u);
  if (checkNo) hints.check_number = checkNo[1]!;
  const date = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/u);
  if (date) {
    hints.date = `${date[1]}-${date[2]!.padStart(2, "0")}-${date[3]!.padStart(2, "0")}`;
  }
  const money = text.match(/\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?|\d+\.\d{2})\b/u);
  if (money) {
    const n = Number(money[1]!.replace(/,/gu, ""));
    if (Number.isFinite(n)) hints.amount_numeric = n;
  }
  const written = text.match(/\b((?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and|\d{1,2}\/100)(?:[\s-]+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|and|\d{1,2}\/100))+)\b/iu);
  if (written && parseWrittenAmount(written[1]!) != null) hints.amount_written = written[1]!;
  return Object.keys(hints).length ? hints : undefined;
}

export async function extractCheckFields(
  extractor: Pick<Extractor, "extract">,
  input: CheckExtractInput,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<{ ok: true; value: CheckExtractResult } | { ok: false; error: string; status: number }> {
  const localOnly = input.localOnly ?? checkLocalOnlyFromEnv();
  const providerHint = input.extractorProvider;
  if (localOnly && providerHint && providerHint !== "gateway") {
    return {
      ok: false,
      status: 409,
      error: "Local-only check mode refuses the configured cloud extractor. Use a local gateway extractor or disable DUSK_CHECK_LOCAL_ONLY.",
    };
  }

  const ocrConfig = input.ocrConfig ?? checkOcrConfigFromEnv();
  const wantOcr = input.ocr === true
    ? ocrConfig.engine !== "off" || Boolean(ocrConfig.argv?.length)
    : input.ocr !== false && ocrConfig.engine !== "off";

  // Independent two-reader: vision without OCR grounding; OCR runs separately and is compared afterward.
  const visionPromise = extractor.extract(
    "botExtract",
    CHECK_VISION_FIELDS,
    { text: VISION_ONLY_PROMPT, images: [input.image] },
    { timeoutMs: options.timeoutMs, signal: options.signal },
  );
  const ocrPromise: Promise<CheckOcrOutcome> = wantOcr
    ? runCheckOcrSidecar(input.imagePath, ocrConfig, options.signal)
    : Promise.resolve({ ran: false, reason: "ocr_off" });

  const [result, sidecar] = await Promise.all([visionPromise, ocrPromise]);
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
  if (localOnly && result.provider !== "gateway") {
    return {
      ok: false,
      status: 409,
      error: "Local-only check mode refuses non-local extractors. The image was not kept for confirm.",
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

  const secondReader = sidecar.ran ? secondReaderFromOcr(sidecar.text) : undefined;
  const validation = validateCheck(fields, confidence, {
    existingEntries: input.existingEntries,
    existingCheckNumbers: input.existingCheckNumbers,
    today: input.today,
    ocrText: sidecar.ran ? sidecar.text : undefined,
    secondReader,
  });

  const privacy = privacyDisclosure(privacyModeForProvider(result.provider, localOnly), result.provider);
  const value: CheckExtractResult = {
    fields,
    confidence,
    flags: validation.flags,
    ok: validation.ok,
    written_as_cents: validation.written_as_cents,
    written_as_number: validation.written_as_cents == null ? null : validation.written_as_cents / 100,
    source_image: input.sourceImage,
    ocr_sidecar: sidecar,
    review: checkReviewOf(fields, confidence, validation.flags, input.sourceImage, {
      extraction_id: input.extraction_id,
      privacy,
    }),
    safe_for_chat: validation.safe,
    confidence_overall: overallConfidence(confidence),
    privacy,
    extraction_id: input.extraction_id,
  };
  return { ok: true, value };
}

export type { CheckExtraction };
