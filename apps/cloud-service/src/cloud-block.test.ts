// the operator's block on a managed cloud: its machine stops and nothing its owner, a routine, the edge or a setup does
// starts it again until the operator unblocks it, which leaves it asleep
import { expect, it, vi } from "vitest";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import type { StoredSubscription } from "../../dashboard/server/billing/store.ts";
import { DAY_MS } from "./retention.ts";
import { cleanup, homeFixture, plan } from "./test-fixture.ts";
import { stateBackend, useStateBackend } from "../../dashboard/server/persistence/backend.ts";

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

/** passes until `done`: a blocked home is saved beside them */
const until = (f: Fixture, c: StoredCloud, done: () => boolean) => vi.waitFor(async () => { c.nextAttemptAt = 0; await f.svc.reconcile(); expect(done()).toBe(true); });
async function blockedTrial(freeTrial = () => true) {
  const f = await homeFixture({ freeTrial });
  const { c } = await f.paid();
  const serverId = c.serverId!, data = new Map(machine(f, c).volume);
  await f.service.suspend(c.id, "abuse_auto"); await applied(f, c);
  return { f, c, serverId, data };
}
const bringsBack = async (f: Fixture, c: StoredCloud, data: Map<string, Buffer>) => {
  await f.settle(c, x => x.status === "running", 40);
  expect(new Map(machine(f, c).volume)).toEqual(data);
};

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
  await until(f, c, () => c.serverId === null);
  await passes(f, c, 6, 30 * DAY_MS);
  expect(c).toMatchObject({ status: "suspended", serverId: null });
  expect(saved(f)).toMatchObject([{ status: "ready", source: serverId }]);
  expect(f.api.machineDeletes()).toHaveLength(1);
});

it("a blocked free trial's home is saved without starting it and its machine is deleted; lifting the block brings the home back", async () => {
  const { f, c, serverId, data } = await blockedTrial();
  const before = starts(f);
  await passes(f, c, 5);
  expect(c.serverId).toBe(serverId);
  f.advance(HOUR); await until(f, c, () => c.serverId === null);
  expect(c).toMatchObject({ status: "suspended", suspended: "abuse_auto" });
  expect(saved(f)).toMatchObject([{ status: "ready", source: serverId }]);
  await passes(f, c, 3, 30 * DAY_MS);
  expect(saved(f)).toHaveLength(1);
  expect(f.api.machineDeletes()).toHaveLength(1);
  expect(starts(f)).toBe(before);

  f.subscriptions[0]!.currentPeriodEnd = f.now() + DAY_MS;
  await f.service.resume(c.id);
  await bringsBack(f, c, data);
  expect(c.serverId).not.toBe(serverId);
  expect(saved(f)).toEqual([]);
});

it("the hour before a machine goes counts from the block, however long its home was asleep", async () => {
  const f = await homeFixture({ freeTrial: () => true });
  const { c } = await f.paid();
  await f.asleep(c); f.advance(DAY_MS);
  await f.service.suspend(c.id, "abuse"); await applied(f, c);
  await passes(f, c, 5, 10 * MINUTE);
  expect(saved(f)).toEqual([]);
  expect(c.serverId).not.toBeNull();
  f.advance(10 * MINUTE); await until(f, c, () => c.serverId === null);
});

it("a save holds up nobody else's wake", async () => {
  const { f, c } = await blockedTrial(), other = (await f.paid("acct_2")).c;
  await f.asleep(other);
  f.power.idle = false; f.power.busy = ["recent-activity"];
  let finish = () => {};
  const archive = f.provider.archive.bind(f.provider), asked = vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => { await new Promise<void>(resolve => { finish = resolve; }); return await archive(...args); });
  f.advance(HOUR); await until(f, c, () => asked.mock.calls.length === 1);
  await f.service.power(other.accountId, other.id, "on");
  await f.settle(other, x => x.status === "running");
  expect(c.serverId).not.toBeNull();
  finish(); await until(f, c, () => c.serverId === null);
});

