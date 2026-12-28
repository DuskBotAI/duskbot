// the trial rules through the whole account service: real requests, webhooks and the managed lifecycle, against a fake
// payment provider and a fake machine provider
import { CLOUD_HOME } from "../../../electron/legacy-names.mjs";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CSRF_HEADER } from "../../../shared/account-api.ts";
import { createBilling } from "../../dashboard/server/billing/index.ts";
import { createDashboardApp } from "../../dashboard/server/app.ts";
import { createTestMailbox, memoryMailer } from "../../dashboard/server/auth/mail.ts";
import type { Identity } from "../../dashboard/server/auth/store.ts";
import { memorySink } from "../../dashboard/server/analytics/sink.ts";
import { createIncidents } from "../../dashboard/server/incidents/index.ts";
import { memoryIncidentStore } from "../../dashboard/server/incidents/store.ts";
import { emailConfig } from "../../dashboard/server/email/templates.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { startFakeInstaboxApi } from "./fake-instabox-api.ts";

vi.mock("../../dashboard/server/billing/index.ts", async importOriginal => {
  const actual = await importOriginal<typeof import("../../dashboard/server/billing/index.ts")>();
  return { ...actual, createBilling: vi.fn(actual.createBilling) };
});
const cleanup: Array<() => unknown> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, TOKEN = "o".repeat(40);
/** each domain's mail server; any other domain does not resolve in time */
const MX: Record<string, string[]> = { "wikinime.com": ["mail.wikinime.com"], "extraku.com": ["mail.extraku.com"], "delot.dev": ["mail.delot.dev"], "nvmrkt.xyz": ["mail.nvmrkt.xyz"], "verve.family": ["mx.verve.family"] };

