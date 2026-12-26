// one machine the provider paused for abuse: tried at most once, left for the operator with one mail, and never in the
// way of the other clouds; the account's own start limit still holds everyone, a bounded time per refusal
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { instaboxCostProfile } from "./instabox.ts";
import { ProviderLimitError, ProviderLockedError } from "./provider.ts";
import { createStartLedger, SHARED_HOLD_MAX_MS } from "./starts.ts";
import { cleanup, homeFixture } from "./test-fixture.ts";

type Fixture = Awaited<ReturnType<typeof homeFixture>>;
const MINUTE = 60_000, HOUR = 60 * MINUTE;
const tries = (f: Fixture, c: StoredCloud) => f.api.requests.filter(r => r.method === "POST" && new RegExp(`/${c.serverId}/(start|resume)$`).test(r.path)).length;
async function passes(f: Fixture, c: StoredCloud, count: number, stepMs = 10 * MINUTE) {
  for (let n = 0; n < count; n++) { f.advance(stepMs); c.nextAttemptAt = 0; await f.service.reconcile(); }
}
async function two() {
  const f = await homeFixture();
  const { c } = await f.paid(), other = (await f.paid("acct_2")).c;
  await f.asleep(other);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  c.wantPower = "on"; c.status = "running";
  await f.settle(c, x => x.status === "running" && f.api.machines.get(x.serverId!)!.state === "running");
  return { f, c, other };
}

it.each([
  ["refused with the abuse reason", { reason: "abuse_cpu", seconds: 86_400 }, 1],
  ["refused for an hour with no reason", { reason: null, seconds: 3_600 }, 1],
  ["refused as a 429 that names the abuse check", { reason: "abuse_egress_blocklist", seconds: 3_600, status: 429 }, 1],
  ["already reading as locked", { reason: "abuse_cpu", seconds: 86_400, shown: true }, 0],
])("a running cloud's machine %s: at most one try, one mail, and every other cloud still wakes", async (_name, lock, allowed) => {
  const { f, c, other } = await two();
  const before = tries(f, c);
  f.api.lock(c.serverId!, lock);
  await passes(f, c, 12);
  expect(tries(f, c) - before).toBe(allowed);
  expect(c).toMatchObject({ status: "sleeping", wantPower: "off", attempts: 0 });
  expect(f.outages.filter(o => o.action === "outage_open")).toHaveLength(1);
  expect(f.service.managed!.view(c).waking).toBe(false);
  await expect(f.service.power(c.accountId, c.id, "on")).rejects.toMatchObject({ status: 409, code: "cloud_paused" });
  c.managed!.nextDueAt = f.now() + 5 * MINUTE;
  await passes(f, c, 3);
  expect(tries(f, c) - before).toBe(allowed);

  await f.service.power(other.accountId, other.id, "on");
  await f.settle(other, x => x.status === "running");
  const fresh = (await f.paid("acct_3")).c;
  expect(fresh.status).toBe("running");

  // the operator's resume is one more try, with no second mail while it is still refused
  f.service.managed!.allowLockedTry!(c);
  await f.service.power(c.accountId, c.id, "on");
  await passes(f, c, 5);
  expect(tries(f, c) - before).toBe(allowed + 1);
  expect(f.outages).toHaveLength(1);
  f.api.unlock();
  f.service.managed!.allowLockedTry!(c);
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running");
  expect(c.managed!.providerLock).toBeNull();
  expect(f.outages.map(o => o.action)).toEqual(["outage_open", "outage_close"]);
  expect(f.outages[1]!.key).toBe(f.outages[0]!.key);
});

it("a restart keeps waiting for the operator without a second try or mail, and a record without the new fields still wakes", async () => {
  const { f, c, other } = await two();
  f.api.lock(c.serverId!);
  await passes(f, c, 2);
  const before = tries(f, c);
  delete other.managed!.providerLock; delete other.managed!.setupHeld; delete other.suspensionApplied;
  const service = f.reopen(), again = service.get(c.id)!, old = service.get(other.id)!;
  for (let n = 0; n < 4; n++) { f.advance(10 * MINUTE); again.nextAttemptAt = 0; await service.reconcile(); }
  expect(tries(f, again)).toBe(before);
  expect(f.outages).toHaveLength(1);
  await service.power(old.accountId, old.id, "on");
  for (let n = 0; n < 10 && old.status !== "running"; n++) { old.nextAttemptAt = 0; await service.reconcile(); }
  expect(old.status).toBe("running");
});

