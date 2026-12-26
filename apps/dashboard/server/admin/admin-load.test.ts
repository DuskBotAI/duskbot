// the admin's reads share one process with the customers' requests: a heavy one lets those through, and runs alone
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDashboardApp } from "../app.ts";
import { memorySink } from "../analytics/sink.ts";
import { moneyTotalsOf, subscriptionReport } from "../analytics/subscriptions.ts";
import type { SubscriptionsInput } from "../analytics/subscriptions.ts";
import { memoryMailer } from "../auth/mail.ts";
import type { StoredInvoice, StoredSubscription } from "../billing/store.ts";
import { createReadCache } from "./read-cache.ts";

const DAY = 86_400_000, ORIGIN = "http://127.0.0.1:7999";
const cleanup: Array<() => unknown> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.restoreAllMocks(); });

const cart = { interval: "month" as const, license: { kind: "none" as const }, desktop: { kind: "shared_s" as const, region: "us-west-2" } };
function money(count: number, now: number): { subscriptions: StoredSubscription[]; invoices: StoredInvoice[] } {
  const subscriptions: StoredSubscription[] = [], invoices: StoredInvoice[] = [];
  for (let i = 0; i < count; i++) {
    const at = now - (i % 330) * DAY, id = `sub_${i}`, accountId = `acct_${String(i).padStart(16, "0")}`;
    subscriptions.push({ id, accountId, providerSubscriptionId: `p_${i}`, checkoutId: `chk_${i}`, cart, totalCents: 2000, lines: [], status: i % 7 ? i % 11 ? "active" : "payment_problem" : "ended", licenseId: null, cloudId: null,
      currentPeriodStart: at, currentPeriodEnd: now + 9 * DAY, cancelAtPeriodEnd: i % 13 === 0, createdAt: at, updatedAt: at, version: 1, mode: "live" });
    for (let k = 0; k < 3; k++) invoices.push({ id: `inv_${i}_${k}`, accountId, providerPaymentId: `pay_${i}_${k}`, subscriptionId: id, checkoutId: `chk_${i}`, amountCents: 2000, currency: "USD", status: k === 2 && i % 11 === 0 ? "failed" : "paid", description: "", createdAt: at + k * DAY, mode: "live" });
  }
  return { subscriptions, invoices };
}

describe("admin reads beside customers' requests", () => {
  it("answers health while every heavy page is read at once on a production-sized store", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "dusk-admin-load-")); cleanup.push(() => rmSync(dataDir, { recursive: true, force: true }));
    const now = Date.now(), mailer = memoryMailer(), sink = memorySink();
    const app = createDashboardApp({ dataDir, publicUrl: ORIGIN, mailer, staticDir: null, analytics: { sink }, admin: { emails: ["owner@example.test"], env: {} } }); cleanup.push(() => app.close());
    const server = createServer(app.handle); await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    cleanup.push(() => new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }));
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const post = (path: string, body: unknown) => fetch(`${url}${path}`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(body) });
    const { attempt } = await (await post("/v1/auth/start", { email: "owner@example.test" })).json() as { attempt: string };
    const code = mailer.outbox.findLast(mail => /\b\d{8}\b/.test(mail.text))!.text.match(/\b\d{8}\b/)![0];
    const cookie = (await post("/v1/auth/verify", { attempt, code })).headers.get("set-cookie")!.split(";")[0]!;
    const directory = app.auth.directory() as unknown as { accounts: unknown[]; sessions: Array<Record<string, unknown>> }, session = directory.sessions[0]!, state = app.billing.store.state;
    const { subscriptions, invoices } = money(2_000, now);
    for (const [i, sub] of subscriptions.entries()) {
      directory.accounts.push({ id: sub.accountId, email: `person${i}@people.dev`, name: null, createdAt: sub.createdAt } as never);
      for (let n = 0; n < 4; n++) directory.sessions.push({ ...session, id: `s_${i}_${n}`, tokenHash: `h_${i}_${n}`, accountId: sub.accountId, kind: n % 2 ? "desktop" : "web" });
    }
    state.subscriptions.push(...subscriptions); state.invoices.push(...invoices);

    const loop = monitorEventLoopDelay({ resolution: 5 }); loop.enable(); cleanup.push(() => loop.disable());
    let reading = true, answered = 0;
    const probe = (async () => { while (reading) { expect((await fetch(`${url}/v1/health`)).status).toBe(200); answered++; await new Promise(resolve => setTimeout(resolve, 10)); } })();
    const statuses = await Promise.all(["/overview?days=30", "/retention", "/revenue?days=90", "/users?limit=50", "/subscribers?filter=trial", "/product", "/usage"].map(path => fetch(`${url}/v1/admin${path}`, { headers: { cookie } }).then(res => res.status)));
    reading = false; await probe;
    expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200]);
    expect(answered).toBeGreaterThan(0);
    // seconds before; far above what it takes now, so a busy machine does not fail it
    expect(loop.max / 1e6).toBeLessThan(1_000);
  }, 60_000);

  it("computes one heavy read at a time, joins the same question, and lets a light one through", async () => {
    const cache = createReadCache(), order: string[] = [];
    let running = 0, most = 0;
    const heavy = (name: string) => cache.get(name, 1_000, async () => { most = Math.max(most, ++running); await new Promise(resolve => setTimeout(resolve, 10)); running--; order.push(name); return name; }, 0, true);
    const all = Promise.all([heavy("a"), heavy("b"), heavy("b"), heavy("c")]);
    expect(await cache.get("light", 1_000, async () => "light")).toBe("light");
    expect(order).toEqual([]);
    expect(await all).toEqual(["a", "b", "b", "c"]);
    expect(most).toBe(1);
    expect(order).toEqual(["a", "b", "c"]);
  });

  it("a heavy read that fails or never ends does not stop the ones behind it", async () => {
    const cache = createReadCache({ turnMs: 20, deadlineMs: 5_000 });
    const failed = cache.get("bad", 1_000, () => Promise.reject(new Error("no")), 0, true);
    void cache.get("stuck", 1_000, () => new Promise<never>(() => {}), 0, true).catch(() => {});
    const next = cache.get("next", 1_000, async () => "next", 0, true);
    await expect(failed).rejects.toThrow("no");
    expect(await next).toBe("next");
  });

  it("counts a mode's totals as its whole report does", () => {
    const now = Date.UTC(2026, 11, 26, 12), { subscriptions, invoices } = money(300, now);
    const input = { subscriptions, invoices, refunds: [], ledger: [], checkouts: [], customers: [], accounts: new Map(), activity: new Map(), planOf: () => "plus", planLabel: (id: string) => id, now } as SubscriptionsInput;
    const report = subscriptionReport(input);
    expect(moneyTotalsOf(input)).toEqual({ mrr: report.headline.mrr, customers: report.headline.customers, gross: report.cash.gross, payments: report.cash.payments });
  });
});
