import { describe, expect, it } from "vitest";
import {
  linkChecksToLines,
  parseStatementText,
  reconcileBalances,
} from "./bank-statement.ts";
import { sampleReconciledStatementText } from "../server/bank-statement/fixture-pdf.ts";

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
  });

  it("parses dual withdrawal/deposit columns", () => {
    const text = [
      "Beginning Balance: 100.00",
      "Ending Balance: 150.00",
      "01/02/2026 Payroll                              0.00          75.00",
      "01/03/2026 Store purchase                      25.00           0.00",
    ].join("\n");
    const parsed = parseStatementText(text);
    expect(parsed.lines).toEqual([
      expect.objectContaining({ side: "credit", amount: 75 }),
      expect.objectContaining({ side: "debit", amount: 25 }),
    ]);
  });
});

describe("reconcileBalances", () => {
  it("accepts a balancing statement and reports variance when off", () => {
    const parsed = parseStatementText(sampleReconciledStatementText());
    const ok = reconcileBalances(parsed.header, parsed.lines);
    expect(ok.ok).toBe(true);
    expect(ok.variance).toBe(0);
    expect(ok.computed_ending).toBe(1422.55);

    const bad = reconcileBalances({ beginning_balance: 1000, ending_balance: 1400 }, parsed.lines);
    expect(bad.ok).toBe(false);
    expect(bad.variance).not.toBe(0);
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
        { index: 0, date: "2026-01-01", description: "A", amount: 10, side: "debit", check_number: null },
        { index: 1, date: "2026-01-02", description: "B", amount: 10, side: "debit", check_number: null },
      ],
    );
    expect(ambiguous.links.every((l) => l.line_index == null || l.kind === "amount")).toBe(true);
  });
});
