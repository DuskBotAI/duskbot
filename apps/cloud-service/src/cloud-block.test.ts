// the operator's block on a managed cloud: its machine stops and nothing its owner, a routine, the edge or a setup does
// starts it again until the operator unblocks it, which leaves it asleep
import { expect, it, vi } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import type { StoredSubscription } from "../../dashboard/server/billing/store.ts";
import { DAY_MS } from "./retention.ts";
import { homeFixture, plan } from "./test-fixture.ts";

type Fixture = Awaited<ReturnType<typeof homeFixture>>;
const MINUTE = 60_000, HOUR = 60 * MINUTE;
const saved = (f: Fixture) => [...f.api.snapshots.values()];
const starts =(f: Fixture) => f.api.requests.filter(r => r.method === "POST" && (r.path === "/v1/machines" || /\/(start|resume)$/.test(r.path))).length;
const machine = (f: Fixture, c: StoredCloud) => f.api.machines.get(c.serverId!)!;
async function passes(f: Fixture, c: StoredCloud, count = 5, stepMs = 2 * MINUTE) {
  for (let n = 0; n < count; n++) { f.advance(stepMs); c.nextAttemptAt = 0; await f.service.reconcile(); }
}
const applied = (f: Fixture, c: StoredCloud) => f.settle(c, x => x.suspensionApplied === true, 10, 1_000);

it("a blocked running cloud stops, and its owner's wake, a routine and the edge never start it; its data and plan stay", async () => {
  const f = await homeFixture({ settings: { publicDomain: "desktops.example.com" }, edgeToken: "e".repeat(40) });
  const { c, sub } = await f.paid();
  const plansBefore = structuredClone(sub), serverId = c.serverId;
  await f.service.suspend(c.id, "abuse");
  expect(f.service.view(c).status).toBe("suspended");
  await applied(f, c);
  expect(machine(f, c).state).toBe("suspended");
  const before = starts(f);

  await expect(f.service.power(c.accountId, c.id, "on")).rejects.toMatchObject({ status: 409 });
  c.managed!.nextDueAt = f.now() + 3 * MINUTE;
  const kicked = vi.fn();
  const route = async (path: string, method: string) => {
    let status = 0, body: unknown;
    await f.service.managed!.handle!({ method, headers: { authorization: `Bearer ${"e".repeat(40)}` } } as never, { setHeader() {} } as never, new URL(`https://dash.example.test${path}`),
      { publicUrl: "https://dash.example.test", json: (_r, code, data) => { status = code; body = data; }, readJson: async () => ({}), clientIp: () => "198.51.100.1" });
    kicked(); return { status, body };
  };
  const label = c.managed!.label!;
  for (const reason of ["webhook", "client", "paused"]) expect((await route(`/v1/managed/edge/wake?label=${label}&reason=${reason}`, "POST")).status).toBe(409);
  expect((await route(`/v1/managed/edge/route?label=${label}`, "GET")).body).toMatchObject({ awake: false, wakeable: false });
  expect(f.service.managed!.providerPageSeen!(c)).toBe(false);
  await passes(f, c, 8);
  expect(starts(f)).toBe(before);
  expect(c).toMatchObject({ status: "suspended", wantPower: "off", suspended: "abuse", serverId, subscriptionId: sub.id });
  expect(sub).toEqual(plansBefore);
  expect(f.api.machineDeletes()).toEqual([]);
  // a restart of the service keeps it blocked
  const next = f.reopen().get(c.id)!;
  next.nextAttemptAt = 0; await f.svc.reconcile();
  expect(next).toMatchObject({ status: "suspended", suspended: "abuse" });
  expect(starts(f)).toBe(before);
});