async function fixture(env: Record<string, string> = {}, mailHosts = MX) {
  vi.spyOn(console, "warn").mockImplementation(() => {}); vi.spyOn(console, "log").mockImplementation(() => {});
  const dir = mkdtempSync(join(tmpdir(), "dusk-trials-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  let time = Date.UTC(2026, 11, 26, 12);
  const now = () => time, testMail = createTestMailbox({ readable: true, now }), mailer = memoryMailer(), sink = memorySink(now);
  const api = await startFakeInstaboxApi({ now }); cleanup.push(() => api.close());
  api.onExec(({ machine, cmd }) => {
    if (cmd.includes("omb-home start") && !machine.volume.size) machine.volume.set("data/.omb-cloud-home.json", Buffer.from(JSON.stringify({ version: 1, machine: machine.metadata["omb.cloud"] })));
    if (cmd.includes("omb-home start")) machine.volume.set(`data/${CLOUD_HOME.dataName}/config.json`, Buffer.from("{}"));
    return null;
  });
  for (const key of ["DUSK_BILLING_PROVIDER", "DUSK_CLOUD_PROVIDER", "DUSK_POOL_DRIVER", "DUSK_CLOUD_SEAL_KEY", "DUSK_DODO_PRODUCTS", "DUSK_TRIAL_RISK", "DUSK_TRIAL_RULES", "DUSK_TRIAL_DEVICE"]) vi.stubEnv(key, undefined);
  const set = { DUSK_MANAGED: "1", INSTABOX_API_KEY: api.key, INSTABOX_BASE_URL: api.baseUrl, DUSK_MANAGED_HOME_PACKAGE_URL: "https://packages.example.test/home.tgz", DUSK_MANAGED_HOME_PACKAGE_SHA256: "b".repeat(64),
    DUSK_MANAGED_BACKUP_MIN_FREE_GB: "1", DUSK_ADMIN_EMAILS: "admin@example.test", DUSK_TRIAL_DAYS: "3", DUSK_OPS_TOKEN: TOKEN, DUSK_REVIEW_EMAIL: "review@wikinime.com", DUSK_REVIEW_CODE: "1".repeat(8), ...env };
  for (const [key, value] of Object.entries(set)) vi.stubEnv(key, value);
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (!url.hostname.endsWith(".instabox.tech")) return fetch(input, init);
    const body = url.pathname === "/api/cloud/health" ? { v: 1 } : url.pathname === "/api/cloud/power" ? { v: 1, idle: false, busy: ["turn"], nextDueAt: null }
      : url.pathname === "/api/cloud/entitlement" ? { ok: true, expiresAt: now() + DAY } : { ok: true };
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  };
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); if (!address || typeof address === "string") throw new Error("No address.");
  const origin = `http://127.0.0.1:${address.port}`;
  cleanup.push(() => new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }));
  const incidentStore = memoryIncidentStore();
  const incidents = createIncidents({ env: "test", store: incidentStore, to: () => [], mailers: [], email: emailConfig({}, { publicUrl: origin, pageBase: "" }), panelUrl: origin, mail: false, timers: false, now, log: () => {} });
  const reported = vi.spyOn(incidents, "report");
  const resolver = { mx: async (domain: string) => { const hosts = mailHosts[domain]; if (!hosts) throw Object.assign(new Error("timeout"), { code: "ETIMEOUT" }); return hosts; }, address: async (host: string) => [host === "mx.verve.family" ? "198.51.100.1" : `198.51.100.${10 + Object.keys(MX).indexOf(host.slice(5))}`] };
  const start = () => {
    const app = createDashboardApp({ dataDir: dir, publicUrl: origin, mailer, testMail, staticDir: null, now, fetch: fetcher, analytics: { sink }, incidents, trustProxy: true, mailResolver: resolver });
    server.removeAllListeners("request"); server.on("request", app.handle);
    return { app, billing: vi.mocked(createBilling).mock.results.at(-1)!.value as ReturnType<typeof createBilling> };
  };
  let running = start(); cleanup.push(() => running.app.close());
  const csrf = new Map<string, string>();
  const page = (path: string, body?: unknown, cookie?: string, ip?: string, headers: Record<string, string> = {}) => fetch(`${origin}${path}`, { method: body === undefined ? "GET" : "POST",
    headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...(cookie ? { cookie, [CSRF_HEADER]: csrf.get(cookie) ?? "" } : {}), ...(ip ? { "x-forwarded-for": ip } : {}), origin, "x-dusk-admin-tests": "show", "x-dusk-admin-money": "all", ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  async function login(email: string) {
    const { attempt } = await (await page("/v1/auth/start", { email }, undefined, `192.0.2.${1 + csrf.size}`)).json() as { attempt: string };
    const code = testMail.latest(email)?.code ?? mailer.outbox.findLast(m => m.to === email && /\b\d{8}\b/.test(m.text))!.text.match(/\b\d{8}\b/)![0];
    const verify = await page("/v1/auth/verify", { attempt, code }, undefined, `192.0.2.${1 + csrf.size}`), cookie = verify.headers.get("set-cookie")!.split(";")[0]!;
    csrf.set(cookie, (await verify.json() as { csrfToken: string }).csrfToken);
    return cookie;
  }
  const carts = { plus: { interval: "month", license: { kind: "none" }, desktop: { kind: "shared_s", region: "us-west-2" } }, pro: { interval: "month", license: { kind: "solo" }, desktop: { kind: "shared_m", region: "us-west-2" } } };
  const checkout = async (cookie: string, plan: keyof typeof carts, ip?: string) => { const answer = await page("/v1/billing/checkout", { kind: "cart", cart: carts[plan] }, cookie, ip); return { status: answer.status, body: await answer.json() as { checkoutId?: string; code?: string; error?: string } }; };
  const catalog = async (cookie: string, ip?: string) => (await (await page("/v1/billing/catalog", undefined, cookie, ip)).json()) as { trialDays?: number; trialDesktops?: string[]; trialNote?: string };
  const state = () => running.billing.store.state;
  /** pays an open checkout page; card: a new one each time unless given */
  let cards = 1000;
  async function pay(checkoutId: string, card = String(cards++), name?: string) {
    const stored = state().checkouts.find(row => row.id === checkoutId)!, fake = running.billing.fake!;
    fake.card = { network: "visa", last4: card, type: "credit", country: "US" };
    for (const d of fake.complete(stored.providerSessionId!)) {
      const event = JSON.parse(d.body.toString("utf8")) as { data: { customer: Record<string, unknown> } };
      if (name) event.data.customer.name = name;
      const out = name ? fake.sign(d.headers["webhook-id"]!, event) : d;
      expect((await fetch(`${origin}/v1/billing/webhooks/dodo`, { method: "POST", headers: { "content-type": "application/json", ...out.headers }, body: new Uint8Array(out.body) })).status).toBe(200);
    }
    return state().subscriptions.find(row => row.checkoutId === checkoutId)!;
  }
  const accountId = (email: string) => running.app.auth.accountByEmail(email)!.id;
  async function trial(email: string, plan: keyof typeof carts = "plus", ip?: string, card?: string, name?: string) {
    const cookie = await login(email), opened = await checkout(cookie, plan, ip);
    expect(opened).toMatchObject({ status: 200 });
    const sub = await pay(opened.body.checkoutId!, card, name);
    return { cookie, sub, id: sub.accountId, cloud: running.billing.clouds.get(sub.cloudId!)! };
  }
  const run = async (cloud: StoredCloud, until: () => boolean, steps = 60, ms = MINUTE) => { for (let n = 0; n < steps && !until(); n++) { time += ms; cloud.nextAttemptAt = 0; await running.billing.clouds.reconcile(); } };
  const up = (cloud: StoredCloud) => run(cloud, () => cloud.status === "running" && api.machines.get(cloud.serverId!)?.state === "running", 60, 5_000);
  const locked = async (cloud: StoredCloud, reason: string | null = "abuse_cpu") => { api.lock(cloud.serverId!, { reason, seconds: 86_400, shown: true }); await run(cloud, () => !!cloud.managed!.providerLock, 10); };
  const alerts = (name: RegExp) => reported.mock.calls.map(call => call[0]).filter(input => name.test(`${input.name} ${input.key ?? ""}`));
  const ops = (path: string, body: unknown, token = TOKEN) => page(path, body, undefined, undefined, { authorization: `Bearer ${token}` });
  return { get billing() { return running.billing; }, get app() { return running.app; }, api, sink, mailer, login, page, checkout, catalog, pay, trial, state, accountId, up, run, locked, alerts, ops, dir, now, advance(ms: number) { time += ms; },
    async restart() { await running.app.close(); running = start(); } };
}

it("an ordinary new customer gets the trial on any plan, and what is stored holds no address, name or email in the clear", async () => {
  const f = await fixture();
  const cookie = await f.login("maria.lopez@gmail.com");
  expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3 }); expect(await f.catalog(cookie)).not.toHaveProperty("trialDesktops");
  const opened = await f.checkout(cookie, "pro", "203.0.113.4"), sub = await f.pay(opened.body.checkoutId!, undefined, "Maria Lopez Ruiz");
  expect(sub).toMatchObject({ status: "active", trialEndsAt: f.now() + 3 * DAY });
  const rows = f.state().trialChecks!;
  expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ level: "low", ranAt: f.now() });
  expect(rows[0]!.keys.map(key => key.k.split(":")[0]).sort()).toEqual(["address", "email", "network", "payer"]);
  expect(JSON.stringify(rows)).not.toMatch(/maria|lopez|gmail|203\.0/i);
  expect(JSON.stringify(f.state())).not.toContain("Lopez Ruiz");
  // the hashes go on their own days, the address first
  f.advance(15 * DAY); await f.restart(); await vi.waitFor(() => expect(f.state().trialChecks).toHaveLength(1));
});

