// Bank statement PDF → structured lines, check-image links, begin/end balance reconcile.
// Account numbers stay on the machine; this module only exposes masked forms for chat/logs.
import { maskAccountNumber, maskAccountNumbersInText } from "./check-extract.ts";

export type StatementSide = "debit" | "credit";

export interface StatementLine {
  /** 0-based index in the parsed transaction list. */
  index: number;
  date: string | null;
  description: string;
  amount: number;
  side: StatementSide;
  check_number: string | null;
}

export interface StatementHeader {
  bank_name: string | null;
  account_number_masked: string | null;
  period_start: string | null;
  period_end: string | null;
  beginning_balance: number | null;
  ending_balance: number | null;
}

export interface StatementParse {
  header: StatementHeader;
  lines: StatementLine[];
  /** Raw text used (text layer or OCR). Account numbers masked. */
  source_text_masked: string;
  warnings: string[];
}

export interface CheckImageRef {
  /** Local path written under the bot folder (relative when possible). */
  path: string;
  page: number;
  width?: number;
  height?: number;
  /** Optional hint from PDF object name / nearby text. */
  hint_check_number?: string | null;
}

export interface ExtractedCheckForLink {
  source_image: string;
  check_number: string | null;
  amount_numeric: number | null;
  date: string | null;
  payee?: string | null;
}

export type LinkMatchKind = "check_number" | "amount_date" | "amount" | "unmatched";

export interface CheckLineLink {
  image: string;
  line_index: number | null;
  kind: LinkMatchKind;
  score: number;
  reason: string;
}

export interface LinkResult {
  links: CheckLineLink[];
  unmatched_lines: number[];
  unmatched_images: string[];
  ambiguous: { image: string; line_indexes: number[]; reason: string }[];
}

