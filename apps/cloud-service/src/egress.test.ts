// the egress guard: levels per plan, one alert each, the limit inside the machine, the pause, and the 1st
import { afterEach, expect, it, vi } from "vitest";
import { BILLING_CONFIG } from "../../dashboard/server/billing/plans.ts";
import { createEgressGuard, EGRESS_LIFT_COMMAND, EGRESS_READ_MS, egressLevel, egressLimitCommand, egressLimits, egressMbit, egressTampered, GB } from "./egress.ts";
import { homeFixture } from "./test-fixture.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";

afterEach(() => { vi.restoreAllMocks(); });

it("reads each plan's levels from the billing config, the bigger plans about twice the room", () => {
  expect(egressLimits("shared_s")).toEqual(BILLING_CONFIG.egressGb.shared_s);
  expect(egressLimits("shared_s").pause).toBe(100);
  expect(egressLimits("shared_m").pause).toBe(200);
  expect(egressLimits("dedicated").pause).toBe(2 * egressLimits("shared_m").pause);
  expect(egressLimits("unknown")).toEqual(egressLimits("shared_s"));
  for (const kind of ["shared_s", "shared_m", "dedicated"]) {
    const { alert, steps, pause, burst } = egressLimits(kind);
    // really slow from the first step (at most 4.5 GB an hour), rising GB and falling speed, never more than halved at
    // once, never under 256 kbit/s (text chat, model calls and webhooks still go), the pause last
    expect(alert).toBeLessThan(steps[0]!.gb);
    expect(steps[0]!.mbit).toBeLessThanOrEqual(10);
    expect(steps.at(-1)!.mbit).toBeGreaterThanOrEqual(0.256);
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.gb).toBeGreaterThan(steps[i - 1]!.gb);
      expect(steps[i]!.mbit).toBeGreaterThanOrEqual(steps[i - 1]!.mbit / 2);
      expect(steps[i]!.mbit).toBeLessThan(steps[i - 1]!.mbit);
    }
    expect(steps.at(-1)!.gb).toBeLessThan(pause);
    expect(burst!.gb).toBeLessThan(steps[0]!.gb);
  }
  const limits = egressLimits("shared_s");
  expect(limits.burst).toEqual({ gb: 15, hours: 6 });
  expect([0, 29.9, 30, 39.9, 40, 99.9, 100, 900].map(gb => egressLevel(gb * GB, limits))).toEqual(["ok", "ok", "alert", "alert", "slow", "slow", "pause", "pause"]);
  expect([0, 39.9, 40, 54.9, 55, 70, 84.9, 85, 99.9].map(gb => egressMbit(gb * GB, limits))).toEqual([null, null, 2, 2, 1, 0.512, 0.512, 0.256, 0.256]);
  expect(egressLimits("shared_m").steps.map(s => s.mbit)).toEqual([4, 2, 1, 0.512]);
  expect(egressLimits("dedicated").steps.map(s => s.mbit)).toEqual([8, 4, 2, 1]);
});

it("builds the nftables limit for any rate, the burst growing with it", () => {
  const at5 = egressLimitCommand(5), at200 = egressLimitCommand(200);
  // 5 Mbit/s is the rate checked on a real InstaBox machine (625000 bytes a second, 256 KB burst)
  expect(at5).toContain("limit cap { rate over 625000 bytes/second burst 262144 bytes; }");
  expect(at200).toContain("limit cap { rate over 25000000 bytes/second burst 2500000 bytes; }");
  expect(egressLimitCommand(25)).toContain("rate over 3125000 bytes/second burst 312500 bytes;");
  // the same shape whatever the rate: one table, output and forward, then the check
  expect(at200.replace(/rate over \d+ bytes\/second burst \d+ bytes/, "")).toBe(at5.replace(/rate over \d+ bytes\/second burst \d+ bytes/, ""));
  for (const bad of [0, -1, Number.NaN, Infinity, 20_000]) expect(() => egressLimitCommand(bad)).toThrow();
  // kilobit steps: 256 kbit/s is 32000 bytes a second, the burst held at 256 KB (8 seconds of it)
  expect(egressLimitCommand(0.256)).toContain("limit cap { rate over 32000 bytes/second burst 262144 bytes; }");
  expect(egressLimitCommand(0.512)).toContain("rate over 64000 bytes/second burst 262144 bytes;");
  expect(egressLimitCommand(2)).toContain("rate over 250000 bytes/second burst 262144 bytes;");
  // a machine at its 256 kbit/s cap, meter lag included, is never taken for one whose limit was removed; 1 Mbit/s is
  expect(egressTampered(0.256e6 / 8 * 1800, 1_800_000, 0.256)).toBe(false);
  expect(egressTampered(0.256e6 / 8 * (1800 + 120), 1_800_000, 0.256)).toBe(false);
  expect(egressTampered(1e6 / 8 * 1800, 1_800_000, 0.256)).toBe(true);
});