it("medium: a new account on its own bare domain starts on the small size; the largest one is paid, and moving up mid-trial is too", async () => {
  const f = await fixture();
  const cookie = await f.login("ana@verve.family");
  expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3, trialDesktops: ["shared_s"], trialNote: expect.stringContaining("hello@dusk.bot") });
  const opened = await f.checkout(cookie, "plus"), sub = await f.pay(opened.body.checkoutId!);
  expect(sub).toMatchObject({ status: "active", trialSmall: true, trialEndsAt: expect.any(Number) });
  const pro = { cart: { interval: "month", license: { kind: "solo" }, desktop: { kind: "shared_m", region: "us-west-2" } } };
  expect(await (await f.page(`/v1/billing/subscriptions/${sub.id}/preview`, pro, cookie)).json()).toMatchObject({ timing: "now", chargeNowCents: 5000 });
  const gmail = await f.trial("maria.lopez@gmail.com", "plus");
  expect(await (await f.page(`/v1/billing/subscriptions/${gmail.sub.id}/preview`, pro, gmail.cookie)).json()).toMatchObject({ timing: "trial", chargeNowCents: 0 });
});

it("a page that still promised a trial is told once, in plain words, and the next click buys the plan", async () => {
  const f = await fixture();
  const cookie = await f.login("ana@verve.family");
  const refused = await f.checkout(cookie, "pro");
  expect(refused).toMatchObject({ status: 409, body: { code: "trial_smaller" } });
  expect(refused.body.error).toContain("hello@dusk.bot"); expect(refused.body.error).not.toMatch(/domain|risk|abuse|address|score/i);
  expect(f.state().checkouts).toHaveLength(0);
  const paid = await f.checkout(cookie, "pro");
  expect(paid.status).toBe(200);
  const sub = await f.pay(paid.body.checkoutId!);
  expect(sub.trialEndsAt).toBeUndefined(); expect(sub).toMatchObject({ status: "active", totalCents: 5000 });
  expect(f.state().invoices.at(-1)).toMatchObject({ amountCents: 5000, status: "paid" });
});

it("high: a second trial from one throwaway domain is refused, stays refused as the account ages, and can still pay", async () => {
  const f = await fixture();
  await f.trial("hello@wikinime.com", "plus", "203.0.113.4");
  const cookie = await f.login("other@wikinime.com");
  const seen = await f.catalog(cookie, "203.0.113.4");
  expect(seen).not.toHaveProperty("trialDays"); expect(seen.trialNote).toContain("paid from day one");
  const opened = await f.checkout(cookie, "plus", "203.0.113.4");
  expect(opened.status).toBe(200);
  expect(f.state().checkouts.at(-1)!.trialDays).toBeUndefined();
  f.advance(2 * DAY);
  expect(await f.catalog(cookie)).not.toHaveProperty("trialDays");
  expect((await f.pay(opened.body.checkoutId!)).trialEndsAt).toBeUndefined();
  const held = (await f.sink.auditLog(50)).filter(entry => entry.action === "trial.none");
  expect(held).toHaveLength(1); expect(held[0]).toMatchObject({ actor: "system", target: f.accountId("other@wikinime.com"), detail: { signals: expect.stringContaining("domain_repeat") } });
});

it("a fourth throwaway domain on the mail server of three others gets no trial on the largest size", async () => {
  const shared = Object.fromEntries(["wikinime.com", "extraku.com", "delot.dev", "nvmrkt.xyz"].map(domain => [domain, ["mail.one-host-farm.com"]]));
  const f = await fixture({}, shared);
  for (const domain of ["wikinime.com", "extraku.com", "delot.dev"]) await f.trial(`hello@${domain}`);
  const cookie = await f.login("hello@nvmrkt.xyz");
  await f.checkout(cookie, "pro");
  expect(f.state().trialChecks!.find(row => row.accountId === f.accountId("hello@nvmrkt.xyz"))).toMatchObject({ level: "high", signals: ["own_domain", "fresh_account", "shared_mail_server"] });
});

