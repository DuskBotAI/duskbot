import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCheckFields } from "../../shared/check-extract.ts";
import { appendCheckLedgerCsv, readCheckLedgerEntries, readCheckNumbersFromCsv } from "./ledger.ts";

describe("check ledger CSV", () => {
  it("creates a headered CSV and appends masked rows atomically", async () => {
    const dir = mkdtempSync(join(tmpdir(), "check-ledger-"));
    const path = join(dir, "ledger.csv");
    const fields = parseCheckFields({
      payee: "=Acme",
      amount_numeric: 12.34,
      amount_written: "Twelve and 34/100",
      date: "2026-04-01",
      check_number: "1001",
      routing_number: "021000021",
      account_number: "9988776655",
    });
    const first = await appendCheckLedgerCsv(path, fields, { source_image: "checks/sample.png" });
    expect(first.created).toBe(true);
    const second = await appendCheckLedgerCsv(path, { ...fields, check_number: "1002" }, { source_image: "checks/sample-2.png" });
    expect(second.created).toBe(false);
    const text = readFileSync(path, "utf8");
    expect(text.split("\n")[0]).toContain("account_number_masked");
    expect(text).toContain("••••6655");
    expect(text).not.toContain("9988776655");
    expect(text).toContain("'=Acme");
    expect(text).toContain("checks/sample.png");
    const numbers = await readCheckNumbersFromCsv(path);
    expect(numbers.has("1001")).toBe(true);
    expect(numbers.has("1002")).toBe(true);
    const entries = await readCheckLedgerEntries(path);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      check_number: "1001",
      routing_number: "021000021",
      account_last4: "6655",
      amount_cents: 1234,
    });
  });
});
