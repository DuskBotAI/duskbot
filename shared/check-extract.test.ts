import { describe, expect, it } from "vitest";
import {
  abaRoutingChecksumOk,
  applyCheckEdits,
  checkLedgerCsvHeader,
  checkLedgerCsvLine,
  checkLedgerRow,
  maskAccountNumber,
  maskAccountNumbersInText,
  neutralizeCsvFormula,
  parseCheckFields,
  parseCheckLedgerCsv,
  parseWrittenAmount,
  parseWrittenAmountCents,
  toCents,
  validateCheck,
} from "./check-extract.ts";

/** ≥60 golden US check legal-amount phrases → integer cents. */
const WRITTEN_AMOUNT_GOLDENS: Array<[string, number]> = [
  ["One and 00/100", 100],
  ["One dollar and 00/100", 100],
  ["Two and 50/100", 250],
  ["Five and 05/100", 505],
  ["Ten and 10/100", 1010],
  ["Fifteen and 25/100 dollars", 1525],
  ["Twenty and 00/100", 2000],
  ["Twenty-one and 21/100", 2121],
  ["Twenty five and 00/100", 2500],
  ["Thirty and 30/100", 3030],
  ["Forty and 00/100", 4000],
  ["Forty-seven and 00/100 dollars", 4700],
  ["Fifty and 50/100", 5050],
  ["Sixty and 00/100", 6000],
  ["Seventy and 75/100", 7075],
  ["Eighty and 00/100", 8000],
  ["Ninety and 99/100", 9099],
  ["Ninety nine dollars and ninety nine cents", 9999],
  ["One hundred and 00/100", 10000],
  ["One hundred twenty-three and 45/100", 12345],
  ["One hundred and twenty three and 45/100", 12345],
  ["Two hundred and 00/100", 20000],
  ["Two hundred fifty and 50/100", 25050],
  ["Three hundred and 01/100", 30001],
  ["Four hundred and 00/100", 40000],
  ["Five hundred and 00/100 dollars", 50000],
  ["Six hundred sixty-six and 66/100", 66666],
  ["Seven hundred and 00/100", 70000],
  ["Eight hundred and 08/100", 80008],
  ["Nine hundred ninety-nine and 99/100", 99999],
  ["One thousand and 00/100", 100000],
  ["One thousand two hundred and 5/100", 120005],
  ["One thousand two hundred thirty-four and 56/100", 123456],
  ["Two thousand and 00/100", 200000],
  ["Two thousand five hundred and 00/100", 250000],
  ["Three thousand and 33/100", 300033],
  ["Four thousand five hundred sixty-seven and 89/100", 456789],
  ["Five thousand and 00/100 dollars", 500000],
  ["Seven thousand seven hundred seventy-seven and 77/100", 777777],
  ["Nine thousand nine hundred ninety-nine and 00/100", 999900],
  ["Ten thousand and 00/100", 1_000_000],
  ["Ten thousand one and 01/100", 1_000_101],
  ["Twelve thousand three hundred forty-five and 67/100", 1_234_567],
  ["Twenty thousand and 00/100", 2_000_000],
  ["Twenty-five thousand and 25/100", 2_500_025],
  ["Fifty thousand and 00/100", 5_000_000],
  ["Seventy-five thousand and 00/100", 7_500_000],
  ["Ninety-nine thousand nine hundred ninety-nine and 99/100", 9_999_999],
  ["One hundred thousand and 00/100", 10_000_000],
  ["One hundred twenty-three thousand four hundred fifty-six and 78/100", 12_345_678],
  ["Two hundred fifty thousand and 00/100", 25_000_000],
  ["Five hundred thousand and 00/100", 50_000_000],
  ["Seven hundred fifty thousand and 50/100", 75_000_050],
  ["Nine hundred ninety-nine thousand and 00/100", 99_900_000],
  ["One million and 00/100", 100_000_000],
  ["One million two hundred thirty-four thousand five hundred sixty-seven and 89/100", 123_456_789],
  ["Eleven and 11/100", 1111],
  ["Thirteen and 00/100", 1300],
  ["Seventeen dollars and 17/100", 1717],
  ["Nineteen and 19/100 only", 1919],
  ["Thirty-two and 32/100", 3232],
  ["Forty-four and 44/100", 4444],
  ["Fifty-five dollars and fifty-five cents", 5555],
  ["Sixty-eight and 00/100", 6800],
  ["Eighty-eight and 88/100", 8888],
];

describe("parseWrittenAmount", () => {
  it(`reads ${WRITTEN_AMOUNT_GOLDENS.length} golden US check legal amounts as integer cents`, () => {
    expect(WRITTEN_AMOUNT_GOLDENS.length).toBeGreaterThanOrEqual(60);
    for (const [phrase, cents] of WRITTEN_AMOUNT_GOLDENS) {
      expect(parseWrittenAmountCents(phrase), phrase).toBe(cents);
      expect(parseWrittenAmount(phrase), phrase).toBe(cents / 100);
    }
  });

  it("returns null rather than guessing gibberish", () => {
    expect(parseWrittenAmount("asdf qwer")).toBeNull();
    expect(parseWrittenAmount("")).toBeNull();
  });
});

