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
import { watchPackage } from "./watch.ts";
import type { HomeWork, MachineUse } from "../../dashboard/server/billing/trial-use.ts";

vi.mock("../../dashboard/server/billing/index.ts", async importOriginal => {
  const actual = await importOriginal<typeof import("../../dashboard/server/billing/index.ts")>();
  return { ...actual, createBilling: vi.fn(actual.createBilling) };
});
const cleanup: Array<() => unknown> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, TOKEN = "o".repeat(40);
/** each domain's mail server; any other domain does not resolve in time */
const MX: Record<string, string[]> = { "wikinime.com": ["mail.wikinime.com"], "extraku.com": ["mail.extraku.com"], "delot.dev": ["mail.delot.dev"], "nvmrkt.xyz": ["mail.nvmrkt.xyz"], "verve.family": ["mx.verve.family"] };

/** what every home says it is busy with */
let homeBusy = ["turn"];
afterEach(() => { homeBusy = ["turn"]; });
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
  for (const key of ["DUSK_BILLING_PROVIDER", "DUSK_CLOUD_PROVIDER", "DUSK_POOL_DRIVER", "DUSK_CLOUD_SEAL_KEY", "DUSK_DODO_PRODUCTS", "DUSK_TRIAL_RISK", "DUSK_TRIAL_RULES", "DUSK_TRIAL_DEVICE", "DUSK_MINING_WATCH"]) vi.stubEnv(key, undefined);
  const set = { DUSK_MANAGED: "1", INSTABOX_API_KEY: api.key, INSTABOX_BASE_URL: api.baseUrl, DUSK_MANAGED_HOME_PACKAGE_URL: "https://packages.example.test/home.tgz", DUSK_MANAGED_HOME_PACKAGE_SHA256: "b".repeat(64),
    DUSK_MANAGED_BACKUP_MIN_FREE_GB: "1", DUSK_ADMIN_EMAILS: "admin@example.test", DUSK_TRIAL_DAYS: "3", DUSK_TRIAL_USE: "on", DUSK_OPS_TOKEN: TOKEN, DUSK_REVIEW_EMAIL: "review@wikinime.com", DUSK_REVIEW_CODE: "1".repeat(8), ...env };
  for (const [key, value] of Object.entries(set)) vi.stubEnv(key, value);
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (!url.hostname.endsWith(".instabox.tech")) return fetch(input, init);
    const body = url.pathname === "/api/cloud/health" ? { v: 1 } : url.pathname === "/api/cloud/power" ? { v: 1, idle: false, busy: homeBusy, nextDueAt: null }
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
  return { get billing() { return running.billing; }, get app() { return running.app; }, api, sink, mailer, login, page, checkout, catalog, pay, trial, state, accountId, up, run, locked, alerts, ops, dir, now, origin, csrf, advance(ms: number) { time += ms; },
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
  expect(refused).toMatchObject({ status: 409, body: { code: "trial_smaller" } }); expect(refused.body).not.toHaveProperty("terms");
  expect(refused.body.error).toContain("hello@dusk.bot"); expect(refused.body.error).not.toMatch(/domain|risk|abuse|address|score/i);
  expect(f.state().checkouts).toHaveLength(0);
  f.advance(4_000);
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
  f.advance(4_000);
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
  ["a customer who paid from day one", async f => { const cookie = await f.login("ana@verve.family"); await f.checkout(cookie, "pro"); f.advance(4_000); const opened = await f.checkout(cookie, "pro"); return f.billing.clouds.get((await f.pay(opened.body.checkoutId!)).cloudId!)!; }],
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

  it("keeps no machine past the block's first hour, while its trial still runs; one that ever paid keeps it", async () => {
    const f = await fixture(), bad = await f.trial("hello@wikinime.com"), payer = await f.trial("maria.lopez@gmail.com");
    f.state().invoices.push({ ...f.state().invoices[0]!, id: "inv_paid", providerPaymentId: "pay_earlier", accountId: payer.id, status: "paid", amountCents: 2000 }); f.billing.store.commit();
    for (const t of [bad, payer]) { await f.up(t.cloud); await f.billing.clouds.suspend(t.cloud.id, "abuse"); f.billing.service.answerLocks(); await f.run(t.cloud, () => t.cloud.suspensionApplied === true, 10); }
    await f.run(bad.cloud, () => false, 5, 10 * MINUTE); expect(bad.cloud.serverId).not.toBeNull();
    await f.run(bad.cloud, () => false, 3, 10 * MINUTE); await vi.waitFor(() => expect(bad.cloud.serverId).toBeNull());
    expect(planOf(f, bad.sub.id)).toMatchObject({ status: "active", trialEndsAt: expect.any(Number) }); expect(f.now()).toBeLessThan(planOf(f, bad.sub.id).trialEndsAt!);
    expect([...f.api.snapshots.values()]).toHaveLength(1);
    await f.run(payer.cloud, () => false, 5, HOUR); expect(payer.cloud.serverId).not.toBeNull();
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

type Fixture = Awaited<ReturnType<typeof fixture>>;
const subOf = (f: Fixture, id: string) => f.state().subscriptions.find(row => row.id === id)!;
/** analytics works and has seen other people */
const seesPeople = async (f: Fixture, people = 3) => { for (let n = 0; n < people; n++) f.app.analytics.track("page_view", { accountId: `acct_reader${n}` }); };
/** five other trials were blocked for abuse a moment ago */
const underAttack = (f: Fixture, trials = 5) => { for (let n = 0; n < trials; n++) f.state().trialChecks!.push({ id: `tc_gone${n}_${f.now()}`, accountId: `acct_gone${n}`, at: f.now(), expiresAt: f.now() + 30 * DAY, score: 0, signals: [], keys: [], ranAt: f.now(), blockedAt: f.now() }); };
const seen = (f: Fixture, email: string) => f.app.analytics.track("page_view", { accountId: f.accountId(email) });
const olderBy = (f: Fixture, email: string, ms: number) => { f.app.auth.accountByEmail(email)!.createdAt -= ms; };
const checkOf = (f: Fixture, email: string) => f.state().trialChecks!.find(row => row.accountId === f.accountId(email))!;
/** a few seconds on: a second click that is a new decision */
const decides = (f: Fixture) => f.advance(4_000);
const desktop = (f: Fixture, accountId: string, name: string, platform = "linux") => void (f.app.auth.directory().sessions as unknown as Array<Record<string, unknown>>).push({ id: `s_${Math.random()}`, accountId, kind: "desktop", name, platform, appVersion: null, createdAt: f.now(), lastSeenAt: f.now(), expiresAt: f.now() + 90 * DAY, tokenHash: `h${Math.random()}` });

describe("a trial's start", () => {
  it("in an attack a script gets no trial, is told once, and can buy; a person seen on the page or signed in with google starts one", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f);
    const script = await f.login("first.last@gmail.com");
    expect(await f.catalog(script)).toMatchObject({ trialDays: 3 });
    const refused = await f.checkout(script, "plus");
    expect(refused).toMatchObject({ status: 409, body: { code: "trial_unavailable" } }); expect(refused.body.error).not.toMatch(/script|activity|risk|score|attack/i);
    expect(await f.catalog(script)).not.toHaveProperty("trialDays"); decides(f);
    const bought = await f.checkout(script, "plus"), sub = await f.pay(bought.body.checkoutId!);
    expect(sub).toMatchObject({ status: "active", totalCents: 2000 }); expect(sub.trialEndsAt).toBeUndefined();
    const reader = await f.login("maria.lopez@gmail.com"); seen(f, "maria.lopez@gmail.com");
    expect((await f.checkout(reader, "plus")).status).toBe(200);
    const google = await f.login("work.nora@gmail.com");
    (f.app.auth.directory().identities as Identity[]).push({ accountId: f.accountId("work.nora@gmail.com"), provider: "google", subject: "sub-9", email: "work.nora@gmail.com", label: null, addedAt: f.now() });
    expect((await f.checkout(google, "plus")).status).toBe(200);
  });
  it("in quiet times the same script starts its trial, on any plan, and the operator sees the facts for no points and that no attack is on", async () => {
    const f = await fixture(); underAttack(f, 4); await seesPeople(f);
    const cookie = await f.login("first.last@gmail.com");
    expect((await f.checkout(cookie, "pro")).status).toBe(200);
    expect(f.state().checkouts.at(-1)).toMatchObject({ trialDays: 3 }); expect(f.state().checkouts.at(-1)!.trialSmall).toBeUndefined(); expect(checkOf(f, "first.last@gmail.com")).toMatchObject({ level: "low", signals: expect.arrayContaining(["scripted_signup"]) });
    const admin = await f.login("admin@example.test"), read = async () => { const all = await (await f.page(`/v1/admin/users?q=first.last&fresh=${Math.random()}`, undefined, admin)).json() as { trialAttack: object; users: Array<{ trialScore: { attack: object; signup: { score: number; facts: Array<{ fact: string; points: number }> } } }> }; return { attack: all.trialAttack, one: all.users[0]!.trialScore }; };
    const quiet = await read();
    expect(quiet.attack).toEqual({ on: false, blocked: 4, needed: 5, hours: 24 }); expect(quiet.one.attack).toEqual(quiet.attack);
    expect(quiet.one.signup.facts.find(fact => fact.fact === "scripted_signup")!.points).toBe(0); expect(quiet.one.signup.facts.reduce((sum, fact) => sum + fact.points, 0)).toBe(quiet.one.signup.score);
    f.advance(MINUTE); f.state().trialChecks!.find(row => row.accountId === "acct_gone0")!.allowedAt = f.now(); f.state().trialChecks!.push({ ...f.state().trialChecks!.find(row => row.accountId === "acct_gone1")!, id: "tc_five", accountId: "acct_five" });
    expect((await read()).attack).toMatchObject({ on: false, blocked: 4 });
    f.advance(DAY); await seesPeople(f); expect((await read()).attack).toMatchObject({ on: false, blocked: 0 });
  });
  it("someone new in the released desktop app starts the trial on either plan, right after the code or minutes later, in an attack", async () => {
    for (const wait of [2_000, 3 * MINUTE]) for (const plan of ["starter", "pro"]) {
      const f = await fixture(); underAttack(f); await seesPeople(f);
      const app = (path: string, body: unknown, token?: string) => fetch(`${f.origin}${path}`, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
      const { attempt } = await (await app("/api/cloud/app/sign-in/start", { email: "new.customer@gmail.com", deviceName: "MacBook-Pro.local", platform: "darwin", appVersion: "0.2.50" })).json() as { attempt: string };
      const code = f.mailer.outbox.findLast(mail => mail.to === "new.customer@gmail.com")!.text.match(/\b\d{8}\b/)![0], signed = await (await app("/api/cloud/app/sign-in/verify", { attempt, code })).json() as Record<string, unknown>;
      const token = Object.values(signed).find((value): value is string => typeof value === "string" && value.startsWith("omc_"))!;
      f.advance(wait); await seesPeople(f);
      expect([wait, plan, (await app("/api/cloud/desktop/checkout", { plan, source: "app_settings" }, token)).status]).toEqual([wait, plan, 200]);
      expect(f.state().checkouts.at(-1)).toMatchObject({ trialDays: 3 }); expect(checkOf(f, "new.customer@gmail.com").signals).toEqual(["fresh_account"]);
    }
  });
  it("a web checkout of an account with an app, or opened from the app, is not judged by silence", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f);
    const paired = await f.login("paired.person@gmail.com"); desktop(f, f.accountId("paired.person@gmail.com"), "kitchen-box"); expect((await f.checkout(paired, "plus")).status).toBe(200);
    const phone = await f.login("phone.person@gmail.com"); f.app.analytics.track("app_paired", { accountId: f.accountId("phone.person@gmail.com") }); expect((await f.checkout(phone, "plus")).status).toBe(200);
    const from = await f.login("from.app@gmail.com"), answer = await f.page("/v1/billing/checkout", { kind: "cart", cart: { interval: "month", license: { kind: "none" }, desktop: { kind: "shared_s", region: "us-west-2" } }, source: "app_card" }, from); expect(answer.status).toBe(200);
  });
  it.each([["sec-gpc", "1"], ["dnt", "1"]])("a browser that sends %s is not known, never unseen, then and later", async (header, value) => {
    const f = await fixture(); underAttack(f); await seesPeople(f);
    const cookie = await f.login("honest.brave@gmail.com"), cart = { kind: "cart", cart: { interval: "month", license: { kind: "none" }, desktop: { kind: "shared_s", region: "us-west-2" } } };
    expect((await f.page("/v1/billing/checkout", cart, cookie, undefined, { [header]: value })).status).toBe(200);
    expect(checkOf(f, "honest.brave@gmail.com")).toMatchObject({ quiet: true, signals: ["fresh_account"] });
    // the same person from another browser, after a restart
    await f.restart(); await seesPeople(f); f.advance(61_000); expect((await f.checkout(cookie, "plus")).status).toBe(200);
  });
  it("a person who turned analytics off is not known either", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f);
    const quiet = await f.login("quiet.person@gmail.com"), off = await fetch(`${f.origin}/v1/account/analytics`, { method: "PUT", headers: { cookie: quiet, origin: f.origin, "content-type": "application/json", [CSRF_HEADER]: f.csrf.get(quiet)! }, body: JSON.stringify({ optOut: true }) });
    expect(await off.json()).toMatchObject({ optOut: true }); expect((await f.checkout(quiet, "plus")).status).toBe(200);
  });
  it("while analytics is quiet for ten minutes, or only one other account is seen, nobody is unseen", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f); f.advance(11 * MINUTE);
    expect((await f.checkout(await f.login("during.outage@gmail.com"), "plus")).status).toBe(200);
    for (let n = 0; n < 5; n++) await seesPeople(f, 1);
    expect((await f.checkout(await f.login("one.reader@gmail.com"), "plus")).status).toBe(200);
  });
  it("silence is judged anew each time: activity, or the attack's end, gives the trial back at once, and nothing of it is held", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f);
    const late = await f.login("late.loader@gmail.com"), other = await f.login("other.loader@gmail.com");
    expect((await f.checkout(late, "plus")).status).toBe(409); expect((await f.checkout(other, "plus")).status).toBe(409); expect(await f.catalog(late)).not.toHaveProperty("trialDays");
    seen(f, "late.loader@gmail.com"); expect(await f.catalog(late)).toMatchObject({ trialDays: 3 }); decides(f);
    expect((await f.checkout(late, "plus")).status).toBe(200); expect(f.state().checkouts.at(-1)).toMatchObject({ trialDays: 3 });
    for (const row of f.state().trialChecks!) delete row.blockedAt;
    expect(await f.catalog(other)).toMatchObject({ trialDays: 3 }); expect((await f.checkout(other, "plus")).status).toBe(200); expect(f.state().checkouts.at(-1)).toMatchObject({ trialDays: 3 });
  });
  it("free days offered again take the old notice back: a later refusal is said before anything can be bought", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f); const cookie = await f.login("comes.back@gmail.com");
    expect((await f.checkout(cookie, "plus")).status).toBe(409); decides(f);
    const was = f.state().trialChecks!.map(row => row.blockedAt); for (const row of f.state().trialChecks!) delete row.blockedAt;
    expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3 }); decides(f);
    f.state().trialChecks!.forEach((row, n) => { if (was[n] !== undefined) row.blockedAt = was[n]; }); await seesPeople(f);
    expect(await f.checkout(cookie, "plus")).toMatchObject({ status: 409, body: { code: "trial_unavailable" } });
    decides(f); expect((await f.checkout(cookie, "plus")).status).toBe(200);
  });
  it("a held decision ends on its day however often the person asks", async () => {
    const f = await fixture(); await f.trial("hello@wikinime.com"); const cookie = await f.login("other@wikinime.com");
    expect((await f.checkout(cookie, "plus")).status).toBe(409);
    for (let n = 0; n < 2; n++) { f.advance(3 * DAY); expect(await f.catalog(cookie)).not.toHaveProperty("trialDays"); await f.checkout(cookie, "plus"); }
    f.advance(2 * DAY); expect(await f.catalog(cookie)).toMatchObject({ trialDays: 3 });
  });
  it("a double click never skips the notice: both halves are told, and only a click seconds later opens the paid page", async () => {
    const f = await fixture(); underAttack(f); await seesPeople(f); const cookie = await f.login("double.click@gmail.com");
    const both = await Promise.all([f.checkout(cookie, "plus"), f.checkout(cookie, "plus")]);
    expect(both.map(answer => [answer.status, answer.body.code])).toEqual(Array(2).fill([409, "trial_unavailable"])); f.advance(1_000); expect((await f.checkout(cookie, "plus")).status).toBe(409); expect(f.state().checkouts).toEqual([]);
    f.advance(2_000); expect((await f.checkout(cookie, "plus")).status).toBe(200); expect(f.state().checkouts.at(-1)!.trialDays).toBeUndefined();
  });

  const first = ["annabel", "bertrand", "cornelia", "dominique", "ferdinand"];
  /** five trials on one kind of card, all blocked */
  async function caughtCards(f: Fixture) {
    const made = []; for (const name of first) { const cookie = await f.login(`${name}@gmail.com`); made.push(await f.pay((await f.checkout(cookie, "plus")).body.checkoutId!)); }
    for (const sub of made) await f.billing.clouds.suspend(sub.cloudId!, "abuse"); f.billing.service.answerLocks(); f.advance(MINUTE); return made;
  }
  async function next(f: Fixture, email: string, known = false) { await seesPeople(f); const cookie = await f.login(email); olderBy(f, email, 10 * MINUTE); if (known) seen(f, email); const opened = await f.checkout(cookie, "plus"); expect(opened.status).toBe(200); return { cookie, sub: await f.pay(opened.body.checkoutId!) }; }

  it("a kind of card whose trials were just blocked ends an unseen account's trial as the card is told, never a seen one's; the caught days or an allow give it back", async () => {
    const f = await fixture(); const made = await caughtCards(f);
    expect((await next(f, "seen.person@gmail.com", true)).sub.trialRefused).toBeUndefined();
    const caught = await next(f, "gwendolyn@gmail.com"), other = await next(f, "henrietta@gmail.com");
    for (const one of [caught, other]) expect(one.sub).toMatchObject({ status: "ended", trialRefused: "card_used", trialCardGroup: true });
    await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toContain(caught.sub.providerSubscriptionId));
    expect((await f.sink.auditLog(50)).filter(row => row.action === "trial.card_group")).toHaveLength(2);
    expect(await f.catalog(caught.cookie)).not.toHaveProperty("trialDays");
    expect(await (await f.ops("/v1/billing/ops/trial-allow", { email: "gwendolyn@gmail.com" })).json()).toMatchObject({ trialDays: 3 });
    expect(await f.catalog(caught.cookie)).toMatchObject({ trialDays: 3 });
    const again = await f.checkout(caught.cookie, "plus"); expect((await f.pay(again.body.checkoutId!)).trialEndsAt).toEqual(expect.any(Number));
    f.advance(6 * DAY); expect(await f.catalog(other.cookie)).not.toHaveProperty("trialDays"); f.advance(1 * DAY + MINUTE); expect(await f.catalog(other.cookie)).toMatchObject({ trialDays: 3 });
    expect((await f.pay((await f.checkout(other.cookie, "plus")).body.checkoutId!)).trialEndsAt).toEqual(expect.any(Number)); expect(made).toHaveLength(5);
  });
  it("a caught kind of card comes free again: every refused account counts as one never blocked", async () => {
    const f = await fixture(); await caughtCards(f); const refused: boolean[] = [];
    for (const name of ["gwendolyn", "henrietta", "isidora", "josephine", "katarina"]) { refused.push((await next(f, `${name}@gmail.com`)).sub.trialCardGroup === true); f.advance(MINUTE); }
    expect(refused).toEqual([true, true, true, false, false]);
  });
});