it("other clouds wake while one is blocked", async () => {
  const f = await homeFixture();
  const { c } = await f.paid(), other = (await f.paid("acct_2")).c;
  await f.asleep(other);
  await f.service.suspend(c.id, "abuse"); await applied(f, c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  await f.service.power(other.accountId, other.id, "on");
  await f.settle(other, x => x.status === "running");
  expect(machine(f, c).state).toBe("suspended");
});

it("blocks a cloud that is asleep or that the provider paused itself, without asking for a stop it would refuse", async () => {
  const f = await homeFixture();
  const { c } = await f.paid(), asleep = (await f.paid("acct_2")).c;
  await f.asleep(asleep);
  f.api.autoPause(c.serverId!);
  const stops = () => f.api.requests.filter(r => /\/(stop|suspend)$/.test(r.path)).length, before = stops();
  for (const x of [c, asleep]) { await f.service.suspend(x.id, "abuse"); await applied(f, x); expect(x.status).toBe("suspended"); }
  expect(stops()).toBe(before);
  expect([c.attempts, asleep.attempts]).toEqual([0, 0]);
});

it("a wake already under way does not bring a blocked cloud back, and a machine started past the block is stopped again", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  await f.asleep(c);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  let answer: (up: boolean) => void = () => {}, asked = false;
  f.home.healthy.mockImplementation(() => new Promise<boolean>(resolve => { asked = true; answer = resolve; }));
  const waking = f.service.power(c.accountId, c.id, "on");
  await vi.waitFor(() => expect(asked).toBe(true), { timeout: 5_000 });
  await f.service.suspend(c.id, "abuse");
  answer(true); await waking;
  f.home.healthy.mockImplementation(async () => true);
  expect(c).toMatchObject({ status: "suspended", wantPower: "off" });
  await applied(f, c);
  expect(machine(f, c).state).toBe("suspended");
  const m = machine(f, c); m.state = "running"; m.ready = true;
  await f.settle(c, () => m.state === "suspended", 5, MINUTE);
  expect(c.status).toBe("suspended");
});

it("a stop the provider fails is tried again until the machine is off, and the cloud stays blocked meanwhile", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  f.api.failNext(6);
  await f.service.suspend(c.id, "abuse");
  expect(c.status).toBe("suspended");
  await expect(f.service.resume(c.id)).rejects.toMatchObject({ code: "still_stopping" });
  await applied(f, c);
  expect(machine(f, c).state).toBe("suspended");
  vi.restoreAllMocks();
});

async function settingUp(f: Fixture, until: (c: StoredCloud) => boolean) {
  const c = f.service.order({ ...plan, accountId: "acct_1", name: "My Cloud", color: null, region: "eu" });
  f.subscriptions.push({ id: "sub_1", accountId: "acct_1", cloudId: c.id, status: "active", currentPeriodEnd: f.now() + 30 * DAY_MS, updatedAt: f.now() } as unknown as StoredSubscription);
  f.service.activate(c.id, "sub_1", plan);
  await f.settle(c, until);
  return c;
}

it("blocks a setup under way, keeps it stopped, and carries it on only once its owner wakes the unblocked cloud", async () => {
  const f = await homeFixture({ setupPolls: 1_000 });
  const c = await settingUp(f, x => x.setupStep === "storage" && x.serverId !== null);
  await f.service.suspend(c.id, "abuse"); await applied(f, c);
  expect(machine(f, c).state).toBe("suspended");
  const before = starts(f);
  await passes(f, c);
  expect(starts(f)).toBe(before);
  expect(c).toMatchObject({ status: "suspended", setupStep: "storage" });

  await f.service.resume(c.id);
  await passes(f, c);
  expect(starts(f)).toBe(before);
  expect(c).toMatchObject({ status: "sleeping", suspended: null, setupStep: "storage" });
  machine(f, c).metadata["omb.setup"] = "done";
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running");
  expect(c.setupStep).toBeNull();
});

it("a setup blocked before its machine was on the record finds that machine and stops it", async () => {
  const f = await homeFixture();
  const c = await settingUp(f, x => x.serverId !== null);
  const made = c.serverId!;
  Object.assign(c, { serverId: null, setupStep: "reserving" });
  await f.service.suspend(c.id, "abuse"); await applied(f, c);
  expect(c.serverId).toBe(made);
  expect(machine(f, c).state).toBe("suspended");
  await f.service.resume(c.id);
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running");
  expect(f.api.machines.size).toBe(1);
});

it("an unblocked cloud stays asleep, past a routine it missed, until its owner wakes it", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  c.managed!.nextDueAt = f.now() + 5 * MINUTE;
  await f.service.suspend(c.id, "abuse"); await applied(f, c);
  f.advance(10 * MINUTE);
  const before = starts(f);
  await f.service.resume(c.id);
  expect(c).toMatchObject({ status: "sleeping", suspended: null, wantPower: "off" });
  await passes(f, c);
  expect(starts(f)).toBe(before);
  expect(c.status).toBe("sleeping");
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running");
  expect(f.audit.entries(c.id).filter(e => e.actor === "operator").map(e => e.action)).toEqual(expect.arrayContaining(["blocked", "unblocked"]));
  await expect(f.service.resume(c.id)).rejects.toMatchObject({ status: 409 });
});