it("alerts once, slows the machine inside, pauses it and keeps it asleep, and lifts everything on the 1st", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  const serverId = c.serverId!;
  const tc: string[] = [];
  const rates = new Map([2, 1, 0.512, 0.256].map(mbit => [egressLimitCommand(mbit), mbit]));
  f.api.onExec(({ cmd }) => {
    if (rates.has(cmd)) { tc.push(`limit ${rates.get(cmd)}`); return { exitCode: 0, stdout: "limited eth0\n" }; }
    if (cmd === EGRESS_LIFT_COMMAND) { tc.push("lift"); return { exitCode: 0, stdout: "lifted\n" }; }
    return null;
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const alerts = () => warn.mock.calls.map(call => String(call[0])).filter(line => line.startsWith("managed: ALERT") && line.includes("to the internet"));
  const pass = async (n = 1) => { for (let i = 0; i < n; i++) { f.advance(EGRESS_READ_MS + 1_000); c.nextAttemptAt = 0; await f.service.reconcile(); } };
  const view = () => f.service.view(c).egress;

  // normal use: a read every 5 minutes, nothing else
  f.api.egress(serverId, 3 * GB);
  await pass(4);
  expect(view()).toMatchObject({ bytes: 3 * GB, state: "ok", until: null });
  expect(alerts()).toEqual([]);

  // past the alert, over most of a day (never a burst): the operator hears once, whatever the next reads say, and the speed is untouched
  f.advance(7 * 3_600_000);
  f.api.egress(serverId, 32 * GB);
  await pass(3);
  expect(alerts()).toHaveLength(1);
  expect(alerts()[0]).toContain(`cloud ${c.id} sent 32 GB`);
  expect(view()!.state).toBe("ok");
  expect(tc).toEqual([]);

  // the first step: a limit goes in on the machine, is put back at each read, and the owner sees until when
  f.api.egress(serverId, 45 * GB);
  await pass();
  expect(tc).toEqual(["limit 2"]);
  const until = Date.UTC(2026, 11, 1);
  expect(view()).toEqual({ bytes: 45 * GB, state: "slowed", until });
  expect(c.status).toBe("running");
  await pass(2);
  expect(tc).toEqual(["limit 2", "limit 2", "limit 2"]);
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_limit_applied")).toHaveLength(1);

  // each later step a little slower, still running, no new alert to the operator
  for (const [gb, mbit] of [[60, 1], [75, 0.512], [95, 0.256]] as const) {
    f.api.egress(serverId, gb * GB);
    await pass();
    expect(tc.at(-1)).toBe(`limit ${mbit}`);
    expect(view()).toEqual({ bytes: gb * GB, state: "slowed", until });
    expect(c.status).toBe("running");
  }
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_limit_applied").map(e => e.detail?.mbit)).toEqual([2, 1, 0.512, 0.256]);
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_slowed")).toHaveLength(1);
  expect(alerts()).toHaveLength(1);

  // past pause: alerted once, the machine pauses, and no wake of any kind brings it back this month
  f.api.egress(serverId, 110 * GB);
  await pass(2);
  expect(alerts()).toHaveLength(2);
  expect(alerts()[1]).toContain("paused until 2026-12-01");
  expect(c.status).toBe("sleeping");
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");
  expect(view()).toEqual({ bytes: 110 * GB, state: "paused", until });
  expect(f.service.view(c).waking).toBe(false);
  await f.service.power(c.accountId, c.id, "on");
  await pass(4);
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");
  expect(c.managed!.stayReason).toBe("egress_paused");
  expect(alerts()).toHaveLength(2);

  // the 1st: wakes work again, the limit left on the paused machine comes off, the meter starts over
  f.advance(until - f.now() + 60_000);
  f.api.egress(serverId, 0);
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running", 20, 1_000);
  await pass();
  expect(tc.at(-1)).toBe("lift");
  expect(view()).toMatchObject({ bytes: 0, state: "ok", until: null });
  expect(f.audit.entries(c.id).map(e => e.action)).toEqual(expect.arrayContaining(["egress_alert", "egress_slowed", "egress_paused", "egress_lifted", "egress_limit_removed"]));
});

it("puts the limit back after a cold boot, and tells the operator once when it cannot be put in", async () => {
  const at = { t: Date.UTC(2026, 10, 9) };
  const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  const run = vi.fn(async () => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }));
  const usage = vi.fn(async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: 60 * GB }));
  const alerts: string[] = [];
  const guard = createEgressGuard({ provider: { run, usage }, now: () => at.t, save: () => {}, log: () => {}, alert: (_c, text) => alerts.push(text) });
  await guard.step(c, true);
  expect(run).toHaveBeenCalledTimes(1);
  // a wake from a cold boot (the limit is gone with it): put back at once, before the next read
  at.t += 60_000; c.powerSince = at.t;
  await guard.step(c, true);
  expect(run).toHaveBeenCalledTimes(2);
  at.t += 60_000;
  await guard.step(c, true);
  expect(run).toHaveBeenCalledTimes(2);
  // the machine refuses it (no tc, say): tried again every 5 minutes, one alert at the third failure, never more
  run.mockResolvedValue({ ok: false, exitCode: 3, stdout: "no route\n" });
  for (let i = 0; i < 12; i++) { at.t += 5 * 60_000 + 1; c.powerSince = at.t - 1; await guard.step(c, true); }
  expect(alerts.filter(text => text.includes("could not be limited"))).toHaveLength(1);
  // a sleeping home is not read
  usage.mockClear();
  at.t += EGRESS_READ_MS * 2;
  await guard.step(c, false);
  expect(usage).not.toHaveBeenCalled();
});