it("a desktop name whose trials were just blocked is recorded, refuses nobody with an app, and adds to the next look; one many people use never does", async () => {
  const f = await fixture(), names = ["annabel", "bertrand", "cornelia", "dominique", "ferdinand"];
  for (const name of names) { const t = await f.trial(`${name}@gmail.com`); for (const box of ["kitchen-box", "studio-box"]) desktop(f, t.id, box); await f.billing.clouds.suspend(t.cloud.id, "abuse"); }
  const late = await f.trial("katarina@gmail.com");
  f.state().checkouts.find(row => row.id === late.sub.checkoutId)!.card!.country = "DE";
  // five people who never had a trial use the other name too
  for (let n = 0; n < 5; n++) desktop(f, `acct_owner${n}`, "Studio-Box");
  f.billing.service.answerLocks(); f.advance(MINUTE); await seesPeople(f);
  const before = await f.login("isidora@gmail.com"); desktop(f, f.accountId("isidora@gmail.com"), "Kitchen-Box "); await f.checkout(before, "pro");
  expect(checkOf(f, "isidora@gmail.com")).toMatchObject({ level: "low", signals: expect.arrayContaining(["caught_device"]), uncounted: ["caught_device"] });
  const common = await f.login("josephine@gmail.com"); desktop(f, f.accountId("josephine@gmail.com"), "studio-box"); await f.checkout(common, "plus"); expect(checkOf(f, "josephine@gmail.com").signals).not.toContain("caught_device");
  await f.up(late.cloud); f.advance(12 * MINUTE);
  const look = () => { f.advance(MINUTE); f.billing.service.trialUse(late.cloud, { serverId: late.cloud.serverId!, at: f.now(), cores: 2, tenMinutes: { from: f.now() - 10 * MINUTE, to: f.now(), seconds: { home: 0, bots: 0, docker: 0, browser: 0, other: 600 } }, hour: null, top: null }, { readAt: f.now(), workAt: null, upkeepAt: null }); return checkOf(f, "katarina@gmail.com").use!.signals; };
  expect(look()).not.toContain("caught_trait"); desktop(f, late.id, "kitchen-box"); expect(look()).toContain("caught_trait");
  // an account the operator vouches for is in no count
  await f.ops("/v1/billing/ops/trial-allow", { email: "annabel@gmail.com" }); expect(look()).not.toContain("caught_trait");
});

