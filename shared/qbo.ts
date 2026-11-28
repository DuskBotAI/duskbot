// QuickBooks Online posting for confirmed ledger / statement rows: preview shapes,
// vendor fuzzy match, duplicate keys, Purchase/Deposit builders, auto-post gates.
// Tokens and live Intuit traffic stay in server/qbo; this module never phones home.
import { accountingIdempotencyKey, type AccountingEntity, type AccountingTxnKind } from "./accounting-provider.ts";

export type QboTxnKind = AccountingTxnKind;

export interface QboEntityRef {
  id: string;
  name: string;
  /** Vendor for purchases; Customer for deposits. */
  type: "Vendor" | "Customer";
}

export function entityFromAccounting(entity: AccountingEntity): QboEntityRef {
  return { id: entity.id, name: entity.name, type: entity.kind };
}

export interface QboAccountRef {
  id: string;
  name: string;
  /** Bank / checking for the money side; expense or income for the category line. */
  role: "bank" | "category";
}

/** One ledger/statement line ready to preview or post. */
export interface QboPostLine {
  /** debit / check → Purchase (Check); credit → Deposit. */
  kind: QboTxnKind;
  date: string;
  amount: number;
  payee: string;
  memo?: string | null;
  check_number?: string | null;
  /** 0–1 overall confidence from extract / reconcile; used by auto-post gate. */
  confidence?: number | null;
  /** Statement reconcile succeeded for this batch. */
  reconciled?: boolean;
  /** Local check image path; attachment is opt-in and OFF by default. */
  source_image?: string | null;
  /** Spreadsheet row identity for writeback (check# + amount + date). */
  ledger_row_key?: string | null;
}

export interface QboVendorMatch {
  query: string;
  candidates: Array<{ entity: QboEntityRef; score: number; reason: string }>;
  /** Best candidate when score ≥ fuzzy threshold; never auto-created. */
  best: QboEntityRef | null;
  /** True when no candidate clears the threshold — create only after confirm. */
  needs_create: boolean;
}

export interface QboPreviewItem {
  line: QboPostLine;
  entity: QboEntityRef | null;
  vendor_match: QboVendorMatch;
  bank_account: QboAccountRef;
  category_account: QboAccountRef;
  /** Remembered category for this payee was applied. */
  category_from_memory: boolean;
  duplicate: { is_duplicate: boolean; existing_id?: string; reason: string };
  /** Eligible for opt-in auto-post (still requires prefs.autoPost). */
  auto_post_eligible: boolean;
  blockers: string[];
}

export interface QboPreview {
  items: QboPreviewItem[];
  /** Attach check images on post; default false. */
  attach_images: boolean;
  /** Create missing vendors/customers; default false — only after person confirms on the card. */
  create_missing_entities: boolean;
}

export interface QboReview {
  items: Array<{
    kind: QboTxnKind;
    date: string;
    amount: number;
    payee: string;
    memo?: string | null;
    check_number?: string | null;
    entity_name: string | null;
    entity_action: "match" | "create" | "missing";
    bank_account: string;
    category_account: string;
    duplicate: boolean;
    auto_post_eligible: boolean;
    blockers: string[];
  }>;
  attach_images: boolean;
  create_missing_entities: boolean;
  summary: string;
  recorded?: true;
}

export interface QboCardField {
  qboReview?: QboReview;
}

export interface QboPayeeDefaults {
  /** payee key (normalized) → expense/income account id */
  categoryByPayee: Record<string, string>;
  /** Default bank account id for posts. */
  bankAccountId?: string;
}

export interface QboPostPrefs {
  /** Opt-in: auto-post high-confidence reconciled non-duplicates. Default false (review-first). */
  autoPost: boolean;
  /** Attach check images to QBO transactions. Default false. */
  attachImages: boolean;
  defaults: QboPayeeDefaults;
}

export const DEFAULT_QBO_POST_PREFS: QboPostPrefs = {
  autoPost: false,
  attachImages: false,
  defaults: { categoryByPayee: {} },
};

/** Columns appended / updated on ledger writeback. */
export const QBO_LEDGER_TXN_COLUMN = "qbo_txn_id" as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max = 200): string | null =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

export function normalizePayeeKey(name: string): string {
  return name
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/\bl\.?\s*l\.?\s*c\.?\b/gu, "llc")
    .replace(/\bi\.?\s*n\.?\s*c\.?\b/gu, "inc")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