it("counts every machine of the home this month: a new machine does not reset the meter", async () => {
  const at = { t: Date.UTC(2026, 10, 9) };
  const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  let bytes = 40 * GB;
  const guard = createEgressGuard({ provider: { run: async () => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }), usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: bytes }) },
    now: () => at.t, save: () => {}, log: () => {}, alert: () => {} });
  await guard.step(c, true);
  c.serverId = "m_2"; bytes = 15 * GB; at.t += EGRESS_READ_MS;
  await guard.step(c, true);
  expect(guard.view(c)).toMatchObject({ bytes: 55 * GB, state: "slowed" });
  // the next month starts at zero
  at.t = Date.UTC(2026, 11, 1, 0, 1); bytes = 1 * GB;
  await guard.step(c, true);
  expect(guard.view(c)).toMatchObject({ bytes: 1 * GB, state: "ok" });
});

it("pauses at once a limited machine whose meter shows more than its step lets through (the owner took the limit off)", async () => {
  // 5 Mbit/s is 2.25 GB an hour, 100 Mbit/s 45: half again the rate plus two minutes of slack
  expect(egressTampered(3.3 * GB, 3_600_000, 5)).toBe(false);
  expect(egressTampered(3.6 * GB, 3_600_000, 5)).toBe(true);
  expect(egressTampered(68 * GB, 3_600_000, 100)).toBe(false);
  expect(egressTampered(70 * GB, 3_600_000, 100)).toBe(true);
  const limits = { alert: 10, steps: [{ gb: 50, mbit: 100 }], pause: 2_000 };
  for (const tampered of [false, true]) {
    const at = { t: Date.UTC(2026, 10, 9) };
    const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
    let bytes = 55 * GB;
    const alerts: string[] = [];
    const guard = createEgressGuard({ provider: { run: async () => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }), usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: bytes }) },
      now: () => at.t, save: () => {}, log: () => {}, alert: (_c, text) => alerts.push(text), limits: () => limits });
    await guard.step(c, true);
    expect(guard.view(c)!.state).toBe("slowed");
    // the hour the limit went in may still show unlimited upload: not held against it
    bytes += 200 * GB;
    for (let i = 0; i < 12; i++) { at.t += EGRESS_READ_MS; await guard.step(c, true); }
    expect(guard.view(c)!.state).toBe("slowed");
    // then two hours: at the limit (45 GB an hour), or at 400 Mbit/s (180 GB an hour)
    for (let i = 0; i < 24; i++) { at.t += EGRESS_READ_MS; bytes += (tampered ? 180 : 45) * EGRESS_READ_MS / 3_600_000 * GB; await guard.step(c, true); }
    expect(guard.view(c)!.state).toBe(tampered ? "paused" : "slowed");
    expect(guard.paused(c)).toBe(tampered);
    // paused for the removed limit, not for reaching the pause level
    expect(alerts.filter(text => text.includes("while limited to 100 Mbit/s (the limit was removed)"))).toHaveLength(tampered ? 1 : 0);
    expect(alerts.filter(text => text.includes("this month; it is paused"))).toHaveLength(0);
  }
});

