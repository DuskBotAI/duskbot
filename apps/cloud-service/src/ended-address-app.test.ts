// an ended cloud through the whole dashboard app: its owner's apps keep the address they saved, shown paused, after its
// machine is archived and deleted, and that address is the one it answers at again once reopened
import { CLOUD_HOME } from "../../../electron/legacy-names.mjs";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { CSRF_HEADER } from "../../../shared/account-api.ts";
import { createBilling } from "../../dashboard/server/billing/index.ts";
import { createDashboardApp } from "../../dashboard/server/app.ts";
import { memoryMailer } from "../../dashboard/server/auth/mail.ts";
import type { BillingState } from "../../dashboard/server/billing/store.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { startFakeInstaboxApi } from "./fake-instabox-api.ts";

vi.mock("../../dashboard/server/billing/index.ts", async importOriginal => {
  const actual = await importOriginal<typeof import("../../dashboard/server/billing/index.ts")>();
  return { ...actual, createBilling: vi.fn(actual.createBilling) };
});
const cleanup: Array<() => unknown> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
const DOMAIN = "desktops.example.test", EDGE_TOKEN = "e".repeat(40);
const MINUTE = 60_000, DAY = 86_400_000;

type Entry = { id: string; status: string; origin: string | null; deleteAfter?: number; power?: unknown; entitlement?: string };