it("blocks a locked cloud with nothing asked of its machine, and unblocking leaves it asleep", async () => {
  const { f, c } = await two();
  f.api.lock(c.serverId!);
  await passes(f, c, 2);
  const posts = () => f.api.requests.filter(r => r.method === "POST" && r.path.includes(`${c.serverId}/`)).length, before = posts();
  await f.service.suspend(c.id, "abuse");
  await f.settle(c, x => x.suspensionApplied === true);
  await passes(f, c, 3);
  await f.service.resume(c.id);
  await passes(f, c, 3);
  expect(posts()).toBe(before);
  expect(c.status).toBe("sleeping");
});

it("a stop the provider refuses because it holds the machine counts as stopped for a block", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  vi.spyOn(f.provider, "power").mockRejectedValue(new ProviderLockedError(HOUR, "machine_cooldown", { reason: "abuse_cpu", until: null }));
  await f.service.suspend(c.id, "abuse");
  await f.settle(c, x => x.suspensionApplied === true, 3);
  expect(c).toMatchObject({ status: "suspended", attempts: 0 });
  vi.restoreAllMocks();
});

it("tells one machine's refusal from the account's limit", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  const refusal = () => f.provider.power(c.serverId!, "on").then(() => null, (error: unknown) => error as ProviderLimitError);
  f.api.lock(c.serverId!);
  expect(await refusal()).toBeInstanceOf(ProviderLockedError);
  expect((await refusal())!.info.startLimit).toBe(false);
  // a short rest after a long run ends by itself
  f.api.lock(c.serverId!, { reason: null, seconds: 600 });
  const short = await refusal();
  expect(short).not.toBeInstanceOf(ProviderLockedError);
  expect(short!.info.startLimit).toBe(false);
  f.api.unlock(); f.api.limitStartsUntil(f.now() + 10 * MINUTE);
  expect((await refusal())!.info.startLimit).toBe(true);
});

it("one account limit refusal holds the fleet at most 15 minutes, and the same cloud cannot hold it again alone", () => {
  const dataDir = mkdtempSync(join(tmpdir(), "dusk-starts-")); cleanup.push(() => rmSync(dataDir, { recursive: true, force: true }));
  let at = Date.UTC(2026, 11, 26, 12);
  const make = () => createStartLedger({ dataDir, profile: instaboxCostProfile(), now: () => at });
  let starts = make();
  starts.block(at + HOUR, "a");
  expect(starts.view().blockedUntil).toBe(at + SHARED_HOLD_MAX_MS);
  expect(() => starts.admit()).toThrow();
  at += SHARED_HOLD_MAX_MS + 1;
  starts.block(at + HOUR, "a");
  expect(starts.view().blockedUntil).toBeNull();
  starts.block(at + HOUR, "b");
  expect(starts.view().blockedUntil).toBe(at + SHARED_HOLD_MAX_MS);
  // the account's hold survives a restart, inside the same bound
  starts.close();
  at -= 45 * MINUTE;
  starts = make();
  expect(starts.view().blockedUntil).toBe(at + SHARED_HOLD_MAX_MS);
  starts.close();
});

it("a machine refused with nothing that names it as its own holds the others once, for 15 minutes, never again and again", async () => {
  const { f, c, other } = await two();
  f.api.lock(c.serverId!, { reason: null, seconds: 3_600, status: 429 });
  await passes(f, c, 1, MINUTE);
  await expect(f.provider.power(c.serverId!, "on")).rejects.toMatchObject({ info: { startLimit: true } });
  await passes(f, c, 6, 16 * MINUTE);
  await f.service.power(other.accountId, other.id, "on");
  await f.settle(other, x => x.status === "running");
});

it("a hold the version before stored, which may be one machine's refusal, is dropped when the service starts", async () => {
  const { f, other } = await two();
  const path = join(f.dataDir, "provider-starts.json");
  f.service.close();
  const { accountLimit: _new, ...old } = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(path, JSON.stringify({ ...old, blockedUntil: f.now() + 55 * MINUTE }));
  const service = f.reopen(), waiting = service.get(other.id)!;
  expect(JSON.parse(readFileSync(path, "utf8")).blockedUntil).toBeNull();
  await service.power(waiting.accountId, waiting.id, "on");
  for (let n = 0; n < 10 && waiting.status !== "running"; n++) { waiting.nextAttemptAt = 0; await service.reconcile(); }
  expect(waiting.status).toBe("running");
  expect((JSON.parse(readFileSync(path, "utf8")) as { times: number[] }).times.length).toBeGreaterThan(1);
});