/** Dice coefficient on bigrams — cheap fuzzy for short vendor names. */
export function payeeSimilarity(a: string, b: string): number {
  const left = normalizePayeeKey(a);
  const right = normalizePayeeKey(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) return 0.92;
  const grams = (s: string): Map<string, number> => {
    const out = new Map<string, number>();
    const padded = ` ${s} `;
    for (let i = 0; i < padded.length - 1; i++) {
      const g = padded.slice(i, i + 2);
      out.set(g, (out.get(g) ?? 0) + 1);
    }
    return out;
  };
  const A = grams(left);
  const B = grams(right);
  let overlap = 0;
  for (const [g, n] of A) overlap += Math.min(n, B.get(g) ?? 0);
  const total = [...A.values()].reduce((s, n) => s + n, 0) + [...B.values()].reduce((s, n) => s + n, 0);
  return total ? (2 * overlap) / total : 0;
}

const FUZZY_THRESHOLD = 0.72;

export function matchPayeeToEntities(
  payee: string,
  entities: readonly QboEntityRef[],
  threshold = FUZZY_THRESHOLD,
): QboVendorMatch {
  const query = payee.trim();
  const scored = entities
    .map((entity) => {
      const score = payeeSimilarity(query, entity.name);
      const reason =
        score >= 0.999 ? "exact" : score >= 0.92 ? "contains" : score >= threshold ? "fuzzy" : "low";
      return { entity, score, reason };
    })
    .filter((row) => row.score >= threshold * 0.5)
    .sort((a, b) => b.score - a.score || a.entity.name.localeCompare(b.entity.name));
  const candidates = scored.slice(0, 5);
  const best = scored[0] && scored[0].score >= threshold ? scored[0].entity : null;
  return { query, candidates, best, needs_create: !best };
}

/** Legacy short key (check#|cents|date) for QBO Purchase query maps. */
export function duplicateKey(input: {
  check_number?: string | null;
  amount: number;
  date: string;
}): string {
  const check = (input.check_number ?? "").trim() || "-";
  const cents = Math.round(input.amount * 100);
  return `${check}|${cents}|${input.date}`;
}

/** Full idempotency key including realm + kind (Mongo posting ledger). */
export function postingIdempotencyKey(input: {
  realmId: string;
  kind: QboTxnKind;
  check_number?: string | null;
  amount: number;
  date: string;
}): string {
  return accountingIdempotencyKey(input);
}

export function isDuplicateAgainst(
  line: Pick<QboPostLine, "check_number" | "amount" | "date">,
  existing: ReadonlyMap<string, string>,
): { is_duplicate: boolean; existing_id?: string; reason: string } {
  const key = duplicateKey(line);
  const existing_id = existing.get(key);
  if (existing_id) return { is_duplicate: true, existing_id, reason: `Same check# + amount + date already in QBO (${existing_id}).` };
  return { is_duplicate: false, reason: "No matching check# + amount + date in QBO." };
}

const HIGH_CONFIDENCE = 0.85;

export function autoPostEligible(item: {
  line: Pick<QboPostLine, "confidence" | "reconciled">;
  duplicate: { is_duplicate: boolean };
  entity: QboEntityRef | null;
  blockers: string[];
}): boolean {
  if (item.duplicate.is_duplicate) return false;
  if (!item.entity) return false;
  if (item.blockers.length) return false;
  if (item.line.reconciled !== true) return false;
  const confidence = item.line.confidence ?? 0;
  return confidence >= HIGH_CONFIDENCE;
}

export function parseQboPostLine(value: unknown): { ok: true; value: QboPostLine } | { ok: false; error: string } {
  if (!isRecord(value)) return { ok: false, error: "line: give one transaction as an object." };
  const kind = value.kind === "deposit" ? "deposit" : value.kind === "purchase_check" ? "purchase_check" : null;
  if (!kind) return { ok: false, error: "line.kind: use purchase_check or deposit." };
  const date = text(value.date, 32);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/u.test(date)) return { ok: false, error: "line.date: use YYYY-MM-DD." };
  const amount = typeof value.amount === "number" ? value.amount : Number(value.amount);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "line.amount: positive number required." };
  const payee = text(value.payee, 200);
  if (!payee) return { ok: false, error: "line.payee: name the vendor or customer." };
  return {
    ok: true,
    value: {
      kind,
      date,
      amount: Math.round(amount * 100) / 100,
      payee,
      memo: text(value.memo, 400),
      check_number: text(value.check_number, 40),
      confidence: typeof value.confidence === "number" && Number.isFinite(value.confidence) ? value.confidence : null,
      reconciled: value.reconciled === true,
      source_image: text(value.source_image, 500),
      ledger_row_key: text(value.ledger_row_key, 120),
    },
  };
}

