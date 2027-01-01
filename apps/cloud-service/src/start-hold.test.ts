import { expect, it } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { homeFixture, plan } from "./test-fixture.ts";

type Fixture = Awaited<ReturnType<typeof homeFixture>>;
const MINUTE = 60_000;
async function passes(f: Fixture, clouds: StoredCloud[], minutes: number) {
  for (let n = 0; n < minutes; n++) { f.advance(MINUTE); for (const c of clouds) c.nextAttemptAt = 0; await f.service.reconcile(); }
}

it.each(["wake", "routine", "setup"] as const)("mails the operator once when a hold keeps a customer's %s waiting over 5 minutes, and once when it is over", async kind => {
  const f = await homeFixture();
  const refused = (await f.paid()).c, c = kind === "setup" ? f.service.order({ ...plan, accountId: "acct_2", name: "My Cloud", color: null, region: "eu" }) : (await f.paid("acct_2")).c;
  await f.asleep(refused);
  if (kind !== "setup") await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.api.limitStartsUntil(f.now() + 40 * MINUTE);
  await f.service.power(refused.accountId, refused.id, "on");
  f.service.managed!.setHold(refused, false);
  if (kind === "wake") await f.service.power(c.accountId, c.id, "on");
  if (kind === "routine") c.managed!.nextDueAt = f.now() + 30_000;
  if (kind === "setup") { f.subscriptions.push({ ...f.subscriptions[0]!, id: "sub_new", accountId: "acct_2", cloudId: c.id }); f.service.activate(c.id, "sub_new", plan); }
  await passes(f, [refused, c], 4);
  expect(f.outages).toEqual([]);
  await passes(f, [refused, c], 36);
  expect(f.outages).toMatchObject([{ action: "outage_open", key: "start-hold" }]);
  await passes(f, [refused, c], 30);
  expect([refused.status, c.status]).toEqual(["running", "running"]);
  expect(f.outages.map(o => o.action)).toEqual(["outage_open", "outage_close"]);
});

it("says nothing for a hold nobody waits under, or one that ends within 5 minutes", async () => {
  const f = await homeFixture();
  const { c } = await f.paid(), other = (await f.paid("acct_2")).c;
  await f.asleep(c); await f.asleep(other);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  f.api.limitStartsUntil(f.now() + 3 * MINUTE);
  await f.service.power(c.accountId, c.id, "on");
  await passes(f, [c, other], 12);
  expect(c.status).toBe("running");
  expect(f.outages).toEqual([]);
});
