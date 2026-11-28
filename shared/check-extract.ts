/** Fixed ledger columns, in export order. `source_image` is a local path or attachment reference. */
export const CHECK_LEDGER_COLUMNS = [
  "date",
  "check_number",
  "payee",
  "amount_numeric",
  "amount_written",
  "memo",
  "payer_bank",
  "routing_number",
  "account_number_masked",
  "micr_line",
  "source_image",
  "confidence_overall",
  "flags",
] as const;

export type CheckLedgerColumn = (typeof CHECK_LEDGER_COLUMNS)[number];

export type CheckFieldName =
  | "payee"
  | "amount_numeric"
  | "amount_written"
  | "date"
  | "memo"
  | "check_number"
  | "payer_bank"
  | "micr_line"
  | "routing_number"
  | "account_number";

/** Per-field confidence from the vision pass (0–1). Missing means the model did not report one. */
export type CheckFieldConfidence = Partial<Record<CheckFieldName, number>>;

export interface CheckFields {
  payee: string | null;
  /** Dollars quantized to integer cents (never fractional mills). */
  amount_numeric: number | null;
  amount_written: string | null;
  date: string | null;
  memo: string | null;
  check_number: string | null;
  payer_bank: string | null;
  micr_line: string | null;
  routing_number: string | null;
  account_number: string | null;
}

export interface CheckExtraction {
  fields: CheckFields;
  confidence: CheckFieldConfidence;
  /** Local path or `/api/attachments/…` reference; never a remote upload of the check. */
  source_image: string;
  ocr_sidecar?: { ran: true; engine: string; text: string } | { ran: false; reason: string };
}

export type CheckFlagCode =
  | "amount_mismatch"
  | "amount_unparsed"
  | "date_invalid"
  | "date_future"
  | "date_too_old"
  | "routing_invalid"
  | "routing_checksum_failed"
  | "duplicate_check_number"
  | "duplicate_payee_amount_date"
  | "low_confidence"
  | "missing_payee"
  | "missing_amount"
  | "missing_date"
  | "ocr_disagreement"
  | "reader_disagreement";

export interface CheckFlag {
  code: CheckFlagCode;
  message: string;
  fields?: CheckFieldName[];
}

/** One prior ledger row used for duplicate detection. */
export interface CheckLedgerEntry {
  check_number: string | null;
  routing_number: string | null;
  /** Last four account digits when known; never a full account number. */
  account_last4: string | null;
  payee: string | null;
  /** Integer cents. */
  amount_cents: number | null;
  date: string | null;
}

export interface CheckValidation {
  ok: boolean;
  flags: CheckFlag[];
  /** Fields safe to show in chat/logs (account number masked). */
  safe: CheckFields & { account_number_masked: string | null };
  /** Parsed written amount in integer cents; null when unparsed. */
  written_as_cents: number | null;
}

/** Extractor's fixed field schema for `extract_check` (values + per-field confidence 0–1). */
export const CHECK_EXTRACT_FIELDS = {
  payee: { type: "string", description: "Who the check is payable to (Pay to the order of)." },
  amount_numeric: { type: "number", description: "The courtesy amount as a number, dollars and cents (e.g. 123.45)." },
  amount_written: { type: "string", description: "The legal amount written in words, including cents fraction if present." },
  date: { type: "date", description: "The check date as YYYY-MM-DD." },
  memo: { type: "string", description: "Memo or for line, if any." },
  check_number: { type: "string", description: "The check number printed on the check." },
  payer_bank: { type: "string", description: "Payer name and/or bank name printed on the check." },
  micr_line: { type: "string", description: "The full MICR line at the bottom if visible (routing, account, check number symbols as text)." },
  routing_number: { type: "string", description: "Nine-digit ABA routing number from the MICR line if visible." },
  account_number: { type: "string", description: "Account number from the MICR line if visible; never invent one." },
  payee_confidence: { type: "number", description: "Confidence 0–1 for payee." },
  amount_numeric_confidence: { type: "number", description: "Confidence 0–1 for amount_numeric." },
  amount_written_confidence: { type: "number", description: "Confidence 0–1 for amount_written." },
  date_confidence: { type: "number", description: "Confidence 0–1 for date." },
  memo_confidence: { type: "number", description: "Confidence 0–1 for memo." },
  check_number_confidence: { type: "number", description: "Confidence 0–1 for check_number." },
  payer_bank_confidence: { type: "number", description: "Confidence 0–1 for payer_bank." },
  micr_line_confidence: { type: "number", description: "Confidence 0–1 for micr_line." },
  routing_number_confidence: { type: "number", description: "Confidence 0–1 for routing_number." },
  account_number_confidence: { type: "number", description: "Confidence 0–1 for account_number." },
} as const;