export function buildPurchaseCheckBody(input: {
  bankAccountId: string;
  vendorId: string;
  categoryAccountId: string;
  amount: number;
  date: string;
  check_number?: string | null;
  memo?: string | null;
}): Record<string, unknown> {
  return {
    PaymentType: "Check",
    AccountRef: { value: input.bankAccountId },
    EntityRef: { value: input.vendorId, type: "Vendor" },
    ...(input.check_number ? { DocNumber: String(input.check_number).slice(0, 21) } : {}),
    TxnDate: input.date,
    ...(input.memo ? { PrivateNote: input.memo.slice(0, 4000) } : {}),
    Line: [
      {
        Amount: input.amount,
        DetailType: "AccountBasedExpenseLineDetail",
        AccountBasedExpenseLineDetail: { AccountRef: { value: input.categoryAccountId } },
      },
    ],
  };
}

export function buildDepositBody(input: {
  bankAccountId: string;
  customerId: string;
  categoryAccountId: string;
  amount: number;
  date: string;
  memo?: string | null;
}): Record<string, unknown> {
  return {
    DepositToAccountRef: { value: input.bankAccountId },
    TxnDate: input.date,
    ...(input.memo ? { PrivateNote: input.memo.slice(0, 4000) } : {}),
    Line: [
      {
        Amount: input.amount,
        DetailType: "DepositLineDetail",
        DepositLineDetail: {
          Entity: { value: input.customerId, type: "Customer" },
          AccountRef: { value: input.categoryAccountId },
        },
      },
    ],
  };
}

export function qboReviewOf(preview: QboPreview): QboReview {
  const items = preview.items.map((item) => {
    const entity_action: "match" | "create" | "missing" =
      item.entity ? "match" : preview.create_missing_entities ? "create" : "missing";
    return {
      kind: item.line.kind,
      date: item.line.date,
      amount: item.line.amount,
      payee: item.line.payee,
      memo: item.line.memo,
      check_number: item.line.check_number,
      entity_name: item.entity?.name ?? (entity_action === "create" ? item.line.payee : null),
      entity_action,
      bank_account: item.bank_account.name,
      category_account: item.category_account.name,
      duplicate: item.duplicate.is_duplicate,
      auto_post_eligible: item.auto_post_eligible,
      blockers: item.blockers,
    };
  });
  const summary = [
    `${items.length} transaction${items.length === 1 ? "" : "s"} for QuickBooks`,
    items.filter((i) => i.kind === "purchase_check").length
      ? `${items.filter((i) => i.kind === "purchase_check").length} check/purchase`
      : "",
    items.filter((i) => i.kind === "deposit").length
      ? `${items.filter((i) => i.kind === "deposit").length} deposit`
      : "",
    items.some((i) => i.duplicate) ? "duplicates flagged" : "",
    preview.attach_images ? "will attach check images" : "no image attach",
    preview.create_missing_entities ? "will create missing vendors/customers" : "no entity create without match",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    items,
    attach_images: preview.attach_images,
    create_missing_entities: preview.create_missing_entities,
    summary,
  };
}

export function qboReviewText(review: QboReview): string {
  const lines = review.items.map((item) => {
    const head = item.kind === "purchase_check"
      ? `Check ${item.check_number ?? "—"} → Purchase`
      : "Deposit";
    const entity =
      item.entity_action === "match"
        ? `Vendor/Customer ${item.entity_name}`
        : item.entity_action === "create"
          ? `Create ${item.entity_name}`
          : "No vendor/customer match";
    const flags = [
      item.duplicate ? "DUPLICATE" : "",
      ...item.blockers,
    ].filter(Boolean);
    return [
      `${head}: ${item.payee} $${item.amount.toFixed(2)} on ${item.date}`,
      entity,
      `Bank ${item.bank_account} / Category ${item.category_account}`,
      flags.length ? `Flags: ${flags.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });
  return [`${review.summary}`, ...lines].join("\n\n");
}

export function statementSideToKind(side: "debit" | "credit"): QboTxnKind {
  return side === "debit" ? "purchase_check" : "deposit";
}
