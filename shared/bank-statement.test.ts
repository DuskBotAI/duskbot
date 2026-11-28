import { describe, expect, it } from "vitest";
import {
  linkChecksToLines,
  parseStatementText,
  reconcileBalances,
  pageStatementLines,
} from "./bank-statement.ts";
import {
  sampleBalanceColumnStatementText,
  sampleBrokenRunningBalanceText,
  sampleReconciledStatementText,
} from "../server/bank-statement/fixture-pdf.ts";

describe("parseStatementText", () => {
  it("reads header, check numbers, sides, and masks account digits in source text", () => {
    const parsed = parseStatementText(sampleReconciledStatementText());
    expect(parsed.header.beginning_balance).toBe(1000);
    expect(parsed.header.ending_balance).toBe(1422.55);
    expect(parsed.header.account_number_masked).toBe("****6789");
    expect(parsed.lines).toHaveLength(4);
    expect(parsed.lines[0]).toMatchObject({ check_number: "1042", amount: 47, side: "debit", date: "2026-03-05" });
    expect(parsed.lines[1]).toMatchObject({ side: "credit", amount: 500 });
    expect(parsed.lines[2]).toMatchObject({ amount: 10.45, side: "debit" });
    expect(parsed.lines[3]).toMatchObject({ check_number: "1043", amount: 20 });
    expect(parsed.source_text_masked).not.toMatch(/123456789/);
    expect(parsed.warnings).not.toContain("layout_fallback_regex");
  });

  it("parses dual withdrawal/deposit columns", () => {
    const text = [
      "Beginning Balance: 100.00",
      "Ending Balance: 150.00",
      "Date       Description                         Withdrawals    Deposits",
      "01/02/2026 Payroll                              0.00          75.00",
      "01/03/2026 Store purchase                      25.00           0.00",
    ].join("\n");
    const parsed = parseStatementText(text);
    expect(parsed.lines).toEqual([
      expect.objectContaining({ side: "credit", amount: 75 }),
      expect.objectContaining({ side: "debit", amount: 25 }),
    ]);
  });

  it("uses a Balance column for running-balance sign and flags breaks", () => {
    const ok = parseStatementText(sampleBalanceColumnStatementText());
    expect(ok.running_balance_checked).toBe(true);
    expect(ok.running_balance_violations).toEqual([]);
    expect(ok.lines[0]).toMatchObject({ side: "credit", amount: 100, balance: 300 });
    expect(ok.lines[1]).toMatchObject({ side: "debit", amount: 50, check_number: "2001", balance: 250 });
    expect(ok.lines[0]!.signed_amount_cents).toBe(10_000);
    expect(ok.lines[1]!.signed_amount_cents).toBe(-5_000);

    const broken = parseStatementText(sampleBrokenRunningBalanceText());
    expect(broken.running_balance_violations.length).toBeGreaterThan(0);
    expect(broken.warnings.some((w) => /Running balance break/u.test(w))).toBe(true);
  });

  it("falls back to regex with an explicit warning when no header layout is found", () => {
    const text = [
      "Beginning Balance: 10.00",
      "Ending Balance: 5.00",
      "01/02/2026 Mystery fee 5.00",
    ].join("\n");
    const parsed = parseStatementText(text);
    expect(parsed.warnings).toContain("layout_fallback_regex");
    expect(parsed.lines[0]).toMatchObject({ amount: 5, side: "debit" });
  });
});

describe("reconcileBalances", () => {
  it("accepts a balancing statement and reports variance when off", () => {
    const parsed = parseStatementText(sampleReconciledStatementText());
    const ok = reconcileBalances(parsed.header, parsed.lines, parsed);
    expect(ok.ok).toBe(true);
    expect(ok.variance).toBe(0);
    expect(ok.computed_ending).toBe(1422.55);
    expect(ok.running_balance_ok).toBe(true);

    const bad = reconcileBalances({ beginning_balance: 1000, ending_balance: 1400 }, parsed.lines, parsed);
    expect(bad.ok).toBe(false);
    expect(bad.variance).not.toBe(0);
  });

  it("fails reconcile when running-balance breaks exist even if totals might look fine", () => {
    const broken = parseStatementText(sampleBrokenRunningBalanceText());
    const result = reconcileBalances(broken.header, broken.lines, broken);
    expect(result.running_balance_ok).toBe(false);
    expect(result.ok).toBe(false);
  });
});

describe("linkChecksToLines", () => {
  it("links by check number and flags ambiguous amount-only ties", () => {
    const parsed = parseStatementText(sampleReconciledStatementText());
    const linked = linkChecksToLines(
      [
        { source_image: "a.png", check_number: "1042", amount_numeric: 47, date: "2026-03-05" },
        { source_image: "b.png", check_number: "1043", amount_numeric: 20, date: "2026-03-18" },
      ],
      parsed.lines,
    );
    expect(linked.links.map((l) => [l.image, l.line_index, l.kind])).toEqual([
      ["a.png", 0, "check_number"],
      ["b.png", 3, "check_number"],
    ]);
    expect(linked.unmatched_lines).toEqual([]);

    const ambiguous = linkChecksToLines(
      [
        { source_image: "x.png", check_number: null, amount_numeric: 10, date: null },
        { source_image: "y.png", check_number: null, amount_numeric: 10, date: null },
      ],
      [
        { index: 0, date: "2026-01-01", description: "A", amount: 10, signed_amount_cents: -1000, side: "debit", check_number: null, balance: null },
        { index: 1, date: "2026-01-02", description: "B", amount: 10, signed_amount_cents: -1000, side: "debit", check_number: null, balance: null },
      ],
    );
    expect(ambiguous.links.every((l) => l.line_index == null)).toBe(true);
    expect(ambiguous.ambiguous.length).toBeGreaterThan(0);
  });

  it("assigns globally by best score, not check-array order", () => {
    const lines = [
      { index: 0, date: "2026-01-01", description: "A", amount: 50, signed_amount_cents: -5000, side: "debit" as const, check_number: "9", balance: null },
      { index: 1, date: "2026-01-02", description: "B", amount: 50, signed_amount_cents: -5000, side: "debit" as const, check_number: null, balance: null },
    ];
    // Weak amount-only image listed first; strong check# image listed second — second must win line 0.
    const linked = linkChecksToLines(
      [
        { source_image: "weak.png", check_number: null, amount_numeric: 50, date: null },
        { source_image: "strong.png", check_number: "9", amount_numeric: 50, date: "2026-01-01" },
      ],
      lines,
    );
    expect(linked.links.find((l) => l.image === "strong.png")).toMatchObject({ line_index: 0, kind: "check_number" });
    expect(linked.links.find((l) => l.image === "weak.png")?.line_index).not.toBe(0);
  });
});

describe("pageStatementLines", () => {
  it("pages lines with link annotations", () => {
    const parsed = parseStatementText(sampleReconciledStatementText());
    const links = linkChecksToLines(
      [{ source_image: "a.png", check_number: "1042", amount_numeric: 47, date: "2026-03-05" }],
      parsed.lines,
    );
    const page = pageStatementLines(parsed.lines, links, 0, 2);
    expect(page.total).toBe(4);
    expect(page.lines).toHaveLength(2);
    expect(page.lines[0]!.link?.image).toBe("a.png");
  });
});