it("one trial per person: the same mailbox or google sign-in after deleting the account gets none, somebody else does", async () => {
  const f = await fixture();
  const first = await f.trial("leo.dev@gmail.com");
  await f.app.auth.deleteByEmail("leo.dev@gmail.com", { endBilling: true });
  await vi.waitFor(() => expect(f.state().trialChecks!.some(row => row.accountId === first.id)).toBe(false));
  const kept = f.state().trialChecks!;
  expect(kept).toHaveLength(1); expect(kept[0]).toMatchObject({ signals: [], score: 0, ranAt: expect.any(Number) });
  expect(kept[0]!.keys.every(key => /^(email|identity|device):/.test(key.k))).toBe(true);
  const again = await f.login("leodev+again@googlemail.com");
  expect(await f.catalog(again)).not.toHaveProperty("trialDays");
  expect(await f.catalog(await f.login("leo.devries@gmail.com"))).toMatchObject({ trialDays: 3 });
  // another address behind the same google sign-in, once its first account is gone, is the same person too
  const google = (email: string) => (f.app.auth.directory().identities as Identity[]).push({ accountId: f.accountId(email), provider: "google", subject: "sub-1", email, label: null, addedAt: f.now() });
  await f.login("work.nora@gmail.com"); google("work.nora@gmail.com");
  await f.trial("work.nora@gmail.com");
  await f.app.auth.deleteByEmail("work.nora@gmail.com", { endBilling: true });
  const moved = await f.login("nora@verve.family"); google("nora@verve.family");
  expect(await f.catalog(moved)).not.toHaveProperty("trialDays");
  // a year on, the hash is gone and so is the rule
  f.advance(366 * DAY);
  expect(await f.catalog(await f.login("leodev@gmail.com"))).toMatchObject({ trialDays: 3 });
});

it("blocks a trial cloud the provider locked for abuse: stopped, never charged, no further trial, one alert, others linked not blocked", async () => {
  const f = await fixture();
  const bad = await f.trial("hello@wikinime.com", "plus", "203.0.113.4", "4242"), other = await f.trial("maria.lopez@gmail.com");
  await f.up(bad.cloud); await f.up(other.cloud);
  await f.locked(bad.cloud);
  expect(bad.cloud).toMatchObject({ status: "suspended", suspended: "abuse_auto", wantPower: "off" });
  const sub = f.state().subscriptions.find(row => row.id === bad.sub.id)!;
  await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toEqual([sub.providerSubscriptionId]));
  expect(sub).toMatchObject({ cancelAtPeriodEnd: true, providerEndedAt: expect.any(Number) });
  expect(f.alerts(/provider-lock/)).toHaveLength(1);
  expect(f.alerts(/provider-lock/)[0]!.message).toContain("blocked");
  const mails = f.mailer.outbox.filter(mail => mail.to === "hello@wikinime.com").length;
  await f.run(bad.cloud, () => false, 6); f.billing.service.answerLocks(); await f.restart(); f.billing.service.answerLocks();
  expect(f.alerts(/provider-lock/)).toHaveLength(1); expect(f.billing.fake!.cancelNowCalls.length).toBeLessThanOrEqual(1);
  expect(f.billing.clouds.get(other.cloud.id)).toMatchObject({ suspended: null });
  await expect(f.billing.clouds.power(bad.id, bad.cloud.id, "on")).rejects.toMatchObject({ status: 409 });
  // the trial's end: nothing is charged and no winback or receipt goes out
  f.advance(4 * DAY); f.billing.service.dunning();
  expect(f.state().subscriptions.find(row => row.id === sub.id)!.status).toBe("ended");
  expect(f.state().invoices.filter(row => row.accountId === bad.id && row.amountCents > 0)).toEqual([]);
  f.advance(8 * DAY); f.billing.service.winbacks();
  expect(f.mailer.outbox.filter(mail => mail.to === "hello@wikinime.com")).toHaveLength(mails);
  // another account on the same card is shown to the operator, and keeps running
  const cookie = await f.login("friend@gmail.com"), opened = await f.checkout(cookie, "plus");
  const linked = await f.pay(opened.body.checkoutId!, "4242");
  expect(f.billing.clouds.get(linked.cloudId ?? "")?.suspended ?? null).toBeNull();
  const admin = await f.login("admin@example.test");
  const people = await (await f.page("/v1/admin/users", undefined, admin)).json() as { users: Array<{ email: string; trialRisk: string | null }> };
  expect(people.users.find(row => row.email === "friend@gmail.com")!.trialRisk).toContain("shares card with blocked hello@wikinime.com");
  expect(people.users.find(row => row.email === "hello@wikinime.com")!.trialRisk).toContain("blocked for abuse");
  expect(people.users.find(row => row.email === "maria.lopez@gmail.com")!.trialRisk).toBe("low risk: minutes-old account");
  const clouds = await (await f.page("/v1/admin/clouds?status=all", undefined, admin)).json() as { clouds: Array<{ id: string; trialRisk: string | null }> };
  expect(clouds.clouds.find(row => row.id === bad.cloud.id)!.trialRisk).toContain("blocked for abuse");
  expect((await f.sink.auditLog(100)).filter(entry => entry.action === "cloud.auto_block")).toMatchObject([{ target: bad.cloud.id, detail: { accountId: bad.id, signals: "abuse_cpu" } }]);
});

