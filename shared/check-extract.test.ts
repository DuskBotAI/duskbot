import { describe, expect, it } from "vitest";
import {
  abaRoutingChecksumOk,
  applyCheckEdits,
  checkLedgerCsvHeader,
  checkLedgerCsvLine,
  checkLedgerRow,
  maskAccountNumber,
  maskAccountNumbersInText,
  parseCheckFields,
  parseWrittenAmount,
  validateCheck,
} from "./check-extract.ts";

describe("parseWrittenAmount", () => {
  it("reads common US check legal amounts", () => {
    expect(parseWrittenAmount("One hundred twenty-three and 45/100")).toBe(123.45);
    expect(parseWrittenAmount("Forty-seven and 00/100 dollars")).toBe(47);
    expect(parseWrittenAmount("One thousand two hundred and 5/100")).toBe(1200.05);
    expect(parseWrittenAmount("Ninety nine dollars and ninety nine cents")).toBe(99.99);
  });

  it("returns null rather than guessing gibberish", () => {
    expect(parseWrittenAmount("asdf qwer")).toBeNull();
    expect(parseWrittenAmount("")).toBeNull();
  });
});

describe("abaRoutingChecksumOk", () => {
  it("accepts known-good routing numbers and rejects bad checksums", () => {
    expect(abaRoutingChecksumOk("021000021")).toBe(true); // JPMorgan Chase
    expect(abaRoutingChecksumOk("026009593")).toBe(true); // Bank of America
    expect(abaRoutingChecksumOk("021000022")).toBe(false);
    expect(abaRoutingChecksumOk("123")).toBe(false);
    expect(abaRoutingChecksumOk("000000000")).toBe(false);
  });
});

describe("maskAccountNumber", () => {
  it("keeps only the last four digits", () => {
    expect(maskAccountNumber("123456789")).toBe("••••6789");
    expect(maskAccountNumber("12")).toBe("••••");
    expect(maskAccountNumber(null)).toBeNull();
  });

  it("masks account numbers in free text without inventing values", () => {
    expect(maskAccountNumbersInText("account number 123456789")).toContain("••••6789");
    expect(maskAccountNumbersInText("acct: 9876543210")).toContain("••••3210");
  });
});

describe("validateCheck", () => {
  const base = parseCheckFields({
    payee: "Acme Supplies",
    amount_numeric: 123.45,
    amount_written: "One hundred twenty-three and 45/100",
    date: "2026-03-15",
    memo: "Invoice 9",
    check_number: "1042",
    payer_bank: "Example Bank",
    routing_number: "021000021",
    account_number: "123456789",
  });

  it("passes a consistent synthetic check", () => {
    const result = validateCheck(base, { payee: 0.9, amount_numeric: 0.9 }, { today: "2026-03-20" });
    expect(result.ok).toBe(true);
    expect(result.flags).toEqual([]);
    expect(result.safe.account_number_masked).toBe("••••6789");
    expect(result.safe.account_number).toBe("••••6789");
  });

  it("flags amount mismatch without correcting either side", () => {
    const result = validateCheck({ ...base, amount_numeric: 50 }, {}, { today: "2026-03-20" });
    expect(result.ok).toBe(false);
    expect(result.flags.some((flag) => flag.code === "amount_mismatch")).toBe(true);
    expect(result.written_as_number).toBe(123.45);
  });

  it("flags ABA checksum failure and duplicate check numbers", () => {
    const badRouting = validateCheck({ ...base, routing_number: "021000022" }, {}, { today: "2026-03-20" });
    expect(badRouting.flags.some((flag) => flag.code === "routing_checksum_failed")).toBe(true);
    const dup = validateCheck(base, {}, { today: "2026-03-20", existingCheckNumbers: ["1042"] });
    expect(dup.flags.some((flag) => flag.code === "duplicate_check_number")).toBe(true);
  });

  it("flags impossible dates and low confidence", () => {
    expect(validateCheck({ ...base, date: "2026-02-30" }, {}, { today: "2026-03-20" }).flags.some((f) => f.code === "date_invalid")).toBe(true);
    expect(validateCheck(base, { payee: 0.2 }, { today: "2026-03-20" }).flags.some((f) => f.code === "low_confidence")).toBe(true);
  });
});

describe("ledger export", () => {
  it("writes consistent columns with masked account and source image", () => {
    const fields = parseCheckFields({
      payee: "Acme",
      amount_numeric: 10,
      amount_written: "Ten and 00/100",
      date: "2026-01-02",
      check_number: "1",
      routing_number: "021000021",
      account_number: "999988887777",
    });
    const row = checkLedgerRow(fields, { source_image: "checks/sample-1.png", confidence: { payee: 0.8 } });
    expect(checkLedgerCsvHeader().startsWith("date,check_number,payee")).toBe(true);
    expect(row.account_number_masked).toBe("••••7777");
    expect(row.source_image).toBe("checks/sample-1.png");
    expect(checkLedgerCsvLine(row)).toContain("Acme");
    expect(checkLedgerCsvLine(row)).not.toContain("999988887777");
  });
});

describe("applyCheckEdits", () => {
  it("applies only provided edits", () => {
    const fields = parseCheckFields({ payee: "A", amount_numeric: 1, date: "2026-01-01" });
    expect(applyCheckEdits(fields, { payee: "B" }).payee).toBe("B");
    expect(applyCheckEdits(fields, { payee: "B" }).amount_numeric).toBe(1);
  });
});