describe("a running trial that works for nobody", () => {
  const busy = (f: Fixture, cloud: StoredCloud, extra: Partial<MachineUse> = {}): MachineUse => ({ serverId: cloud.serverId!, at: f.now(), cores: 2, tenMinutes: { from: f.now() - 10 * MINUTE, to: f.now(), seconds: { home: 5, bots: 0, docker: 0, browser: 0, other: 600 } }, hour: null,
    top: { seconds: 590, cores: 1, memoryMb: 300, orphan: true, longConnection: true }, ...extra });
  const idleHome = (f: Fixture): HomeWork => ({ readAt: f.now(), workAt: null, upkeepAt: null });
  /** looks a minute apart, from when the first ten minutes are full */
  async function looks(f: Fixture, cloud: StoredCloud, count: number, work: (f: Fixture) => HomeWork = idleHome) {
    f.advance(Math.max(0, cloud.powerSince + 11 * MINUTE - f.now()));
    const answers: boolean[] = [];
    for (let n = 0; n < count; n++) { f.advance(MINUTE); await seesPeople(f); f.billing.service.trialUse(cloud, busy(f, cloud), work(f)); await new Promise(resolve => setTimeout(resolve, 5)); }
    for (let n = 0; n < 2; n++) { f.advance(MINUTE); answers.push(f.billing.service.trialUse(cloud, busy(f, cloud), work(f))); }
    return answers;
  }
  async function miner(f: Fixture, email = "hello@wikinime.com") { const t = await f.trial(email); await f.up(t.cloud); return t; }
  async function paused(f: Fixture, email?: string) { const t = await miner(f, email); expect((await looks(f, t.cloud, 1)).at(-1)).toBe(true); return t; }
  const overview = async (f: Fixture, cookie: string) => await (await f.page("/v1/billing/overview", undefined, cookie)).json() as { subscriptions: Array<Record<string, unknown>> };
  const allow = async (f: Fixture, id: string) => { const admin = await f.login("admin@example.test"); return await (await f.page(`/v1/admin/users/${id}/trial-allow`, { confirm: id }, admin)).json() as { resumed: { lostMs: number } | null; trialScore: { done: string } }; };

  it("is paused within about ten minutes: stopped with its files, never charged, told as a trial that is over, one alert, no email", async () => {
    const f = await fixture(), t = await miner(f), end = subOf(f, t.sub.id).trialEndsAt!, mails = f.mailer.outbox.length, upAt = t.cloud.powerSince;
    expect((await looks(f, t.cloud, 1)).at(-1)).toBe(true);
    const sub = subOf(f, t.sub.id), since = sub.trialHold!.since;
    expect(since - upAt).toBeLessThanOrEqual(15 * MINUTE);
    expect(sub).toMatchObject({ status: "payment_problem", cancelAtPeriodEnd: false, trialEndsAt: end, paymentProblem: { fixBy: end + 7 * DAY, trial: true, sent: ["first"] } });
    expect((await overview(f, t.cookie)).subscriptions[0]).toMatchObject({ status: "payment_problem", trialUnpaid: true, fixBy: end + 7 * DAY, trialHold: { since }, currentPeriodEnd: since });
    expect((await overview(f, t.cookie)).subscriptions[0]).not.toHaveProperty("trialEndsAt");
    const owner = { id: t.id, email: "hello@wikinime.com" }, session = await f.billing.sessionFields(owner) as { entitlement: { status: string }; clouds: Array<Record<string, unknown>> };
    expect(session.entitlement.status).toBe("inactive"); expect(session.clouds[0]).toMatchObject({ status: "payment_problem", payment: { fixBy: end + 7 * DAY, trial: true, hold: { since } } });
    await vi.waitFor(() => expect(f.billing.fake!.cancelCalls).toEqual([{ subscriptionId: t.sub.providerSubscriptionId, cancel: true }]));
    await f.run(t.cloud, () => t.cloud.status === "stopped", 10);
    expect(t.cloud).toMatchObject({ status: "stopped", suspended: null });
    await expect((async () => { const c = await f.billing.clouds.power(t.id, t.cloud.id, "on"); await f.run(t.cloud, () => false, 3); return c.status; })()).resolves.toBe("stopped");
    f.advance(2 * HOUR); for (let n = 0; n < 3; n++) { f.billing.service.answerLocks(); f.billing.service.dunning(); await f.billing.service.retryPayments(); await f.restart(); }
    expect(f.alerts(/TrialPaused/)).toHaveLength(1); expect(f.alerts(/TrialPaused/)[0]!.message).toContain("nothing was charged");
    expect((await f.sink.auditLog(50)).filter(row => row.action === "trial.paused")).toHaveLength(1);
    expect(f.mailer.outbox).toHaveLength(mails);
    expect(f.state().invoices.filter(row => row.amountCents > 0)).toEqual([]);
  });

  it("the provider's own end of it, a repeat of what it was and a failed charge change nothing; a week after the trial's end it ends like any unpaid one", async () => {
    const f = await fixture(), t = await paused(f), id = t.sub.providerSubscriptionId!, fake = f.billing.fake!, mails = f.mailer.outbox.length;
    const data = (status: string) => ({ subscription_id: id, customer: { customer_id: fake.subscriptions.get(id)!.customerId }, metadata: { checkoutId: t.sub.checkoutId, accountId: t.id }, product_id: "x", addons: [], next_billing_date: new Date(t.sub.trialEndsAt!).toISOString(), cancel_at_next_billing_date: true, status });
    let n = 0;
    for (const [type, status] of [["active", "active"], ["updated", "active"], ["on_hold", "on_hold"], ["cancelled", "cancelled"]] as const) {
      const d = fake.sign(`evt_h${n++}`, { business_id: "b", type: `subscription.${type}`, timestamp: new Date(f.now()).toISOString(), data: data(status) }); f.billing.service.handleWebhook(d.headers, d.body);
      expect([type, subOf(f, t.sub.id).status, !!subOf(f, t.sub.id).trialHold]).toEqual([type, "payment_problem", true]);
    }
    f.advance(4 * DAY); f.billing.service.dunning(); expect(subOf(f, t.sub.id).status).toBe("payment_problem");
    f.advance(6 * DAY); f.billing.service.dunning(); expect(subOf(f, t.sub.id).status).toBe("ended");
    expect(f.mailer.outbox).toHaveLength(mails); expect(f.state().invoices.filter(row => row.amountCents > 0)).toEqual([]);
  });

  it.each(["the card page a released app asks for", "a normal checkout"])("paying through %s brings the same cloud back, charged once at the checkout", async way => {
    const f = await fixture(), t = await paused(f); await f.run(t.cloud, () => t.cloud.status === "stopped", 10);
    let checkoutId: string;
    if (way.startsWith("the card")) { const answer = await f.page(`/v1/billing/subscriptions/${t.sub.id}/card`, {}, t.cookie); expect(answer.status).toBe(200); expect((await answer.json() as { url: string }).url).toBe(f.state().checkouts.at(-1)!.url); checkoutId = f.state().checkouts.at(-1)!.id; }
    else { const opened = await f.checkout(t.cookie, "plus"); expect(opened).toMatchObject({ status: 200, body: { cloudId: t.cloud.id, revives: true } }); checkoutId = opened.body.checkoutId!; }
    expect(f.state().checkouts.at(-1)!.trialDays).toBeUndefined();
    const sub = await f.pay(checkoutId);
    expect(sub).toMatchObject({ status: "active", cloudId: t.cloud.id, totalCents: 2000 }); expect(subOf(f, t.sub.id).status).toBe("ended");
    expect(f.state().subscriptions.filter(row => row.status === "active")).toHaveLength(1); expect(f.state().duplicates).toEqual([]);
    await f.billing.service.drainProviderCancels(); expect(f.billing.fake!.cancelNowCalls).toEqual([t.sub.providerSubscriptionId]);
    await f.up(t.cloud); expect(t.cloud).toMatchObject({ status: "running", destroyAt: null, subscriptionId: sub.id });
    expect((await looks(f, t.cloud, 2)).at(-1)).toBe(false);
    expect(f.state().invoices.filter(row => row.amountCents > 0)).toHaveLength(1);
    // a yes that comes after the purchase leaves the plan they bought alone
    const plans = structuredClone(f.state().subscriptions), answer = await allow(f, t.id);
    expect(answer.resumed).toBeNull(); expect(answer.trialScore.done).not.toBe("paused"); expect(f.state().subscriptions).toEqual(plans);
  });

  it.each(["plus", "pro"] as const)("a page opened to buy a paused trial back and paid after an allow takes the trial's place: one plan (%s), one cloud, one charge", async plan => {
    const f = await fixture(), t = await paused(f), opened = await f.checkout(t.cookie, plan); expect(opened.body).toMatchObject({ revives: true });
    f.advance(MINUTE); expect((await allow(f, t.id)).resumed).not.toBeNull(); await f.billing.service.drainProviderCancels();
    const sub = await f.pay(opened.body.checkoutId!); await f.billing.service.drainProviderCancels();
    expect(sub).toMatchObject({ status: "active", cloudId: t.cloud.id }); expect(subOf(f, t.sub.id).status).toBe("ended");
    expect(f.state().subscriptions.filter(row => row.status === "active")).toHaveLength(1); expect(f.state().duplicates).toEqual([]); expect(f.billing.clouds.list(t.id).filter(cloud => cloud.status !== "destroyed")).toHaveLength(1);
    expect(f.billing.fake!.cancelNowCalls).toEqual([t.sub.providerSubscriptionId]); expect(f.state().invoices.filter(row => row.amountCents > 0)).toHaveLength(1);
    await f.up(t.cloud); expect(t.cloud).toMatchObject({ status: "running", subscriptionId: sub.id });
  });

  it("never pauses a privacy browser's own container, though no bot was ever asked", async () => {
    const f = await fixture(), cookie = await f.login("honest.brave@gmail.com"), cart = { kind: "cart", cart: { interval: "month", license: { kind: "none" }, desktop: { kind: "shared_s", region: "us-west-2" } } };
    const opened = await (await f.page("/v1/billing/checkout", cart, cookie, undefined, { "sec-gpc": "1" })).json() as { checkoutId: string }, sub = await f.pay(opened.checkoutId), cloud = f.billing.clouds.get(sub.cloudId!)!;
    await f.up(cloud); f.advance(70 * MINUTE); const answers = [];
    for (let n = 0; n < 5; n++) { f.advance(MINUTE); await seesPeople(f); const hour = { from: f.now() - HOUR, to: f.now(), seconds: { home: 5, bots: 0, docker: 6800, browser: 0, other: 0 } }; answers.push(f.billing.service.trialUse(cloud, busy(f, cloud, { hour, tenMinutes: { ...hour, from: f.now() - 10 * MINUTE, seconds: { ...hour.seconds, docker: 1100 } } }), idleHome(f))); await new Promise(resolve => setTimeout(resolve, 5)); }
    expect(answers).toEqual(Array(5).fill(false)); expect(checkOf(f, "honest.brave@gmail.com").use!.signals).toEqual(expect.arrayContaining(["unexplained_hour", "detached_program", "no_bot_turn"]));
  });

  it("the operator's allow gives the time back once, renews it from the new end, and nothing scores it again", async () => {
    const f = await fixture(), t = await paused(f), end = subOf(f, t.sub.id).trialEndsAt!, mails = f.mailer.outbox.filter(mail => mail.to === "hello@wikinime.com").length;
    await f.run(t.cloud, () => t.cloud.status === "stopped", 10); await f.billing.service.drainProviderCancels();
    f.advance(5 * HOUR); const since = subOf(f, t.sub.id).trialHold!.since, lost = f.now() - since;
    expect(await allow(f, t.id)).toMatchObject({ resumed: { lostMs: lost }, trialScore: { done: "resumed" } });
    await f.billing.service.drainProviderCancels();
    expect(subOf(f, t.sub.id)).toMatchObject({ status: "active", trialEndsAt: end + lost, currentPeriodEnd: end + lost, cancelAtPeriodEnd: false, trialResumed: { lostMs: lost } });
    expect(f.billing.fake!.subscriptions.get(t.sub.providerSubscriptionId!)).toMatchObject({ nextBillingAt: end + lost, cancel: false });
    expect(await allow(f, t.id)).toMatchObject({ resumed: null }); await f.restart(); f.billing.service.answerLocks();
    expect(subOf(f, t.sub.id).trialEndsAt).toBe(end + lost);
    const cloud = f.billing.clouds.get(t.cloud.id)!; await f.up(cloud); expect(cloud.status).toBe("running");
    expect((await looks(f, cloud, 3)).at(-1)).toBe(false);
    expect(f.mailer.outbox.filter(mail => mail.to === "hello@wikinime.com")).toHaveLength(mails);
  });

  it("allow on a trial the provider already ended gives the time back and ends without a charge", async () => {
    const f = await fixture(), t = await paused(f), end = subOf(f, t.sub.id).trialEndsAt!, id = t.sub.providerSubscriptionId!;
    await f.billing.service.drainProviderCancels(); f.billing.fake!.statusOf.set(id, "cancelled"); f.advance(HOUR);
    const { resumed } = await allow(f, t.id); await f.billing.service.drainProviderCancels();
    expect(subOf(f, t.sub.id)).toMatchObject({ status: "active", trialEndsAt: end + resumed!.lostMs, cancelAtPeriodEnd: true, providerEndedAt: expect.any(Number) });
    expect(f.billing.fake!.cancelCalls).toEqual([{ subscriptionId: id, cancel: true }]);
    f.advance(4 * DAY); f.billing.service.dunning(); expect(subOf(f, t.sub.id).status).toBe("ended"); expect(f.state().invoices.filter(row => row.amountCents > 0)).toEqual([]);
  });

  it("allow while the provider is down is finished later, the date always before the renewal", async () => {
    const f = await fixture(), t = await paused(f), fake = f.billing.fake!; await f.billing.service.drainProviderCancels(); f.advance(HOUR);
    const order: string[] = [], move = fake.setNextBillingDate.bind(fake), cancel = fake.cancelAtPeriodEnd.bind(fake); let down = true;
    vi.spyOn(fake, "setNextBillingDate").mockImplementation(async (id, at) => { order.push("date"); await move(id, at); });
    vi.spyOn(fake, "cancelAtPeriodEnd").mockImplementation(async (id, value) => { order.push(`cancel ${value}`); if (down) { down = false; throw new Error("provider down"); } await cancel(id, value); });
    await allow(f, t.id); await f.billing.service.drainProviderCancels().catch(() => {});
    await vi.waitFor(async () => { f.billing.service.answerLocks(); await f.billing.service.drainProviderCancels(); expect(subOf(f, t.sub.id).trialResumed!.pending).toBeUndefined(); });
    expect(subOf(f, t.sub.id).cancelAtPeriodEnd).toBe(false); expect(order).toEqual(["date", "cancel false", "date", "cancel false"]);
  });

  it("a crash between the steps finishes later: the cloud's stop, the provider's cancel and the alert", async () => {
    const f = await fixture(), t = await miner(f);
    vi.spyOn(f.billing.fake!, "cancelAtPeriodEnd").mockRejectedValue(new Error("provider down")); const stop = vi.spyOn(f.billing.clouds, "setPaymentProblem").mockImplementation(() => { throw new Error("crashed"); });
    await looks(f, t.cloud, 1).catch(() => {});
    expect(subOf(f, t.sub.id).status).toBe("payment_problem"); expect(f.billing.clouds.get(t.cloud.id)!.paymentProblem).toBe(false); stop.mockRestore();
    delete subOf(f, t.sub.id).trialHold!.told; f.billing.store.commit(); const told = f.alerts(/TrialPaused/).map(row => row.key);
    await f.restart(); await vi.waitFor(() => { f.billing.service.answerLocks(); expect(f.state().providerCancels![0]!.completedAt).not.toBeNull(); });
    expect(f.billing.clouds.get(t.cloud.id)!.paymentProblem).toBe(true); expect(subOf(f, t.sub.id).trialHold!.told).toBe(true);
    expect(new Set([...told, ...f.alerts(/TrialPaused/).map(row => row.key)]).size).toBe(1);
  });

  it("a charge that beat the cancel gives the person what they paid for", async () => {
    const f = await fixture(), t = await paused(f);
    for (const d of f.billing.fake!.renew(t.sub.providerSubscriptionId!)) f.billing.service.handleWebhook(d.headers, d.body);
    expect(subOf(f, t.sub.id)).toMatchObject({ status: "active" }); expect(subOf(f, t.sub.id).trialHold).toBeUndefined(); expect(t.cloud.paymentProblem).toBe(false);
  });

  it("mining proven on a paused trial still blocks it, and deleting the account still works", async () => {
    const f = await fixture(), t = await miner(f), other = await miner(f, "other.person@gmail.com");
    for (const one of [t, other]) expect((await looks(f, one.cloud, 1)).at(-1)).toBe(true);
    await f.billing.clouds.suspend(t.cloud.id, "abuse"); f.billing.service.answerLocks();
    expect(subOf(f, t.sub.id)).toMatchObject({ status: "active", cancelAtPeriodEnd: true, providerEndedAt: expect.any(Number) }); expect(subOf(f, t.sub.id).trialHold).toBeUndefined();
    await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toEqual([t.sub.providerSubscriptionId]));
    await f.app.auth.deleteByEmail("other.person@gmail.com", { endBilling: true });
    await vi.waitFor(() => expect(subOf(f, other.sub.id).status).toBe("ended"));
  });

  it.each<[string, (f: Fixture) => Promise<StoredCloud>]>([
    ["a customer who paid from day one", async f => { const cookie = await f.login("ana@verve.family"); await f.checkout(cookie, "pro"); decides(f); return f.billing.clouds.get((await f.pay((await f.checkout(cookie, "pro")).body.checkoutId!)).cloudId!)!; }],
    ["a trial that turned into a paid plan", async f => { const t = await f.trial("maria.lopez@gmail.com"); f.advance(3 * DAY); for (const d of f.billing.fake!.renew(t.sub.providerSubscriptionId!)) f.billing.service.handleWebhook(d.headers, d.body); return t.cloud; }],
    ["a comp an admin gave", async f => { await f.login("maria.lopez@gmail.com"); const g = await f.billing.operator.grant({ id: f.accountId("maria.lopez@gmail.com"), email: "maria.lopez@gmail.com" }, { bundle: "pro", interval: "month", source: "admin_comp", amountCents: 0 }); return f.billing.clouds.get(subOf(f, g.subscriptionId!).cloudId!)!; }],
    ["App Review's cloud", async f => { await f.login("review@wikinime.com"); await f.ops("/v1/billing/ops/review", { email: "review@wikinime.com", grant: true }); return f.billing.clouds.list(f.accountId("review@wikinime.com"))[0]!; }],
    ["a test mail account's trial", async f => (await f.trial("run-1@qa.dusk.test")).cloud],
    ["an account the operator vouched for", async f => { const t = await f.trial("maria.lopez@gmail.com"); await f.ops("/v1/billing/ops/trial-allow", { email: "maria.lopez@gmail.com" }); return t.cloud; }],
    ["a trial in its last hour, whose charge is close", async f => { const t = await f.trial("maria.lopez@gmail.com"); await f.up(t.cloud); f.advance(t.sub.trialEndsAt! - f.now() - 30 * MINUTE); return t.cloud; }],
  ])("never pauses %s", async (_name, make) => {
    const f = await fixture(), cloud = await make(f); await f.up(cloud);
    const plan = structuredClone(subOf(f, cloud.subscriptionId!));
    expect(await looks(f, cloud, 2)).toEqual([false, false]);
    expect(subOf(f, plan.id)).toEqual(plan); expect(f.billing.fake!.cancelCalls).toEqual([]);
  });

  it("never pauses a trial whose bots worked, and only records what it would have done in watch mode", async () => {
    const f = await fixture(), t = await miner(f, "maria.lopez@gmail.com");
    expect(await looks(f, t.cloud, 2, g => ({ readAt: g.now(), workAt: g.now() - 40 * MINUTE, upkeepAt: null }))).toEqual([false, false]);
    const w = await fixture({ DUSK_TRIAL_RISK: "watch" }), m = await miner(w);
    expect(await looks(w, m.cloud, 3)).toEqual([false, false]);
    expect(subOf(w, m.sub.id)).toMatchObject({ status: "active" }); expect((await w.sink.auditLog(50)).filter(row => row.action === "trial.would_pause")).toHaveLength(1); expect(w.alerts(/TrialPaused/)).toEqual([]);
    const o = await fixture({ DUSK_TRIAL_RISK: "off" }), n = await miner(o); expect(await looks(o, n.cloud, 2)).toEqual([false, false]);
  });

  it("by default only keeps when it would have been paused and why: one line per cloud, no mail, no alert, nothing stopped", async () => {
    const said = vi.spyOn(console, "log").mockImplementation(() => {}), lines = () => said.mock.calls.filter(call => String(call[0]).includes("would be paused"));
    for (const mode of ["", "watch"]) {
      said.mockClear(); const f = await fixture({ DUSK_TRIAL_USE: mode }), t = await miner(f), mails = f.mailer.outbox.length, plan = structuredClone(subOf(f, t.sub.id));
      expect(await looks(f, t.cloud, 5)).toEqual([false, false]);
      const use = checkOf(f, "hello@wikinime.com").use!; expect(use).toMatchObject({ wouldAt: expect.any(Number), would: { score: expect.any(Number), signals: expect.arrayContaining(["unexplained_use", "no_bot_turn"]), percent: 50 } });
      // the reasons stay the ones of that look, also when its bots work later
      expect(await looks(f, t.cloud, 1, g => ({ readAt: g.now(), workAt: g.now(), upkeepAt: null }))).toEqual([false, false]); expect(checkOf(f, "hello@wikinime.com").use).toMatchObject({ score: 0, wouldAt: use.wouldAt, would: use.would });
      expect(lines()).toHaveLength(1); expect(String(lines()[0]![0])).toMatch(new RegExp(`cloud ${t.cloud.id} would be paused .*no_bot_turn.*only recorded`));
      expect(subOf(f, t.sub.id)).toEqual(plan); expect(f.mailer.outbox).toHaveLength(mails); expect(f.alerts(/TrialPaused/)).toEqual([]); expect(f.billing.fake!.cancelCalls).toEqual([]);
    }
    const off = await fixture({ DUSK_TRIAL_USE: "off" }), n = await miner(off); expect(await looks(off, n.cloud, 3)).toEqual([false, false]); expect(checkOf(off, "hello@wikinime.com").use).toBeUndefined();
    for (const risk of ["off", "watch"]) { const f = await fixture({ DUSK_TRIAL_RISK: risk }), t = await miner(f); expect(await looks(f, t.cloud, 3)).toEqual([false, false]); expect(subOf(f, t.sub.id).status).toBe("active"); }
  });

  it("looks counted while only recording count for nothing once it may pause: the first look after switching on pauses nobody", async () => {
    const f = await fixture({ DUSK_TRIAL_USE: "watch" }), t = await miner(f); expect(await looks(f, t.cloud, 5)).toEqual([false, false]); expect(checkOf(f, "hello@wikinime.com").use!.over).toBeGreaterThanOrEqual(5);
    vi.stubEnv("DUSK_TRIAL_USE", "on"); await f.restart(); const cloud = f.billing.clouds.get(t.cloud.id)!, answers: boolean[] = [];
    for (let n = 0; n < 6 && !answers.at(-1); n++) { f.advance(MINUTE); await seesPeople(f); await new Promise(resolve => setTimeout(resolve, 10)); answers.push(f.billing.service.trialUse(cloud, busy(f, cloud), idleHome(f))); if (n === 0) expect(checkOf(f, "hello@wikinime.com").use!.over).toBeLessThanOrEqual(1); }
    expect(answers[0]).toBe(false); expect(answers.at(-1)).toBe(true);
  });

  it.each([["DUSK_TRIAL_USE", "yes"], ["DUSK_MINING_WATCH", "some"]])("a wrong %s refuses to start", async (name, value) => {
    await expect(fixture({ [name]: value })).rejects.toThrow(`Invalid ${name}.`);
    // the account store's delayed write is still due: its folder goes when the test ends
    await new Promise(resolve => setTimeout(resolve, 1200));
  });

  it("the watch's own readings pause a trial once billing may, and a paying customer's reach no score", async () => {
    homeBusy = [];
    for (const [mode, ended] of [["on", "stopped"], ["watch", "running"]] as const) {
      const f = await fixture({ DUSK_TRIAL_USE: mode, DUSK_MINING_WATCH: "all" }), version = watchPackage().version, installed = new Set<string>();
      const window = (minutes: number) => ({ minutes, home: 5, turns: 0, computers: 0, browsers: 0, other: minutes * 60, top: { name: null, seconds: minutes * 60, cores: 1, memoryMb: 2100, orphan: true, outside: true, steady: true } });
      const report = JSON.stringify({ v: version, id: "a".repeat(16), ended: 0, sure: 0, cpu: [1, 2], cores: 2, traced: false, unjudged: false, spared: 0, held: 0, ten: window(10), hour: window(60) });
      f.api.onExec(({ machine, cmd }) => {
        if (cmd === watchPackage().install) { installed.add(machine.id); return { exitCode: 0, stdout: "watch installed\n" }; }
        return cmd.includes("inet dusk_pools") ? { exitCode: 0, stdout: `pools 0 0 0\n${installed.has(machine.id) ? `watch ${report}` : "miners 0 cpu 1 2 sure 0"}\n` } : null;
      });
      const t = await miner(f), payer = await f.trial("maria.lopez@gmail.com"); await f.up(payer.cloud); const paid = subOf(f, payer.sub.id); delete (paid as { trialEndsAt?: number }).trialEndsAt; delete (paid as { trialDays?: number }).trialDays;
      for (let n = 0; n < 40 && t.cloud.status === "running" && !(mode === "watch" && checkOf(f, "hello@wikinime.com").use?.wouldAt); n++) { f.advance(MINUTE); await seesPeople(f); await f.billing.clouds.reconcile(); await new Promise(resolve => setTimeout(resolve, 15)); }
      expect(installed).toContain(t.cloud.serverId ?? [...installed][0]); expect(installed.size).toBe(2);
      if (ended === "stopped") await f.run(t.cloud, () => t.cloud.status === "stopped", 10);
      expect(t.cloud.status).toBe(ended); expect(subOf(f, t.sub.id).status).toBe(ended === "stopped" ? "payment_problem" : "active"); expect(payer.cloud.managed!.pools!.use).toBeTruthy(); expect(checkOf(f, "maria.lopez@gmail.com").use).toBeUndefined(); expect(subOf(f, payer.sub.id).status).toBe("active");
    }
  });

  it("goes through the managed backend: the home's own work is noted at each power read, and a pause stops the machine at the next step", async () => {
    const f = await fixture(), t = await miner(f), managed = f.billing.clouds.managed!;
    await f.run(t.cloud, () => !!t.cloud.managed!.homeWork, 5);
    expect(t.cloud.managed!.homeWork).toMatchObject({ workAt: expect.any(Number) }); expect(managed.trialUse!(t.cloud, busy(f, t.cloud))).toBe(false); await new Promise(resolve => setTimeout(resolve, 5));
    const look = async () => { f.advance(MINUTE); await seesPeople(f); t.cloud.managed!.homeWork = idleHome(f); const answer = managed.trialUse!(t.cloud, busy(f, t.cloud)); await new Promise(resolve => setTimeout(resolve, 5)); return answer; };
    f.advance(12 * MINUTE); const answers = [await look(), await look(), await look()];
    expect(answers).toEqual([false, false, true]); expect(t.cloud.nextAttemptAt).toBe(0);
    await f.billing.clouds.reconcile(); await f.run(t.cloud, () => t.cloud.status === "stopped", 3); expect(t.cloud.status).toBe("stopped");
  });

  it("shows the operator each fact with its points in plain words, per account and per cloud", async () => {
    const f = await fixture(), t = await paused(f), admin = await f.login("admin@example.test");
    const clouds = await (await f.page("/v1/admin/clouds?status=all", undefined, admin)).json() as { clouds: Array<{ id: string; trialRisk: string; trialScore: { done: string; use: { score: number; line: number; facts: Array<{ fact: string; points: number; words: string }> } } }> };
    const row = clouds.clouds.find(item => item.id === t.cloud.id)!;
    expect(row.trialRisk).toContain("trial paused"); expect(row.trialScore).toMatchObject({ done: "paused", use: { line: 15 } });
    expect(row.trialScore.use.facts.reduce((sum, fact) => sum + fact.points, 0)).toBe(row.trialScore.use.score); expect(row.trialScore.use.facts.every(fact => /^[a-z][a-z ,]+/.test(fact.words))).toBe(true);
    const user = await (await f.page(`/v1/admin/users/${t.id}`, undefined, admin)).json() as { account: { trialScore: unknown } };
    expect(user.account.trialScore).toEqual(row.trialScore);
    expect((await f.page(`/v1/admin/users/${t.id}/trial-allow`, {}, admin)).status).toBe(400); expect((await f.page(`/v1/admin/users/${t.id}/trial-allow`, { confirm: t.id }, t.cookie)).status).toBe(403);
  });
});