it("measures the tamper rule against the step in place: a slower step starts its watch over", async () => {
  const limits = { alert: 10, steps: [{ gb: 50, mbit: 200 }, { gb: 300, mbit: 25 }], pause: 2_000 };
  const at = { t: Date.UTC(2026, 10, 9) };
  const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  let bytes = 55 * GB;
  const run = vi.fn(async (_id: string, _cmd: string) => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }));
  const guard = createEgressGuard({ provider: { run, usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: bytes }) },
    now: () => at.t, save: () => {}, log: () => {}, alert: () => {}, limits: () => limits });
  // three hours at the first step's full 200 Mbit/s (90 GB an hour), past 300 GB into the 25 Mbit/s step
  for (let i = 0; i < 36; i++) { at.t += EGRESS_READ_MS; bytes += 90 * EGRESS_READ_MS / 3_600_000 * GB; await guard.step(c, true); }
  expect(run.mock.calls.at(-1)![1]).toBe(egressLimitCommand(25));
  expect(guard.view(c)!.state).toBe("slowed");
  // then the slower step holds: 11.25 GB an hour is not tampering, though the watch began at 200 Mbit/s
  for (let i = 0; i < 30; i++) { at.t += EGRESS_READ_MS; bytes += 11.25 * EGRESS_READ_MS / 3_600_000 * GB; await guard.step(c, true); }
  expect(guard.view(c)!.state).toBe("slowed");
});

