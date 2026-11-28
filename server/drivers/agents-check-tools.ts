// Check photo → ledger tools: extract_check (vision + optional OCR) and confirm_check (side-by-side approve).
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";
import { CONFIRM_CHECK_PATH, EXTRACT_CHECK_PATH } from "../routes/check-extract.ts";

export const CHECK_TOOL_NAMES: ReadonlySet<string> = new Set(["extract_check", "confirm_check"]);

const str = { type: "string" };
const num = { type: "number" };

export const CHECK_TOOL_DEFINITIONS = [
  {
    name: "extract_check",
    description:
      "Read a US check photo into fixed ledger fields (payee, numeric and written amounts, date, memo, check number, payer/bank, MICR routing/account) with per-field confidence. Optional local OCR sidecar cross-check. Validates amounts, date, ABA routing checksum and duplicate check numbers. Flags mismatches — never guesses. Does not write a spreadsheet; call confirm_check next.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        file: { type: "string", description: "PNG, JPEG or WebP of the check in your working folder or attached to this chat." },
        ledger: { type: "string", description: "Optional existing CSV ledger path to detect duplicate check numbers." },
        ocr: { type: "boolean", description: "Force local OCR sidecar on (true) or off (false). Default follows DUSK_CHECK_OCR." },
        today: { type: "string", description: "Person's today as YYYY-MM-DD for date sanity." },
      },
      required: ["file"],
    },
  },
  {
    name: "confirm_check",
    description:
      "Show a side-by-side check review card (image + editable fields) and wait for Approve before any ledger write. Pass fields and source_image from extract_check. Optional ledger CSV path appends one masked row on approve. Batch: one confirm_check per check.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        fields: {
          type: "object",
          additionalProperties: false,
          properties: {
            payee: str,
            amount_numeric: num,
            amount_written: str,
            date: str,
            memo: str,
            check_number: str,
            payer_bank: str,
            micr_line: str,
            routing_number: str,
            account_number: str,
          },
        },
        source_image: str,
        confidence: { type: "object", additionalProperties: { type: "number" } },
        flags: { type: "array", items: { type: "object" } },
        ledger: { type: "string", description: "CSV path in your working folder to append one row on approve." },
      },
      required: ["fields", "source_image"],
    },
  },
];

export async function callCheckTool(name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  if (name === "extract_check") {
    const { ok, body } = await context.client.apiResponse(EXTRACT_CHECK_PATH, {
      method: "POST",
      body: JSON.stringify(args),
    });
    return ok ? { text: String(body.text ?? "") } : { text: String(body.error ?? "Could not read that check."), isError: true };
  }
  const { ok, body } = await context.client.apiResponse(CONFIRM_CHECK_PATH, {
    method: "POST",
    body: JSON.stringify(args),
  });
  return ok ? { text: String(body.text ?? "Approved.") } : { text: String(body.error ?? "The check was not approved. Do not write the ledger."), isError: true };
}