const LOW_CONFIDENCE = 0.55;
const MAX_AGE_DAYS = 365 * 5;
const MASK_BULLETS = "••••";
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max = 500): string | null =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

/** Dollars → integer cents; null when not a finite money amount. */
export function toCents(dollars: number | null | undefined): number | null {
  if (dollars == null || !Number.isFinite(dollars)) return null;
  return Math.round(dollars * 100);
}

/** Integer cents → dollars (two-place number). */
export function fromCents(cents: number | null | undefined): number | null {
  if (cents == null || !Number.isFinite(cents)) return null;
  return Math.round(cents) / 100;
}

function looksMaskedAccount(value: string): boolean {
  const compact = value.replace(/\s+/gu, "");
  return /^•{2,}\d{0,4}$/u.test(compact) || /^\*{2,}\d{0,4}$/u.test(compact) || /^x{2,}\d{0,4}$/iu.test(compact);
}

/** Mask an account number for logs and chat: keep last four when long enough. Idempotent on already-masked values. */
export function maskAccountNumber(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (looksMaskedAccount(trimmed)) {
    const last4 = trimmed.replace(/[^0-9]/gu, "").slice(-4);
    return last4.length === 4 ? `${MASK_BULLETS}${last4}` : MASK_BULLETS;
  }
  const digits = trimmed.replace(/\D/gu, "");
  if (!digits) return null;
  if (digits.length <= 4) return MASK_BULLETS;
  return `${MASK_BULLETS}${digits.slice(-4)}`;
}

export function accountLast4(value: string | null | undefined): string | null {
  if (value == null) return null;
  if (looksMaskedAccount(value)) {
    const last4 = value.replace(/[^0-9]/gu, "").slice(-4);
    return last4.length === 4 ? last4 : null;
  }
  const digits = value.replace(/\D/gu, "");
  return digits.length >= 4 ? digits.slice(-4) : null;
}