describe("abaRoutingChecksumOk", () => {
  it("accepts known-good routing numbers and rejects bad checksums", () => {
    expect(abaRoutingChecksumOk("021000021")).toBe(true);
    expect(abaRoutingChecksumOk("026009593")).toBe(true);
    expect(abaRoutingChecksumOk("021000022")).toBe(false);
    expect(abaRoutingChecksumOk("123")).toBe(false);
    expect(abaRoutingChecksumOk("000000000")).toBe(false);
  });
});

describe("maskAccountNumber", () => {
  it("keeps only the last four digits and is idempotent", () => {
    expect(maskAccountNumber("123456789")).toBe("••••6789");
    expect(maskAccountNumber("••••6789")).toBe("••••6789");
    expect(maskAccountNumber("****6789")).toBe("••••6789");
    expect(maskAccountNumber("12")).toBe("••••");
    expect(maskAccountNumber(null)).toBeNull();
  });

  it("never accepts a masked value as a real account on parse", () => {
    expect(parseCheckFields({ account_number: "••••6789" }).account_number).toBeNull();
    expect(applyCheckEdits(parseCheckFields({ account_number: "123456789" }), { account_number: "••••6789" }).account_number).toBe("123456789");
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

  it("passes a consistent synthetic check with integer cents", () => {
    const result = validateCheck(base, { payee: 0.9, amount_numeric: 0.9 }, { today: "2026-03-20" });
    expect(result.ok).toBe(true);
    expect(result.flags).toEqual([]);
    expect(result.written_as_cents).toBe(12345);
    expect(toCents(result.safe.amount_numeric)).toBe(12345);
    expect(result.safe.account_number_masked).toBe("••••6789");
  });

  it("flags amount mismatch without correcting either side", () => {
    const result = validateCheck({ ...base, amount_numeric: 50 }, {}, { today: "2026-03-20" });
    expect(result.ok).toBe(false);
    expect(result.flags.some((flag) => flag.code === "amount_mismatch")).toBe(true);
    expect(result.written_as_cents).toBe(12345);
  });

  it("scopes duplicate check numbers to routing + account last4", () => {
    const same = validateCheck(base, {}, {
      today: "2026-03-20",
      existingEntries: [{
        check_number: "1042",
        routing_number: "021000021",
        account_last4: "6789",
        payee: "Other",
        amount_cents: 1,
        date: "2026-01-01",
      }],
    });
    expect(same.flags.some((flag) => flag.code === "duplicate_check_number")).toBe(true);

    const otherAccount = validateCheck(base, {}, {
      today: "2026-03-20",
      existingEntries: [{
        check_number: "1042",
        routing_number: "026009593",
        account_last4: "0001",
        payee: "Other",
        amount_cents: 1,
        date: "2026-01-01",
      }],
    });
    expect(otherAccount.flags.some((flag) => flag.code === "duplicate_check_number")).toBe(false);
  });

  it("warns on payee + amount + date duplicates", () => {
    const result = validateCheck(base, {}, {
      today: "2026-03-20",
      existingEntries: [{
        check_number: "9999",
        routing_number: "021000021",
        account_last4: "6789",
        payee: "Acme Supplies",
        amount_cents: 12345,
        date: "2026-03-15",
      }],
    });
    expect(result.flags.some((flag) => flag.code === "duplicate_payee_amount_date")).toBe(true);
    expect(result.ok).toBe(true);
  });

  it("flags ABA checksum failure and impossible dates", () => {
    const badRouting = validateCheck({ ...base, routing_number: "021000022" }, {}, { today: "2026-03-20" });
    expect(badRouting.flags.some((flag) => flag.code === "routing_checksum_failed")).toBe(true);
    expect(validateCheck({ ...base, date: "2026-02-30" }, {}, { today: "2026-03-20" }).flags.some((f) => f.code === "date_invalid")).toBe(true);
    expect(validateCheck(base, { payee: 0.2 }, { today: "2026-03-20" }).flags.some((f) => f.code === "low_confidence")).toBe(true);
  });

  it("flags independent reader disagreement", () => {
    const result = validateCheck(base, {}, {
      today: "2026-03-20",
      secondReader: { payee: "Different Payee", amount_numeric: 50 },
    });
    expect(result.flags.some((flag) => flag.code === "reader_disagreement")).toBe(true);
  });
});

describe("ledger export", () => {
  it("writes consistent columns with masked account, formula neutralization, and source image", () => {
    const fields = parseCheckFields({
      payee: "=Acme",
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
    expect(neutralizeCsvFormula("=CMD")).toBe("'=CMD");
    expect(checkLedgerCsvLine(row)).toContain("'=Acme");
    expect(checkLedgerCsvLine(row)).not.toContain("999988887777");
  });

  it("parses CSV ledgers into scoped entries", () => {
    const csv = `${checkLedgerCsvHeader()}\n2026-01-02,1001,Acme,10.00,Ten and 00/100,,Bank,021000021,••••7777,,,0.8,\n`;
    const rows = parseCheckLedgerCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      check_number: "1001",
      routing_number: "021000021",
      account_last4: "7777",
      amount_cents: 1000,
      payee: "Acme",
      date: "2026-01-02",
    });
  });
});

describe("applyCheckEdits", () => {
  it("applies only provided edits", () => {
    const fields = parseCheckFields({ payee: "A", amount_numeric: 1, date: "2026-01-01" });
    expect(applyCheckEdits(fields, { payee: "B" }).payee).toBe("B");
    expect(applyCheckEdits(fields, { payee: "B" }).amount_numeric).toBe(1);
  });
});