it.each<[string, (f: Awaited<ReturnType<typeof fixture>>) => Promise<StoredCloud>]>([
  ["a customer who paid from day one", async f => { const cookie = await f.login("ana@verve.family"); await f.checkout(cookie, "pro"); const opened = await f.checkout(cookie, "pro"); return f.billing.clouds.get((await f.pay(opened.body.checkoutId!)).cloudId!)!; }],
  ["a trial that turned into a paid plan", async f => { const t = await f.trial("maria.lopez@gmail.com"); f.advance(3 * DAY); for (const d of f.billing.fake!.renew(t.sub.providerSubscriptionId!)) f.billing.service.handleWebhook(d.headers, d.body); return t.cloud; }],
  ["a trial past its end whose charge is on its way", async f => { const t = await f.trial("maria.lopez@gmail.com"); f.advance(3 * DAY + MINUTE); return t.cloud; }],
  ["a comp an admin gave", async f => { const cookie = await f.login("maria.lopez@gmail.com"); void cookie; const owner = { id: f.accountId("maria.lopez@gmail.com"), email: "maria.lopez@gmail.com" }; const g = await f.billing.operator.grant(owner, { bundle: "pro", interval: "month", source: "admin_comp", amountCents: 0 }); return f.billing.clouds.get(f.state().subscriptions.find(row => row.id === g.subscriptionId)!.cloudId!)!; }],
  ["App Review's cloud", async f => { await f.login("review@wikinime.com"); await f.ops("/v1/billing/ops/review", { email: "review@wikinime.com", grant: true }); return f.billing.clouds.list(f.accountId("review@wikinime.com"))[0]!; }],
  ["a test mail account's trial", async f => (await f.trial("run-1@qa.dusk.test")).cloud],
  ["a trial the provider locked with no abuse reason", async f => (await f.trial("maria.lopez@gmail.com")).cloud],
])("never blocks %s: it stops as before and the operator hears of it", async (name, make) => {
  const f = await fixture(), cloud = await make(f);
  await f.up(cloud);
  expect(cloud.status).toBe("running");
  const plan = structuredClone(f.state().subscriptions.find(row => row.id === cloud.subscriptionId));
  await f.locked(cloud, name.includes("no abuse reason") ? null : "abuse_cpu"); f.billing.service.answerLocks();
  expect(cloud).toMatchObject({ status: "sleeping", suspended: null });
  expect(f.state().subscriptions.find(row => row.id === cloud.subscriptionId)).toEqual(plan);
  expect(f.billing.fake!.cancelNowCalls).toEqual([]);
  expect(f.alerts(/provider-lock/)).toHaveLength(1); expect(f.alerts(/provider-lock/)[0]!.message).toContain("In admin, block it if it is abuse");
});

it("a stop between the block and its plan's cancel is finished at the next look, and an operator's unblock is kept", async () => {
  const f = await fixture(), bad = await f.trial("hello@wikinime.com");
  await f.up(bad.cloud);
  const commit = vi.spyOn(f.billing.store, "commit").mockImplementationOnce(() => { throw new Error("disk full"); });
  await f.locked(bad.cloud);
  commit.mockRestore();
  expect(bad.cloud.suspended).toBe("abuse_auto");
  const sub = () => f.state().subscriptions.find(row => row.id === bad.sub.id)!;
  expect(sub().cancelAtPeriodEnd).toBe(false);
  f.billing.service.answerLocks();
  expect(sub()).toMatchObject({ cancelAtPeriodEnd: true });
  await f.run(bad.cloud, () => bad.cloud.suspensionApplied === true, 10);
  await f.billing.clouds.resume(bad.cloud.id);
  for (let n = 0; n < 3; n++) { f.billing.service.answerLocks(); await f.run(bad.cloud, () => false, 2); }
  expect(bad.cloud.suspended).toBeNull();
});

