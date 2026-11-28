import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { describe, expect, it } from "vitest";

import { buildQboPreview, postQboPreview } from "./pipeline.ts";
import { createMemoryPostingLedger } from "./posting-ledger.ts";
import { QboPrefsStore } from "./prefs.ts";
import { qboAccountingProvider } from "./provider.ts";
import { writeQboTxnIdToCsv } from "./writeback.ts";

async function mockApi() {
  const purchases: Array<Record<string, unknown>> = [];
  const vendors = [{ Id: "56", DisplayName: "Acme Supplies" }];
  const accounts = [
    { Id: "35", Name: "Checking", AccountType: "Bank", AccountSubType: "Checking" },
    { Id: "7", Name: "Office", AccountType: "Expense", AccountSubType: "OfficeGeneralAdministrativeExpenses" },
  ];
  let next = 200;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if ((req.headers.authorization ?? "") !== "Bearer t") {
      res.writeHead(401);
      res.end("{}");
      return;
    }
    const path = url.pathname;
    if (path.includes("/query")) {
      const sql = url.searchParams.get("query") ?? "";
      const QueryResponse =
        /Vendor/iu.test(sql) ? { Vendor: vendors }
        : /Customer/iu.test(sql) ? { Customer: [] }
        : /Account/iu.test(sql) ? { Account: accounts }
        : /Purchase/iu.test(sql) ? { Purchase: purchases }
        : {};
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ QueryResponse }));
      return;
    }
    if (path.endsWith("/purchase") && req.method === "POST") {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
      const Id = String(++next);
      purchases.push({
        Id,
        DocNumber: body.DocNumber,
        TxnDate: body.TxnDate,
        TotalAmt: (body.Line as Array<{ Amount: number }>)[0]?.Amount,
        PaymentType: "Check",
      });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ Purchase: { Id, DocNumber: body.DocNumber } }));
      return;
    }
    if (path.endsWith("/vendor") && req.method === "POST") {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { DisplayName?: string };
      const Id = String(++next);
      vendors.push({ Id, DisplayName: body.DisplayName ?? "" });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ Vendor: { Id, DisplayName: body.DisplayName } }));
      return;
    }
    res.writeHead(404);
    res.end("{}");
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("no port");
  return {
    base: `http://127.0.0.1:${addr.port}`,
    purchases,
    async close() {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    },
  };
}

describe("QBO preview + post pipeline (AccountingProvider + idempotency ledger)", () => {
  it("builds a review-first preview and posts only after approval path", async () => {
    const mock = await mockApi();
    const dir = mkdtempSync(join(tmpdir(), "dusk-qbo-"));
    try {
      const provider = qboAccountingProvider({ realmId: "1", accessToken: "t", apiBase: mock.base });
      const prefs = new QboPrefsStore(dir);
      const ledger = createMemoryPostingLedger();
      expect(prefs.read().autoPost).toBe(false);

      const preview = await buildQboPreview(
        provider,
        prefs.read(),
        {
          lines: [
            {
              kind: "purchase_check",
              date: "2024-06-01",
              amount: 42.5,
              payee: "Acme Supply",
              check_number: "1042",
              confidence: 0.95,
              reconciled: true,
            },
          ],
        },
        { realmId: "1", ledger },
      );
      expect(preview.items[0]!.entity?.id).toBe("56");
      expect(preview.items[0]!.auto_post_eligible).toBe(true);
      expect(preview.attach_images).toBe(false);

      const auto = await postQboPreview(provider, prefs, preview, {
        realmId: "1",
        ledger,
        autoOnly: true,
      });
      expect(auto.posted).toHaveLength(0);

      const csv = join(dir, "ledger.csv");
      writeFileSync(csv, "date,check_number,payee,amount_numeric\n2024-06-01,1042,Acme Supply,42.5\n", "utf8");
      const result = await postQboPreview(provider, prefs, preview, {
        realmId: "1",
        ledger,
        ledgerPath: csv,
      });
      expect(result.posted[0]!.qbo_txn_id).toBeTruthy();
      expect(result.writebacks).toHaveLength(1);
      expect(readFileSync(csv, "utf8")).toContain(result.posted[0]!.qbo_txn_id);

      const again = await buildQboPreview(
        provider,
        prefs.read(),
        {
          lines: [
            {
              kind: "purchase_check",
              date: "2024-06-01",
              amount: 42.5,
              payee: "Acme Supply",
              check_number: "1042",
              confidence: 0.95,
              reconciled: true,
            },
          ],
        },
        { realmId: "1", ledger },
      );
      expect(again.items[0]!.duplicate.is_duplicate).toBe(true);

      const replay = await postQboPreview(provider, prefs, preview, { realmId: "1", ledger });
      expect(replay.posted[0]!.idempotent || replay.posted[0]!.skipped).toBeTruthy();
    } finally {
      await mock.close();
    }
  });

  it("creates a vendor only when create_missing_entities is confirmed — never on auto-post", async () => {
    const mock = await mockApi();
    const dir = mkdtempSync(join(tmpdir(), "dusk-qbo-c-"));
    try {
      const provider = qboAccountingProvider({ realmId: "1", accessToken: "t", apiBase: mock.base });
      const prefs = new QboPrefsStore(dir);
      prefs.write({ autoPost: true });
      const ledger = createMemoryPostingLedger();
      const preview = await buildQboPreview(
        provider,
        prefs.read(),
        {
          lines: [
            {
              kind: "purchase_check",
              date: "2024-07-01",
              amount: 5,
              payee: "Brand New Vendor",
              check_number: "9",
              confidence: 0.99,
              reconciled: true,
            },
          ],
          createMissingEntities: true,
        },
        { realmId: "1", ledger },
      );
      expect(preview.items[0]!.entity).toBeNull();
      // Force the auto-post path past the eligibility gate to assert the hard no-create rule.
      preview.items[0]!.auto_post_eligible = true;
      preview.items[0]!.blockers = [];
      const auto = await postQboPreview(provider, prefs, preview, { realmId: "1", ledger, autoOnly: true });
      expect(auto.posted[0]!.skipped).toMatch(/refuses to create/i);

      const result = await postQboPreview(provider, prefs, preview, { realmId: "1", ledger });
      expect(result.created_entities[0]?.name).toBe("Brand New Vendor");
      expect(result.posted[0]!.qbo_txn_id).toBeTruthy();
    } finally {
      await mock.close();
    }
  });

  it("writeback updates an existing CSV row", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-qbo-w-"));
    const path = join(dir, "rows.csv");
    writeFileSync(path, "date,check_number,payee,amount_numeric\n2024-01-01,1,Acme,10\n", "utf8");
    const out = await writeQboTxnIdToCsv(path, { check_number: "1", amount: 10, date: "2024-01-01" }, "txn-1");
    expect(out.updated).toBe(true);
    expect(readFileSync(path, "utf8")).toMatch(/txn-1/);
  });
});

describe("posting ledger memory", () => {
  it("putIfAbsent is idempotent", async () => {
    const ledger = createMemoryPostingLedger();
    const row = {
      key: "r|purchase_check|1|100|2024-01-01",
      realmId: "r",
      qboTxnId: "txn-a",
      kind: "purchase_check" as const,
      amount: 1,
      date: "2024-01-01",
      payee: "Acme",
      postedAt: 1,
    };
    expect((await ledger.putIfAbsent(row)).inserted).toBe(true);
    expect((await ledger.putIfAbsent({ ...row, qboTxnId: "txn-b" })).record.qboTxnId).toBe("txn-a");
  });
});