/** Scrub account-shaped digit runs in free text (MICR lines, chat, logs). Nine-digit ABA routing numbers are left alone. */
export function maskAccountNumbersInText(value: string): string {
  let out = value
    .replace(/\b(account(?:\s*(?:number|no\.?|#))?[\s:=-]*)(\d[\d\s-]{5,}\d)\b/giu, (_, label: string, raw: string) => {
      return `${label}${maskAccountNumber(raw) ?? MASK_BULLETS}`;
    })
    .replace(/(?<=\b(?:acct|a\/c|ac)[\s.:-]*)(\d[\d\s-]{5,}\d)\b/giu, (raw) => maskAccountNumber(raw) ?? MASK_BULLETS);
  out = out.replace(/\d[\d\s-]{8,}\d/gu, (raw) => {
    const digits = raw.replace(/\D/gu, "");
    if (digits.length === 9 && abaRoutingChecksumOk(digits)) return raw;
    if (digits.length <= 4) return raw;
    return maskAccountNumber(digits) ?? MASK_BULLETS;
  });
  return out;
}

/** ABA routing number checksum (weights 3,7,1 cycling left to right). */
export function abaRoutingChecksumOk(routing: string): boolean {
  const digits = routing.replace(/\D/gu, "");
  if (!/^\d{9}$/u.test(digits)) return false;
  if (digits === "000000000") return false;
  const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * weights[i]!;
  return sum % 10 === 0;
}

const ONES: Record<string, number> = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = { hundred: 100, thousand: 1_000, million: 1_000_000 };

function wordsToInt(tokens: string[]): number | null {
  let total = 0;
  let current = 0;
  let saw = false;
  for (const token of tokens) {
    if (/^\d+$/u.test(token)) {
      current += Number(token);
      saw = true;
      continue;
    }
    if (token in ONES) {
      current += ONES[token]!;
      saw = true;
      continue;
    }
    if (token in TENS) {
      current += TENS[token]!;
      saw = true;
      continue;
    }
    if (token in SCALES) {
      const scale = SCALES[token]!;
      current = (current || 1) * scale;
      if (scale >= 1000) {
        total += current;
        current = 0;
      }
      saw = true;
      continue;
    }
    return null;
  }
  if (!saw) return null;
  return total + current;
}

/** Parse US check legal amount words into integer cents; null when it cannot be read safely. */
export function parseWrittenAmountCents(written: string): number | null {
  let raw = written.toLowerCase().replace(/[,$]/gu, " ").replace(/-/gu, " ");
  raw = raw.replace(/\bonly\b/gu, " ");
  let cents: number | null = null;
  const fraction = raw.match(/(\d{1,2})\s*\/\s*100\b/u);
  if (fraction) {
    cents = Number(fraction[1]);
    raw = raw.replace(fraction[0], " ");
  }
  const centsWords = raw.match(/\band\s+(.+?)\s+cents?\b/u);
  if (centsWords && cents === null) {
    const parsedCents = wordsToInt(centsWords[1]!.replace(/\band\b/gu, " ").split(/\s+/u).filter(Boolean));
    if (parsedCents == null || parsedCents > 99) return null;
    cents = parsedCents;
    raw = raw.replace(centsWords[0], " ");
  }
  raw = raw.replace(/\band\b/gu, " ").replace(/\bdollars?\b/gu, " ").replace(/\bcents?\b/gu, " ");
  const tokens = raw.split(/\s+/u).filter(Boolean);
  if (!tokens.length && cents === null) return null;
  const dollars = tokens.length ? wordsToInt(tokens) : 0;
  if (dollars == null) return null;
  return dollars * 100 + (cents ?? 0);
}

/** Parse US check legal amount words into dollars (cent-quantized); null when unreadable. */
export function parseWrittenAmount(written: string): number | null {
  return fromCents(parseWrittenAmountCents(written));
}

function parseDate(value: string | null): { ok: true; iso: string; date: Date } | { ok: false } {
  if (!value) return { ok: false };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value.trim());
  if (!m) return { ok: false };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return { ok: false };
  return { ok: true, iso: `${m[1]}-${m[2]}-${m[3]}`, date };
}

export function emptyCheckFields(): CheckFields {
  return {
    payee: null,
    amount_numeric: null,
    amount_written: null,
    date: null,
    memo: null,
    check_number: null,
    payer_bank: null,
    micr_line: null,
    routing_number: null,
    account_number: null,
  };
}

function parseMoney(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return fromCents(toCents(value));
  if (typeof value === "string" && value.trim()) {
    const cleaned = value.replace(/[$,\s]/gu, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? fromCents(toCents(n)) : null;
  }
  return null;
}

/** Coerce extractor / tool JSON into CheckFields without inventing values. Never accepts a masked account as real. */
export function parseCheckFields(raw: unknown): CheckFields {
  const src = isRecord(raw) ? raw : {};
  const accountRaw = text(src.account_number ?? src.account, 64);
  const account = accountRaw && !looksMaskedAccount(accountRaw) ? accountRaw.replace(/\s+/gu, "") : null;
  return {
    payee: text(src.payee, 200),
    amount_numeric: parseMoney(src.amount_numeric ?? src.amount),
    amount_written: text(src.amount_written ?? src.amount_words, 400),
    date: text(src.date, 32),
    memo: text(src.memo, 300),
    check_number: text(src.check_number ?? src.check_no, 40)?.replace(/\s+/gu, "") ?? null,
    payer_bank: text(src.payer_bank ?? src.bank_name ?? src.payer, 200),
    micr_line: text(src.micr_line ?? src.micr, 200),
    routing_number: text(src.routing_number ?? src.routing, 32)?.replace(/\D/gu, "") || null,
    account_number: account,
  };
}

export function parseConfidence(raw: unknown): CheckFieldConfidence {
  if (!isRecord(raw)) return {};
  const out: CheckFieldConfidence = {};
  for (const key of Object.keys(emptyCheckFields()) as CheckFieldName[]) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) out[key] = Math.min(1, Math.max(0, value));
  }
  return out;
}