it("a block lifted while the home is being saved leaves the machine alone, and a later block saves it anew", async () => {
  const { f, c, serverId } = await blockedTrial();
  const archive = f.provider.archive.bind(f.provider);
  const lifted = vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => { const snap = await archive(...args); await f.service.resume(c.id); return snap; });
  f.advance(2 * HOUR); await until(f, c, () => c.suspended === null);
  await passes(f, c, 3, 30 * MINUTE);
  expect(lifted).toHaveBeenCalledTimes(1);
  expect(c.serverId).toBe(serverId);
  expect(saved(f)).toEqual([]);
  expect(f.api.machineDeletes()).toEqual([]);

  await f.service.suspend(c.id, "abuse_auto"); await applied(f, c);
  f.advance(2 * HOUR); await until(f, c, () => c.serverId === null);
  expect(lifted.mock.calls[1]![1]).not.toBe(lifted.mock.calls[0]![1]);
  expect(saved(f)).toHaveLength(1);
});

it.each(["a plan paid for", "a hold"])("%s while the home is being saved keeps the machine", async what => {
  let trial = true;
  const { f, c, serverId } = await blockedTrial(() => trial);
  const archive = f.provider.archive.bind(f.provider);
  vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => {
    const snap = await archive(...args);
    if (what === "a hold") f.service.managed!.setHold!(c, true); else trial = false;
    return snap;
  });
  f.advance(HOUR); await until(f, c, () => !!c.managed!.archive);
  await passes(f, c, 5, HOUR);
  expect(c.serverId).toBe(serverId);
  expect(f.api.machineDeletes()).toEqual([]);
});

/** a pass that starts the save, whose machine deletion is `deletion` */
async function deletes(f: Fixture, c: StoredCloud, deletion: (send: () => Promise<unknown>) => Promise<void>) {
  const requestDelete = f.provider.requestDelete.bind(f.provider);
  let over = false;
  vi.spyOn(f.provider, "requestDelete").mockImplementationOnce(async id => { await deletion(() => requestDelete(id)); over = true; throw new Error("no answer"); });
  f.advance(HOUR); c.nextAttemptAt = 0; await f.service.reconcile();
  return () => vi.waitFor(() => expect(over).toBe(true));
}

it.each(["was carried out", "never arrived", "was cut off by a restart"])("a machine's deletion that got no answer and %s costs nobody their home when the block is lifted", async what => {
  const { f, c, serverId, data } = await blockedTrial();
  const over = await deletes(f, c, async send => { if (what !== "never arrived") await send(); if (what === "was cut off by a restart") await new Promise(() => {}); });
  if (what === "was cut off by a restart") await vi.waitFor(() => expect(f.api.machines.has(serverId)).toBe(false)); else await over();
  const home = what === "was cut off by a restart" ? f.reopen().get(c.id)! : c;
  expect(home).toMatchObject({ suspended: "abuse_auto", serverId });
  await f.svc.resume(c.id);
  await bringsBack(f, home, data);
  expect(home.serverId).not.toBe(serverId);
  await f.asleep(home); await passes(f, home, 3);
  expect([...f.api.machines.keys()]).toEqual([home.serverId]);
});

it("a deletion that got no answer is settled while the cloud stays blocked: carried out, the machine leaves the record; never arrived, it is asked for again", async () => {
  for (const arrived of [true, false]) {
    const { f, c, serverId } = await blockedTrial();
    await (await deletes(f, c, async send => { if (arrived) await send(); }))();
    await passes(f, c, 2);
    expect(c.serverId).toBe(arrived ? null : serverId);
    f.advance(HOUR); await until(f, c, () => c.serverId === null);
    expect(f.api.machines.size).toBe(0);
    expect(saved(f)).toHaveLength(1);
  }
});

it("a block lifted while its machine is being deleted brings the home back from the snapshot", async () => {
  const { f, c, serverId, data } = await blockedTrial();
  const requestDelete = f.provider.requestDelete.bind(f.provider);
  vi.spyOn(f.provider, "requestDelete").mockImplementationOnce(async id => { await f.service.resume(c.id); return await requestDelete(id); });
  f.advance(HOUR); await until(f, c, () => c.suspended === null && c.serverId !== serverId);
  await bringsBack(f, c, data);
});

