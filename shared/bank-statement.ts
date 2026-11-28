import { maskAccountNumber, maskAccountNumbersInText } from "./check-extract.ts";

export type StatementSide = "debit" | "credit";

export interface StatementLine {
  /** 0-based index in the parsed transaction list. */
  index: number;
  date: string | null;
  description: string;
  /** Absolute amount in dollars (two-decimal). */
  amount: number;
  /** Signed cents: credit positive, debit negative. */
  signed_amount_cents: number;
  side: StatementSide;
  check_number: string | null;
  /** Running balance from a Balance column, when present (dollars). */
  balance: number | null;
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
  /** True when a Balance column was used to check row-to-row continuity. */
  running_balance_checked: boolean;
  running_balance_violations: { line_index: number; expected: number; actual: number }[];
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
  running_balance_ok: boolean;
  running_balance_violations: { line_index: number; expected: number; actual: number }[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

function parseMoney(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/gu, "").replace(/^\((.+)\)$/u, "-$1");
  if (!cleaned || cleaned === "-" || cleaned === "+") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? fromCents(toCents(n)) : null;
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
  const starred = /(?:^|[\s:|=#-])([X*]{2,}\d{4})\b/u.exec(text);
  if (starred) return starred[1]!;
  const labeled = /\b(?:account(?:\s*(?:number|no\.?|#))?|acct)[\s:=#-]*(\d[\d\s-]{4,}\d)\b/iu.exec(text);
  if (labeled) return maskAccountNumber(labeled[1]!);
  return null;
}

type ColumnRole = "date" | "description" | "withdrawal" | "deposit" | "amount" | "balance" | "check" | "other";

interface LayoutColumns {
  roles: ColumnRole[];
  /** Character offsets of column starts when whitespace-aligned; otherwise null. */
  starts: number[] | null;
}

function detectLayout(headerLine: string): LayoutColumns | null {
  const lower = headerLine.toLowerCase();
  if (!/\bdate\b/u.test(lower)) return null;
  if (!/\b(withdrawals?|debits?|deposits?|credits?|amount|balance)\b/u.test(lower)) return null;

  const tokenRe = /[A-Za-z#]+/gu;
  const roles: ColumnRole[] = [];
  const starts: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(headerLine))) {
    const word = match[0]!.toLowerCase().replace(/\s+/gu, " ");
    let role: ColumnRole = "other";
    if (/^date$/.test(word)) role = "date";
    else if (/^(description|memo|particulars|details)$/.test(word)) role = "description";
    else if (/^(withdrawals?|debits?|paid|payment)$/.test(word)) role = "withdrawal";
    else if (/^(deposits?|credits?)$/.test(word)) role = "deposit";
    else if (/^amount$/.test(word)) role = "amount";
    else if (/^balance$/.test(word)) role = "balance";
    else if (/^(check|chk|#)$/.test(word)) role = "check";
    if (role !== "other") {
      roles.push(role);
      starts.push(match.index);
    }
  }
  if (!roles.includes("date")) return null;
  if (!roles.some((r) => r === "withdrawal" || r === "deposit" || r === "amount")) return null;
  return { roles, starts: starts.length === roles.length ? starts : null };
}

function extractCheckNumber(description: string): { check_number: string | null; description: string } {
  let check_number: string | null = null;
  let next = description;
  const checkInDesc = /\b(?:check|chk|chq)(?:\s*(?:no\.?|#))?[\s#:.-]*(\d{1,10})\b/iu.exec(next)
    ?? /\b#\s*(\d{3,10})\b/u.exec(next);
  if (checkInDesc) {
    check_number = checkInDesc[1]!;
    next = next.replace(checkInDesc[0], " ").replace(/\s+/gu, " ").trim();
  }
  const leadingCheck = /^(\d{3,10})\b/u.exec(next);
  if (!check_number && leadingCheck && /\bcheck\b/iu.test(next)) {
    check_number = leadingCheck[1]!;
  }
  return { check_number, description: next };
}

function sideFromKeywords(description: string, negative: boolean): StatementSide {
  if (negative) return "debit";
  const looksCredit = /\b(deposit|credit|payroll|interest|refund|ach\s+credit)\b/iu.test(description);
  const looksDebit = /\b(check|chk|withdrawal|debit|purchase|fee|pos|ach\s+debit|wire\s+out)\b/iu.test(description);
  if (looksCredit && !looksDebit) return "credit";
  return "debit";
}

function pushLine(
  lines: StatementLine[],
  input: {
    date: string | null;
    description: string;
    amount: number;
    side: StatementSide;
    check_number: string | null;
    balance: number | null;
  },
): void {
  const signed = input.side === "credit" ? toCents(input.amount) : -toCents(input.amount);
  lines.push({
    index: lines.length,
    date: input.date,
    description: input.description,
    amount: input.amount,
    signed_amount_cents: signed,
    side: input.side,
    check_number: input.check_number,
    balance: input.balance,
  });
}

function parseLayoutRows(text: string, layout: LayoutColumns, warnings: string[]): StatementLine[] {
  const lines: StatementLine[] = [];
  const rowRe = /^[ \t]*(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2})[ \t]+(.+)$/gmu;
  const moneyTok = /(-?\$?[\d,]+\.\d{2}|\([\d,]+\.\d{2}\))/gu;

  for (const match of text.matchAll(rowRe)) {
    const date = normalizeDate(match[1]!);
    const rest = match[2]!;
    const moneyMatches = [...rest.matchAll(moneyTok)];
    if (!moneyMatches.length) continue;

    const hasWithdrawal = layout.roles.includes("withdrawal");
    const hasDeposit = layout.roles.includes("deposit");
    const hasBalance = layout.roles.includes("balance");
    const hasAmount = layout.roles.includes("amount");

    let balance: number | null = null;
    let amount: number | null = null;
    let side: StatementSide | null = null;
    let description = rest;

    if (hasBalance && moneyMatches.length >= 1) {
      const balMatch = moneyMatches[moneyMatches.length - 1]!;
      balance = parseMoney(balMatch[1]!);
      description = rest.slice(0, balMatch.index).trimEnd();
      moneyMatches.pop();
    }

    if (hasWithdrawal && hasDeposit) {
      // Prefer trailing money tokens after the description as withdrawal then deposit.
      const trailing = moneyMatches.slice(-2);
      if (trailing.length === 2) {
        const a = parseMoney(trailing[0]![1]!);
        const b = parseMoney(trailing[1]![1]!);
        description = rest.slice(0, trailing[0]!.index).trimEnd();
        if (a != null && b != null) {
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
          }
        }
      } else if (trailing.length === 1) {
        const a = parseMoney(trailing[0]![1]!);
        if (a != null) {
          description = rest.slice(0, trailing[0]!.index).trimEnd();
          amount = Math.abs(a);
          side = sideFromKeywords(description, a < 0 || /^\(.*\)$/u.test(trailing[0]![1]!.trim()));
        }
      }
    } else if (hasAmount || moneyMatches.length) {
      const last = moneyMatches[moneyMatches.length - 1]!;
      const a = parseMoney(last[1]!);
      if (a != null) {
        description = (hasBalance ? description : rest.slice(0, last.index)).trimEnd();
        // If Balance exists, sign from Δbalance when we have a prior balance.
        amount = Math.abs(a);
        const negative = a < 0 || /^\(.*\)$/u.test(last[1]!.trim());
        side = sideFromKeywords(description, negative);
      }
    }

    if (amount == null || side == null || amount < 0.005) continue;

    // Running-balance sign: when a prior line (or beginning) balance is known, prefer Δbalance.
    if (balance != null && lines.length) {
      const prevBal = lines[lines.length - 1]!.balance;
      if (prevBal != null) {
        const delta = toCents(balance) - toCents(prevBal);
        if (Math.abs(Math.abs(delta) - toCents(amount)) <= 1) {
          side = delta >= 0 ? "credit" : "debit";
          amount = fromCents(Math.abs(delta));
        }
      }
    }

    const cleaned = extractCheckNumber(description.replace(/\s+/gu, " ").trim());
    let check_number = cleaned.check_number;
    if (layout.roles.includes("check") && !check_number) {
      const leading = /^(\d{1,10})\b/u.exec(cleaned.description);
      if (leading) check_number = leading[1]!;
    }
    pushLine(lines, {
      date,
      description: cleaned.description,
      amount,
      side,
      check_number,
      balance,
    });
  }
  return lines;
}

function parseRegexFallback(text: string, warnings: string[]): StatementLine[] {
  warnings.push("layout_fallback_regex");
  const lines: StatementLine[] = [];
  const rowRe =
    /^[ \t]*(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2})[ \t]+(.+?)[ \t]+(-?\$?[\d,]+\.\d{2}|\([\d,]+\.\d{2}\))(?:[ \t]+(-?\$?[\d,]+\.\d{2}|\([\d,]+\.\d{2}\)))?[ \t]*$/gmu;

  for (const match of text.matchAll(rowRe)) {
    const date = normalizeDate(match[1]!);
    let description = match[2]!.replace(/\s+/gu, " ").trim();
    const a = parseMoney(match[3]!);
    const b = match[4] != null ? parseMoney(match[4]) : null;
    if (a == null) continue;

    const cleaned = extractCheckNumber(description);
    description = cleaned.description;
    const check_number = cleaned.check_number;

    let amount: number;
    let side: StatementSide;
    if (b != null) {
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
      side = sideFromKeywords(description, negative);
    }

    pushLine(lines, { date, description, amount, side, check_number, balance: null });
  }
  return lines;
}

function checkRunningBalances(
  beginning: number | null,
  lines: StatementLine[],
): { checked: boolean; violations: StatementParse["running_balance_violations"] } {
  const withBalances = lines.filter((l) => l.balance != null);
  if (!withBalances.length) return { checked: false, violations: [] };

  const violations: StatementParse["running_balance_violations"] = [];
  let expectedCents = beginning != null ? toCents(beginning) : null;

  for (const line of lines) {
    if (expectedCents == null) {
      if (line.balance != null) expectedCents = toCents(line.balance);
      continue;
    }
    expectedCents += line.signed_amount_cents;
    if (line.balance != null) {
      const actual = toCents(line.balance);
      if (Math.abs(actual - expectedCents) > 1) {
        violations.push({
          line_index: line.index,
          expected: fromCents(expectedCents),
          actual: fromCents(actual),
        });
        expectedCents = actual;
      }
    }
  }
  return { checked: true, violations };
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

  const headerLine = text.split("\n").find((line) => detectLayout(line));
  const layout = headerLine ? detectLayout(headerLine) : null;
  const lines = layout ? parseLayoutRows(text, layout, warnings) : parseRegexFallback(text, warnings);

  if (!lines.length) warnings.push("No transaction rows matched the statement table pattern.");

  // Seed first-row sign from beginning balance when only the first balance is present.
  if (layout?.roles.includes("balance") && header.beginning_balance != null && lines[0]?.balance != null) {
    const first = lines[0]!;
    const delta = toCents(first.balance!) - toCents(header.beginning_balance);
    if (Math.abs(Math.abs(delta) - toCents(first.amount)) <= 1) {
      first.side = delta >= 0 ? "credit" : "debit";
      first.amount = fromCents(Math.abs(delta));
      first.signed_amount_cents = delta;
    }
  }

  const running = checkRunningBalances(header.beginning_balance, lines);
  for (const v of running.violations) {
    warnings.push(
      `Running balance break at line ${v.line_index}: expected ${v.expected.toFixed(2)}, stated ${v.actual.toFixed(2)}.`,
    );
  }

  return {
    header,
    lines,
    source_text_masked: masked.slice(0, 20_000),
    warnings,
    running_balance_checked: running.checked,
    running_balance_violations: running.violations,
  };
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

/**
 * Global best-score one-to-one linking. Edges are claimed in descending score order
 * (not check-array order). Equal-score contests for the same line leave both unmatched.
 */
export function linkChecksToLines(checks: readonly ExtractedCheckForLink[], lines: readonly StatementLine[]): LinkResult {
  type Edge = { image: string; line_index: number; score: number; kind: LinkMatchKind; reason: string };
  const edges: Edge[] = [];
  for (const check of checks) {
    for (const line of lines) {
      const scored = scoreCheckToLine(check, line);
      if (scored.score > 0) edges.push({ image: check.source_image, line_index: line.index, ...scored });
    }
  }
  edges.sort((a, b) => b.score - a.score || a.line_index - b.line_index || a.image.localeCompare(b.image));

  const usedImages = new Set<string>();
  const usedLines = new Set<number>();
  const linkByImage = new Map<string, CheckLineLink>();
  const ambiguous: LinkResult["ambiguous"] = [];
  const conflictedImages = new Set<string>();

  // Detect equal-score multi-image contests for the same line before claiming.
  const byLineScore = new Map<string, Edge[]>();
  for (const edge of edges) {
    const key = `${edge.line_index}@${edge.score}`;
    const group = byLineScore.get(key) ?? [];
    group.push(edge);
    byLineScore.set(key, group);
  }
  for (const group of byLineScore.values()) {
    const uniqueImages = [...new Set(group.map((e) => e.image))];
    if (uniqueImages.length < 2) continue;
    if (group[0]!.score >= 100) {
      // Check-number ties for one line: still ambiguous — never guess.
      for (const image of uniqueImages) {
        conflictedImages.add(image);
        ambiguous.push({
          image,
          line_indexes: [group[0]!.line_index],
          reason: `Multiple images claim line ${group[0]!.line_index} at score ${group[0]!.score}.`,
        });
      }
      usedLines.add(group[0]!.line_index);
      continue;
    }
    for (const image of uniqueImages) {
      conflictedImages.add(image);
      ambiguous.push({
        image,
        line_indexes: [group[0]!.line_index],
        reason: `Tied score ${group[0]!.score} with another image for line ${group[0]!.line_index}; not linking.`,
      });
    }
    usedLines.add(group[0]!.line_index);
  }

  for (const edge of edges) {
    if (conflictedImages.has(edge.image)) continue;
    if (usedImages.has(edge.image) || usedLines.has(edge.line_index)) continue;

    // Per-image multi-line tie at this score (without a unique check number): leave unmatched.
    const sameScoreLines = edges.filter(
      (e) => e.image === edge.image && e.score === edge.score && e.line_index !== edge.line_index && !usedLines.has(e.line_index),
    );
    if (sameScoreLines.length && edge.score < 100) {
      ambiguous.push({
        image: edge.image,
        line_indexes: [edge.line_index, ...sameScoreLines.map((e) => e.line_index)],
        reason: `Tied score ${edge.score}; not linking without a unique check number.`,
      });
      conflictedImages.add(edge.image);
      continue;
    }

    usedImages.add(edge.image);
    usedLines.add(edge.line_index);
    linkByImage.set(edge.image, {
      image: edge.image,
      line_index: edge.line_index,
      kind: edge.kind,
      score: edge.score,
      reason: edge.reason,
    });
  }

  const links: CheckLineLink[] = checks.map((check) => {
    const linked = linkByImage.get(check.source_image);
    if (linked) return linked;
    if (conflictedImages.has(check.source_image)) {
      const amb = ambiguous.find((a) => a.image === check.source_image);
      return {
        image: check.source_image,
        line_index: null,
        kind: "unmatched",
        score: amb ? edges.find((e) => e.image === check.source_image)?.score ?? 0 : 0,
        reason: "ambiguous match",
      };
    }
    const best = edges.find((e) => e.image === check.source_image);
    if (best && usedLines.has(best.line_index)) {
      return {
        image: check.source_image,
        line_index: null,
        kind: "unmatched",
        score: best.score,
        reason: "best line already taken",
      };
    }
    return {
      image: check.source_image,
      line_index: null,
      kind: "unmatched",
      score: 0,
      reason: "no matching statement line",
    };
  });

  const unmatched_images = links.filter((l) => l.line_index == null).map((l) => l.image);
  const matchedLines = new Set(links.map((l) => l.line_index).filter((i): i is number => i != null));
  const unmatched_lines = lines.filter((l) => l.check_number && !matchedLines.has(l.index)).map((l) => l.index);

  return { links, unmatched_lines, unmatched_images, ambiguous };
}

/** beginning + credits − debits ≡ ending (within half a cent), plus running-balance flags. */
export function reconcileBalances(
  header: Pick<StatementHeader, "beginning_balance" | "ending_balance">,
  lines: readonly Pick<StatementLine, "amount" | "side" | "balance" | "signed_amount_cents" | "index">[],
  running?: Pick<StatementParse, "running_balance_checked" | "running_balance_violations">,
): ReconcileResult {
  const creditCents = lines.filter((l) => l.side === "credit").reduce((s, l) => s + toCents(l.amount), 0);
  const debitCents = lines.filter((l) => l.side === "debit").reduce((s, l) => s + toCents(l.amount), 0);
  const credits = fromCents(creditCents);
  const debits = fromCents(debitCents);
  const beginning = header.beginning_balance;
  const ending = header.ending_balance;
  const running_balance_violations = running?.running_balance_violations ?? [];
  const running_balance_ok = !(running?.running_balance_checked) || running_balance_violations.length === 0;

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
      running_balance_ok,
      running_balance_violations,
    };
  }
  const computedCents = toCents(beginning) + creditCents - debitCents;
  const computed = fromCents(computedCents);
  const variance = fromCents(computedCents - toCents(ending));
  const totalsOk = Math.abs(variance) < 0.005;
  const ok = totalsOk && running_balance_ok;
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
      : !totalsOk
        ? `Balances do not reconcile: computed ${computed.toFixed(2)} vs stated ending ${ending.toFixed(2)} (variance ${variance.toFixed(2)}).`
        : `Totals match ending balance, but ${running_balance_violations.length} running-balance break(s) were flagged.`,
    running_balance_ok,
    running_balance_violations,
  };
}

/** Compact chat summary — full lines stay behind statement_id + get_statement_lines. */
export function statementSummaryForChat(input: {
  statement_id: string;
  sha256: string;
  parse: StatementParse;
  links?: LinkResult;
  reconcile: ReconcileResult;
  checks_run?: number;
  images_count?: number;
  skipped_images?: number;
}): Record<string, unknown> {
  const { statement_id, sha256, parse, links, reconcile, checks_run, images_count, skipped_images } = input;
  return {
    statement_id,
    sha256,
    header: parse.header,
    line_count: parse.lines.length,
    warnings: parse.warnings,
    running_balance_checked: parse.running_balance_checked,
    running_balance_violations: parse.running_balance_violations,
    checks_run: checks_run ?? null,
    images_count: images_count ?? null,
    skipped_images: skipped_images ?? 0,
    links: links
      ? {
          matched: links.links.filter((l) => l.line_index != null).length,
          unmatched_check_lines: links.unmatched_lines,
          unmatched_images: links.unmatched_images,
          ambiguous: links.ambiguous,
        }
      : null,
    reconcile,
  };
}

export function pageStatementLines(
  lines: readonly StatementLine[],
  links: LinkResult | null | undefined,
  offset: number,
  limit: number,
): { offset: number; limit: number; total: number; lines: Array<StatementLine & { link?: CheckLineLink | null }> } {
  const start = Math.max(0, Math.floor(offset));
  const take = Math.min(200, Math.max(1, Math.floor(limit)));
  const slice = lines.slice(start, start + take);
  const byLine = new Map<number, CheckLineLink>();
  if (links) {
    for (const link of links.links) {
      if (link.line_index != null) byLine.set(link.line_index, link);
    }
  }
  return {
    offset: start,
    limit: take,
    total: lines.length,
    lines: slice.map((line) => ({ ...line, link: byLine.get(line.index) ?? null })),
  };
}

export function coerceExtractedCheck(raw: unknown, source_image: string): ExtractedCheckForLink {
  const src = isRecord(raw) ? raw : {};
  const fields = isRecord(src.fields) ? src.fields : src;
  const num = (value: unknown): number | null => {
    if (typeof value === "number" && Number.isFinite(value)) return fromCents(toCents(value));
    if (typeof value === "string" && value.trim()) {
      const n = Number(value.replace(/[$,\s]/gu, ""));
      return Number.isFinite(n) ? fromCents(toCents(n)) : null;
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