async function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "dusk-ended-address-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  let time = Date.UTC(2026, 10, 9, 12);
  const now = () => time, mailer = memoryMailer();
  const api = await startFakeInstaboxApi({ now }); cleanup.push(() => api.close());
  api.onExec(({ machine, cmd }) => {
    if (cmd.includes("omb-home start") && !machine.volume.size) machine.volume.set("data/.omb-cloud-home.json", Buffer.from(JSON.stringify({ version: 1, machine: machine.metadata["omb.cloud"] })));
    if (cmd.includes("omb-home start")) machine.volume.set(`data/${CLOUD_HOME.dataName}/config.json`, Buffer.from("{}"));
    return null;
  });
  for (const key of ["DUSK_BILLING_PROVIDER", "DUSK_CLOUD_PROVIDER", "DUSK_POOL_DRIVER", "DUSK_CLOUD_SEAL_KEY", "DUSK_DODO_PRODUCTS"]) vi.stubEnv(key, undefined);
  vi.stubEnv("DUSK_MANAGED", "1"); vi.stubEnv("INSTABOX_API_KEY", api.key); vi.stubEnv("INSTABOX_BASE_URL", api.baseUrl);
  vi.stubEnv("DUSK_MANAGED_HOME_PACKAGE_URL", "https://packages.example.test/home.tgz"); vi.stubEnv("DUSK_MANAGED_HOME_PACKAGE_SHA256", "b".repeat(64)); vi.stubEnv("DUSK_MANAGED_BACKUP_MIN_FREE_GB", "1");
  vi.stubEnv("DUSK_MANAGED_PUBLIC_DOMAIN", DOMAIN); vi.stubEnv("DUSK_MANAGED_EDGE_TOKEN", EDGE_TOKEN);
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.hostname.endsWith(".instabox.tech")) {
      const body = url.pathname === "/api/cloud/health" ? { v: 1 } : url.pathname === "/api/cloud/power" ? { v: 1, idle: true, busy: [], nextDueAt: null }
        : url.pathname === "/api/cloud/entitlement" ? { ok: true, expiresAt: now() + DAY } : { ok: true };
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    }
    return fetch(input, init);
  };
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); if (!address || typeof address === "string") throw new Error("No address.");
  const origin = `http://127.0.0.1:${address.port}`;
  cleanup.push(() => new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }));
  const app = createDashboardApp({ dataDir: dir, publicUrl: origin, mailer, staticDir: null, now, fetch: fetcher });
  cleanup.push(() => app.close());
  server.on("request", app.handle);
  const billing = vi.mocked(createBilling).mock.results.at(-1)!.value as ReturnType<typeof createBilling>;
  const csrf = new Map<string, string>();
  const page = (path: string, body?: unknown, cookie?: string) => fetch(`${origin}${path}`, { method: body === undefined ? "GET" : "POST",
    headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...(cookie ? { cookie, [CSRF_HEADER]: csrf.get(cookie) ?? "" } : {}), origin }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  async function login(email: string) {
    const { attempt } = await (await page("/v1/auth/start", { email })).json() as { attempt: string };
    const code = mailer.outbox.findLast(m => m.to === email && /\b\d{8}\b/.test(m.text))!.text.match(/\b\d{8}\b/)![0];
    const verify = await page("/v1/auth/verify", { attempt, code });
    const cookie = verify.headers.get("set-cookie")!.split(";")[0]!;
    csrf.set(cookie, (await verify.json() as { csrfToken: string }).csrfToken);
    return cookie;
  }
  /** the app's own bearer, as a phone or desktop signs in */
  async function appToken(cookie: string) {
    const device = await (await page("/api/cloud/desktop/authorize", { deviceName: "Phone", platform: "ios" })).json() as { deviceCode: string; userCode: string };
    expect((await page("/v1/auth/device/approve", { userCode: device.userCode }, cookie)).status).toBe(200);
    return (await (await page("/api/cloud/desktop/token", { deviceCode: device.deviceCode })).json() as { accessToken: string }).accessToken;
  }
  const app$ = (token: string, path: string, body?: unknown) => fetch(`${origin}/api/cloud/desktop/${path}`, { method: body === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const entry = async (token: string, id: string) => ((await (await app$(token, "session")).json()) as { clouds: Entry[] }).clouds.find(c => c.id === id)!;
  const deliver = async (deliveries: Array<{ headers: Record<string, string>; body: Buffer | Uint8Array }>) => {
    for (const d of deliveries) expect((await fetch(`${origin}/v1/billing/webhooks/dodo`, { method: "POST", headers: { "content-type": "application/json", ...d.headers }, body: new Uint8Array(d.body) })).status).toBe(200);
  };
  async function settle(cloud: StoredCloud, done: (c: StoredCloud) => boolean, steps = 60, step = 5 * MINUTE) {
    for (let n = 0; n < steps && !done(cloud); n++) { time += step; cloud.nextAttemptAt = 0; await billing.clouds.reconcile(); }
    expect(done(cloud)).toBe(true);
  }
  async function paidCloud(email: string) {
    const cookie = await login(email);
    expect((await page("/v1/billing/checkout", { kind: "cart", cart: { interval: "month", license: { kind: "none" }, desktop: { kind: "shared_s", region: "us-west-2" } } }, cookie)).status).toBe(200);
    const stored = (JSON.parse(readFileSync(join(dir, "billing.json"), "utf8")) as BillingState).checkouts.at(-1)!;
    await deliver(billing.fake!.complete(stored.providerSessionId!));
    const cloud = billing.clouds.get(stored.cloudId!)!;
    for (let n = 0; n < 20 && cloud.status !== "running"; n++) { cloud.nextAttemptAt = 0; await billing.clouds.reconcile(); }
    expect(cloud).toMatchObject({ backend: "managed", status: "running" });
    const subscriptionId = (JSON.parse(readFileSync(join(dir, "billing.json"), "utf8")) as BillingState).subscriptions.find(s => s.cloudId === cloud.id)!.providerSubscriptionId!;
    return { cloud, cookie, token: await appToken(cookie), expire: () => deliver(billing.fake!.expire(subscriptionId)) };
  }
  const edgeRoute = (label: string) => fetch(`${origin}/v1/managed/edge/route?label=${label}`, { headers: { authorization: `Bearer ${EDGE_TOKEN}` } });
  return { billing, api, paidCloud, entry, app$, settle, edgeRoute, now };
}

it("an ended cloud whose machine was archived still tells its owner's apps the address they saved, ended, with its delete date", async () => {
  const f = await fixture();
  const { cloud, token, expire } = await f.paidCloud("owner@example.test");
  const saved = cloud.origin!;
  expect(saved).toMatch(new RegExp(`^https://d[0-9a-f]{20}\\.${DOMAIN.replaceAll(".", "\\.")}$`));
  expect(await f.entry(token, cloud.id)).toMatchObject({ status: "ready", origin: saved });

  await expire();
  await f.settle(cloud, c => c.managed!.archive?.serverId === null && c.serverId === null);
  expect(cloud).toMatchObject({ status: "stopped", origin: null, ended: true });
  expect(f.api.machines.size).toBe(0);

  const ended = await f.entry(token, cloud.id);
  expect(ended).toMatchObject({ status: "ended", origin: saved, deleteAfter: cloud.destroyAt });
  // nothing that would make it look openable
  expect(ended.power).toBeUndefined();
  expect(ended.entitlement).toBeUndefined();
  const session = await (await f.app$(token, "session")).json() as { cloud?: { state: string; origin?: string } };
  expect(session.cloud).toMatchObject({ state: "stopped" });
  expect(session.cloud?.origin).toBeUndefined();
  expect((await f.app$(token, "pairing", { cloudId: cloud.id })).status).toBe(409);
  // a desktop that moved its bots into it asks after the address it was given
  expect(await (await f.app$(token, "moved-to", { origin: saved })).json()).toMatchObject({ state: "ended" });
  // the edge has no machine to send it to, and never says the home was deleted
  const label = new URL(saved).hostname.split(".")[0]!;
  expect((await f.edgeRoute(label)).status).toBe(404);
});

it("an archived ended cloud the operator reopens comes back at the same address its owner's apps saved", async () => {
  const f = await fixture();
  const { cloud, token, expire } = await f.paidCloud("reopen@example.test");
  const saved = cloud.origin!, firstMachine = cloud.serverId;
  await expire();
  await f.settle(cloud, c => c.managed!.archive?.serverId === null && c.serverId === null);
  expect(await f.entry(token, cloud.id)).toMatchObject({ status: "ended", origin: saved });

  expect(f.billing.operatorReopen(cloud, 3)).toMatchObject({ until: f.now() + 3 * DAY });
  await f.settle(cloud, c => c.status === "running", 40, 15_000);
  expect(cloud.serverId).not.toBe(firstMachine);
  expect(cloud.origin).toBe(saved);
  expect(await f.entry(token, cloud.id)).toMatchObject({ status: "ready", origin: saved });
  const label = new URL(saved).hostname.split(".")[0]!;
  expect((await f.edgeRoute(label)).status).toBe(200);
});