it("a paying customer's blocked cloud keeps its machine while the plan runs, and its data past the plan's end and its retention", async () => {
  const f = await homeFixture();
  const { c, sub } = await f.paid();
  const serverId = c.serverId!;
  await f.service.suspend(c.id, "abuse"); await applied(f, c);
  await passes(f, c, 4, HOUR);
  expect(c.serverId).toBe(serverId);
  expect(f.api.machineDeletes()).toEqual([]);
  Object.assign(sub, { status: "ended", currentPeriodEnd: f.now() });
  f.service.end(c.id, f.now() + DAY_MS);
  await passes(f, c, 6, 30 * DAY_MS);
  expect(c).toMatchObject({ status: "suspended", serverId: null });
  expect(saved(f)).toMatchObject([{ status: "ready", source: serverId }]);
  expect(f.api.machineDeletes()).toHaveLength(1);
});

it("a blocked free trial's home is saved without starting it and its machine is deleted; lifting the block brings the home back", async () => {
  const f = await homeFixture({ freeTrial: () => true });
  const { c } = await f.paid();
  const serverId = c.serverId!, data = new Map(machine(f, c).volume);
  await f.service.suspend(c.id, "abuse_auto"); await applied(f, c);
  const before = starts(f);
  await passes(f, c, 5);
  expect(c.serverId).toBe(serverId);
  await passes(f, c, 3, 30 * MINUTE);
  expect(c).toMatchObject({ status: "suspended", suspended: "abuse_auto", serverId: null });
  expect(saved(f)).toMatchObject([{ status: "ready", source: serverId }]);
  await passes(f, c, 3, 30 * DAY_MS);
  expect(saved(f)).toHaveLength(1);
  expect(f.api.machineDeletes()).toHaveLength(1);
  expect(starts(f)).toBe(before);

  f.subscriptions[0]!.currentPeriodEnd = f.now() + DAY_MS;
  await f.service.resume(c.id);
  await f.settle(c, x => x.status === "running", 40);
  expect(c.serverId).not.toBe(serverId);
  expect(new Map(machine(f, c).volume)).toEqual(data);
  expect(saved(f)).toEqual([]);
});

it("a block lifted while the home is being saved leaves the machine alone, and a later block saves it anew", async () => {
  const f = await homeFixture({ freeTrial: () => true });
  const { c } = await f.paid();
  const serverId = c.serverId!, archive = f.provider.archive.bind(f.provider);
  await f.service.suspend(c.id, "abuse_auto"); await applied(f, c);
  const lifted = vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => { const snap = await archive(...args); await f.service.resume(c.id); return snap; });
  await passes(f, c, 1, 2 * HOUR);
  expect(lifted).toHaveBeenCalledTimes(1);
  expect(c).toMatchObject({ suspended: null, serverId });
  expect(saved(f)).toEqual([]);
  expect(f.api.machineDeletes()).toEqual([]);

  await f.service.suspend(c.id, "abuse_auto"); await applied(f, c);
  await passes(f, c, 2, 2 * HOUR);
  expect(c.serverId).toBeNull();
  expect(lifted.mock.calls[1]![1]).not.toBe(lifted.mock.calls[0]![1]);
  expect(saved(f)).toHaveLength(1);
});

it("blocked homes are saved one at a time, until none holds a machine", async () => {
  const f = await homeFixture({ freeTrial: () => true });
  const clouds = [];
  for (const account of ["acct_1", "acct_2", "acct_3"]) clouds.push((await f.paid(account)).c);
  for (const c of clouds) { await f.service.suspend(c.id, "abuse_auto"); await applied(f, c); }
  const archive = f.provider.archive.bind(f.provider);
  let running = 0, most = 0;
  vi.spyOn(f.provider, "archive").mockImplementation(async (...args) => {
    most = Math.max(most, ++running);
    try { await new Promise(resolve => setTimeout(resolve, 20)); return await archive(...args); } finally { running--; }
  });
  f.advance(2 * HOUR);
  for (let n = 0; n < 6; n++) { f.advance(2 * MINUTE); for (const c of clouds) c.nextAttemptAt = 0; await f.service.reconcile(); }
  expect(clouds.map(c => c.serverId)).toEqual([null, null, null]);
  expect(most).toBe(1);
});

it("a machine the provider will not save is kept, tried again every hour and written down once", async () => {
  const f = await homeFixture({ freeTrial: () => true });
  const { c } = await f.paid();
  const serverId = c.serverId!;
  await f.service.suspend(c.id, "abuse_auto"); await applied(f, c);
  const archive = vi.spyOn(f.provider, "archive").mockRejectedValue(new Error("locked"));
  await passes(f, c, 90, 2 * MINUTE);
  expect(archive).toHaveBeenCalledTimes(3);
  expect(c.serverId).toBe(serverId);
  expect(f.api.machineDeletes()).toEqual([]);
  expect(f.audit.entries(c.id).filter(e => e.action === "archive_failed")).toHaveLength(1);
});