it("one mailbox under other dots is the same person: its second account gets no trial of either kind, and the operator reads the address in plain words", async () => {
  const f = await fixture({ DUSK_DODO_PRODUCTS: JSON.stringify({ "trial_desktop_shared_s:month": "a", "trial_desktop_shared_s:year": "b", "trial_plan_pro:month": "c", "trial_plan_pro:year": "d" }) });
  await f.trial("quilt.maker@gmail.com"); const other = await f.login("qu.ilt.mak.er@gmail.com"), page = await f.catalog(other);
  expect(page).not.toHaveProperty("trialDays"); expect(page).not.toHaveProperty("trialPaid");
  // the free days a stranger with such an address asks for are theirs
  const stranger = await f.login("m.a.khan@gmail.com"); expect((await f.checkout(stranger, "pro")).status).toBe(200); expect(f.state().checkouts.at(-1)).toMatchObject({ trialDays: 3 });
  const admin = await f.login("admin@example.test"), users = await (await f.page("/v1/admin/users?q=khan", undefined, admin)).json() as { users: Array<{ trialScore: { signup: { facts: Array<{ words: string; points: number }> } } }> };
  expect(users.users[0]!.trialScore.signup.facts).toContainEqual({ fact: "odd_dots", words: "odd dots in the address", points: 0 });
});

