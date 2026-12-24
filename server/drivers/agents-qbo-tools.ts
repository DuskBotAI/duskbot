// QuickBooks Online posting tools: qbo_preview_postings, qbo_post_approved, qbo_prefs.
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";
import type { Json } from "./agents-client.ts";
import { CONFIRM_QBO_PATH, PREVIEW_QBO_PATH, QBO_PREFS_PATH } from "../routes/accounting-paths.ts";

export const QBO_TOOL_NAMES: ReadonlySet<string> = new Set(["qbo_preview_postings", "qbo_post_approved", "qbo_prefs"]);

const str = { type: "string" };
const num = { type: "number" };
const bool = { type: "boolean" };

const lineSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    kind: { type: "string", description: "purchase_check (debit/check) or deposit (credit)." },
    date: str,
    amount: num,
    payee: str,
    memo: str,
    check_number: str,
    confidence: num,
    reconciled: bool,
    source_image: str,
    ledger_row_key: str,
  },
  required: ["kind", "date", "amount", "payee"],
};

export const QBO_TOOL_DEFINITIONS = [
  {
    name: "qbo_preview_postings",
    description:
      "Build a QuickBooks Online posting preview for confirmed ledger/statement lines via the AccountingProvider: fuzzy vendor/customer match (never auto-creates), remembered categories, duplicate + idempotency guards, auto-post eligibility. Does not write to QBO. Call qbo_post_approved next. Requires QBO connected in Settings → Connect apps.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        lines: { type: "array", items: lineSchema, description: "Transactions to preview (max 100)." },
        bank_account_id: str,
        category_account_id: str,
        create_missing_entities: {
          ...bool,
          description: "Propose creating missing vendors/customers after Approve on the card. Never on auto-post. Default false.",
        },
        attach_images: {
          ...bool,
          description: "Propose attaching check images on post. Default false (off).",
        },
      },
      required: ["lines"],
    },
  },
  {
    name: "qbo_post_approved",
    description:
      "Show a QBO posting preview card (outbound-hold) and wait for Approve before creating Purchases (Check) or Deposits. Writes qbo_txn_id to an optional ledger CSV and records an idempotent Mongo/local posting-ledger row. create_missing_entities creates vendors/customers only after Approve — never on auto-post. attach_images OFF by default. auto_post:true posts only high-confidence reconciled non-duplicate matched-entity items when qbo_prefs.auto_post is on (default review-first).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        lines: { type: "array", items: lineSchema },
        bank_account_id: str,
        category_account_id: str,
        create_missing_entities: bool,
        attach_images: bool,
        ledger: { type: "string", description: "CSV path to write qbo_txn_id on success." },
        auto_post: {
          ...bool,
          description: "When true and qbo_prefs.auto_post is on, post eligible items without a card. Default false.",
        },
      },
      required: ["lines"],
    },
  },
  {
    name: "qbo_prefs",
    description:
      "Read or update QBO posting prefs: auto_post (default false / review-first), attach_images (default false), optional default bank_account_id. Never enable auto_post unless the person clearly opts in.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        auto_post: bool,
        attach_images: bool,
        bank_account_id: str,
      },
    },
  },
];

export async function callQboTool(name: string, args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  const path = name === "qbo_preview_postings" ? PREVIEW_QBO_PATH : name === "qbo_prefs" ? QBO_PREFS_PATH : CONFIRM_QBO_PATH;
  const { ok, body } = await context.client.apiResponse(path, {
    method: "POST",
    body: JSON.stringify(args ?? {}),
  });
  if (ok) return { text: String(body.text ?? "") };
  return {
    text: String(body.error ?? "QuickBooks action failed."),
    isError: true,
  };
}