it.each(["the block's end", "the account's deletion"])("what a save cut off by %s left at the provider is deleted too", async what => {
  const { f, c, serverId } = await blockedTrial();
  const archive = f.provider.archive.bind(f.provider);
  vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => { await archive(...args); throw new Error("timed out"); });
  f.advance(HOUR); await until(f, c, () => c.managed!.blockedSave?.problem === "retry");
  expect(saved(f)).toHaveLength(1);
  if (what === "the block's end") { await f.service.resume(c.id); await passes(f, c, 3, 30 * MINUTE); expect(c.serverId).toBe(serverId); }
  else { f.service.destroyForDeletedAccount(c.id); f.service.scrubAccount(c.accountId, "anon_1"); await f.settle(c, x => x.status === "destroyed", 20, MINUTE); await passes(f, c, 3, 30 * MINUTE); }
  expect(saved(f)).toEqual([]);
});

it("a home that was saved and then kept wakes for its owner though its older copy cannot be deleted yet, and the copy goes later", async () => {
  let trial = true;
  const { f, c, serverId } = await blockedTrial(() => trial);
  const archive = f.provider.archive.bind(f.provider);
  vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => { const snap = await archive(...args); trial = false; return snap; });
  f.advance(HOUR); await until(f, c, () => !!c.managed!.archive);
  const refused = vi.spyOn(f.provider, "deleteSnapshot").mockRejectedValue(new Error("busy"));
  f.power.idle = false; f.power.busy = ["recent-activity"];
  await f.service.resume(c.id); await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running");
  expect(c.serverId).toBe(serverId);
  expect(refused).toHaveBeenCalled();
  expect(saved(f)).toHaveLength(1);
  refused.mockRestore();
  await passes(f, c, 3, 30 * MINUTE);
  expect(saved(f)).toEqual([]);
});

it("two saves given up one after the other leave nothing at the provider", async () => {
  const { f, c } = await blockedTrial();
  const archive = f.provider.archive.bind(f.provider);
  const broken = vi.spyOn(f.provider, "archive").mockImplementation(async (...args) => { await archive(...args); throw new Error("timed out"); });
  for (const count of [1, 2]) {
    f.advance(HOUR); await until(f, c, () => broken.mock.calls.length === count && c.managed!.blockedSave?.problem === "retry");
    await f.service.resume(c.id); if (count === 1) { await f.service.suspend(c.id, "abuse_auto"); await applied(f, c); }
  }
  await passes(f, c, 4, 30 * MINUTE);
  expect(saved(f)).toEqual([]);
});

/** the service's state in a database: held in memory, and written `lag.ms` after it changed */
function slowDatabase(lag: { ms: number }) {
  const memory = new Map<string, object>(), disk = new Map<string, string>(), writes = new Set<Promise<void>>();
  const write = (name: string) => { const run = new Promise<void>(resolve => { setTimeout(() => { disk.set(name, JSON.stringify(memory.get(name))); resolve(); }, lag.ms); }); writes.add(run); void run.then(() => writes.delete(run)); };
  useStateBackend({ append() {}, health: () => ({ ok: true, detail: "" }), settled: async () => { await Promise.all(writes); },
    open(name, initial) { const state = disk.has(name) ? JSON.parse(disk.get(name)!) as ReturnType<typeof initial> : initial(); memory.set(name, state); return { state, commit: () => write(name), changed: () => write(name), changedRow: () => write(name), close: () => write(name) }; },
    written: (store, field, key) => { const state = disk.has(store) ? JSON.parse(disk.get(store)!) as Record<string, Array<{ id: string }>> : {}; return state[field]?.find(row => row.id === key) ?? null; } });
  cleanup.push(() => useStateBackend(null));
}