export interface ValidateCheckOptions {
  /** Prior ledger rows for duplicate scope (routing + account last4; payee+amount+date warn). */
  existingEntries?: readonly CheckLedgerEntry[];
  /** @deprecated Prefer existingEntries; treated as check numbers with unknown routing/account. */
  existingCheckNumbers?: ReadonlySet<string> | readonly string[];
  /** Today in the person's zone as YYYY-MM-DD; defaults to UTC today. */
  today?: string;
  /** Overall confidence floor; default 0.55. */
  lowConfidence?: number;
  /** Optional OCR text from an independent second reader. */
  ocrText?: string;
  /** Independent second-reader field hints (from OCR), compared without grounding the first reader. */
  secondReader?: Partial<Pick<CheckFields, "payee" | "check_number" | "amount_written" | "amount_numeric" | "date">>;
}

function todayIso(override?: string): string {
  if (override && /^\d{4}-\d{2}-\d{2}$/u.test(override)) return override;
  return new Date().toISOString().slice(0, 10);
}

function normPayee(value: string | null | undefined): string {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]+/gu, " ").trim();
}

function sameAccountScope(a: CheckLedgerEntry, fields: CheckFields): boolean {
  const routing = fields.routing_number?.replace(/\D/gu, "") || null;
  const last4 = accountLast4(fields.account_number);
  if (!routing || !last4 || !a.routing_number || !a.account_last4) return false;
  return routing === a.routing_number && last4 === a.account_last4;
}

