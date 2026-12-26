// a run that came due while its home slept and could not be started (a provider hold, an outage, the service down) still
// wakes that home once, soon after, and many such homes share the minutes
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { INSTABOX_RAILS, instaboxCostProfile } from "./instabox.ts";
import { createPowerPolicy, DEFAULT_POLICY } from "./power/policy.ts";
import { freshMemory } from "./power/rails.ts";
import { LATE_RUN_MAX_MS, lateRun } from "./power/schedule.ts";
import { homeFixture } from "./test-fixture.ts";

type Fixture = Awaited<ReturnType<typeof homeFixture>>;
const MINUTE = 60_000, HOUR = 60 * MINUTE;
const wakes = (f: Fixture, c: StoredCloud) => f.audit.entries(c.id).filter(e => e.action === "wake").map(e => e.reason);
async function passes(f: Fixture, c: StoredCloud, count: number, stepMs = MINUTE) {
  for (let n = 0; n < count; n++) { f.advance(stepMs); c.nextAttemptAt = 0; await f.service.reconcile(); }
}
/** asleep, with a run due in `inMs` */
async function asleepUntil(inMs: number) {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  c.managed!.nextDueAt = f.now() + inMs;
  // stored, as the sleep handshake stores it
  f.service.rename(c.accountId, c.id, { name: c.name });
  return { f, c, due: f.now() + inMs };
}

it("a run whose time passed during a hold wakes its home once after it, and not again for the same run", async () => {
  const { f, c, due } = await asleepUntil(30 * MINUTE);
  f.api.limitStartsUntil(due + 9 * MINUTE);
  await passes(f, c, 38);
  expect(c.status).toBe("sleeping");
  f.power.nextDueAt = null; f.power.idle = false; f.power.busy = ["recent-activity"];
  await passes(f, c, 20);
  expect(c.status).toBe("running");
  expect(wakes(f, c)).toEqual(["routine_late"]);
  // asleep again, its home still naming the old run: that run had its wake
  await f.asleep(c);
  c.managed!.nextDueAt = due; c.managed!.sleptAt = due - MINUTE;
  await passes(f, c, 10);
  expect(c.status).toBe("sleeping");
  expect(wakes(f, c)).toEqual(["routine_late"]);
});

it("a run missed while the service was down wakes its home when the service is back, within six hours of its time", async () => {
  for (const [late, woken] of [[2 * HOUR, true], [LATE_RUN_MAX_MS + MINUTE, false]] as const) {
    const { f, c } = await asleepUntil(20 * MINUTE);
    f.service.close();
    f.advance(20 * MINUTE + late);
    f.power.nextDueAt = null; f.power.idle = false; f.power.busy = ["recent-activity"];
    const service = f.reopen(), again = service.get(c.id)!;
    for (let n = 0; n < 6; n++) { again.nextAttemptAt = 0; await service.reconcile(); f.advance(MINUTE); }
    expect(again.status).toBe(woken ? "running" : "sleeping");
  }
});

it("a run that came due before the home slept, a blocked cloud and one its operator unblocked are not woken for it", async () => {
  const { f, c } = await asleepUntil(5 * MINUTE);
  c.managed!.nextDueAt = c.managed!.sleptAt! - MINUTE;
  await passes(f, c, 5);
  expect(c.status).toBe("sleeping");
  c.managed!.nextDueAt = f.now() + 5 * MINUTE;
  await f.service.suspend(c.id, "abuse");
  await passes(f, c, 10);
  expect(c.status).toBe("suspended");
  await f.service.resume(c.id);
  await passes(f, c, 5);
  expect(c.status).toBe("sleeping");
  expect(wakes(f, c)).toEqual([]);
});

it("many late homes start at no more than the pre-wakes' share of a minute", () => {
  const profile = instaboxCostProfile(), policy = createPowerPolicy({ profile, params: { ...DEFAULT_POLICY, rails: { ...DEFAULT_POLICY.rails, ...INSTABOX_RAILS } }, pool: () => ({ used: { minute: 0, hour: 0, day: 0 }, blockedUntil: null }) });
  const t0 = Date.UTC(2026, 11, 26, 14, 9), waiting = new Set(Array.from({ length: 60 }, (_, n) => `c${String(n).padStart(24, "0")}`)), perMinute: number[] = [];
  for (let minute = 0; minute < 10 && waiting.size; minute++) {
    let started = 0;
    for (const quarter of [0, 15_000, 30_000, 45_000]) for (const cloudId of [...waiting]) {
      const now = t0 + minute * MINUTE + quarter;
      if (policy.wake({ now, cloudId, nextDueAt: t0 - 9 * MINUTE, upcoming: null, memory: freshMemory(now), spend: null, missedSince: t0 - HOUR }).start) { waiting.delete(cloudId); started++; }
    }
    perMinute.push(started);
  }
  expect(waiting.size).toBe(0);
  expect(Math.max(...perMinute)).toBeLessThanOrEqual(15);
});

it("a run inside its own window is not late", () => {
  const now = Date.UTC(2026, 11, 26, 14);
  expect(lateRun(null, [{ at: now - 5 * MINUTE, flexMs: 10 * MINUTE }], now - HOUR, now)).toBeNull();
  expect(lateRun(now - 5 * MINUTE, null, now - HOUR, now)).toBe(now - 5 * MINUTE);
});

it("clouds that waited for a dropped hold try again at once, and only those", async () => {
  const f = await homeFixture();
  const { c } = await f.paid(), own = (await f.paid("acct_2")).c;
  const until = f.now() + 47 * MINUTE;
  c.nextAttemptAt = until; own.nextAttemptAt = until - 5 * MINUTE;
  const path = join(f.dataDir, "provider-starts.json");
  f.service.rename(c.accountId, c.id, { name: "My Cloud" }); f.service.rename(own.accountId, own.id, { name: "My Cloud" });
  f.service.close();
  const { accountLimit: _new, ...old } = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(path, JSON.stringify({ ...old, blockedUntil: until }));
  const service = f.reopen();
  expect(service.get(c.id)!.nextAttemptAt).toBe(0);
  expect(service.get(own.id)!.nextAttemptAt).toBe(until - 5 * MINUTE);
});
