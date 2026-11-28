import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";
import { CONFIRM_CHECK_PATH, EXTRACT_CHECK_PATH } from "../routes/check-extract.ts";

export const CHECK_TOOL_NAMES: ReadonlySet<string> = new Set(["extract_check", "confirm_check"]);

export const CHECK_TOOL_DEFINITIONS = [
  {
    name: "extract_check",
    description:
      "Read a US check photo into fixed ledger fields (payee, numeric and written amounts, date, memo, check number, payer/bank, MICR routing/account) with per-field confidence. Optional local OCR sidecar runs as an independent second reader. Validates amounts, date, ABA routing checksum and duplicates. Flags mismatches — never guesses. Returns an opaque extraction_id; call confirm_check with that id next. Does not write a spreadsheet.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        file: { type: "string", description: "PNG, JPEG, WebP, or HEIC of the check in your working folder or attached to this chat." },
        ledger: { type: "string", description: "Optional existing CSV ledger path to detect duplicate check numbers (scoped by routing + account last4)." },
        ocr: { type: "boolean", description: "Force local OCR sidecar on (true) or off (false). Default follows DUSK_CHECK_OCR." },
        today: { type: "string", description: "Person's today as YYYY-MM-DD for date sanity." },
      },
      required: ["file"],
    },
  },
  {
    name: "confirm_check",
    description:
      "Show a side-by-side check review card (image + editable fields + privacy disclosure) and wait for Approve before any ledger write. Pass only extraction_id from extract_check (and optional ledger). Server loads stored fields and always recomputes validation; caller-supplied fields/flags are rejected. Batch: one confirm_check per check until a batch card ships.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        extraction_id: { type: "string", description: "Opaque id returned by extract_check for this bot and chat." },
        ledger: { type: "string", description: "CSV path in your working folder to append one row on approve." },
      },
      required: ["extraction_id"],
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