describe("a paid trial for whoever gets no free one", () => {
  const PRODUCTS = { "trial_desktop_shared_s:month": "pdt_try_plus", "trial_desktop_shared_s:year": "pdt_try_plus_year", "trial_plan_pro:month": "pdt_try_pro", "trial_plan_pro:year": "pdt_try_pro_year" };
  const on = { DUSK_DODO_PRODUCTS: JSON.stringify(PRODUCTS) };
  /** a service in an attack that sells paid trials */
  async function attacked(env: Record<string, string> = {}) { const f = await fixture({ ...on, ...env }); underAttack(f); await seesPeople(f); return f; }
  async function refusedOnce(f: Fixture, email = "first.last@gmail.com", plan: "plus" | "pro" = "plus") {
    const cookie = await f.login(email), said = await f.checkout(cookie, plan);
    expect(said).toMatchObject({ status: 409, body: { code: "trial_unavailable" } }); decides(f);
    return { cookie, said: said.body.error!, id: f.accountId(email) };
  }
  async function paid(f: Fixture, email?: string, plan: "plus" | "pro" = "plus") {
    const one = await refusedOnce(f, email, plan), opened = await f.checkout(one.cookie, plan); expect(opened.status).toBe(200);
    const sub = await f.pay(opened.body.checkoutId!); return { ...one, sub, cloud: f.billing.clouds.get(sub.cloudId!)! };
  }
  const deliver = (f: Fixture, list: Array<{ headers: Record<string, string>; body: Buffer }>) => { for (const d of list) f.billing.service.handleWebhook(d.headers, d.body); };
  const full = (f: Fixture) => f.state().invoices.filter(row => row.status === "paid" && row.amountCents >= 2000);

  it("says what is charged today, after and when, never free, and only the next click opens the page; the plan then costs its normal price on the normal day", async () => {
    const f = await attacked(), { cookie, said } = await refusedOnce(f);
    expect(said).toBe("this starts plus with 3 days for $1. $1 is charged today, then $20 a month from 29 dec 2026 unless you cancel before that. tax is added where it applies. one trial per person. to go on, choose the plan again.");
    const page = await f.catalog(cookie) as { trialPaid?: unknown; trialNote?: string };
    expect(page).toMatchObject({ trialPaid: { days: 3, todayCents: 100 } }); expect(page).not.toHaveProperty("trialDays");
    expect(page.trialNote).toBe("you can try a plan for 3 days for $1. $1 is charged today, then the plan's normal price from 29 dec 2026 unless you cancel before that: plus is $20 a month or $200 a year, pro is $50 a month or $500 a year. tax is added where it applies. one trial per person. questions? write to hello@dusk.bot.");
    for (const words of [said, page.trialNote!]) expect(words).not.toMatch(/free|risk|score|attack/i);
    expect(f.state().checkouts).toEqual([]);
    const opened = await f.checkout(cookie, "plus"), start = f.now();
    expect(f.state().checkouts.at(-1)).toMatchObject({ trialDays: 3, trialFee: { cents: 100, productId: "pdt_try_plus" }, amountCents: 2000 }); expect(f.billing.fake!.sessions.get(f.state().checkouts.at(-1)!.providerSessionId!)!.cart[0]!.productId).toBe("pdt_try_plus");
    const sub = await f.pay(opened.body.checkoutId!);
    expect(sub).toMatchObject({ status: "active", totalCents: 2000, trialEndsAt: start + 3 * DAY, trialFeeCents: 100 }); expect(f.state().invoices.at(-1)).toMatchObject({ amountCents: 100, status: "paid", trialFee: true });
    expect(f.billing.service.subscriptions(sub.accountId)[0]).toMatchObject({ trialEndsAt: start + 3 * DAY, trialPaid: true });
    const mail = f.mailer.outbox.findLast(item => item.to === "first.last@gmail.com")!; expect(mail.text).toContain("3-day trial"); expect(mail.text).toMatch(/\$20.* plus tax on/); expect(mail.text).not.toMatch(/free/i);
    f.advance(3 * DAY); deliver(f, f.billing.fake!.renew(sub.providerSubscriptionId!));
    expect(full(f)).toMatchObject([{ amountCents: 2000 }]); expect(full(f)[0]).not.toHaveProperty("trialFee"); expect(subOf(f, sub.id)).toMatchObject({ status: "active" });
  });

  it("a page that said it itself opens the checkout at once; one that said it for another plan, or an hour ago, does not", async () => {
    const f = await attacked(), cookie = await f.login("first.last@gmail.com"), cart = (kind: string, license: string) => ({ kind: "cart", cart: { interval: "month", license: { kind: license }, desktop: { kind, region: "us-west-2" } } });
    expect((await f.page("/v1/billing/checkout", { ...cart("shared_s", "none"), trialPaid: true }, cookie)).status).toBe(200);
    const other = await refusedOnce(f, "second.last@gmail.com"), pro = await f.checkout(other.cookie, "pro");
    expect(pro).toMatchObject({ status: 409 }); expect(pro.body.error).toContain("then $50 a month"); f.advance(2 * HOUR); await seesPeople(f); f.app.auth.accountByEmail("second.last@gmail.com")!.createdAt = f.now(); underAttack(f);
    expect((await f.checkout(other.cookie, "plus")).status).toBe(409);
  });

  it.each(["by hand", "for mining", "by the provider"])("a miner on it is blocked %s and cancelled before the first full charge, exactly like a free trial's", async how => {
    const f = await attacked(), t = await paid(f); await f.up(t.cloud);
    if (how === "by hand") { await f.billing.clouds.suspend(t.cloud.id, "abuse"); f.billing.service.answerLocks(); }
    else if (how === "for mining") expect(f.billing.service.abuseLocked(t.cloud, "abuse_pool_tries", f.now())).toBe(true);
    else await f.locked(t.cloud);
    await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toEqual([t.sub.providerSubscriptionId]));
    expect(t.cloud.suspended).toMatch(/^abuse/); expect(subOf(f, t.sub.id)).toMatchObject({ cancelAtPeriodEnd: true, providerEndedAt: expect.any(Number) });
    f.advance(4 * DAY); f.billing.service.dunning(); expect(subOf(f, t.sub.id).status).toBe("ended"); expect(full(f)).toEqual([]);
    // it had a trial and was blocked: neither kind is offered again
    const again = await f.catalog(t.cookie); expect(again).not.toHaveProperty("trialDays"); expect(again).not.toHaveProperty("trialPaid");
  });
  it("the mining guard and the machine watch look after it like a free one, and a pause of it is brought back by an allow", async () => {
    const f = await attacked(), t = await paid(f); await f.up(t.cloud); expect(f.billing.service.freeTrial(t.cloud)).toBe(true);
    f.advance(12 * MINUTE); let answer = false;
    for (let n = 0; n < 4; n++) { f.advance(MINUTE); await seesPeople(f); answer = f.billing.service.trialUse(t.cloud, { serverId: t.cloud.serverId!, at: f.now(), cores: 2, tenMinutes: { from: f.now() - 10 * MINUTE, to: f.now(), seconds: { home: 0, bots: 0, docker: 0, browser: 0, other: 600 } }, hour: null, top: { seconds: 600, cores: 1, memoryMb: 1, orphan: true, longConnection: true } }, { readAt: f.now(), workAt: null, upkeepAt: null }); await new Promise(resolve => setTimeout(resolve, 5)); }
    expect(answer).toBe(true); expect(subOf(f, t.sub.id)).toMatchObject({ status: "payment_problem", paymentProblem: { trial: true } });
    const end = subOf(f, t.sub.id).trialEndsAt!; await f.billing.service.drainProviderCancels(); f.advance(HOUR); await f.ops("/v1/billing/ops/trial-allow", { email: "first.last@gmail.com" }); await f.billing.service.drainProviderCancels();
    expect(subOf(f, t.sub.id)).toMatchObject({ status: "active", cancelAtPeriodEnd: false, trialFeeCents: 100 }); expect(subOf(f, t.sub.id).trialEndsAt).toBeGreaterThan(end);
  });

  it("nothing starts before the charge went through: the start heard first waits, a failed charge starts nothing, a second delivery changes nothing", async () => {
    const f = await attacked(), one = await refusedOnce(f), opened = await f.checkout(one.cookie, "plus"), fake = f.billing.fake!; fake.activeFirst = true;
    const stored = f.state().checkouts.find(row => row.id === opened.body.checkoutId)!, [active, payment] = fake.complete(stored.providerSessionId!) as Array<{ headers: Record<string, string>; body: Buffer }>;
    const failed = JSON.parse(payment!.body.toString("utf8")) as { type: string; data: Record<string, unknown> }; deliver(f, [fake.sign("evt_failed", { ...failed, type: "payment.failed", data: { ...failed.data, payment_id: "pay_failed" } })]);
    deliver(f, [active!]);
    const sub = f.state().subscriptions.at(-1)!, cloud = () => f.billing.clouds.get(sub.cloudId!)!;
    expect(sub).toMatchObject({ status: "pending", feeWait: expect.any(Object) }); await f.billing.clouds.reconcile(); expect(cloud().status).toBe("checkout"); expect((await overviewOf(f, one.cookie)).clouds).toEqual([]);
    // half an hour later the charge lands late, after a restart
    f.advance(HOUR / 2 + MINUTE); f.billing.service.expireLapsed(); await f.restart(); const again = (id: string, d: { body: Buffer }) => f.billing.fake!.sign(id, d.body); deliver(f, [again("evt_paid", payment!)]);
    const live = () => f.state().subscriptions.find(row => row.id === sub.id)!; expect(live()).toMatchObject({ status: "active", trialEndsAt: expect.any(Number) }); expect(live()).not.toHaveProperty("feeWait"); expect(cloud().status).toBe("provisioning");
    const before = structuredClone(f.state().subscriptions), money = structuredClone(f.state().invoices), mails = f.mailer.outbox.length;
    deliver(f, [again("evt_paid", payment!), again("evt_paid2", payment!), again("evt_active2", active!)]);
    expect(f.state().subscriptions.map(({ version: _v, updatedAt: _u, lastEventAt: _l, ...row }) => row)).toEqual(before.map(({ version: _v, updatedAt: _u, lastEventAt: _l, ...row }) => row)); expect(f.state().invoices).toEqual(money); expect(f.mailer.outbox).toHaveLength(mails);
    expect((f.state().ledger ?? []).filter(row => row.type === "subscription.active")).toHaveLength(1);
  });
  it("a charge that is never heard of is read back from the provider, or the start is let go and cancelled there before the full price", async () => {
    for (const found of [true, false]) {
      const f = await attacked(), one = await refusedOnce(f), opened = await f.checkout(one.cookie, "plus"), fake = f.billing.fake!; fake.activeFirst = true;
      const stored = f.state().checkouts.find(row => row.id === opened.body.checkoutId)!, [active, payment] = fake.complete(stored.providerSessionId!); deliver(f, [active!]);
      const sub = f.state().subscriptions.at(-1)!, data = (JSON.parse(payment!.body.toString("utf8")) as { data: Record<string, unknown> }).data;
      (fake as unknown as { list: unknown }).list = async (what: string) => what === "payments" && found ? [{ ...data, status: "succeeded" }] : [];
      await f.billing.service.settleFees(); expect(sub.status).toBe("pending"); f.advance(3 * MINUTE); await f.billing.service.settleFees();
      if (found) { expect(subOf(f, sub.id)).toMatchObject({ status: "active", trialFeeCents: 100 }); continue; }
      expect(subOf(f, sub.id).status).toBe("pending"); f.advance(DAY); await f.billing.service.settleFees(); expect(subOf(f, sub.id).status).toBe("ended");
      await vi.waitFor(() => expect(fake.cancelNowCalls).toEqual([sub.providerSubscriptionId])); expect(f.state().invoices).toEqual([]);
    }
  });
  it("webhooks that land while the page is still being made find their checkout", async () => {
    const f = await attacked(), one = await refusedOnce(f), fake = f.billing.fake!, make = fake.createCheckout.bind(fake);
    vi.spyOn(fake, "createCheckout").mockImplementation(async input => { const page = await make(input); deliver(f, fake.complete(page.sessionId)); return page; });
    expect((await f.checkout(one.cookie, "plus")).status).toBe(200); expect(f.state().subscriptions.at(-1)).toMatchObject({ status: "active", trialFeeCents: 100 });
  });

  it("whoever already had a trial by mailbox gets neither", async () => {
    const f = await fixture(on); await f.trial("leo.dev@gmail.com"); underAttack(f); await seesPeople(f);
    const page = await f.catalog(await f.login("leodev+again@googlemail.com")); expect(page).not.toHaveProperty("trialDays"); expect(page).not.toHaveProperty("trialPaid");
  });
  it("a family's one card: the second free trial is refused before any charge, the paid one is offered instead and runs with that same card", async () => {
    const f = await fixture(on); await f.trial("leo.dev@gmail.com", "plus", undefined, "4242");
    const cookie = await f.login("nora.dev@gmail.com"), first = await f.pay((await f.checkout(cookie, "plus")).body.checkoutId!, "4242");
    expect(first).toMatchObject({ status: "ended", trialRefused: "card_used" }); expect(f.state().invoices.filter(row => row.amountCents > 0)).toEqual([]);
    expect(await f.catalog(cookie)).toMatchObject({ trialPaid: { days: 3, todayCents: 100 } }); expect((await f.checkout(cookie, "plus")).status).toBe(409); decides(f);
    expect(await f.pay((await f.checkout(cookie, "plus")).body.checkoutId!, "4242")).toMatchObject({ status: "active", trialFeeCents: 100, trialEndsAt: expect.any(Number) });
  });
  it.each(["card", "account"])("only a block for abuse stops a paid trial after its charge: of the %s", async what => {
    const f = await fixture(on), bad = await f.trial("hello@wikinime.com", "plus", undefined, "4242"); underAttack(f); await seesPeople(f);
    if (what === "card") { await f.billing.clouds.suspend(bad.cloud.id, "abuse"); f.billing.service.answerLocks(); }
    const one = await refusedOnce(f, "other.person@gmail.com"), opened = await f.checkout(one.cookie, "plus"), mails = f.mailer.outbox.length;
    if (what === "account") f.state().trialChecks!.find(row => row.accountId === one.id)!.blockedAt = f.now();
    const sub = await f.pay(opened.body.checkoutId!, what === "card" ? "4242" : "5555"), warned = vi.mocked(console.warn).mock.calls.flat().join(" ");
    expect(sub).toMatchObject({ status: "ended", trialRefused: "card_used" }); await vi.waitFor(() => expect(f.billing.fake!.cancelNowCalls).toContain(sub.providerSubscriptionId)); expect(f.billing.fake!.refundCalls).toEqual([]);
    expect(warned).toContain(`did not start: ${what === "card" ? "its card belongs to an account that is" : "its account is"} blocked for abuse`); expect(f.mailer.outbox).toHaveLength(mails); expect(await f.catalog(one.cookie)).not.toHaveProperty("trialPaid");
  });
  it("a refused kind of card may start the paid trial with that very card; its free one stays refused", async () => {
    const f = await fixture(on), cookie = await f.login("mei.lin@gmail.com"), opened = await f.checkout(cookie, "plus"), fake = f.billing.fake!;
    const settle = (id: string) => { fake.card = { network: "unionpay", last4: "7777", type: "debit", country: "CN" }; deliver(f, fake.complete(f.state().checkouts.find(row => row.id === id)!.providerSessionId!)); return f.state().subscriptions.find(row => row.checkoutId === id)!; };
    expect(settle(opened.body.checkoutId!)).toMatchObject({ status: "ended", trialCardRegion: true }); f.advance(MINUTE);
    const page = await f.catalog(cookie); expect(page).toMatchObject({ trialPaid: { days: 3, todayCents: 100 } });
    const owner = { id: f.accountId("mei.lin@gmail.com"), email: "mei.lin@gmail.com" }, session = await f.billing.sessionFields(owner) as { offer: { trialRefused?: string; plans: Array<Record<string, unknown>> } };
    expect(session.offer).not.toHaveProperty("trialRefused"); expect(session.offer.plans.map(plan => [plan.tier, plan.trialDays, plan.trialPaid])).toEqual([["starter", undefined, { days: 3, todayCents: 100 }], ["pro", undefined, { days: 3, todayCents: 100 }], ["team", undefined, undefined]]);
    expect((await f.checkout(cookie, "plus")).status).toBe(409); decides(f);
    expect(settle((await f.checkout(cookie, "plus")).body.checkoutId!)).toMatchObject({ status: "active", trialFeeCents: 100, trialEndsAt: expect.any(Number) });
  });

  it("released apps, which can't show the words, are sent to the plans page and never told it is free; one that shows them opens it", async () => {
    const f = await fixture(on), ask = (body: unknown, token: string) => fetch(`${f.origin}/api/cloud/desktop/checkout`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    await f.trial("hello@wikinime.com");
    const start = await (await fetch(`${f.origin}/api/cloud/app/sign-in/start`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "other@wikinime.com", deviceName: "a computer", platform: "darwin", appVersion: "0.2.50" }) })).json() as { attempt: string };
    const code = f.mailer.outbox.findLast(mail => mail.to === "other@wikinime.com")!.text.match(/\b\d{8}\b/)![0], signed = await (await fetch(`${f.origin}/api/cloud/app/sign-in/verify`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ attempt: start.attempt, code }) })).json() as Record<string, unknown>;
    const token = Object.values(signed).find((value): value is string => typeof value === "string" && value.startsWith("omc_"))!;
    for (let n = 0; n < 2; n++) { const answer = await ask({ plan: "starter", source: "app_settings" }, token); expect(answer.status).toBe(n ? 200 : 404); if (!n) { expect(await answer.json()).toEqual({ error: "trial_on_web", message: expect.stringContaining("$1 is charged today") }); f.state().checkouts.length = 1; } decides(f); }
  });

  it("without the products, or switched off, everything is as before", async () => {
    for (const env of [{}, { ...on, DUSK_TRIAL_PAID: "off" }, { DUSK_DODO_PRODUCTS: JSON.stringify({ "trial_plan_pro:month": "pdt_try_pro" }) }] as Array<Record<string, string>>) {
      const f = await fixture(env); underAttack(f); await seesPeople(f); const { cookie, said } = await refusedOnce(f);
      expect(said).toContain("paid from day one"); expect(await f.catalog(cookie)).not.toHaveProperty("trialPaid");
      const sub = await f.pay((await f.checkout(cookie, "plus")).body.checkoutId!); expect(sub).toMatchObject({ status: "active", totalCents: 2000 }); expect(sub.trialEndsAt).toBeUndefined();
    }
    await expect(fixture({ DUSK_TRIAL_PAID: "maybe" })).rejects.toThrow("DUSK_TRIAL_PAID");
    // the service that did not start leaves its store open: its one late write needs the folder still there
    await new Promise(resolve => setTimeout(resolve, 1_100));
  });
  it("ordinary people keep the free trial and see nothing new", async () => {
    const f = await attacked(), cookie = await f.login("maria.lopez@gmail.com"); seen(f, "maria.lopez@gmail.com");
    const page = await f.catalog(cookie); expect(page).toMatchObject({ trialDays: 3 }); expect(page).not.toHaveProperty("trialPaid"); expect(page).not.toHaveProperty("trialNote");
    const sub = await f.pay((await f.checkout(cookie, "plus")).body.checkoutId!); expect(sub.trialFeeCents).toBeUndefined(); expect(f.state().invoices.at(-1)!.amountCents).toBe(0);
  });

  it("a page opened before the switch went off still starts what was paid for", async () => {
    const f = await attacked(), one = await refusedOnce(f), opened = await f.checkout(one.cookie, "plus"), deliveries = f.billing.fake!.complete(f.state().checkouts.at(-1)!.providerSessionId!);
    vi.stubEnv("DUSK_DODO_PRODUCTS", undefined); vi.stubEnv("DUSK_TRIAL_PAID", "off"); await f.restart();
    for (const d of deliveries) { const out = f.billing.fake!.sign(d.headers["webhook-id"]!, d.body); f.billing.service.handleWebhook(out.headers, out.body); }
    expect(f.state().subscriptions.find(row => row.checkoutId === opened.body.checkoutId)).toMatchObject({ status: "active", trialFeeCents: 100 });
  });

  it("is the same plan everywhere: changed inside the trial for nothing now, never bought twice, cancelled to its end, and its failed first full charge is an unpaid trial", async () => {
    const f = await attacked(), t = await paid(f), account = { id: t.id, email: "first.last@gmail.com" }, service = f.billing.service, pro = service.quote({ interval: "month", license: { kind: "solo" }, desktop: { kind: "shared_m", region: "us-west-2" } }).cart;
    expect(await f.checkout(t.cookie, "plus")).toMatchObject({ status: 409, body: { code: "already_subscribed" } });
    const shown = await service.previewChange(account, t.sub.id, pro); expect(shown).toMatchObject({ timing: "trial", chargeNowCents: 0, nextChargeCents: 5000, trialPaid: true });
    expect((await service.change(account, t.sub.id, shown.confirmation)).subscription).toMatchObject({ bundle: "pro", trialPaid: true }); expect(f.billing.fake!.changeCalls.at(-1)).toMatchObject({ productId: "plan_pro:month", mode: "trial" });
    f.advance(3 * DAY); deliver(f, f.billing.fake!.fail(t.sub.providerSubscriptionId!)); expect(service.subscriptions(t.id)[0]).toMatchObject({ status: "payment_problem", trialUnpaid: true });
    const g = await attacked(), u = await paid(g); await g.billing.service.cancel({ id: u.id, email: "first.last@gmail.com" }, u.sub.id); expect(subOf(g, u.sub.id)).toMatchObject({ status: "active", cancelAtPeriodEnd: true });
  });
  it("a second paid page paid late is cancelled, and its charge is left to the operator", async () => {
    const f = await attacked(), one = await refusedOnce(f), first = await f.checkout(one.cookie, "plus"); f.advance(2 * MINUTE); await seesPeople(f); f.app.auth.accountByEmail("first.last@gmail.com")!.createdAt = f.now();
    const second = await f.checkout(one.cookie, "plus"); expect(second.body.checkoutId).not.toBe(first.body.checkoutId); await f.pay(second.body.checkoutId!);
    deliver(f, f.billing.fake!.complete(f.state().checkouts.find(row => row.id === first.body.checkoutId)!.providerSessionId!)); await f.billing.service.drainProviderCancels();
    expect(f.state().subscriptions.filter(row => row.status === "active")).toHaveLength(1); expect(f.billing.fake!.cancelNowCalls).toHaveLength(1); expect(f.billing.fake!.refundCalls).toEqual([]);
  });

  type Sent = { type: string; data: Record<string, any> };
  const bodyOf = (d: { body: Buffer }) => JSON.parse(d.body.toString("utf8")) as Sent;
  const permutations = <T,>(list: T[]): T[][] => list.length < 2 ? [list] : list.flatMap((item, n) => permutations([...list.slice(0, n), ...list.slice(n + 1)]).map(rest => [item, ...rest]));
  /** what a paid page sends, each stamped with its own second; nothing is delivered */
  async function pageOf(f: Fixture, cookie: string, plan: "plus" | "pro" = "plus") {
    const opened = await f.checkout(cookie, plan); expect(opened.status).toBe(200); const stored = f.state().checkouts.find(row => row.id === opened.body.checkoutId)!;
    const [payment, active] = f.billing.fake!.complete(stored.providerSessionId!).map(bodyOf) as [Sent, Sent];
    return { id: stored.id, payment, active, sub: () => f.state().subscriptions.find(row => row.checkoutId === stored.id) };
  }
  const sentAt = (f: Fixture, name: string, sent: Sent, at: number) => f.billing.fake!.sign(name, { business_id: "fake_business", timestamp: new Date(at).toISOString(), ...sent });

  it.each([["subscription.updated", "subscription.plan_changed"], ["subscription.updated", "payment.processing"], ["subscription.renewed", "subscription.updated"], ["subscription.updated", "payment.failed"]])("whatever else the provider says between the start and the charge, in any order and twice, whoever paid $1 has a running trial and one receipt (%s, %s)", async (...others) => {
    const f = await attacked();
    for (const [n, order] of permutations([0, 1, 2, 3]).entries()) {
      const email = `${["ada", "ben", "cleo", "dan"][n % 4]}.${["moor", "field", "brook", "stone", "marsh", "heath"][n >> 2]}@gmail.com`; await seesPeople(f); f.billing.fake!.card = null;
      const one = await refusedOnce(f, email), page = await pageOf(f, one.cookie), base = f.now();
      const sent = [page.active, ...others.map(type => type.startsWith("payment.") ? { type, data: { ...page.payment.data, payment_id: `pay_other_${n}` } } : { type, data: page.active.data }), page.payment];
      const list = order.map(k => sentAt(f, `evt_${n}_${k}`, sent[k]!, base + k * 1000)); deliver(f, list); deliver(f, list.map((d, k) => f.billing.fake!.sign(`again_${n}_${k}`, d.body)));
      expect(page.sub(), `${order}`).toMatchObject({ status: "active", trialEndsAt: expect.any(Number), trialFeeCents: 100 }); expect(page.sub()).not.toHaveProperty("feeWait"); expect(f.billing.clouds.get(page.sub()!.cloudId!)!.status).not.toBe("checkout");
      await vi.waitFor(() => expect(f.mailer.outbox.filter(mail => mail.to === email && /3-day trial/.test(mail.text))).toHaveLength(1));
    }
  }, 30_000);

  it("a button that said $1 never opens another price: the answer says what is true, for the switch gone off, a free trial back and a plan beside a running one", async () => {
    const ask = (f: Fixture, cookie: string, plan: "plus" | "pro", trialPaid: unknown) => f.page("/v1/billing/checkout", { kind: "cart", cart: { interval: "month", license: { kind: plan === "pro" ? "solo" : "none" }, desktop: { kind: plan === "pro" ? "shared_m" : "shared_s", region: "us-west-2" } }, trialPaid }, cookie);
    const f = await attacked(), t = await paid(f), made = f.state().checkouts.length;
    for (const flag of [true, "asked", true]) { const answer = await ask(f, t.cookie, "pro", flag); expect(answer.status).toBe(409); expect(await answer.json()).toMatchObject({ code: "trial_unavailable", terms: true, error: "there is no trial on this one. pro is $50 a month, charged from today, as a second plan beside the one you have. tax is added where it applies. to go on, choose the plan again." }); decides(f); }
    expect(f.state().checkouts).toHaveLength(made);
    // refused for its card, then the switch goes off
    const g = await fixture(on); await g.trial("leo.dev@gmail.com", "plus", undefined, "4242"); const cookie = await g.login("nora.dev@gmail.com"); await g.pay((await g.checkout(cookie, "plus")).body.checkoutId!, "4242"); expect(await g.catalog(cookie)).toHaveProperty("trialPaid");
    vi.stubEnv("DUSK_TRIAL_PAID", "off"); await g.restart(); const off = await ask(g, cookie, "plus", true); expect(off.status).toBe(409); expect((await off.json() as { error: string }).error).toContain("plus is $20 a month, charged from today. tax"); expect((await g.checkout(cookie, "plus")).status).toBe(200);
    vi.stubEnv("DUSK_TRIAL_PAID", undefined); const h = await fixture(on), free = await ask(h, await h.login("maria.lopez@gmail.com"), "plus", true); expect(free.status).toBe(409); expect((await free.json() as { error: string }).error).toContain("your trial is free: plus costs nothing for 3 days, then $20 a month from 29 dec 2026");
    // "asked" said the charge today and not the one after, so the terms are said first
    const k = await attacked(), first = await k.login("first.last@gmail.com"), said = await ask(k, first, "plus", "asked"); expect(said.status).toBe(409); expect((await said.json() as { error: string }).error).toContain("then $20 a month"); decides(k); expect((await ask(k, first, "plus", "asked")).status).toBe(200);
  });

  it("a replaced page is closed at the provider; one that was just paid stops a second page from opening", async () => {
    const f = await attacked(), one = await refusedOnce(f), first = await f.checkout(one.cookie, "plus"), session = f.state().checkouts.at(-1)!.providerSessionId!; expect((await f.checkout(one.cookie, "pro")).status).toBe(409); decides(f);
    expect((await f.checkout(one.cookie, "pro")).status).toBe(200); expect(f.billing.fake!.closed).toEqual([session]); expect(f.state().checkouts.find(row => row.id === first.body.checkoutId)).toMatchObject({ status: "expired", pageClosed: true });
    f.billing.fake!.closeAnswer = "paid"; f.advance(2 * MINUTE); const stopped = await f.checkout(one.cookie, "pro"); expect(stopped).toMatchObject({ status: 409, body: { code: "checkout_open" } });
    f.billing.fake!.closeAnswer = "unavailable"; f.advance(2 * MINUTE); expect((await f.checkout(one.cookie, "pro")).status).toBe(200);
  });
  it.each(["the old page first", "the new page first", "both starts first"])("two pages paid anyway, another plan on each: one runs, the other is cancelled before its full price, and the owner is told (%s)", async how => {
    const f = await attacked(), one = await refusedOnce(f); f.billing.fake!.closeAnswer = "unavailable";
    const a = await pageOf(f, one.cookie, "plus"); await f.checkout(one.cookie, "pro"); decides(f); const b = await pageOf(f, one.cookie, "pro"), at = f.now();
    // dodo knows a person by their email: both pages are one customer's
    for (const sent of [b.payment, b.active]) sent.data.customer = a.payment.data.customer;
    const send = (name: string, sent: Sent) => deliver(f, [sentAt(f, name, sent, at)]);
    if (how === "both starts first") { send("1", a.active); send("2", b.active); send("3", b.payment); send("4", a.payment); }
    else for (const [n, page] of (how === "the old page first" ? [a, b] : [b, a]).entries()) { send(`p${n}`, page.payment); send(`s${n}`, page.active); }
    const kept = how === "the old page first" ? a : b, gone = kept === a ? b : a; await f.billing.service.drainProviderCancels();
    expect(f.state().subscriptions.filter(row => row.status === "active").map(row => row.checkoutId)).toEqual([kept.id]); expect(f.billing.fake!.cancelNowCalls).toEqual([gone.active.data.subscription_id]); expect(f.billing.fake!.refundCalls).toEqual([]);
    expect(vi.mocked(console.warn).mock.calls.flat().join("\n")).toMatch(/ALERT (payment|paid trial) .* refund it by hand/);
  });

  it("a charge in another currency counts at what it settles for, also when it is read back from the provider", async () => {
    const f = await attacked(), one = await refusedOnce(f), page = await pageOf(f, one.cookie), fake = f.billing.fake!; deliver(f, [sentAt(f, "1", page.active, f.now())]);
    const listed = { ...page.payment.data, status: "succeeded", currency: "INR", total_amount: 9900 };
    Object.assign(fake, { list: async (what: string) => what === "payments" ? [listed] : [], payment: async () => ({ ...listed, tax: 1500, settlement_amount: 118, settlement_tax: 18, settlement_currency: "USD" }) });
    f.advance(3 * MINUTE); await f.billing.service.settleFees(); expect(page.sub()).toMatchObject({ status: "active", trialFeeCents: 100 }); expect(f.state().invoices.at(-1)).toMatchObject({ amountCents: 118, taxCents: 18, currency: "USD", trialFee: true });
  });

  it("a start that is lost is asked for, and only then does the receipt say that the trial started; one that never comes is told to the owner once", async () => {
    const f = await attacked(), one = await refusedOnce(f), page = await pageOf(f, one.cookie), fake = f.billing.fake!, mails = f.mailer.outbox.length; deliver(f, [sentAt(f, "1", page.payment, f.now())]);
    expect(page.sub()).toBeUndefined(); expect(f.mailer.outbox).toHaveLength(mails);
    let there = false; Object.assign(fake, { list: async (what: string) => what === "subscriptions" && there ? [{ ...page.active.data, status: "active", created_at: new Date(f.now()).toISOString() }] : [] });
    const alerts = () => vi.mocked(console.warn).mock.calls.flat().filter(line => /never started/.test(String(line)));
    f.advance(3 * MINUTE); await f.billing.service.recoverUnapplied({ timer: true }); expect(page.sub()).toBeUndefined(); expect(alerts()).toEqual([]);
    f.advance(DAY); for (let n = 0; n < 3; n++) { await f.billing.service.recoverUnapplied({ timer: true }); f.advance(HOUR); } expect(alerts()).toHaveLength(1);
    there = true; await f.billing.service.recoverUnapplied({ timer: true }); expect(page.sub()).toMatchObject({ status: "active", trialFeeCents: 100 }); await vi.waitFor(() => expect(f.mailer.outbox.slice(mails).filter(mail => /3-day trial/.test(mail.text))).toHaveLength(1));
  });

  it("somebody who paid two pages can buy again the same day: the settled second one holds nothing up", async () => {
    const f = await attacked(), one = await refusedOnce(f); f.billing.fake!.closeAnswer = "unavailable"; const a = await pageOf(f, one.cookie, "plus"); await f.checkout(one.cookie, "pro"); decides(f); const b = await pageOf(f, one.cookie, "pro");
    for (const page of [a, b]) deliver(f, [sentAt(f, `p${page.id}`, page.payment, f.now()), sentAt(f, `s${page.id}`, page.active, f.now())]); await f.billing.service.drainProviderCancels(); expect(f.state().duplicates!.map(row => row.checkoutId)).toEqual([b.id]);
    f.billing.fake!.closeAnswer = "paid"; f.advance(HOUR); expect((await f.checkout(one.cookie, "pro")).status).toBe(200); expect(f.state().checkouts.at(-1)!.replaces ?? []).not.toContain(b.id);
  });
  /** the provider's lists, and how often each was asked */
  function lists(f: Fixture, subscriptions: () => unknown[], payments: () => unknown[] = () => []) { const asked: string[] = [], fake = f.billing.fake!; Object.assign(fake, { list: async (what: string) => { asked.push(what); return what === "subscriptions" ? subscriptions() : what === "payments" ? payments() : []; } }); vi.spyOn(fake, "subscription"); return asked; }
  const live = (f: Fixture, page: { active: Sent }) => ({ ...page.active.data, status: "active", created_at: new Date(f.now()).toISOString() });
  it("both webhooks lost: closing the page hears that it was paid, and its plan starts without a restart", async () => {
    const f = await attacked(), one = await refusedOnce(f), page = await pageOf(f, one.cookie); lists(f, () => [live(f, page)], () => [{ ...page.payment.data, status: "succeeded" }]);
    f.billing.fake!.closeAnswer = "paid"; f.advance(2 * MINUTE); expect(await f.checkout(one.cookie, "plus")).toMatchObject({ status: 409, body: { code: "checkout_open" } });
    await vi.waitFor(() => expect(page.sub()).toMatchObject({ status: "pending", feeWait: expect.any(Object) })); f.advance(3 * MINUTE); await f.billing.service.settleFees(); expect(page.sub()).toMatchObject({ status: "active", trialFeeCents: 100 });
  });
  it("both webhooks lost and the person gone: the timer finds the plan, asks at most every ten minutes for all pages together, and never about old ones", async () => {
    const f = await attacked(), one = await refusedOnce(f), page = await pageOf(f, one.cookie), asked = lists(f, () => [live(f, page)]), pass = () => f.billing.service.recoverUnapplied({ timer: true });
    await pass(); expect(asked).toEqual([]); f.advance(3 * MINUTE); expect(await pass()).toEqual({ recovered: 0 }); expect(page.sub()).toMatchObject({ status: "pending", feeWait: expect.any(Object) }); expect(asked).toEqual(["subscriptions"]);
    const g = await attacked(), two = await refusedOnce(g); await pageOf(g, two.cookie); const quiet = lists(g, () => []); g.advance(3 * MINUTE);
    for (let n = 0; n < 20; n++) { await g.billing.service.recoverUnapplied({ timer: true }); g.advance(MINUTE); } expect(quiet).toHaveLength(2);
    // until an hour after it closed, for one paid at the very end (here at 24 and 25 hours), and then never
    g.advance(DAY); for (let n = 0; n < 5; n++) { await g.billing.service.recoverUnapplied({ timer: true }); g.advance(HOUR); } expect(quiet).toHaveLength(4);
  });
  it.each(["a second $1", "the full price"])("the timer reads the charge of a second plan before it cancels it, and a webhook that comes after changes nothing (%s)", async what => {
    const f = await attacked(), one = await refusedOnce(f), fake = f.billing.fake!; fake.closeAnswer = "unavailable";
    const a = await pageOf(f, one.cookie), fee = what === "a second $1"; f.advance(2 * MINUTE); await seesPeople(f); f.app.auth.accountByEmail("first.last@gmail.com")!.createdAt = f.now(); const b = await pageOf(f, one.cookie);
    if (!fee) { delete f.state().checkouts.find(row => row.id === b.id)!.trialFee; delete f.state().checkouts.find(row => row.id === b.id)!.trialDays; b.payment.data.total_amount = 2000; fake.payments.set(b.payment.data.payment_id, { amount: 2000, currency: "USD" }); }
    for (const sent of [b.payment, b.active]) sent.data.customer = a.payment.data.customer; deliver(f, [sentAt(f, "1", a.payment, f.now()), sentAt(f, "2", a.active, f.now())]);
    let there = false; const asked = lists(f, () => [live(f, b)], () => there ? [{ ...b.payment.data, status: "succeeded" }] : []), told = () => vi.mocked(console.warn).mock.calls.flat().filter(line => /charge of a second paid trial/.test(String(line))).length;
    f.advance(3 * MINUTE); await f.billing.service.recoverUnapplied({ timer: true }); expect(f.state().duplicates).toEqual([]); expect(fake.cancelNowCalls).toEqual([]);
    there = true; f.advance(11 * MINUTE); await f.billing.service.recoverUnapplied({ timer: true }); await f.billing.service.drainProviderCancels();
    const settled = () => { expect(f.state().duplicates).toMatchObject([{ checkoutId: b.id, cancelledAt: expect.any(Number) }]); expect(fake.cancelNowCalls).toEqual([b.active.data.subscription_id]); expect(told()).toBe(fee ? 1 : 0); expect(fake.refundCalls).toEqual(fee ? [] : [{ paymentId: b.payment.data.payment_id, reason: "duplicate_subscription" }]); expect(f.state().subscriptions.filter(row => row.status === "active").map(row => row.checkoutId)).toEqual([a.id]); };
    settled(); expect(asked).toEqual(["subscriptions", "payments", "subscriptions", "payments"]); expect(fake.subscription).not.toHaveBeenCalled();
    deliver(f, [sentAt(f, "3", b.payment, f.now()), sentAt(f, "4", b.active, f.now()), sentAt(f, "5", b.payment, f.now())]); await f.billing.service.drainProviderCancels(); settled();
  });
  /** one plan running and a second page paid at the provider, neither webhook of which came */
  async function second() {
    const f = await attacked(), one = await refusedOnce(f), fake = f.billing.fake!; fake.closeAnswer = "unavailable"; const a = await pageOf(f, one.cookie); f.advance(2 * MINUTE); await seesPeople(f); f.app.auth.accountByEmail("first.last@gmail.com")!.createdAt = f.now(); const b = await pageOf(f, one.cookie);
    deliver(f, [sentAt(f, "1", a.payment, f.now()), sentAt(f, "2", a.active, f.now())]); const row = f.state().checkouts.find(item => item.id === b.id)!; delete row.trialFee; delete row.trialDays; b.payment.data.total_amount = 2000; fake.payments.set(b.payment.data.payment_id, { amount: 2000, currency: "USD" });
    const pass = async () => { await f.billing.service.recoverUnapplied({ timer: true }); await f.billing.service.drainProviderCancels(); }, said = () => vi.mocked(console.warn).mock.calls.flat().filter(line => /ALERT duplicate/.test(String(line))).join("\n");
    return { f, fake, b, pass, said, gone: b.active.data.subscription_id as string, paid: { ...b.payment.data, status: "succeeded" } };
  }
  const broken = async () => { throw new Error("503"); };
  it("a second plan whose charge can't be read is cancelled after twelve hours, told once as not refunded yet, and refunded once whenever it can be, past day 30 too", async () => {
    const { f, fake, b, pass, said, gone, paid } = await second(), tries = vi.fn(broken); Object.assign(fake, { list: async () => [live(f, b)], paymentsOf: tries });
    f.advance(3 * MINUTE); await pass(); f.advance(11 * HOUR); await pass(); expect(fake.cancelNowCalls).toEqual([]); expect(said()).toBe("");
    f.advance(HOUR); await pass(); expect(fake.cancelNowCalls).toEqual([gone]); expect(fake.refundCalls).toEqual([]); expect(said()).toContain("not refunded yet"); const told = said(), asked = tries.mock.calls.length;
    await pass(); f.advance(9 * MINUTE); await pass(); expect(tries).toHaveBeenCalledTimes(asked); for (let n = 0; n < 40; n++) { f.advance(DAY); await pass(); } expect(tries).toHaveBeenCalledTimes(asked + 40); await f.restart(); Object.assign(f.billing.fake!, { list: async () => [], paymentsOf: async () => [paid] });
    const after = f.billing.fake!; after.payments.set(b.payment.data.payment_id, { amount: 2000, currency: "USD" }); f.advance(11 * MINUTE); await pass(); expect(after.refundCalls).toEqual([{ paymentId: b.payment.data.payment_id, reason: "duplicate_subscription" }]);
    f.advance(HOUR); await pass(); f.billing.service.handleWebhook(...(({ headers, body }) => [headers, body] as const)(after.sign("late", { business_id: "fake", timestamp: new Date(f.now()).toISOString(), ...b.payment }))); await pass(); expect(after.refundCalls).toHaveLength(1); expect(said()).toBe(told);
  });
  it("a webhook that tells of the charge first settles it, and the timer leaves it at that", async () => {
    const { f, fake, b, pass, paid } = await second(), read = vi.fn(broken); Object.assign(fake, { list: async () => [live(f, b)], paymentsOf: read }); f.advance(3 * MINUTE); await pass(); f.advance(13 * HOUR); await pass(); expect(f.state().duplicates![0]).toMatchObject({ chargeOwed: true });
    deliver(f, [sentAt(f, "late", b.payment, f.now())]); await f.billing.service.drainProviderCancels(); expect(fake.refundCalls).toHaveLength(1); read.mockClear(); Object.assign(fake, { paymentsOf: vi.fn(async () => [paid]) }); f.advance(HOUR); await pass(); expect(fake.refundCalls).toHaveLength(1); expect((fake as unknown as { paymentsOf: unknown }).paymentsOf).not.toHaveBeenCalled();
  });
  it("a second plan's charge that is in the list is refunded by its id, though its details can't be read", async () => {
    const { f, fake, b, pass, said, gone, paid } = await second(); Object.assign(fake, { list: async (kind: string) => kind === "subscriptions" ? [live(f, b)] : [paid], payment: broken }); f.advance(3 * MINUTE); await pass();
    expect(fake.cancelNowCalls).toEqual([gone]); expect(fake.refundCalls).toEqual([{ paymentId: b.payment.data.payment_id, reason: "duplicate_subscription" }]); expect(said()).toContain("its charge is refunded");
  });
  it("a second plan whose charge is not there is looked for twelve hours from when it was found, then cancelled, and the alert says it was not refunded", async () => {
    const { f, fake, b, pass, said, gone } = await second(); lists(f, () => [live(f, b)]); f.advance(20 * HOUR); await pass(); expect(fake.cancelNowCalls).toEqual([]);
    f.advance(11 * HOUR); await pass(); expect(fake.cancelNowCalls).toEqual([]); f.advance(HOUR + MINUTE); await pass(); expect(fake.cancelNowCalls).toEqual([gone]); expect(fake.refundCalls).toEqual([]); expect(said()).toContain("it is not refunded"); expect(said()).not.toContain("charge is refunded");
    deliver(f, [sentAt(f, "late", b.payment, f.now())]); await f.billing.service.drainProviderCancels(); expect(fake.refundCalls).toHaveLength(1);
  });
  it("a page paid in its last hour is found for two days, and one nobody paid is not asked about for longer than before", async () => {
    const f = await attacked(), one = await refusedOnce(f), page = await pageOf(f, one.cookie); let there = false; lists(f, () => there ? [live(f, page)] : []); const pass = () => f.billing.service.recoverUnapplied({ timer: true });
    f.advance(23 * HOUR); await pass(); there = true; f.advance(24 * HOUR); await pass(); expect(page.sub()).toMatchObject({ status: "pending", feeWait: expect.any(Object) });
    const g = await attacked(), two = await refusedOnce(g); await pageOf(g, two.cookie); const asked = lists(g, () => []); g.advance(23 * HOUR); for (let n = 0; n < 150; n++) { await g.billing.service.recoverUnapplied({ timer: true }); g.advance(10 * MINUTE); }
    expect(asked).toHaveLength(13);
  });
  it("many lost at once are read a few a pass, and one that can't be applied never keeps the others waiting", async () => {
    const f = await attacked(), pages: Array<Awaited<ReturnType<typeof pageOf>>> = [];
    for (const name of ["ada.moor", "ben.field", "cleo.brook", "dan.stone", "eve.marsh", "finn.heath", "gwen.vale"]) { await seesPeople(f); pages.push(await pageOf(f, (await refusedOnce(f, `${name}@gmail.com`)).cookie)); }
    const stuck = pages.slice(0, 5).map(page => ({ ...live(f, page), subscription_id: `${page.active.data.subscription_id}` })); lists(f, () => [...stuck, ...pages.slice(5).map(page => live(f, page))]);
    const read = vi.mocked(f.billing.fake!.subscription); read.mockImplementation(async id => { const n = pages.findIndex(page => page.active.data.subscription_id === id); return { productId: n < 5 ? "another" : pages[n]!.active.data.product_id as string, addons: [], nextBillingAt: f.now() + 3 * DAY, status: "active", scheduled: null }; });
    f.advance(3 * MINUTE); await f.billing.service.recoverUnapplied({ timer: true }); expect(read).toHaveBeenCalledTimes(5); f.advance(11 * MINUTE); await f.billing.service.recoverUnapplied({ timer: true }); expect(read).toHaveBeenCalledTimes(10);
    expect(pages.map(page => page.sub()?.status)).toEqual([undefined, undefined, undefined, undefined, undefined, "pending", "pending"]);
  });

  it("only the first charge is the trial's: a small one later is money like any other", async () => {
    const f = await attacked(), one = await refusedOnce(f), page = await pageOf(f, one.cookie); deliver(f, [sentAt(f, "1", page.payment, f.now()), sentAt(f, "2", page.active, f.now())]);
    f.advance(DAY); deliver(f, [sentAt(f, "3", { type: "payment.succeeded", data: { ...page.payment.data, payment_id: "pay_later", total_amount: 120 } }, f.now())]);
    expect(f.state().invoices.map(row => [row.amountCents, row.trialFee])).toEqual([[100, true], [120, undefined]]);
  });

  it("no app is told why a paid trial was refused: their words end with \"nothing was charged\"", async () => {
    const f = await fixture(on), bad = await f.trial("hello@wikinime.com", "plus", undefined, "4242"); underAttack(f); await seesPeople(f); await f.billing.clouds.suspend(bad.cloud.id, "abuse"); f.billing.service.answerLocks();
    const one = await refusedOnce(f, "other.person@gmail.com"), sub = await f.pay((await f.checkout(one.cookie, "plus")).body.checkoutId!, "4242"); expect(sub.trialRefused).toBe("card_used");
    expect((await f.billing.sessionFields({ id: one.id, email: "other.person@gmail.com" }) as { offer: object }).offer).not.toHaveProperty("trialRefused");
  });

  it("$1 makes nobody a customer: no revenue, mrr, payer, first payment or conversion anywhere the owner looks, until the full price is paid", async () => {
    const f = await attacked(), t = await paid(f), admin = await f.login("admin@example.test");
    const read = async () => { const get = async (path: string) => await (await f.page(`/v1/admin${path}${path.includes("?") ? "&" : "?"}fresh=${Math.random()}`, undefined, admin)).json() as Record<string, any>;
      const [revenue, payments, subscribers] = [await get("/revenue?mode=all"), await get("/v2/payments?mode=all"), await get("/subscribers?filter=all")]; const totals = Object.values(payments.totals as Record<string, { grossCents: number; payments: number; customers: number; mrrCents: number }>);
      return { mrr: revenue.headline.mrr, customers: revenue.headline.customers, cash: revenue.cash.gross, gross: totals.reduce((sum, row) => sum + row.grossCents, 0), paidBy: (payments.people as Array<{ payments: number }>).reduce((sum, row) => sum + row.payments, 0), status: (subscribers.rows as Array<{ status: string }>)[0]!.status, received: subscribers.launch.receivedCents }; };
    expect(await read()).toEqual({ mrr: 0, customers: 0, cash: 0, gross: 0, paidBy: 0, status: "paid trial day 1 of 3", received: 0 });
    expect(f.sink.all.filter(event => event.name === "checkout_paid")).toEqual([]);
    f.advance(3 * DAY); deliver(f, f.billing.fake!.renew(t.sub.providerSubscriptionId!));
    expect(await read()).toMatchObject({ mrr: 2000, customers: 1, cash: 2000, paidBy: 1, status: "paid" }); expect(f.sink.all.filter(event => event.name === "checkout_paid")).toHaveLength(1);
    // and only now is it a paying customer nobody blocks or cancels by himself
    expect(f.billing.service.freeTrial(f.billing.clouds.get(t.cloud.id)!)).toBe(false);
  });
});
const overviewOf = async (f: Fixture, cookie: string) => await (await f.page("/v1/billing/overview", undefined, cookie)).json() as { clouds: unknown[] };