/** a paid home on the fixture, slowed and then paused at `paused` GB; the limit and lift commands recorded in `tc` */
async function pausedHome(paused: number) {
  const f = await homeFixture();
  const { c } = await f.paid();
  const serverId = c.serverId!;
  const tc: string[] = [];
  const rates = new Map([2, 1, 0.512, 0.256].map(mbit => [egressLimitCommand(mbit), mbit]));
  f.api.onExec(({ cmd }) => {
    if (rates.has(cmd)) { tc.push(`limit ${rates.get(cmd)}`); return { exitCode: 0, stdout: "limited eth0\n" }; }
    if (cmd === EGRESS_LIFT_COMMAND) { tc.push("lift"); return { exitCode: 0, stdout: "lifted\n" }; }
    return null;
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const alerts = () => warn.mock.calls.map(call => String(call[0])).filter(line => line.startsWith("managed: ALERT") && line.includes("to the internet"));
  const pass = async (n = 1) => { for (let i = 0; i < n; i++) { f.advance(EGRESS_READ_MS + 1_000); c.nextAttemptAt = 0; await f.service.reconcile(); } };
  const view = () => f.service.view(c).egress;
  f.advance(7 * 3_600_000);
  f.api.egress(serverId, 50 * GB);
  await pass();
  expect(tc).toEqual(["limit 2"]);
  f.api.egress(serverId, paused * GB);
  await pass(2);
  expect(view()!.state).toBe("paused");
  expect(c.status).toBe("sleeping");
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");
  return { f, c, serverId, tc, alerts, pass, view, managed: f.service.managed! };
}

it("lets an operator allow more GB this month: a home paused at 100.2 of 100 GB wakes on its next wake, stays at its slowest step, pauses again past the new bound and starts over on the 1st", async () => {
  const { f, c, serverId, tc, alerts, pass, view, managed } = await pausedHome(100.2);
  // its owner asks: no wake while paused
  await f.service.power(c.accountId, c.id, "on");
  await pass(3);
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");
  expect(c.managed!.stayReason).toBe("egress_paused");

  expect(managed.egressAllow!(c, 10, "acc_operator")).toEqual({ extraGb: 10, lifted: true });
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_allowed")).toEqual([expect.objectContaining({ actor: "operator", detail: expect.objectContaining({ gb: 10, who: "acc_operator", extraGb: 10, lifted: true }) })]);
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_lifted").map(e => e.reason)).toEqual(["allowance"]);
  // its next wake goes through the normal path, and the limit goes back on at the last step's rate, not faster
  await f.settle(c, x => x.status === "running", 20, 1_000);
  await pass();
  expect(f.api.machines.get(serverId)!.state).toBe("running");
  expect(tc.at(-1)).toBe("limit 0.256");
  expect(view()).toMatchObject({ bytes: 100.2 * GB, state: "slowed" });
  await pass(2);
  expect(c.status).toBe("running");
  expect(tc.filter(x => x !== "limit 0.256" && x !== "limit 2")).toEqual([]);

  // past 110 GB it pauses again, and stays asleep
  f.api.egress(serverId, 110.5 * GB);
  await pass(2);
  expect(view()).toMatchObject({ bytes: 110.5 * GB, state: "paused" });
  expect(c.status).toBe("sleeping");
  expect(alerts().filter(text => text.includes("paused until 2026-12-01"))).toHaveLength(2);
  await f.service.power(c.accountId, c.id, "on");
  await pass(3);
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");

  // the 1st: the allowance goes with the rest
  f.advance(Date.UTC(2026, 11, 1) - f.now() + 60_000);
  f.api.egress(serverId, 0);
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running", 20, 1_000);
  await pass();
  expect(view()).toMatchObject({ bytes: 0, state: "ok", until: null });
  expect(c.managed!.egress!.extraGb).toBeUndefined();
  expect(tc.at(-1)).toBe("lift");
});

it("never lifts a pause for a removed limit with an allowance, nor one still over the new bound", async () => {
  const at = { t: Date.UTC(2026, 10, 9) };
  const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  const guard = createEgressGuard({ provider: { run: async () => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }), usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: 130 * GB }) },
    now: () => at.t, save: () => {}, log: () => {}, alert: () => {} });
  await guard.step(c, true);
  expect(guard.paused(c)).toBe(true);
  expect(guard.allow(c, 10)).toEqual({ extraGb: 10, lifted: false });
  expect(guard.allow(c, 25)).toEqual({ extraGb: 35, lifted: true });
  expect(guard.paused(c)).toBe(false);
  c.managed!.egress!.pausedAt = at.t; c.managed!.egress!.pauseReason = "limit_removed";
  expect(guard.allow(c, 50)).toEqual({ extraGb: 85, lifted: false });
  expect(guard.paused(c)).toBe(true);
});