it("asks for a machine's deletion only once the database holds its record", async () => {
  const lag = { ms: 0 };
  slowDatabase(lag);
  const { f, c } = await blockedTrial();
  const requestDelete = f.provider.requestDelete.bind(f.provider);
  let written: unknown;
  vi.spyOn(f.provider, "requestDelete").mockImplementationOnce(async id => { written = (stateBackend()!.written("clouds", "clouds", c.id) as StoredCloud).managed!.archive; return await requestDelete(id); });
  lag.ms = 40; f.advance(HOUR); await until(f, c, () => c.serverId === null);
  expect(written).toMatchObject({ snapshotId: saved(f)[0]!.id, deleteAskedAt: expect.any(Number) });
});

it("a block lifted a moment before its save ends stays lifted, though the database has not heard of it yet", async () => {
  const lag = { ms: 0 };
  slowDatabase(lag);
  const { f, c, serverId } = await blockedTrial();
  const archive = f.provider.archive.bind(f.provider);
  vi.spyOn(f.provider, "archive").mockImplementationOnce(async (...args) => { const snap = await archive(...args); lag.ms = 60; await f.service.resume(c.id); return snap; });
  f.advance(HOUR); await until(f, c, () => c.suspended === null);
  await passes(f, c, 3);
  expect(c).toMatchObject({ suspended: null, serverId });
  expect(f.api.machineDeletes()).toEqual([]);
});

it.each(["gone", "still there"])("a record that has its save's name beside the archive, its machine %s, brings the home back when the block is lifted", async what => {
  const { f, c, serverId, data } = await blockedTrial();
  const name = "dusk-older-record", snap = (await f.provider.archive(serverId, name, { cold: true }))!;
  Object.assign(c.managed!, { archive: { snapshotId: snap.id, at: f.now(), serverId, from: serverId }, blockedSave: { name, triedAt: f.now() } });
  if (what === "gone") await f.provider.requestDelete(serverId);
  f.advance(3 * HOUR); await f.service.resume(c.id);
  await bringsBack(f, c, data);
  await passes(f, c, 3, HOUR);
  expect(new Map(machine(f, c).volume)).toEqual(data);
});

it("a blocked cloud no plan is on record for keeps its machine", async () => {
  const { f, c, serverId } = await blockedTrial();
  f.subscriptions.length = 0;
  await passes(f, c, 5, 10 * DAY_MS);
  expect(c.serverId).toBe(serverId);
  expect(f.api.machineDeletes()).toEqual([]);
});

it("blocked homes are saved one at a time, until none holds a machine", async () => {
  const f = await homeFixture({ freeTrial: () => true });
  const clouds: StoredCloud[] = [];
  for (const account of ["acct_1", "acct_2", "acct_3"]) clouds.push((await f.paid(account)).c);
  for (const c of clouds) { await f.service.suspend(c.id, "abuse_auto"); await applied(f, c); }
  const archive = f.provider.archive.bind(f.provider);
  let running = 0, most = 0;
  vi.spyOn(f.provider, "archive").mockImplementation(async (...args) => {
    most = Math.max(most, ++running);
    try { await new Promise(resolve => setTimeout(resolve, 20)); return await archive(...args); } finally { running--; }
  });
  f.advance(2 * HOUR);
  await vi.waitFor(async () => { for (const c of clouds) c.nextAttemptAt = 0; await f.service.reconcile(); expect(clouds.map(c => c.serverId)).toEqual([null, null, null]); });
  expect(most).toBe(1);
});

it("a machine the provider will not save is kept, tried again every hour and written down once", async () => {
  const { f, c, serverId } = await blockedTrial();
  const archive = vi.spyOn(f.provider, "archive").mockRejectedValue(new Error("locked"));
  await passes(f, c, 90, 2 * MINUTE);
  expect(archive).toHaveBeenCalledTimes(3);
  expect(c.serverId).toBe(serverId);
  expect(f.api.machineDeletes()).toEqual([]);
  expect(f.audit.entries(c.id).filter(e => e.action === "archive_failed")).toHaveLength(1);
});
