// a woken home that takes a while to answer: looked at again every few seconds, never the doubling backoff that left a
// person's wake waiting minutes once the first 90 s of hurried passes were over
import { expect, it, vi } from "vitest";
import { WAKE_LOOK_MS, WAKE_PATIENCE_MS, WAKE_RETRY_MS } from "./lifecycle.ts";
import { homeFixture } from "./test-fixture.ts";

it("a home not answering yet after its wake is looked at every WAKE_LOOK_MS without counting failures, up to WAKE_PATIENCE_MS", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  expect(c.status).toBe("sleeping");
  f.power.idle = false; f.power.busy = ["recent-activity"];
  let looks = 0;
  f.home.healthy.mockImplementation(async () => ++looks > 8);
  await f.service.power(c.accountId, c.id, "on");
  for (let n = 0; n < 6 && c.status !== "running"; n++) {
    c.nextAttemptAt = Math.min(c.nextAttemptAt, f.now()); await f.service.reconcile();
    if ((c.status as string) !== "running") {
      expect(c.attempts, "a wake still under way is no failure").toBe(0);
      expect(c.nextAttemptAt - f.now()).toBeLessThanOrEqual(WAKE_LOOK_MS);
    }
    f.advance(WAKE_LOOK_MS);
  }
  for (let n = 0; n < 10 && c.status !== "running"; n++) { f.advance(WAKE_LOOK_MS); c.nextAttemptAt = Math.min(c.nextAttemptAt, f.now()); await f.service.reconcile(); }
  expect(c.status).toBe("running");
  expect(c.attempts).toBe(0);
});

it("a home that never answers its wake goes back to the normal backoff after WAKE_PATIENCE_MS", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.home.healthy.mockImplementation(async () => false);
  await f.service.power(c.accountId, c.id, "on");
  for (let n = 0; n < 5 && c.managed!.wakeStartedAt === null; n++) { f.advance(61_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(c.managed!.wakeStartedAt).not.toBeNull();
  f.advance(WAKE_PATIENCE_MS);
  c.nextAttemptAt = 0; await f.service.reconcile();
  expect(c.status).not.toBe("running");
  expect(c.attempts).toBe(1);
  expect(c.nextAttemptAt - f.now()).toBe(15_000);
});

it("a person's wake whose start the provider fails (503s) is asked again within seconds and never opens the breaker", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.api.failNext(6);
  await f.service.power(c.accountId, c.id, "on");
  for (let n = 0; n < 12 && c.status !== "running"; n++) {
    if ((c.status as string) !== "running") expect(c.nextAttemptAt - f.now()).toBeLessThanOrEqual(WAKE_RETRY_MS);
    f.advance(WAKE_RETRY_MS); c.nextAttemptAt = Math.min(c.nextAttemptAt, f.now()); await f.service.reconcile();
  }
  expect(c.status).toBe("running");
  expect(c.managed!.power?.breaker ?? null).toBeNull();
  expect(c.attempts).toBe(0);
});

it("a resume the provider takes but never runs is asked again as a start, which brings the machine up, and the operator hears of a wake stuck through 3 starts", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.api.stuckResume(c.serverId!);
  await f.service.power(c.accountId, c.id, "on");
  expect(f.api.machines.get(c.serverId!)!.state).toBe("suspended");
  for (let n = 0; n < 6 && c.status !== "running"; n++) { f.advance(61_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(c.status).toBe("running");
  const wakes = f.audit.entries(c.id).filter(e => e.action === "wake");
  expect(wakes.at(-1)?.detail).toMatchObject({ again: 1, provider: "suspended" });
  expect(f.audit.entries(c.id).filter(e => e.action === "wake_stuck")).toEqual([]);

  // a machine no start brings up, its operation under way for good: one alert at the third start asked again
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.api.queueStarts(true);
  await f.service.power(c.accountId, c.id, "on");
  for (let n = 0; n < 6; n++) { f.advance(WAKE_PATIENCE_MS + 1_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(f.audit.entries(c.id).filter(e => e.action === "wake_stuck")).toHaveLength(1);
  expect(f.audit.entries(c.id).filter(e => e.action === "wake").length).toBeGreaterThanOrEqual(5);
});

it("a wake whose resume the provider is still carrying out is waited for through the wake's patience, then asked again as a fresh start", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  const starts = () => f.api.requests.filter(r => r.method === "POST" && /\/(start|resume)$/.test(r.path)).length, before = starts();
  f.api.queueStarts(true);
  await f.service.power(c.accountId, c.id, "on");
  for (let n = 0; n < 6; n++) { f.advance(61_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(starts() - before, "waited for within the wake's patience").toBe(1);
  expect(f.audit.entries(c.id).filter(e => e.action === "wake" && e.detail?.again)).toEqual([]);
  expect(f.audit.entries(c.id).filter(e => e.action === "wake_stuck")).toEqual([]);
  expect(c.attempts).toBe(0);
  // past the patience the provider may never carry it out: asked again as a fresh start, once per patience
  f.advance(WAKE_PATIENCE_MS);
  for (let n = 0; n < 4; n++) { f.advance(61_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(starts() - before).toBe(2);
  expect(f.api.requests.filter(r => r.method === "POST" && /\/(start|resume)$/.test(r.path)).at(-1)!.path).toMatch(/\/start$/);
  expect(f.audit.entries(c.id).filter(e => e.action === "wake" && e.detail?.again)).toHaveLength(1);
  f.api.queueStarts(false); f.api.finishStarts();
  for (let n = 0; n < 4 && c.status !== "running"; n++) { f.advance(3_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(c.status).toBe("running");
});

it("a home put to sleep is not taken for one that woke while the provider still reads it as running", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  f.api.queueSuspends(true);
  await f.asleep(c);
  expect(c.status).toBe("sleeping");
  expect(f.api.machines.get(c.serverId!)!.state).toBe("running");
  const execs = () => f.api.requests.filter(r => r.method === "POST" && r.path.endsWith("/exec")).length, before = execs();
  for (let n = 0; n < 4; n++) { f.advance(5_000); c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(c.status).toBe("sleeping");
  expect(c.attempts).toBe(0);
  expect(execs() - before, "no start command on a home whose pause is landing").toBe(0);
  expect(warn.mock.calls.map(call => String(call[0])).filter(line => line.includes("step failed"))).toEqual([]);
  f.api.queueSuspends(false); f.api.finishStarts();
  c.nextAttemptAt = 0; await f.service.reconcile();
  expect(f.api.machines.get(c.serverId!)!.state).toBe("suspended");
  expect(c.status).toBe("sleeping");
  warn.mockRestore();
});

it("a wake that a restart of the account service cut off is followed by the next service at once, not from its 15 s pass", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.api.queueStarts(true);
  await f.service.power(c.accountId, c.id, "on");
  const service = f.reopen();
  const next = service.owned(c.accountId, c.id)!;
  expect(next.status).not.toBe("running");
  f.api.finishStarts();
  const until = Date.now() + 5_000;
  while (service.owned(c.accountId, c.id)!.status !== "running" && Date.now() < until) await new Promise(r => setTimeout(r, 100));
  expect(service.owned(c.accountId, c.id)!.status).toBe("running");
});