it("a service that starts with locked trials blocks and cancels each once, and leaves paying customers and ended trials alone", async () => {
  // the locks came in while nothing answered them, as they did before these rules
  const f = await fixture({ DUSK_TRIAL_RISK: "watch" });
  const one = await f.trial("hello@wikinime.com"), two = await f.trial("budisantoso@gmail.com"), ended = await f.trial("former.user@gmail.com"), late = await f.trial("maria.lopez@gmail.com");
  for (const d of f.billing.fake!.renew(late.sub.providerSubscriptionId!)) f.billing.service.handleWebhook(d.headers, d.body);
  for (const t of [one, two, ended, late]) { await f.up(t.cloud); await f.locked(t.cloud); }
  await f.billing.service.endNow({ id: ended.id, email: "former.user@gmail.com" }, ended.sub.id);
  expect([one, two, ended, late].map(t => [t.cloud.managed!.providerLock?.reason, t.cloud.suspended])).toEqual(Array(4).fill(["abuse_cpu", null]));
  const alerts = f.alerts(/provider-lock/).length;
  const cloud = (t: typeof one) => f.billing.clouds.get(t.cloud.id)!, sub = (t: typeof one) => f.state().subscriptions.find(row => row.id === t.sub.id)!;
  const paidPlan = structuredClone(sub(late)), endedPlan = structuredClone(sub(ended));

  vi.stubEnv("DUSK_TRIAL_RISK", "on");
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] }); cleanup.push(() => vi.useRealTimers());
  const cancels: string[] = [];
  for (let start = 0; start < 3; start++) {
    await f.restart();
    for (let minute = 0; minute < 3; minute++) { vi.advanceTimersByTime(MINUTE); await f.billing.service.drainProviderCancels(); }
    cancels.push(...f.billing.fake!.cancelNowCalls);
  }
  expect(cancels.sort()).toEqual([one, two].map(t => t.sub.providerSubscriptionId!).sort());
  for (const t of [one, two]) { expect(cloud(t).suspended).toBe("abuse_auto"); expect(sub(t)).toMatchObject({ status: "active", cancelAtPeriodEnd: true, providerEndedAt: expect.any(Number) }); }
  for (const t of [ended, late]) expect(cloud(t).suspended).toBeNull();
  expect(sub(late)).toEqual(paidPlan); expect(sub(ended)).toEqual(endedPlan);
  expect((await f.sink.auditLog(100)).filter(entry => entry.action === "cloud.auto_block").map(entry => entry.target).sort()).toEqual([one.cloud.id, two.cloud.id].sort());
  expect(f.alerts(/provider-lock/)).toHaveLength(alerts);
});

it("a cancel the provider does not take is asked again until it lands, before the trial's first charge", async () => {
  const f = await fixture(), bad = await f.trial("hello@wikinime.com");
  await f.up(bad.cloud);
  const cancel = vi.spyOn(f.billing.fake!, "cancelNow").mockRejectedValueOnce(new Error("provider down"));
  await f.locked(bad.cloud);
  await vi.waitFor(() => expect(cancel).toHaveBeenCalledTimes(1));
  const entry = () => f.state().providerCancels!.find(row => row.id === bad.sub.providerSubscriptionId)!;
  expect(entry()).toMatchObject({ completedAt: null, immediately: true });
  await vi.waitFor(() => { f.billing.service.answerLocks(); expect(entry().completedAt).not.toBeNull(); });
});

it("the operator's yes gives the trial back, only with the ops token", async () => {
  const f = await fixture();
  await f.trial("hello@wikinime.com");
  const cookie = await f.login("other@wikinime.com");
  expect(await f.catalog(cookie)).not.toHaveProperty("trialDays");
  expect((await f.ops("/v1/billing/ops/trial-allow", { email: "other@wikinime.com" }, "x".repeat(40))).status).toBe(404);
  expect((await f.ops("/v1/billing/ops/trial-allow", { email: "nobody@wikinime.com" })).status).toBe(404);
  expect(await (await f.ops("/v1/billing/ops/trial-allow", { email: "Other@wikinime.com" })).json()).toMatchObject({ ok: true, trialDays: 3 });
  expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3 });
  expect((await f.pay((await f.checkout(cookie, "pro")).body.checkoutId!)).trialEndsAt).toBeDefined();
});

it("a rush of trials alerts the operator once and stops no ordinary person", async () => {
  const f = await fixture({ DUSK_TRIAL_RULES: JSON.stringify({ trialsPerHour: 3 }) });
  for (const name of ["annabel", "bertrand", "cornelia", "dominique", "ferdinand"]) expect((await f.trial(`${name}@gmail.com`)).sub.trialEndsAt).toBeDefined();
  expect(new Set(f.alerts(/TrialSurge/).map(input => input.key)).size).toBe(1);
});

it.each(["off", "watch"])("DUSK_TRIAL_RISK=%s changes nothing for anybody", async mode => {
  const f = await fixture({ DUSK_TRIAL_RISK: mode });
  await f.trial("hello@wikinime.com");
  const second = await f.trial("other@wikinime.com", "pro");
  expect(second.sub).toMatchObject({ trialEndsAt: expect.any(Number) }); expect(second.sub.trialSmall).toBeUndefined();
  expect(f.state().trialChecks).toHaveLength(mode === "off" ? 0 : 2);
  await f.up(second.cloud); await f.locked(second.cloud); f.billing.service.answerLocks();
  expect(second.cloud.suspended).toBeNull();
});

it("a rule that throws or a lookup that hangs still offers the trial", async () => {
  const f = await fixture();
  const cookie = await f.login("someone@slow-dns.com");
  expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3 });
  f.state().trialChecks = [null as never];
  expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3 });
  // the page, the payment and its webhook all go through as they would without the rules
  expect((await f.pay((await f.checkout(cookie, "pro")).body.checkoutId!, undefined, "Some One"))).toMatchObject({ status: "active", trialEndsAt: expect.any(Number) });
});

it("a store written before the rules, and one a newer build wrote, both load", async () => {
  const f = await fixture(), t = await f.trial("maria.lopez@gmail.com");
  delete f.state().trialChecks; f.billing.store.commit(); await f.restart();
  expect(f.state().trialChecks).toEqual([]);
  expect(f.billing.service.subscriptions(t.id)[0]).toMatchObject({ status: "active", trialEndsAt: expect.any(Number) });
  f.state().trialChecks!.push({ id: "tc_new", accountId: "acct_gone", at: 1, expiresAt: f.now() + DAY, score: 9, signals: ["a_later_signal"], level: "extreme", keys: [] }); f.billing.store.commit(); await f.restart();
  expect(JSON.parse(readFileSync(join(f.dir, "billing.json"), "utf8")).trialChecks).toHaveLength(1);
});