/** Validate extracted fields. Flags mismatches; never invents corrected values. Always safe to re-run. */
export function validateCheck(fields: CheckFields, confidence: CheckFieldConfidence = {}, options: ValidateCheckOptions = {}): CheckValidation {
  const flags: CheckFlag[] = [];
  const written_as_cents = fields.amount_written ? parseWrittenAmountCents(fields.amount_written) : null;
  const amount_cents = toCents(fields.amount_numeric);

  if (!fields.payee) flags.push({ code: "missing_payee", message: "Payee is missing.", fields: ["payee"] });
  if (amount_cents == null && !fields.amount_written) {
    flags.push({ code: "missing_amount", message: "No numeric or written amount.", fields: ["amount_numeric", "amount_written"] });
  }
  if (!fields.date) flags.push({ code: "missing_date", message: "Date is missing.", fields: ["date"] });

  if (fields.amount_written && written_as_cents == null) {
    flags.push({ code: "amount_unparsed", message: "Written amount could not be parsed; leave it for the person.", fields: ["amount_written"] });
  }
  if (amount_cents != null && written_as_cents != null && amount_cents !== written_as_cents) {
    flags.push({
      code: "amount_mismatch",
      message: `Numeric amount ${fromCents(amount_cents)} does not match written amount (${fromCents(written_as_cents)}).`,
      fields: ["amount_numeric", "amount_written"],
    });
  }

  const parsedDate = parseDate(fields.date);
  if (fields.date && !parsedDate.ok) {
    flags.push({ code: "date_invalid", message: "Date is not a real YYYY-MM-DD calendar day.", fields: ["date"] });
  } else if (parsedDate.ok) {
    const today = parseDate(todayIso(options.today));
    if (today.ok) {
      if (parsedDate.date.getTime() > today.date.getTime() + 2 * 86_400_000) {
        flags.push({ code: "date_future", message: "Date is more than two days in the future.", fields: ["date"] });
      }
      const ageMs = today.date.getTime() - parsedDate.date.getTime();
      if (ageMs > MAX_AGE_DAYS * 86_400_000) {
        flags.push({ code: "date_too_old", message: "Date is older than five years.", fields: ["date"] });
      }
    }
  }

  if (fields.routing_number) {
    const digits = fields.routing_number.replace(/\D/gu, "");
    if (!/^\d{9}$/u.test(digits)) {
      flags.push({ code: "routing_invalid", message: "Routing number must be nine digits.", fields: ["routing_number"] });
    } else if (!abaRoutingChecksumOk(digits)) {
      flags.push({ code: "routing_checksum_failed", message: "Routing number failed the ABA checksum.", fields: ["routing_number"] });
    }
  }

  const entries: CheckLedgerEntry[] = [...(options.existingEntries ?? [])];
  if (options.existingCheckNumbers) {
    const numbers = options.existingCheckNumbers instanceof Set
      ? options.existingCheckNumbers
      : new Set(options.existingCheckNumbers);
    for (const check_number of numbers) {
      entries.push({
        check_number,
        routing_number: null,
        account_last4: null,
        payee: null,
        amount_cents: null,
        date: null,
      });
    }
  }

  if (fields.check_number && entries.some((entry) => entry.check_number === fields.check_number && sameAccountScope(entry, fields))) {
    flags.push({
      code: "duplicate_check_number",
      message: `Check number ${fields.check_number} is already in the ledger for this routing/account.`,
      fields: ["check_number"],
    });
  }

  const payeeKey = normPayee(fields.payee);
  if (payeeKey && amount_cents != null && fields.date) {
    const softDup = entries.some((entry) =>
      entry.amount_cents === amount_cents
      && entry.date === fields.date
      && normPayee(entry.payee) === payeeKey);
    if (softDup) {
      flags.push({
        code: "duplicate_payee_amount_date",
        message: "A ledger row already has this payee, amount, and date.",
        fields: ["payee", "amount_numeric", "date"],
      });
    }
  }

  const floor = options.lowConfidence ?? LOW_CONFIDENCE;
  const low = (Object.entries(confidence) as [CheckFieldName, number][]).filter(([, p]) => p < floor);
  if (low.length) {
    flags.push({
      code: "low_confidence",
      message: `Low confidence on: ${low.map(([name]) => name).join(", ")}.`,
      fields: low.map(([name]) => name),
    });
  }

  if (options.secondReader) {
    const disagreements: CheckFieldName[] = [];
    const second = options.secondReader;
    if (second.payee && fields.payee && normPayee(second.payee) !== normPayee(fields.payee)) disagreements.push("payee");
    if (second.check_number && fields.check_number && second.check_number.replace(/\s+/gu, "") !== fields.check_number) {
      disagreements.push("check_number");
    }
    if (second.date && fields.date && second.date !== fields.date) disagreements.push("date");
    const secondCents = second.amount_numeric != null ? toCents(second.amount_numeric)
      : second.amount_written ? parseWrittenAmountCents(second.amount_written) : null;
    if (secondCents != null && amount_cents != null && secondCents !== amount_cents) {
      disagreements.push("amount_numeric");
    }
    if (disagreements.length) {
      flags.push({
        code: "reader_disagreement",
        message: `Independent readers disagree on: ${disagreements.join(", ")}.`,
        fields: disagreements,
      });
    }
  } else if (options.ocrText?.trim()) {
    const hay = options.ocrText.toLowerCase();
    const needles = [fields.payee, fields.check_number, fields.amount_written].filter(Boolean) as string[];
    const missed = needles.filter((needle) => {
      const compact = needle.toLowerCase().replace(/\s+/gu, "");
      return compact.length >= 4 && !hay.replace(/\s+/gu, "").includes(compact) && !hay.includes(needle.toLowerCase());
    });
    if (missed.length === needles.length && needles.length >= 2) {
      flags.push({
        code: "ocr_disagreement",
        message: "Local OCR text does not corroborate the vision fields; treat as uncertain.",
        fields: ["payee", "amount_written", "check_number"],
      });
    }
  }

  const blocking = new Set<CheckFlagCode>([
    "amount_mismatch",
    "date_invalid",
    "routing_checksum_failed",
    "duplicate_check_number",
    "missing_payee",
    "missing_amount",
    "missing_date",
  ]);
  const ok = !flags.some((flag) => blocking.has(flag.code));

  return {
    ok,
    flags,
    written_as_cents,
    safe: {
      ...fields,
      amount_numeric: fromCents(amount_cents),
      account_number: maskAccountNumber(fields.account_number),
      micr_line: fields.micr_line ? maskAccountNumbersInText(fields.micr_line) : null,
      account_number_masked: maskAccountNumber(fields.account_number),
    },
  };
}

