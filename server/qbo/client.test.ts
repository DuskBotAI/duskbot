import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { describe, expect, it } from "vitest";

import { createQboClient } from "./client.ts";

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

/** Loopback Intuit stub: sandbox-shaped paths, never real books. */
async function mockIntuit() {
  const state = {
    purchases: [] as Array<Record<string, unknown>>,
    deposits: [] as Array<Record<string, unknown>>,
    vendors: [{ Id: "56", DisplayName: "Acme Supplies" }],
    customers: [{ Id: "9", DisplayName: "Pat Client" }],
    accounts: [
      { Id: "35", Name: "Checking", AccountType: "Bank", AccountSubType: "Checking" },
      { Id: "7", Name: "Office Supplies", AccountType: "Expense", AccountSubType: "OfficeGeneralAdministrativeExpenses" },
      { Id: "4", Name: "Services", AccountType: "Income", AccountSubType: "ServiceFeeIncome" },
    ],
    nextId: 100,
  };

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const auth = req.headers.authorization ?? "";
    if (auth !== "Bearer test-token") {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ Fault: { Error: [{ Message: "Unauthorized" }] } }));
      return;
    }
    const path = url.pathname;

    if (path.endsWith("/companyinfo/12345") && req.method === "GET") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ CompanyInfo: { CompanyName: "Sandbox Co" } }));
      return;
    }

    if (path.includes("/query") && req.method === "GET") {
      const sql = url.searchParams.get("query") ?? "";
      let QueryResponse: Record<string, unknown> = {};
      if (/from Vendor/iu.test(sql)) QueryResponse = { Vendor: state.vendors };
      else if (/from Customer/iu.test(sql)) QueryResponse = { Customer: state.customers };
      else if (/from Account/iu.test(sql)) QueryResponse = { Account: state.accounts };
      else if (/from Purchase/iu.test(sql)) QueryResponse = { Purchase: state.purchases };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ QueryResponse }));
      return;
    }

    if (path.endsWith("/vendor") && req.method === "POST") {
      const body = JSON.parse(await readBody(req)) as { DisplayName?: string };
      if (typeof body.DisplayName !== "string") {
        res.writeHead(400);
        res.end();
        return;
      }
      const Id = String(++state.nextId);
      const Vendor = { Id, DisplayName: body.DisplayName };
      state.vendors.push(Vendor);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ Vendor }));
      return;
    }

    if (path.endsWith("/purchase") && req.method === "POST") {
      const body = JSON.parse(await readBody(req)) as Record<string, unknown>;
      const Id = String(++state.nextId);
      const Purchase = {
        Id,
        DocNumber: body.DocNumber,
        TxnDate: body.TxnDate,
        TotalAmt: (body.Line as Array<{ Amount: number }>)?.[0]?.Amount,
        PaymentType: body.PaymentType,
      };
      state.purchases.push(Purchase);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ Purchase }));
      return;
    }

    if (path.endsWith("/deposit") && req.method === "POST") {
      const body = JSON.parse(await readBody(req)) as Record<string, unknown>;
      const Id = String(++state.nextId);
      const Deposit = { Id, TxnDate: body.TxnDate, TotalAmt: (body.Line as Array<{ Amount: number }>)?.[0]?.Amount };
      state.deposits.push(Deposit);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ Deposit }));
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found", path }));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  return {
    state,
    base: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    },
  };
}

describe("QBO client against mocked Intuit API", () => {
  it("lists entities, posts a check Purchase, and guards duplicates", async () => {
    const mock = await mockIntuit();
    try {
      const client = createQboClient({
        realmId: "12345",
        accessToken: "test-token",
        apiBase: mock.base,
      });
      expect(await client.companyLabel()).toBe("Sandbox Co");
      expect((await client.listVendors())[0]?.name).toBe("Acme Supplies");
      expect((await client.listAccounts()).some((a) => a.role === "bank")).toBe(true);

      const posted = await client.postLine({
        line: {
          kind: "purchase_check",
          date: "2024-06-01",
          amount: 42.5,
          payee: "Acme Supplies",
          check_number: "1042",
          memo: "toner",
        },
        entityId: "56",
        bankAccountId: "35",
        categoryAccountId: "7",
      });
      expect(posted.id).toMatch(/^\d+$/u);
      expect(posted.kind).toBe("purchase_check");

      const keys = await client.existingPurchaseKeys();
      expect(keys.get("1042|4250|2024-06-01")).toBe(posted.id);

      const deposit = await client.postLine({
        line: { kind: "deposit", date: "2024-06-02", amount: 10, payee: "Pat Client" },
        entityId: "9",
        bankAccountId: "35",
        categoryAccountId: "4",
      });
      expect(deposit.kind).toBe("deposit");

      const created = await client.createVendor("New Shop");
      expect(created.name).toBe("New Shop");
      expect(mock.state.vendors.some((v) => v.DisplayName === "New Shop")).toBe(true);
    } finally {
      await mock.close();
    }
  });

  it("refuses a bad bearer without posting", async () => {
    const mock = await mockIntuit();
    try {
      const client = createQboClient({
        realmId: "12345",
        accessToken: "wrong",
        apiBase: mock.base,
      });
      await expect(client.listVendors()).rejects.toMatchObject({ status: 401 });
      expect(mock.state.purchases).toHaveLength(0);
    } finally {
      await mock.close();
    }
  });
});