/** the orders dodo's test mode really sent its events in, 2026-12-28. "paid" is payment.succeeded, the rest subscription.* */
describe.each(["free", "paid"] as const)("the provider's own orders, on a %s trial", kind => {
  type Data = Record<string, any>;
  const PRODUCTS = JSON.stringify({ "trial_desktop_shared_s:month": "a", "trial_desktop_shared_s:year": "b", "trial_plan_pro:month": "c", "trial_plan_pro:year": "d" }), email = "first.last@gmail.com";
  const STARTS = ["paid updated active updated", "updated active renewed paid updated", "paid active renewed updated updated"];
  const withLate = STARTS.flatMap(order => [[order, "in its place"], [order, "an hour late"]] as const);
  async function opened(interval: "month" | "year" = "month") {
    const f = await fixture({ DUSK_DODO_PRODUCTS: PRODUCTS }), cookie = await f.login(email);
    const open = async () => { const answer = await f.page("/v1/billing/checkout", { kind: "cart", cart: { interval, license: { kind: "none" }, desktop: { kind: "shared_s", region: "us-west-2" } } }, cookie); return { status: answer.status, body: await answer.json() as { checkoutId?: string } }; };
    if (kind === "paid") { underAttack(f); await seesPeople(f); expect((await open()).status).toBe(409); decides(f); }
    const page = await open(), id = page.body.checkoutId!, fake = f.billing.fake!; fake.card = { network: "visa", last4: "4242", type: "credit", country: "GB" };
    const [pay, start] = fake.complete(f.state().checkouts.find(row => row.id === id)!.providerSessionId!).map(d => (JSON.parse(d.body.toString("utf8")) as { data: Data }).data) as [Data, Data], begun = f.now(), end = begun + 3 * DAY; let n = 0;
    /** each event a tenth of a second after the last, then the lot again under new ids, as dodo's retries come */
    const send = (order: string, data: Partial<Record<string, Data>> = {}) => { const list = order.split(" ").map((word, k) => ({ type: word === "paid" ? "payment.succeeded" : word === "payment.failed" ? word : `subscription.${word}`, data: data[word] ?? (word.startsWith("pa") ? pay : start), timestamp: new Date(f.now() + k * 100).toISOString(), business_id: "fake" }));
      for (let round = 0; round < 2; round++) for (const event of list) f.billing.service.handleWebhook(...(({ headers, body }) => [headers, body] as const)(fake.sign(`real_${++n}`, event))); };
    const sub = () => f.state().subscriptions.find(row => row.checkoutId === id)!, cloud = () => f.billing.clouds.get(sub().cloudId!)!, mails = (about: RegExp) => f.mailer.outbox.filter(mail => mail.to === email && about.test(mail.subject)).length;
    return { f, cookie, pay, start, begun, end, send, sub, cloud, mails, full: () => f.state().invoices.filter(row => row.status === "paid" && row.amountCents >= 2000) };
  }
  const started = async () => { const t = await opened(); t.send(STARTS[1]!); expect(t.sub()).toMatchObject({ status: "active", trialEndsAt: t.end }); return t; };

  it.each(withLate)("starts once on %s, the payment %s; a renewed there is no new period", async (order, late) => {
    const t = await opened();
    // what dodo works out a moment after the start may say an end a few seconds on
    const drift = { ...t.start, next_billing_date: new Date(t.end + 6_000).toISOString() };
    if (late === "in its place") t.send(order, { renewed: drift });
    else { t.send(order.replace(/ ?paid ?/, " ").trim(), { renewed: drift }); if (kind === "paid") { expect(t.sub()).toMatchObject({ status: "pending" }); expect(t.cloud().status).toBe("checkout"); } t.f.advance(HOUR); t.send("paid"); }
    const sub = t.sub(), start = kind === "paid" && late !== "in its place" ? t.begun + HOUR : t.begun;
    expect(sub).toMatchObject({ status: "active", currentPeriodStart: start, cancelAtPeriodEnd: false }); expect(sub.trialEndsAt! - t.end).toBeLessThanOrEqual(6_000); expect(sub.trialEndsAt! - t.end).toBeGreaterThanOrEqual(0); expect(sub.currentPeriodEnd).toBe(sub.trialEndsAt); expect(sub).not.toHaveProperty("feeWait");
    expect(t.cloud().status).not.toBe("checkout"); expect(t.full()).toEqual([]); expect(t.f.state().invoices).toHaveLength(1); expect(t.f.billing.service.freeTrial(t.cloud())).toBe(true); expect((t.f.state().ledger ?? []).filter(row => row.type === "subscription.renewed")).toEqual([]);
    if (kind === "paid") await vi.waitFor(() => expect(t.mails(/receipt/)).toBe(1)); expect(t.f.billing.fake!.cancelNowCalls).toEqual([]);
  });
  it.each([["month", 2], ["month", 26], ["month", 72], ["year", 2], ["year", 26], ["year", 72]] as const)("a %sly plan's renewed at the start, %s hours past the end, is the same end; on time and early ones are renewals", async (interval, hours) => {
    for (const early of [0, 30, 60, 120]) {
      const t = await opened(interval), later = { ...t.start, next_billing_date: new Date(t.end + hours * HOUR).toISOString() }, renewals = () => (t.f.state().ledger ?? []).filter(row => row.type === "subscription.renewed").length; t.send("updated active renewed paid updated", { renewed: later });
      expect(t.sub()).toMatchObject({ status: "active", currentPeriodStart: t.begun, trialEndsAt: t.end + hours * HOUR, currentPeriodEnd: t.end + hours * HOUR }); expect(renewals()).toBe(0);
      t.f.advance(3 * DAY + hours * HOUR - early * MINUTE); const next = new Date(t.f.now()); if (interval === "year") next.setUTCFullYear(next.getUTCFullYear() + 1); else next.setUTCMonth(next.getUTCMonth() + 1);
      t.send("renewed paid", { renewed: { ...t.start, next_billing_date: next.toISOString() }, paid: { ...t.pay, payment_id: "pay_full", total_amount: interval === "year" ? 20000 : 2000 } });
      expect(t.sub()).toMatchObject({ status: "active", currentPeriodStart: t.f.now(), currentPeriodEnd: next.getTime() }); expect(t.f.billing.service.freeTrial(t.cloud())).toBe(false); expect(renewals()).toBe(1); expect(t.full()).toHaveLength(1);
    }
  });
  it.each(["failed payment.failed updated", "payment.failed failed updated"])("a declined card starts nothing (%s)", async order => {
    const t = await opened(), failed = { ...t.start, status: "failed", next_billing_date: new Date(t.begun).toISOString() }; t.send(order, { failed, updated: failed, "payment.failed": { ...t.pay, payment_id: "pay_declined" } });
    expect(t.sub()).toMatchObject({ status: "ended" }); expect(t.f.state().invoices.filter(row => row.status === "paid")).toEqual([]); expect(t.mails(/receipt/)).toBe(0); await vi.waitFor(() => expect(t.f.billing.clouds.get(t.sub().cloudId!)?.status ?? "destroyed").not.toMatch(/provisioning|running/));
  });
  it.each(["in its place", "an hour late"])("a plan changed inside the trial keeps the trial and its day, its $0 payment %s", async late => {
    const t = await started(), owner = { id: t.sub().accountId, email }, pro = t.f.billing.service.quote({ interval: "month", license: { kind: "solo" }, desktop: { kind: "shared_m", region: "us-west-2" } }).cart;
    t.f.advance(HOUR); const shown = await t.f.billing.service.previewChange(owner, t.sub().id, pro); await t.f.billing.service.change(owner, t.sub().id, shown.confirmation); const { productId, addons } = t.f.billing.fake!.changeCalls.at(-1)!;
    const now = { ...t.start, product_id: productId, addons: addons.map(addon => ({ addon_id: addon.addonId, quantity: addon.quantity })) }, nothing = { ...t.pay, payment_id: "pay_change", total_amount: 0 }, data = { updated: now, plan_changed: now, renewed: now, paid: nothing }, before = { start: t.sub().currentPeriodStart, mails: t.mails(/./) };
    if (late === "in its place") t.send("updated plan_changed updated renewed paid updated", data); else { t.send("updated plan_changed updated renewed updated", data); t.f.advance(HOUR); t.send("paid", data); }
    expect(t.sub()).toMatchObject({ status: "active", totalCents: 5000, trialEndsAt: t.end, currentPeriodEnd: t.end, currentPeriodStart: before.start, cancelAtPeriodEnd: false }); expect(t.full()).toEqual([]); expect(t.mails(/./)).toBe(before.mails); expect((t.f.state().ledger ?? []).filter(row => row.type === "subscription.renewed")).toEqual([]);
  });
  it.each(["updated updated cancelled updated", "updated cancelled cancelled updated"])("a cancel at the provider inside the trial runs to the trial's end, says so once and is never undone (%s)", async order => {
    const t = await started(), gone = { ...t.start, status: "cancelled", cancel_at_next_billing_date: false }; t.f.advance(HOUR); t.send(order, { updated: gone, cancelled: gone });
    const first = t.f.now(); await vi.waitFor(() => expect(t.mails(/cancel|end/i)).toBe(1)); expect(t.sub()).toMatchObject({ status: "active", cancelAtPeriodEnd: true, trialEndsAt: t.end, providerEndedAt: first });
    t.f.advance(HOUR); t.send("cancelled updated", { updated: gone, cancelled: gone }); expect(t.sub()).toMatchObject({ cancelAtPeriodEnd: true, providerEndedAt: first }); expect(t.mails(/cancel|end/i)).toBe(1); expect(t.f.state().winbacks ?? []).toHaveLength(1);
    t.f.advance(3 * DAY); t.f.billing.service.dunning(); expect(t.sub().status).toBe("ended"); expect(t.full()).toEqual([]);
  });
  it.each(["renewed paid", "paid renewed"])("the first full charge turns it into the plan once, and a cancel after it ends the plan once (%s)", async order => {
    const t = await started(); t.f.advance(3 * DAY); t.send("updated updated"); t.f.advance(13_000); const next = t.end + 31 * DAY, live = { ...t.start, next_billing_date: new Date(next).toISOString() };
    t.send(order, { renewed: live, paid: { ...t.pay, payment_id: "pay_full", total_amount: 2000 } });
    expect(t.sub()).toMatchObject({ status: "active", currentPeriodStart: t.end, currentPeriodEnd: next }); expect(t.full()).toHaveLength(1); expect(t.full()[0]).not.toHaveProperty("trialFee"); expect((t.f.state().ledger ?? []).filter(row => row.type === "subscription.renewed")).toHaveLength(1); expect(t.f.billing.service.freeTrial(t.cloud())).toBe(false); await vi.waitFor(() => expect(t.mails(/receipt/)).toBe(kind === "paid" ? 2 : 1));
    const mails = t.mails(/./), gone = { ...live, status: "cancelled" }; t.f.advance(40_000); t.send("updated cancelled cancelled updated", { updated: gone, cancelled: gone }); expect(t.sub().status).toBe("ended"); const at = t.cloud().endsAt;
    t.f.advance(HOUR); t.send("cancelled updated", { updated: gone, cancelled: gone }); expect(t.sub().status).toBe("ended"); expect(t.cloud().endsAt).toBe(at); expect(t.mails(/./) - mails).toBeLessThanOrEqual(1); expect((t.f.state().ledger ?? []).filter(row => row.type === "subscription.cancelled")).toHaveLength(1);
  });
});