export interface ReconcileResult {
  ok: boolean;
  beginning_balance: number | null;
  ending_balance: number | null;
  credits: number;
  debits: number;
  computed_ending: number | null;
  variance: number | null;
  message: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function parseMoney(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/gu, "").replace(/^\((.+)\)$/u, "-$1");
  if (!cleaned || cleaned === "-" || cleaned === "+") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function normalizeDate(raw: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(raw.trim());
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/u.exec(raw.trim());
  if (!us) return null;
  const mo = Number(us[1]);
  const day = Number(us[2]);
  let year = Number(us[3]);
  if (year < 100) year += year >= 70 ? 1900 : 2000;
  if (mo < 1 || mo > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, mo - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function moneyNear(label: RegExp, text: string): number | null {
  const m = label.exec(text);
  if (!m) return null;
  return parseMoney(m[1] ?? "");
}

function firstAccountMasked(text: string): string | null {
  // Already-redacted forms like ****6789 (no leading \b: * is non-word).
  const starred = /(?:^|[\s:|=#-])([X*]{2,}\d{4})\b/u.exec(text);
  if (starred) return starred[1]!;
  const labeled = /\b(?:account(?:\s*(?:number|no\.?|#))?|acct)[\s:=#-]*(\d[\d\s-]{4,}\d)\b/iu.exec(text);
  if (labeled) return maskAccountNumber(labeled[1]!);
  return null;
}

/** Parse a US-style checking statement text layer (or OCR transcript) into header + lines. */
export function parseStatementText(raw: string): StatementParse {
  const warnings: string[] = [];
  const text = raw.replace(/\r\n/gu, "\n").replace(/\f/gu, "\n");
  const masked = maskAccountNumbersInText(text);

  const bank =
    /^(?:([A-Za-z][A-Za-z0-9 .,'&-]{2,60})\s+)?(?:Bank\s+)?Statement\b/imu.exec(text)?.[1]?.trim()
    ?? /\b([A-Za-z][A-Za-z0-9 .,'&-]{2,40} Bank)\b/u.exec(text)?.[1]?.trim()
    ?? null;

  const period =
    /(?:statement\s+)?period[:\s]+(\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}|\d{4}-\d{2}-\d{2})\s*(?:to|–|-|through)\s*(\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}|\d{4}-\d{2}-\d{2})/iu.exec(text);

  const header: StatementHeader = {
    bank_name: bank,
    account_number_masked: firstAccountMasked(text),
    period_start: period ? normalizeDate(period[1]!) : null,
    period_end: period ? normalizeDate(period[2]!) : null,
    beginning_balance: moneyNear(/(?:beginning|opening|previous)\s+balance[:\s]+\$?([\d,]+\.\d{2}|\([\d,]+\.\d{2}\))/iu, text),
    ending_balance: moneyNear(/(?:ending|closing|new)\s+balance[:\s]+\$?([\d,]+\.\d{2}|\([\d,]+\.\d{2}\))/iu, text),
  };
  if (header.beginning_balance == null) warnings.push("Beginning balance not found in statement text.");
  if (header.ending_balance == null) warnings.push("Ending balance not found in statement text.");

  const lines: StatementLine[] = [];
  const rowRe =
    /^[ \t]*(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2})[ \t]+(.+?)[ \t]+(-?\$?[\d,]+\.\d{2}|\([\d,]+\.\d{2}\))(?:[ \t]+(-?\$?[\d,]+\.\d{2}|\([\d,]+\.\d{2}\)))?[ \t]*$/gmu;

  for (const match of text.matchAll(rowRe)) {
    const date = normalizeDate(match[1]!);
    let description = match[2]!.replace(/\s+/gu, " ").trim();
    const a = parseMoney(match[3]!);
    const b = match[4] != null ? parseMoney(match[4]) : null;
    if (a == null) continue;

    let check_number: string | null = null;
    const checkInDesc = /\b(?:check|chk|chq)(?:\s*(?:no\.?|#))?[\s#:.-]*(\d{1,10})\b/iu.exec(description)
      ?? /\b#\s*(\d{3,10})\b/u.exec(description);
    if (checkInDesc) {
      check_number = checkInDesc[1]!;
      description = description.replace(checkInDesc[0], " ").replace(/\s+/gu, " ").trim();
    }
    const leadingCheck = /^(\d{3,10})\b/u.exec(description);
    if (!check_number && leadingCheck && /\bcheck\b/iu.test(description)) {
      check_number = leadingCheck[1]!;
    }

    let amount: number;
    let side: StatementSide;
    if (b != null) {
      // Two amount columns: withdrawal then deposit (common US layout).
      if (Math.abs(a) > 0 && Math.abs(b) < 0.005) {
        amount = Math.abs(a);
        side = "debit";
      } else if (Math.abs(b) > 0 && Math.abs(a) < 0.005) {
        amount = Math.abs(b);
        side = "credit";
      } else if (Math.abs(a) > 0 && Math.abs(b) > 0) {
        warnings.push(`Ambiguous dual amounts on ${date ?? "row"} (${a}/${b}); treating first as debit.`);
        amount = Math.abs(a);
        side = "debit";
      } else {
        continue;
      }
    } else {
      amount = Math.abs(a);
      const negative = a < 0 || /^\(.*\)$/u.test(match[3]!.trim());
      const looksCredit = /\b(deposit|credit|payroll|interest|refund|ach\s+credit)\b/iu.test(description);
      const looksDebit = /\b(check|chk|withdrawal|debit|purchase|fee|pos|ach\s+debit|wire\s+out)\b/iu.test(description);
      if (negative) side = "debit";
      else if (looksCredit && !looksDebit) side = "credit";
      else if (looksDebit) side = "debit";
      else side = "debit";
    }

    lines.push({
      index: lines.length,
      date,
      description,
      amount,
      side,
      check_number,
    });
  }

  if (!lines.length) warnings.push("No transaction rows matched the statement table pattern.");

  return { header, lines, source_text_masked: masked.slice(0, 20_000), warnings };
}

const amountsAgree = (a: number, b: number) => Math.abs(a - b) < 0.005;

function dateScore(a: string | null, b: string | null): number {
  if (!a || !b) return 0;
  if (a === b) return 20;
  const da = Date.parse(`${a}T00:00:00Z`);
  const db = Date.parse(`${b}T00:00:00Z`);
  if (!Number.isFinite(da) || !Number.isFinite(db)) return 0;
  const days = Math.abs(da - db) / 86_400_000;
  if (days <= 1) return 12;
  if (days <= 3) return 6;
  return 0;
}

function scoreCheckToLine(check: ExtractedCheckForLink, line: StatementLine): { score: number; kind: LinkMatchKind; reason: string } {
  let score = 0;
  const reasons: string[] = [];
  if (check.check_number && line.check_number && check.check_number === line.check_number) {
    score += 100;
    reasons.push("check number");
  }
  if (check.amount_numeric != null && amountsAgree(check.amount_numeric, line.amount)) {
    score += 40;
    reasons.push("amount");
  }
  const d = dateScore(check.date, line.date);
  if (d) {
    score += d;
    reasons.push(d >= 20 ? "date" : "near date");
  }
  if (score >= 100) return { score, kind: "check_number", reason: reasons.join(" + ") };
  if (score >= 60) return { score, kind: "amount_date", reason: reasons.join(" + ") };
  if (score >= 40) return { score, kind: "amount", reason: reasons.join(" + ") || "amount only" };
  return { score, kind: "unmatched", reason: reasons.join(" + ") || "no shared check # / amount / date" };
}

/** Greedy one-to-one link of extracted checks to statement lines. Ambiguous ties are left unmatched and flagged. */
export function linkChecksToLines(checks: readonly ExtractedCheckForLink[], lines: readonly StatementLine[]): LinkResult {
  const candidates: { image: string; line_index: number; score: number; kind: LinkMatchKind; reason: string }[] = [];
  for (const check of checks) {
    for (const line of lines) {
      const scored = scoreCheckToLine(check, line);
      if (scored.score > 0) {
        candidates.push({ image: check.source_image, line_index: line.index, ...scored });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.line_index - b.line_index);

  const usedImages = new Set<string>();
  const usedLines = new Set<number>();
  const links: CheckLineLink[] = [];
  const ambiguous: LinkResult["ambiguous"] = [];

  for (const check of checks) {
    const forImage = candidates.filter((c) => c.image === check.source_image && !usedLines.has(c.line_index));
    if (!forImage.length) {
      links.push({ image: check.source_image, line_index: null, kind: "unmatched", score: 0, reason: "no matching statement line" });
      continue;
    }
    const best = forImage[0]!;
    const tied = forImage.filter((c) => c.score === best.score && c.line_index !== best.line_index);
    if (tied.length && best.score < 100) {
      ambiguous.push({
        image: check.source_image,
        line_indexes: [best.line_index, ...tied.map((t) => t.line_index)],
        reason: `Tied score ${best.score}; not linking without a unique check number.`,
      });
      links.push({ image: check.source_image, line_index: null, kind: "unmatched", score: best.score, reason: "ambiguous match" });
      continue;
    }
    if (usedImages.has(check.source_image) || usedLines.has(best.line_index)) {
      links.push({ image: check.source_image, line_index: null, kind: "unmatched", score: best.score, reason: "best line already taken" });
      continue;
    }
    usedImages.add(check.source_image);
    usedLines.add(best.line_index);
    links.push({
      image: check.source_image,
      line_index: best.line_index,
      kind: best.kind,
      score: best.score,
      reason: best.reason,
    });
  }

  const unmatched_images = links.filter((l) => l.line_index == null).map((l) => l.image);
  const matchedLines = new Set(links.map((l) => l.line_index).filter((i): i is number => i != null));
  const unmatched_lines = lines.filter((l) => l.check_number && !matchedLines.has(l.index)).map((l) => l.index);

  return { links, unmatched_lines, unmatched_images, ambiguous };
}

/** beginning + credits − debits ≡ ending (within half a cent). */
export function reconcileBalances(
  header: Pick<StatementHeader, "beginning_balance" | "ending_balance">,
  lines: readonly Pick<StatementLine, "amount" | "side">[],
): ReconcileResult {
  const credits = Math.round(lines.filter((l) => l.side === "credit").reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const debits = Math.round(lines.filter((l) => l.side === "debit").reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const beginning = header.beginning_balance;
  const ending = header.ending_balance;
  if (beginning == null || ending == null) {
    return {
      ok: false,
      beginning_balance: beginning,
      ending_balance: ending,
      credits,
      debits,
      computed_ending: null,
      variance: null,
      message: "Cannot reconcile: beginning or ending balance missing.",
    };
  }
  const computed = Math.round((beginning + credits - debits) * 100) / 100;
  const variance = Math.round((computed - ending) * 100) / 100;
  const ok = Math.abs(variance) < 0.005;
  return {
    ok,
    beginning_balance: beginning,
    ending_balance: ending,
    credits,
    debits,
    computed_ending: computed,
    variance,
    message: ok
      ? `Balances reconcile: ${beginning.toFixed(2)} + ${credits.toFixed(2)} − ${debits.toFixed(2)} = ${ending.toFixed(2)}.`
      : `Balances do not reconcile: computed ${computed.toFixed(2)} vs stated ending ${ending.toFixed(2)} (variance ${variance.toFixed(2)}).`,
  };
}

export function statementSummaryForChat(input: {
  parse: StatementParse;
  links?: LinkResult;
  reconcile: ReconcileResult;
  checks_run?: number;
}): Record<string, unknown> {
  const { parse, links, reconcile, checks_run } = input;
  return {
    header: parse.header,
    line_count: parse.lines.length,
    lines: parse.lines,
    warnings: parse.warnings,
    checks_run: checks_run ?? null,
    links: links
      ? {
          links: links.links,
          unmatched_check_lines: links.unmatched_lines,
          unmatched_images: links.unmatched_images,
          ambiguous: links.ambiguous,
        }
      : null,
    reconcile,
  };
}

export function coerceExtractedCheck(raw: unknown, source_image: string): ExtractedCheckForLink {
  const src = isRecord(raw) ? raw : {};
  const fields = isRecord(src.fields) ? src.fields : src;
  const num = (value: unknown): number | null => {
    if (typeof value === "number" && Number.isFinite(value)) return Math.round(value * 100) / 100;
    if (typeof value === "string" && value.trim()) {
      const n = Number(value.replace(/[$,\s]/gu, ""));
      return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
    }
    return null;
  };
  const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
  return {
    source_image,
    check_number: text(fields.check_number)?.replace(/\s+/gu, "") ?? null,
    amount_numeric: num(fields.amount_numeric ?? fields.amount),
    date: text(fields.date),
    payee: text(fields.payee),
  };
}