it("wakes a paused home once for its owner's export, at full speed with routines held, then pauses it again", async () => {
  const { f, c, serverId, tc, pass, view, managed } = await pausedHome(100.2);
  c.managed!.backups.push({ file: "x", at: f.now(), bytes: 4 * GB, sha256: "0".repeat(64), verifiedAt: f.now(), snapshotAt: f.now() });
  // nothing else wakes it: not its owner's wake
  await f.service.power(c.accountId, c.id, "on");
  await pass(2);
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");
  expect(managed.exportWake!(c)).toEqual({ state: "waking" });
  // its allowance: the last backup and half again (6 GB) over the 100.2 it stood at; asked again, the same pass
  expect(c.managed!.egress!.exportPass!.bound).toBe(100.2 * GB + 6 * GB);
  expect(managed.exportWake!(c)).toEqual({ state: "waking" });
  expect(c.managed!.egress!.exportPasses).toBe(1);
  await f.settle(c, x => x.status === "running", 20, 1_000);
  const limits = tc.filter(x => x.startsWith("limit")).length;
  await pass();
  // full speed: the limit comes off and stays off through the export, and the home's routines are held
  expect(tc.at(-1)).toBe("lift");
  expect(f.home.plan).toHaveBeenLastCalledWith(expect.any(String), expect.any(String), { cancelled: true });
  f.api.egress(serverId, 104 * GB);
  await pass(3);
  expect(c.status).toBe("running");
  expect(tc.filter(x => x.startsWith("limit"))).toHaveLength(limits);
  expect(view()!.state).toBe("paused");
  // past its allowance the pass ends and the home goes back to its pause
  f.api.egress(serverId, 106.5 * GB);
  await pass(2);
  expect(c.status).toBe("sleeping");
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");
  expect(c.managed!.egress!.exportPass).toBeNull();
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_export_ended").map(e => e.reason)).toEqual(["bytes"]);
  await f.service.power(c.accountId, c.id, "on");
  await pass(3);
  expect(f.api.machines.get(serverId)!.state).toBe("suspended");

  // another try gets another pass, which ends after two hours whatever was sent; three a month at most
  expect(managed.exportWake!(c)).toEqual({ state: "waking" });
  await f.settle(c, x => x.status === "running", 20, 1_000);
  for (let i = 0; i < 30 && c.status === "running"; i++) await pass();
  expect(c.status).toBe("sleeping");
  expect(f.audit.entries(c.id).filter(e => e.action === "egress_export_ended").map(e => e.reason)).toEqual(["bytes", "time"]);
  expect(managed.exportWake!(c)).toEqual({ state: "waking" });
  c.managed!.egress!.exportPass = null;
  expect(managed.exportWake!(c)).toEqual({ refused: "spent" });

  // the 1st: its first ordinary wake lets the routines run again, and the limit left on the machine comes off
  f.advance(Date.UTC(2026, 11, 1) - f.now() + 60_000);
  f.api.egress(serverId, 0);
  await f.service.power(c.accountId, c.id, "on");
  await f.settle(c, x => x.status === "running", 20, 1_000);
  await pass();
  expect(f.home.plan).toHaveBeenLastCalledWith(expect.any(String), expect.any(String), { cancelled: false });
  expect(c.managed!.egress!.routinesHeld).toBe(false);
  expect(view()).toMatchObject({ bytes: 0, state: "ok" });
});

it("gives an export pass only to a home paused for its upload", async () => {
  const f = await homeFixture();
  const { c } = await f.paid();
  expect(f.service.managed!.exportWake!(c)).toEqual({ refused: "not_paused" });
});