it("a trial cloud that keeps trying to reach mining pools is blocked and never charged; a paying customer's cloud that does the same keeps running", async () => {
  const f = await fixture();
  let tries = "0"; const asked = new Set<string>();
  const bad = await f.trial("hello@wikinime.com"), other = await f.trial("maria.lopez@gmail.com"), next = await f.trial("someone.else@gmail.com");
  await f.up(bad.cloud); await f.up(other.cloud); await f.up(next.cloud);
  f.api.onExec(({ machine, cmd }) => { if (!cmd.includes("set always4")) return null; asked.add(machine.id); return { exitCode: 0, stdout: `pools ${tries} 0 0\nminers 0 cpu 1 2\n` }; });
  f.state().invoices.push({ ...f.state().invoices[0]!, id: "inv_paid", accountId: other.id, status: "paid", amountCents: 2000 });
  await f.run(bad.cloud, () => asked.has(bad.cloud.serverId!), 20); await f.run(other.cloud, () => asked.has(other.cloud.serverId!), 20);
  tries = "60";
  // an upgrade that may be charging the card right now is never cancelled under it
  const sub = f.state().subscriptions.find(row => row.id === bad.sub.id)! as { pendingChange?: unknown };
  sub.pendingChange = { at: f.now() }; expect(f.billing.service.abuseLocked(bad.cloud, "abuse_pool_tries", 1)).toBe(false); expect(bad.cloud.suspended).toBeNull(); delete sub.pendingChange;
  await f.run(bad.cloud, () => bad.cloud.suspended !== null, 20);
  expect(bad.cloud).toMatchObject({ suspended: "abuse_auto", wantPower: "off" });
  await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toContain(f.state().subscriptions.find(row => row.id === bad.sub.id)!.providerSubscriptionId));
  // however many are blocked in a day, they are one problem with one key, which is mailed once
  await f.run(next.cloud, () => next.cloud.suspended !== null, 20); expect(next.cloud.suspended).toBe("abuse_auto");
  const told = f.alerts(/tried to mine/); expect(told).toHaveLength(2); expect(new Set(told.map(one => one.key)).size).toBe(1); expect(told[0]!.message).toContain("nothing to do");
  await f.run(other.cloud, () => !!other.cloud.managed!.pools?.seenAt, 20);
  expect(f.billing.clouds.get(other.cloud.id)).toMatchObject({ suspended: null });
  expect(f.billing.service.subscriptions(other.id)[0]).toMatchObject({ status: "active" });
});

it("a mining block that stopped the cloud but never stored the cancel is finished later", async () => {
  const f = await fixture();
  const bad = await f.trial("hello@wikinime.com"); await f.up(bad.cloud);
  bad.cloud.managed!.pools = { serverId: bad.cloud.serverId!, at: f.now(), tries: 60, seenAt: f.now() };
  await f.billing.clouds.suspend(bad.cloud.id, "abuse_auto");
  f.billing.service.answerLocks();
  await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toEqual([f.state().subscriptions.find(row => row.id === bad.sub.id)!.providerSubscriptionId]));
});