export function overallConfidence(confidence: CheckFieldConfidence): number | null {
  const values = Object.values(confidence).filter((value): value is number => typeof value === "number");
  if (!values.length) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 1000) / 1000;
}

/** Neutralize CSV/spreadsheet formula injection on leading = + - @ and tab/CR. */
export function neutralizeCsvFormula(value: string): string {
  return /^[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
}

/** One ledger row from approved fields. Account number is masked; full number never lands in the export. */
export function checkLedgerRow(
  fields: CheckFields,
  meta: { source_image: string; confidence?: CheckFieldConfidence; flags?: readonly CheckFlag[] },
): Record<CheckLedgerColumn, string | number | null> {
  const validation = validateCheck(fields, meta.confidence ?? {});
  return {
    date: fields.date,
    check_number: fields.check_number,
    payee: fields.payee,
    amount_numeric: fromCents(toCents(fields.amount_numeric)),
    amount_written: fields.amount_written,
    memo: fields.memo,
    payer_bank: fields.payer_bank,
    routing_number: fields.routing_number,
    account_number_masked: maskAccountNumber(fields.account_number),
    micr_line: fields.micr_line ? maskAccountNumbersInText(fields.micr_line) : null,
    source_image: meta.source_image,
    confidence_overall: overallConfidence(meta.confidence ?? {}),
    flags: (meta.flags ?? validation.flags).map((flag) => flag.code).join("|") || null,
  };
}

/** CSV line for a ledger row (RFC-style quoting + formula neutralization). */
export function checkLedgerCsvLine(row: Record<CheckLedgerColumn, string | number | null>): string {
  return CHECK_LEDGER_COLUMNS.map((column) => {
    const value = row[column];
    if (value == null) return "";
    const textValue = neutralizeCsvFormula(String(value));
    return /[",\n\r]/u.test(textValue) ? `"${textValue.replace(/"/gu, '""')}"` : textValue;
  }).join(",");
}

export function checkLedgerCsvHeader(): string {
  return CHECK_LEDGER_COLUMNS.join(",");
}

/** Split one CSV record into fields (RFC 4180 quotes). */
export function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; continue; }
      if (ch === '"') { inQuotes = false; continue; }
      cur += ch;
      continue;
    }
    if (ch === '"') { inQuotes = true; continue; }
    if (ch === ",") { cols.push(cur); cur = ""; continue; }
    cur += ch;
  }
  cols.push(cur);
  return cols;
}

/** Parse a whole CSV ledger into structured rows (header-driven). */
export function parseCheckLedgerCsv(text: string): CheckLedgerEntry[] {
  const lines = text.split(/\r?\n/u).filter((line) => line.length > 0);
  if (lines.length < 2) return [];
  const header = splitCsvLine(lines[0]!);
  const idx = (name: string) => header.indexOf(name);
  const iCheck = idx("check_number");
  const iRouting = idx("routing_number");
  const iAccount = idx("account_number_masked");
  const iPayee = idx("payee");
  const iAmount = idx("amount_numeric");
  const iDate = idx("date");
  const out: CheckLedgerEntry[] = [];
  for (const line of lines.slice(1)) {
    const cols = splitCsvLine(line);
    const amountRaw = iAmount >= 0 ? cols[iAmount]?.trim() : "";
    const amount = amountRaw ? Number(amountRaw) : NaN;
    out.push({
      check_number: iCheck >= 0 ? (cols[iCheck]?.trim() || null) : null,
      routing_number: iRouting >= 0 ? (cols[iRouting]?.replace(/\D/gu, "") || null) : null,
      account_last4: iAccount >= 0 ? accountLast4(cols[iAccount] ?? null) : null,
      payee: iPayee >= 0 ? (cols[iPayee]?.trim() || null) : null,
      amount_cents: Number.isFinite(amount) ? toCents(amount) : null,
      date: iDate >= 0 ? (cols[iDate]?.trim() || null) : null,
    });
  }
  return out;
}

export type CheckPrivacyMode = "cloud" | "local";

/** What the confirm card shows; account number is already masked. */
export interface CheckReview {
  fields: CheckFields & { account_number_masked: string | null };
  confidence: CheckFieldConfidence;
  flags: CheckFlag[];
  source_image: string;
  /** Opaque server id; confirm_check loads stored values from this. */
  extraction_id?: string;
  privacy?: {
    mode: CheckPrivacyMode;
    disclosure: string;
    provider?: string;
  };
  /** When true, the person already approved and the card is the record. */
  recorded?: true;
}

export interface CheckCardField {
  checkReview?: CheckReview;
}

export interface CheckEdits {
  payee?: string;
  amount_numeric?: number;
  amount_written?: string;
  date?: string;
  memo?: string;
  check_number?: string;
  payer_bank?: string;
  micr_line?: string;
  routing_number?: string;
  account_number?: string;
}

export function normalizeCheckEdits(value: unknown): CheckEdits | null {
  if (!isRecord(value)) return null;
  const fields = parseCheckFields(value);
  const edits: CheckEdits = {};
  for (const key of Object.keys(fields) as (keyof CheckFields)[]) {
    const next = fields[key];
    if (next != null) (edits as Record<string, string | number>)[key] = next;
  }
  return Object.keys(edits).length ? edits : null;
}

export function applyCheckEdits(fields: CheckFields, edits: CheckEdits | null | undefined): CheckFields {
  if (!edits) return fields;
  const accountEdit = edits.account_number !== undefined ? text(edits.account_number, 64) : undefined;
  return {
    payee: edits.payee !== undefined ? text(edits.payee, 200) : fields.payee,
    amount_numeric: edits.amount_numeric !== undefined
      ? parseMoney(edits.amount_numeric)
      : fields.amount_numeric,
    amount_written: edits.amount_written !== undefined ? text(edits.amount_written, 400) : fields.amount_written,
    date: edits.date !== undefined ? text(edits.date, 32) : fields.date,
    memo: edits.memo !== undefined ? text(edits.memo, 300) : fields.memo,
    check_number: edits.check_number !== undefined ? text(edits.check_number, 40) : fields.check_number,
    payer_bank: edits.payer_bank !== undefined ? text(edits.payer_bank, 200) : fields.payer_bank,
    micr_line: edits.micr_line !== undefined ? text(edits.micr_line, 200) : fields.micr_line,
    routing_number: edits.routing_number !== undefined
      ? (text(edits.routing_number, 32)?.replace(/\D/gu, "") || null)
      : fields.routing_number,
    account_number: accountEdit !== undefined
      ? (accountEdit && !looksMaskedAccount(accountEdit) ? accountEdit.replace(/\s+/gu, "") : fields.account_number)
      : fields.account_number,
  };
}

export function checkReviewOf(
  fields: CheckFields,
  confidence: CheckFieldConfidence,
  flags: CheckFlag[],
  source_image: string,
  extra: { extraction_id?: string; privacy?: CheckReview["privacy"] } = {},
): CheckReview {
  return {
    fields: {
      ...fields,
      amount_numeric: fromCents(toCents(fields.amount_numeric)),
      account_number: maskAccountNumber(fields.account_number),
      account_number_masked: maskAccountNumber(fields.account_number),
      micr_line: fields.micr_line ? maskAccountNumbersInText(fields.micr_line) : null,
    },
    confidence,
    flags,
    source_image,
    ...(extra.extraction_id ? { extraction_id: extra.extraction_id } : {}),
    ...(extra.privacy ? { privacy: extra.privacy } : {}),
  };
}

export function privacyDisclosure(mode: CheckPrivacyMode, provider?: string): NonNullable<CheckReview["privacy"]> {
  if (mode === "local") {
    return {
      mode: "local",
      disclosure: "Local-only: this check image stays on this machine. Cloud extractors are refused.",
      ...(provider ? { provider } : {}),
    };
  }
  return {
    mode: "cloud",
    disclosure: "This check image is sent to the configured Decision/extraction model to read the fields. Account numbers are masked in chat, logs, and the ledger.",
    ...(provider ? { provider } : {}),
  };
}
