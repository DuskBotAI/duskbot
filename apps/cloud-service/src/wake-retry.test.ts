// a woken home that takes a while to answer: looked at again every few seconds, never the doubling backoff that left a
// person's wake waiting minutes once the first 90 s of hurried passes were over
import { expect, it } from "vitest";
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
    if (c.status !== "running") {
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
    if (c.status !== "running") expect(c.nextAttemptAt - f.now()).toBeLessThanOrEqual(WAKE_RETRY_MS);
    f.advance(WAKE_RETRY_MS); c.nextAttemptAt = Math.min(c.nextAttemptAt, f.now()); await f.service.reconcile();
  }
  expect(c.status).toBe("running");
  expect(c.managed!.power?.breaker ?? null).toBeNull();
  expect(c.attempts).toBe(0);
});