describe("a trial the operator blocks by hand", () => {
  const planOf = (f: Awaited<ReturnType<typeof fixture>>, id: string) => f.state().subscriptions.find(row => row.id === id)!;
  const adminBlock = async (f: Awaited<ReturnType<typeof fixture>>, cloud: StoredCloud) => (await f.page(`/v1/admin/clouds/${cloud.id}/block`, { confirm: cloud.id }, await f.login("admin@example.test"))).status;

  it.each(["on", "watch", "off"])("is cancelled at the provider at once and never charged, its files kept, with the trial rules %s", async mode => {
    const f = await fixture({ DUSK_TRIAL_RISK: mode }), bad = await f.trial("hello@wikinime.com"), mails = () => f.mailer.outbox.filter(mail => mail.to === "hello@wikinime.com").length;
    await f.up(bad.cloud);
    const before = mails(), destroyAt = bad.cloud.destroyAt;
    expect(await adminBlock(f, bad.cloud)).toBe(200);
    await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toEqual([bad.sub.providerSubscriptionId]));
    expect(planOf(f, bad.sub.id)).toMatchObject({ status: "active", cancelAtPeriodEnd: true, providerEndedAt: f.now() });
    expect(f.billing.clouds.get(bad.cloud.id)).toMatchObject({ suspended: "abuse", destroyAt });
    for (let n = 0; n < 3; n++) { f.billing.service.answerLocks(); await f.billing.service.drainProviderCancels(); }
    expect(f.billing.fake!.cancelNowCalls).toHaveLength(1);
    expect((await f.sink.auditLog(100)).filter(entry => entry.action === "trial.cancelled")).toMatchObject([{ target: bad.cloud.id, detail: { accountId: bad.id } }]);
    f.advance(4 * DAY); f.billing.service.dunning(); await f.run(bad.cloud, () => false, 3);
    expect(planOf(f, bad.sub.id).status).toBe("ended"); expect(["destroying", "destroyed"]).not.toContain(bad.cloud.status);
    expect(f.state().invoices.filter(row => row.accountId === bad.id && row.amountCents > 0)).toEqual([]); expect(mails()).toBe(before);
  });

  it("before this rule existed is picked up after a restart, once; one the operator unblocked and one that ever paid are not", async () => {
    const f = await fixture();
    const old = await f.trial("hello@wikinime.com"), lifted = await f.trial("budisantoso@gmail.com"), payer = await f.trial("maria.lopez@gmail.com");
    for (const t of [old, lifted, payer]) { await f.up(t.cloud); await f.billing.clouds.suspend(t.cloud.id, "abuse"); await f.run(t.cloud, () => t.cloud.suspensionApplied === true, 10); }
    await f.billing.clouds.resume(lifted.cloud.id);
    f.state().invoices.push({ ...f.state().invoices[0]!, id: "inv_paid", providerPaymentId: "pay_earlier", accountId: payer.id, status: "paid", amountCents: 2000 }); f.billing.store.commit();
    expect(f.billing.fake!.cancelNowCalls).toEqual([]);
    const plans = structuredClone([lifted, payer].map(t => planOf(f, t.sub.id))), cancels: string[] = [];
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] }); cleanup.push(() => vi.useRealTimers());
    for (let start = 0; start < 3; start++) {
      await f.restart();
      for (let minute = 0; minute < 2; minute++) { vi.advanceTimersByTime(MINUTE); await f.billing.service.drainProviderCancels(); }
      cancels.push(...f.billing.fake!.cancelNowCalls);
    }
    expect(cancels).toEqual([old.sub.providerSubscriptionId]);
    expect([lifted, payer].map(t => planOf(f, t.sub.id))).toEqual(plans);
  });

  it("stopped between the block and the cancel, or while a card may be being charged, is finished later", async () => {
    const f = await fixture(), bad = await f.trial("hello@wikinime.com");
    await f.up(bad.cloud); await f.billing.clouds.suspend(bad.cloud.id, "abuse");
    const plan = () => planOf(f, bad.sub.id) as { cancelAtPeriodEnd: boolean; pendingChange?: unknown };
    vi.spyOn(f.billing.store, "commit").mockImplementationOnce(() => { throw new Error("disk full"); });
    f.billing.service.answerLocks();
    expect(plan().cancelAtPeriodEnd).toBe(false); expect(f.state().providerCancels).toEqual([]);
    plan().pendingChange = { at: f.now() }; f.billing.service.answerLocks(); expect(plan().cancelAtPeriodEnd).toBe(false);
    f.advance(HOUR + MINUTE); const cancel = vi.spyOn(f.billing.fake!, "cancelNow").mockRejectedValueOnce(new Error("provider down"));
    f.billing.service.answerLocks();
    expect(plan().cancelAtPeriodEnd).toBe(true);
    await vi.waitFor(() => { f.billing.service.answerLocks(); expect(f.state().providerCancels![0]!.completedAt).not.toBeNull(); });
    expect(cancel.mock.calls.map(call => call[0])).toEqual(Array(2).fill(bad.sub.providerSubscriptionId));
  });

  it("can be unblocked, and the plan bought later brings the same cloud back", async () => {
    const f = await fixture(), t = await f.trial("hello@wikinime.com");
    await f.up(t.cloud); await adminBlock(f, t.cloud); await f.run(t.cloud, () => t.cloud.suspensionApplied === true, 10);
    await f.billing.clouds.resume(t.cloud.id);
    f.advance(4 * DAY); f.billing.service.dunning();
    const cookie = await f.login("hello@wikinime.com"), opened = await f.checkout(cookie, "plus");
    expect(opened).toMatchObject({ status: 200, body: { cloudId: t.cloud.id, revives: true } });
    expect(await f.pay(opened.body.checkoutId!)).toMatchObject({ status: "active", cloudId: t.cloud.id }); expect(f.state().invoices.at(-1)).toMatchObject({ amountCents: 2000, status: "paid" });
  });

  it.each<[string, (f: Awaited<ReturnType<typeof fixture>>) => Promise<{ sub: { id: string }; cloud: StoredCloud }>]>([
    ["paying customer", async f => { const t = await f.trial("maria.lopez@gmail.com"); f.advance(3 * DAY); for (const d of f.billing.fake!.renew(t.sub.providerSubscriptionId!)) f.billing.service.handleWebhook(d.headers, d.body); return t; }],
    ["test mail account", async f => f.trial("run-1@qa.dusk.test")],
  ])("leaves a %s's plan untouched", async (_name, make) => {
    const f = await fixture(), t = await make(f);
    await f.up(t.cloud);
    const plan = structuredClone(planOf(f, t.sub.id));
    expect(await adminBlock(f, t.cloud)).toBe(200); f.billing.service.answerLocks(); await f.billing.service.drainProviderCancels();
    expect(planOf(f, t.sub.id)).toEqual(plan); expect(f.billing.fake!.cancelNowCalls).toEqual([]);
  });
});