it("slows a home that sends more than 15 GB within 6 hours at once, at any total, and not one that sends it over a day", async () => {
  for (const fast of [true, false]) {
    const at = { t: Date.UTC(2026, 10, 9) };
    const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
    let bytes = 1 * GB;
    const run = vi.fn(async (_id: string, _cmd: string) => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }));
    const alerts: string[] = [], logged: string[] = [];
    const guard = createEgressGuard({ provider: { run, usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: bytes }) },
      now: () => at.t, save: () => {}, log: (_c, action, reason) => logged.push(`${action}:${reason}`), alert: (_c, text) => alerts.push(text) });
    // 16 GB: in 5 hours (3.2 GB an hour), or over 20 hours (0.8 GB an hour), both far under the 40 GB step
    const hours = fast ? 5 : 20;
    for (let i = 0; i < hours * 12; i++) { at.t += EGRESS_READ_MS; bytes += 16 * GB / (hours * 12); await guard.step(c, true); }
    expect(guard.view(c)!.state).toBe(fast ? "slowed" : "ok");
    expect(run.mock.calls.map(call => call[1])).toEqual(fast ? expect.arrayContaining([egressLimitCommand(2)]) : []);
    expect(logged.filter(x => x === "egress_slowed:burst")).toHaveLength(fast ? 1 : 0);
    expect(alerts.filter(text => text.includes("within 6 hours"))).toHaveLength(fast ? 1 : 0);
    expect(c.managed!.egress!.marks!.length).toBeLessThanOrEqual(13);
  }
  // the month's first hours count from zero: 16 GB by its 5th hour is not missed for want of an earlier reading
  const at = { t: Date.UTC(2026, 11, 1, 5) };
  const c = { id: "c2", kind: "shared_s", serverId: "m_2", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  const guard = createEgressGuard({ provider: { run: async () => ({ ok: true, exitCode: 0, stdout: "limited eth0\n" }), usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: 16 * GB }) },
    now: () => at.t, save: () => {}, log: () => {}, alert: () => {} });
  await guard.step(c, true);
  expect(guard.view(c)!.state).toBe("slowed");
});

it("takes the limit off for a backup's read, never counts its bytes as the owner's upload, and puts it back at once", async () => {
  const limits = { alert: 10, steps: [{ gb: 50, mbit: 0.256 }], pause: 100 };
  const at = { t: Date.UTC(2026, 11, 10) };
  const c = { id: "c1", kind: "shared_s", serverId: "m_1", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  let bytes = 60 * GB;
  const commands: string[] = [], alerts: string[] = [], actions: string[] = [];
  const guard = createEgressGuard({ provider: { run: async (_id, cmd) => { commands.push(cmd); return { ok: true, exitCode: 0, stdout: cmd === EGRESS_LIFT_COMMAND ? "lifted\n" : "limited eth0\n" }; },
    usage: async () => ({ from: 0, to: 0, runningSeconds: 0, vcpuSeconds: 0, memGiBSeconds: 0, diskGiBSeconds: 0, egressBytes: bytes }) },
    now: () => at.t, save: () => {}, log: (_c, action, reason) => actions.push(`${action}:${reason}`), alert: (_c, text) => alerts.push(text), limits: () => limits });
  await guard.step(c, true);
  for (let i = 0; i < 14; i++) { at.t += EGRESS_READ_MS; bytes += 0.001 * GB; await guard.step(c, true); }
  expect(guard.view(c)).toMatchObject({ state: "slowed", limited: true });
  commands.length = 0;
  // the backup: the limit is lifted before the read and 45 GB leave in ten minutes, far past 0.256 Mbit/s
  const done = await guard.backupWindow(c);
  expect(commands).toEqual([EGRESS_LIFT_COMMAND]);
  expect(guard.view(c)!.limited).toBe(false);
  at.t += 10 * 60_000; bytes += 45 * GB;
  await done(45 * GB);
  expect(commands.at(-1)).toBe(egressLimitCommand(0.256));
  expect(guard.view(c)).toMatchObject({ state: "slowed", limited: true });
  // a month total under the 100 GB pause, and no tamper pause at the next readings
  expect(guard.view(c)!.bytes).toBeLessThan(61 * GB);
  for (let i = 0; i < 30; i++) { at.t += EGRESS_READ_MS; await guard.step(c, true); }
  expect(guard.paused(c)).toBe(false);
  expect(alerts.filter(text => text.includes("it is paused"))).toEqual([]);
  expect(actions).toContain("egress_limit_removed:backup");
  // a home under no limit: nothing to lift
  const free = { id: "c2", kind: "shared_s", serverId: "m_2", powerSince: at.t, managed: {} } as unknown as StoredCloud;
  commands.length = 0;
  await (await guard.backupWindow(free))(1 * GB);
  expect(commands).toEqual([]);
});
