import { describe, expect, it, vi } from "vitest";
import { memorySink } from "../analytics/sink.ts";
import { memoryUsageStore, type UsageCount, type UsageRecord } from "../analytics/usage.ts";
import { memoryMailer } from "../auth/mail.ts";
import type { StoredSubscription } from "../billing/store.ts";
import type { StoredCloud } from "../clouds/types.ts";
import type { StoredWorkspace } from "../store.ts";
import { createAlerts, parseAlerts } from "./alerts.ts";
import { HEALTH_RULES, assess, createHealthWatch, healthCustomers, memoryHealthStore, releasesBehind, type HealthCustomer, type HealthHeals, type HealthStore } from "./customer-health.ts";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const START = Date.parse("2026-12-10T01:00:00Z");

function cloud(extra: Omit<Partial<StoredCloud>, "managed"> & { managed?: Record<string, unknown> } = {}): StoredCloud {
  return { id: "c0123456789abcdef01234567", accountId: "acct_1", name: "home", color: null, kind: "pro", placement: "dedicated", subscriptionId: "sub_1", spec: {}, desiredSpec: {}, region: "eu",
    botComputers: null, status: "running", setupStep: null, wantPower: "on", serverId: "s1", ipv4: null, origin: "https://home.test", bootstrapSecret: "", workspaceId: "ws_1", primary: true,
    hidden: false, paymentProblem: false, suspended: null, destroyAt: null, error: null, attempts: 0, nextAttemptAt: 0, createdAt: START - 30 * DAY, updatedAt: START, powerSince: START - DAY,
    provisionedAt: START - 30 * DAY, backend: "managed", managed: { busy: [], backups: [{ at: START - HOUR }], backupProblem: null, power: { failures: [], breaker: null } }, ...extra } as unknown as StoredCloud;
}
function workspace(time: number, bots: Array<{ busy: boolean; lastActiveAt: number | null }> = [], disk: { usedBytes: number; totalBytes: number } | null = null): StoredWorkspace {
  return { id: "ws_1", publicKey: "", ownerAccountId: "acct_1", claimHash: null, claimExpiresAt: 0, name: "home", kind: "vps", version: "0.2.33", connectedAt: START - 30 * DAY,
    lastReportAt: time, lastSeq: 1, lastSeqAt: time, sectionAt: {},
    report: { at: time, workspace: { name: "home", kind: "vps", version: "0.2.33", platform: "linux" }, bots: bots.map((bot, i) => ({ id: `b${i}`, name: "bot", color: "blue", body: null, model: null, engine: null, computer: null, routines: [], ...bot })),
      ...(disk ? { machine: { disk: { ...disk, path: "/" } } } : {}) } as unknown as StoredWorkspace["report"] };
}
const turn = (at: number, outcome: "ok" | "failed", reason?: string, detail?: string): UsageRecord =>
  ({ id: `t${at}${Math.random()}`, kind: "turn", at, accountId: "acct_1", workspaceId: "ws_1", data: { outcome, ...(reason ? { reason } : {}), ...(detail ? { detail } : {}), engine: "api" } } as unknown as UsageRecord);

function rig(input: { customer: (time: number) => HealthCustomer[]; turns?: UsageRecord[]; store?: HealthStore; kinds?: string; heals?: Partial<HealthHeals>; clouds?: Map<string, StoredCloud>; start?: number }) {
  const time = { now: input.start ?? START }, mailer = memoryMailer(), sink = memorySink(() => time.now), lines: string[] = [];
  const alerts = createAlerts({ kinds: parseAlerts(input.kinds ?? "health"), emails: () => ["owner@example.test"], mailer, sink, now: () => time.now, panelUrl: "https://dusk.bot/admin",
    totals: () => ({ signups: 0, paid: 0, waitlist: null, accounts: 0 }) });
  const heals = { backup: vi.fn(async () => "took a backup now"), wake: vi.fn(async () => "asked its pending wake again"),
    stop: vi.fn(async () => {}), start: vi.fn(async () => {}), ...input.heals };
  const store = input.store ?? memoryHealthStore();
  const watch = createHealthWatch({ store, now: () => time.now, timer: false, heals, alerts: alerts.health, customers: () => input.customer(time.now),
    counts: async (kind, ids, since, until) => kind !== "turn" ? [] : (input.turns ?? []).filter(row => ids.includes(row.workspaceId) && row.at >= since && row.at < until)
      .map(row => ({ workspaceId: row.workspaceId, ...(row.data as Omit<UsageCount, "workspaceId" | "count">), count: 1 })),
    cloud: id => input.clouds?.get(id) ?? null, log: { warn: line => lines.push(line), info: line => lines.push(line) } });
  /** the incident emails; the daily list is tested on its own */
  const subjects = () => mailer.outbox.map(mail => mail.subject).filter(subject => !subject.startsWith("clouds at risk:"));
  const all = () => mailer.outbox.map(mail => mail.subject);
  return { time, mailer, sink, heals, watch, store, lines, subjects, all, close: () => { watch.close(); alerts.close(); } };
}
const customerOf = (c: StoredCloud, ws: StoredWorkspace | null = null, extra: Partial<HealthCustomer> = {}): HealthCustomer =>
  ({ cloud: c, email: "pay@example.com", plan: "pro", trial: false, workspace: ws, pendingUpdate: null, ...extra });

describe("customer health watch", () => {
  it("failing backups: waits its time, heals, mails once, mails recovered once, never repeats", async () => {
    const c = cloud({ managed: { busy: [], backups: [{ at: START - 30 * HOUR }], backupProblem: "too large", power: { failures: [], breaker: null } } });
    const r = rig({ customer: time => [customerOf(c, workspace(time))] });
    await r.watch.tick();
    expect(r.subjects()).toEqual([]);
    expect(r.heals.backup).not.toHaveBeenCalled();
    r.time.now += HEALTH_RULES.backups.forMs;
    await r.watch.tick();
    expect(r.heals.backup).toHaveBeenCalledTimes(1);
    expect(r.subjects()).toEqual(["cloud at risk: pay@example.com (backups failing)"]);
    const mail = r.mailer.outbox[0]!.text;
    expect(mail).toContain("paid, pro");
    expect(mail).toContain("backups failing (too large); the newest is 36 hours old.");
    expect(mail).toContain("took a backup now");
    expect(mail).toContain("https://dusk.bot/admin/health");
    // still failing: a second try after the gap, then no more; never a second email
    for (let i = 0; i < 12; i++) { r.time.now += 10 * MINUTE; await r.watch.tick(); }
    expect(r.heals.backup).toHaveBeenCalledTimes(HEALTH_RULES.heal.tries);
    expect(r.subjects()).toHaveLength(1);
    expect((await r.watch.atRisk()).map(row => [row.signal, row.lastHeal?.note])).toEqual([["backups", "took a backup now"]]);
    // fixed: the incident holds for the clear time, then one recovered email
    (c.managed as unknown as { backupProblem: string | null; backups: Array<{ at: number }> }).backupProblem = null;
    (c.managed as unknown as { backups: Array<{ at: number }> }).backups = [{ at: r.time.now }];
    await r.watch.tick();
    expect(r.subjects()).toHaveLength(1);
    r.time.now += HEALTH_RULES.clearMs;
    await r.watch.tick();
    expect(r.subjects()).toEqual(["cloud at risk: pay@example.com (backups failing)", "cloud recovered: pay@example.com (backups failing)"]);
    expect(r.mailer.outbox.find(mail => mail.subject.startsWith("cloud recovered"))!.text).toContain("took a backup now");
    for (let i = 0; i < 6; i++) { r.time.now += HOUR; await r.watch.tick(); }
    expect(r.subjects()).toHaveLength(2);
    expect(await r.watch.atRisk()).toEqual([]);
    r.close();
  });

  it("a flapping line is one incident, and a restart of the service never mails it again", async () => {
    const store = memoryHealthStore(), c = cloud();
    const turns: UsageRecord[] = [];
    const first = rig({ customer: time => [customerOf(c, workspace(time))], turns, store });
    for (let i = 0; i < 10; i++) turns.push(turn(START - i * MINUTE, "failed", "timeout"));
    await first.watch.tick();
    expect(first.subjects()).toEqual(["cloud at risk: pay@example.com (replies failing)"]);
    // a quiet half hour of good replies, then failures again: still the same incident
    for (let i = 0; i < 30; i++) turns.push(turn(START + 20 * MINUTE + i * 1000, "ok"));
    first.time.now += 30 * MINUTE;
    await first.watch.tick();
    for (let i = 0; i < 40; i++) turns.push(turn(first.time.now + i * 1000, "failed", "timeout"));
    first.time.now += 5 * MINUTE;
    await first.watch.tick();
    expect(first.subjects()).toHaveLength(1);
    first.close();
    // the same store and analytics marks after a restart: nothing is mailed again
    const again = rig({ customer: time => [customerOf(c, workspace(time))], turns, store });
    again.time.now = first.time.now + 5 * MINUTE;
    await again.watch.tick();
    expect(again.subjects()).toEqual([]);
    again.close();
  });

  it("replies failing on the customer's own AI key: counted and mailed with the numbers, never healed", async () => {
    const c = cloud(), turns: UsageRecord[] = [];
    for (let i = 0; i < 47; i++) turns.push(turn(START - i * MINUTE, "failed", "rate_limit", "http_429"));
    for (let i = 0; i < 5; i++) turns.push(turn(START - i * MINUTE, "ok"));
    const r = rig({ customer: time => [customerOf(c, workspace(time), { trial: true })], turns });
    await r.watch.tick();
    expect(r.subjects()).toEqual(["cloud at risk: pay@example.com (replies failing)"]);
    const text = r.mailer.outbox[0]!.text;
    expect(text).toContain("trial, pro");
    expect(text).toContain("47 of 52 replies failed in the last 6 hours (90%), mostly rate limit on their AI account (47, http_429, on api).");
    expect(text).toContain("nothing to heal on our side: it is their own AI account.");
    expect((Object.values(r.heals) as Array<ReturnType<typeof vi.fn>>).every(fn => fn.mock.calls.length === 0)).toBe(true);
    expect(r.lines.some(line => line.includes("(their own AI account; not healed)"))).toBe(true);
    r.close();
  });

  it("a bot stuck busy: one email, a restart 30 minutes later through stop then start, finished by the next instance", async () => {
    const store = memoryHealthStore(), c = cloud(), clouds = new Map([[c.id, c]]);
    const wedged = (time: number) => [customerOf(c, workspace(time, [{ busy: true, lastActiveAt: START - 3 * HOUR }]))];
    const r = rig({ customer: wedged, store, clouds });
    await r.watch.tick();
    expect(r.subjects()).toEqual(["cloud at risk: pay@example.com (bot stuck busy)"]);
    expect(r.mailer.outbox[0]!.text).toContain("1 bot marked busy with nothing moving for 3 hours");
    expect(r.heals.stop).not.toHaveBeenCalled();
    r.time.now += HEALTH_RULES.restartAfterMs;
    await r.watch.tick();
    expect(r.heals.stop).toHaveBeenCalledTimes(1);
    r.close();
    // the service restarts while the home stops: the next instance starts it again
    c.status = "stopped";
    const next = rig({ customer: () => [], store, clouds });
    next.time.now = r.time.now + 5 * MINUTE;
    await next.watch.tick();
    expect(next.heals.start).toHaveBeenCalledTimes(1);
    expect(next.heals.stop).not.toHaveBeenCalled();
    c.status = "running";
    next.time.now += 5 * MINUTE;
    await next.watch.tick();
    expect(next.lines.filter(line => line.startsWith("health: heal stale_busy"))).toEqual([
      `health: heal stale_busy /clouds/${c.id}: home stopped; starting it again`, `health: heal stale_busy /clouds/${c.id}: home running again after its restart`]);
    // its customer list was empty this time: the incident closed without an email
    expect(next.subjects()).toEqual([]);
    next.close();
  });

  it("a restart that does not finish starts the home again, and so does a stop that fails", async () => {
    const c = cloud(), clouds = new Map([[c.id, c]]);
    const wedged = (time: number) => [customerOf(c, workspace(time, [{ busy: true, lastActiveAt: START - 3 * HOUR }]))];
    const r = rig({ customer: wedged, clouds, heals: { stop: vi.fn(async () => { c.wantPower = "off"; }), start: vi.fn(async () => { c.wantPower = "on"; }) } });
    await r.watch.tick(); r.time.now += HEALTH_RULES.restartAfterMs; await r.watch.tick();
    expect(r.heals.stop).toHaveBeenCalledTimes(1);
    // the home never goes down: past the wait it is started again rather than left wanting "off"
    for (let i = 0; i < 5; i++) { r.time.now += 5 * MINUTE; await r.watch.tick(); }
    expect(r.heals.start).toHaveBeenCalledTimes(1);
    expect(c.wantPower).toBe("on");
    expect(r.lines).toContain(`health: heal stale_busy /clouds/${c.id}: the restart was given up; its home was started again`);
    r.close();
    const d = cloud({ id: "c0123456789abcdef0123456f" }), failing = rig({ customer: time => [customerOf(d, workspace(time, [{ busy: true, lastActiveAt: START - 3 * HOUR }]))], clouds: new Map([[d.id, d]]),
      heals: { stop: vi.fn(async () => { d.wantPower = "off"; throw Object.assign(new Error("x"), { code: "unavailable" }); }), start: vi.fn(async () => { d.wantPower = "on"; }) } });
    await failing.watch.tick(); failing.time.now += HEALTH_RULES.restartAfterMs; await failing.watch.tick();
    expect(failing.heals.start).toHaveBeenCalledTimes(1);
    expect(d.wantPower).toBe("on");
    failing.close();
  });

  it("never restarts a home with anything else on it, and a bot with no activity time is not judged stuck", async () => {
    const at = START - 3 * HOUR;
    const cases: Array<[string, StoredCloud, Array<{ busy: boolean; lastActiveAt: number | null }>]> = [
      ["another bot working", cloud(), [{ busy: true, lastActiveAt: at }, { busy: true, lastActiveAt: START - MINUTE }]],
      ["someone on it", cloud({ managed: { busy: ["turn", "focus"], backups: [{ at: START }], power: { failures: [], breaker: null } } }), [{ busy: true, lastActiveAt: at }]],
      ["a call", cloud({ managed: { busy: ["turn", "live-call"], backups: [{ at: START }], power: { failures: [], breaker: null } } }), [{ busy: true, lastActiveAt: at }]],
      ["a team cloud", cloud({ managed: { busy: ["turn", "team"], backups: [{ at: START }], power: { failures: [], breaker: null } } }), [{ busy: true, lastActiveAt: at }]],
    ];
    for (const [why, c, bots] of cases) {
      const r = rig({ customer: time => [customerOf(c, workspace(time, bots))], clouds: new Map([[c.id, c]]) });
      for (let i = 0; i < 10; i++) { await r.watch.tick(); r.time.now += 10 * MINUTE; }
      expect(r.subjects(), why).toEqual(["cloud at risk: pay@example.com (bot stuck busy)"]);
      expect(r.heals.stop, why).not.toHaveBeenCalled();
      r.close();
    }
    const unknown = assess({ customer: customerOf(cloud(), workspace(START, [{ busy: true, lastActiveAt: null }])), turns: [], runs: [], now: START });
    expect(unknown.find(row => row.signal === "stale_busy")!.breach).toBeNull();
  });

  it("a cloud stopped at its plan's end with its final backup's wake time left behind has no wake pending", () => {
    const stopped = (managed: Record<string, unknown>) => assess({ customer: customerOf(cloud({ status: "stopped", wantPower: "off",
      managed: { busy: [], backups: [{ at: START - 6 * DAY }], wakeStartedAt: START - 6 * DAY, power: { failures: [], breaker: null }, ...managed } })), turns: [], runs: [], now: START })
      .find(row => row.signal === "wakes")!;
    expect(stopped({ endedAt: START - 6 * DAY - 20 * MINUTE })).toMatchObject({ breach: false, heal: null });
    expect(stopped({ endedAt: null }).breach).toBe(true);
  });

  it("a cloud whose workspace is reported by the person's own computer is never judged on that computer", async () => {
    const c = cloud({ powerSince: START - DAY, managed: { busy: [], backups: [{ at: START }], power: { failures: [], breaker: null } } });
    const failed = [{ outcome: "failed" as const, reason: "timeout" as const, count: 10 }];
    const mac = (time: number): StoredWorkspace => {
      const ws = workspace(time, [{ busy: true, lastActiveAt: START - 5 * HOUR }], { usedBytes: 232e9, totalBytes: 245e9 });
      return { ...ws, kind: "mac", version: "0.2.1", report: { ...ws.report!, workspace: { name: "Studio Mac", kind: "mac", version: "0.2.1", platform: "darwin" } } };
    };
    for (const lastReportAt of [START, START - 2 * HOUR]) {
      const readings = assess({ customer: customerOf(c, { ...mac(START), lastReportAt }, { pendingUpdate: "0.2.33" }), turns: failed, runs: failed, now: START });
      expect(Object.fromEntries(readings.map(row => [row.signal, row.breach])))
        .toEqual({ replies: null, routines: null, stale_busy: null, backups: false, wakes: false, version: false, silent: null, disk: null });
      expect(JSON.stringify(readings)).not.toContain("245");
    }

    let time = (at: number) => workspace(at, [], { usedBytes: 95e9, totalBytes: 100e9 });
    const r = rig({ customer: at => [customerOf(c, time(at))] });
    await r.watch.tick();
    time = mac; r.time.now += 5 * MINUTE; await r.watch.tick();
    time = at => workspace(at, [], { usedBytes: 95e9, totalBytes: 100e9 }); r.time.now += 5 * MINUTE; await r.watch.tick();
    expect(r.subjects(), "the cloud's own full disk stays one incident").toEqual(["cloud at risk: pay@example.com (disk nearly full)"]);
    r.close();
  });

  it("other signals: version behind is never healed nor mailed alone, wake retried, silent and disk mailed", async () => {
    const c = cloud({ managed: { busy: [], backups: [{ at: START }], update: { guard: { current: { version: "0.2.31" } } }, power: { failures: [], breaker: null } } });
    const asleep = cloud({ id: "c0123456789abcdef0123456a", status: "sleeping", wakeRequestedAt: START - 20 * MINUTE,
      managed: { busy: [], backups: [{ at: START }], wakeStartedAt: START - 15 * MINUTE, power: { failures: [START - HOUR, START - 2 * HOUR], breaker: null } } });
    const silent = cloud({ id: "c0123456789abcdef0123456b", workspaceId: "ws_2", powerSince: START - HOUR });
    const r = rig({ customer: time => [customerOf(c, workspace(time, [], { usedBytes: 95e9, totalBytes: 100e9 }), { pendingUpdate: "0.2.33" }), customerOf(asleep), customerOf(silent)] });
    await r.watch.tick();
    expect(r.subjects().sort()).toEqual(["cloud at risk: pay@example.com (cloud not reporting)", "cloud at risk: pay@example.com (disk nearly full)", "cloud at risk: pay@example.com (wakes failing)"]);
    expect("update" in r.heals).toBe(false);
    expect(r.lines).toContain(`health: problem version /clouds/${c.id}: runs 0.2.31 while 0.2.33 is out (2 releases behind).`);
    expect(r.heals.wake).toHaveBeenCalledTimes(1);
    expect(r.mailer.outbox.find(mail => mail.subject.includes("disk"))!.text).toContain("disk 95% full (95 of 100 gb).");
    expect((await r.watch.atRisk()).map(row => row.signal).sort()).toEqual(["disk", "silent", "version", "wakes"]);
    r.close();
  });

  it("one signal on many clouds at once is one fleet email, no per-cloud emails and no heals, and one email when it is over", async () => {
    const clouds = [0, 1, 2, 3].map(i => cloud({ id: `c${String(i).padStart(24, "0")}`, workspaceId: `ws_${i}`,
      managed: { busy: [], backups: [], backupProblem: "too large", power: { failures: [], breaker: null } } }));
    const r = rig({ customer: time => clouds.map(c => customerOf(c, workspace(time))) });
    await r.watch.tick(); r.time.now += HEALTH_RULES.backups.forMs; await r.watch.tick();
    expect(r.subjects()).toEqual(["fleet problem: backups failing on 4 clouds"]);
    expect(r.heals.backup).not.toHaveBeenCalled();
    for (let i = 0; i < 6; i++) { r.time.now += HOUR; await r.watch.tick(); }
    expect(r.subjects()).toHaveLength(1);
    expect(r.heals.backup).not.toHaveBeenCalled();
    for (const c of clouds) Object.assign(c.managed as object, { backupProblem: null, backups: [{ at: r.time.now }] });
    r.time.now += 5 * MINUTE; await r.watch.tick();
    r.time.now += HEALTH_RULES.clearMs; await r.watch.tick();
    expect(r.subjects()).toEqual(["fleet problem: backups failing on 4 clouds", "fleet recovered: backups failing"]);
    r.close();
  });

  it("a flood of health emails never takes a payment email's place, and one over the cap is not marked as sent", async () => {
    const r = rig({ customer: () => [] });
    const mail = (i: number) => ({ id: `c${i}|disk`, openedAt: START, email: `p${i}@example.com`, accountId: "a", cloudName: "home", plan: "pro", trial: false, label: "disk nearly full", value: "disk 95% full", heals: [], theirs: false });
    const alerts = createAlerts({ kinds: parseAlerts("all"), emails: () => ["owner@example.test"], mailer: r.mailer, sink: r.sink, now: () => r.time.now, panelUrl: "https://dusk.bot/admin",
      totals: () => ({ signups: 0, paid: 0, waitlist: null, accounts: 0 }) });
    for (let i = 0; i < 12; i++) await alerts.health.problem(mail(i));
    expect(r.subjects().filter(subject => subject.startsWith("cloud at risk"))).toHaveLength(10);
    alerts.paid("acct_1", "first@example.test", 2000);
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(r.subjects()).toContain("first payment ever: first@example.test");
    // the two over the cap were never marked: an hour later they can still be sent
    r.time.now += HOUR + 1;
    expect(await alerts.health.problem(mail(11))).toBe(true);
    alerts.close(); r.close();
  });

  it("the fire is saved before its email: a failed write sends nothing, the next pass sends it once", async () => {
    const inner = memoryHealthStore();
    let fail = 1;
    const store: HealthStore = { all: () => inner.all(), put: async rows => { if (rows.some(row => row.state === "firing") && fail-- > 0) throw new Error("write failed"); await inner.put(rows); } };
    const r = rig({ customer: time => [customerOf(cloud(), workspace(time, [], { usedBytes: 95e9, totalBytes: 100e9 }))], store });
    await r.watch.tick();
    expect(r.subjects()).toEqual([]);
    expect(r.lines.some(line => line.startsWith("health: pass_failed"))).toBe(true);
    r.time.now += 5 * MINUTE; await r.watch.tick();
    r.time.now += 5 * MINUTE; await r.watch.tick();
    expect(r.subjects()).toEqual(["cloud at risk: pay@example.com (disk nearly full)"]);
    r.close();
  });

  it("an incident with nothing to judge it by for 3 days closes without an email", async () => {
    const turns: UsageRecord[] = [];
    for (let i = 0; i < 10; i++) turns.push(turn(START - i * MINUTE, "failed", "timeout"));
    const r = rig({ customer: time => [customerOf(cloud(), workspace(time))], turns });
    await r.watch.tick();
    expect(r.subjects()).toEqual(["cloud at risk: pay@example.com (replies failing)"]);
    for (let i = 0; i < 4; i++) { r.time.now += DAY; await r.watch.tick(); }
    expect(r.subjects()).toHaveLength(1);
    expect(r.lines.filter(line => line.startsWith("health: closed replies"))).toHaveLength(1);
    expect((await r.watch.atRisk()).map(row => row.signal)).not.toContain("replies");
    r.close();
  });

  it("the daily list holds only what went at risk in the day before it: never a reminder", async () => {
    const c = cloud({ managed: { busy: [], backups: [], backupProblem: "too large", power: { failures: [], breaker: null } } });
    const r = rig({ customer: time => [customerOf(c, workspace(time))], start: Date.parse("2026-12-10T01:00:00Z") });
    await r.watch.tick();
    r.time.now += HEALTH_RULES.backups.forMs;
    await r.watch.tick();
    r.time.now = Date.parse("2026-12-10T08:05:00Z");
    await r.watch.tick(); await r.watch.tick();
    expect(r.all()).toEqual(["cloud at risk: pay@example.com (backups failing)", "clouds at risk: 1 new"]);
    expect(r.mailer.outbox[1]!.text).toContain("pay@example.com (paid, pro): backups failing: backups failing (too large)");
    // still open the next days: no list
    for (let i = 0; i < 3; i++) { r.time.now += DAY; await r.watch.tick(); }
    expect(r.all()).toHaveLength(2);
    r.close();
    const quiet = rig({ customer: time => [customerOf(cloud(), workspace(time))] });
    quiet.time.now = Date.parse("2026-12-10T09:00:00Z");
    await quiet.watch.tick();
    expect(quiet.all()).toEqual([]);
    quiet.close();
  });

  it("with health alerts off it still watches and heals, and mails nothing", async () => {
    const c = cloud({ managed: { busy: [], backups: [], backupProblem: "too large", power: { failures: [], breaker: null } } });
    const r = rig({ customer: time => [customerOf(c, workspace(time))], kinds: "paid,digest" });
    await r.watch.tick(); r.time.now += HEALTH_RULES.backups.forMs; await r.watch.tick();
    expect(r.heals.backup).toHaveBeenCalledTimes(1);
    expect(r.subjects()).toEqual([]);
    r.close();
  });

  it("every step's log line has one fixed shape per signal and event", async () => {
    const c = cloud({ managed: { busy: [], backups: [], backupProblem: "too large", power: { failures: [], breaker: null } } });
    const r = rig({ customer: time => [customerOf(c, workspace(time))], heals: { backup: vi.fn(async () => { throw Object.assign(new Error("x"), { code: "unavailable" }); }) } });
    await r.watch.tick(); r.time.now += HEALTH_RULES.backups.forMs; await r.watch.tick();
    expect(r.lines).toEqual([
      `health: heal_failed backups /clouds/${c.id}: backup could not run (unavailable)`,
      `health: problem backups /clouds/${c.id}: backups failing (too large); it has no backup yet.`,
    ]);
    r.close();
  });
});

describe("who the watch reads", () => {
  const sub = (id: string, extra: Partial<StoredSubscription> = {}) => ({ id, status: "active", ...extra }) as StoredSubscription;
  it("paying and trial customers' live clouds only, never a test account's or App Review's", () => {
    const now = START;
    const emails: Record<string, string> = { a: "real@gmail.com", b: "x@qa.dusk.test", c: "qa@dusk.bot", d: "dusk-e2e-mwcp8u9n@fldubai.com", e: "someone@example.com", f: "review@apple.test", g: "trial@gmail.com", h: "gone@gmail.com" };
    const clouds = Object.keys(emails).map((accountId, i) => cloud({ id: `c${String(i).padStart(24, "0")}`, accountId, subscriptionId: `sub_${accountId}` }));
    clouds.push(cloud({ id: "cended000000000000000000", accountId: "a", subscriptionId: "sub_a", ended: true }));
    clouds.push(cloud({ id: "creview00000000000000000", accountId: "a", subscriptionId: "sub_a", review: true }));
    const subscriptions = [...Object.keys(emails).filter(id => id !== "h").map(id => sub(`sub_${id}`, id === "g" ? { trialEndsAt: now + DAY } : {})), sub("sub_h", { status: "ended" })];
    emails.i = "owner@dusk.bot"; emails.j = "comped@gmail.com";
    clouds.push(cloud({ id: "cadmin000000000000000000", accountId: "i", subscriptionId: "sub_i" }), cloud({ id: "ccomp0000000000000000000", accountId: "j", subscriptionId: "sub_j" }));
    subscriptions.push(sub("sub_i"), sub("sub_j", { source: "admin_comp" }));
    const picked = healthCustomers({ clouds, subscriptions, workspaces: [], email: id => emails[id] ?? null, plan: () => "pro", pendingUpdate: () => null, reviewEmail: "review@apple.test",
      adminEmails: ["Owner@dusk.bot"], opsMade: row => row.source === "admin_comp", now });
    expect(picked.map(row => [row.email, row.trial])).toEqual([["real@gmail.com", false], ["trial@gmail.com", true]]);
  });
  it("reads releases behind from versions", () => {
    expect(releasesBehind("0.2.31", "0.2.33")).toBe(2);
    expect(releasesBehind("0.2.32", "0.2.33")).toBe(1);
    expect(releasesBehind("0.2.33", null)).toBe(0);
    expect(releasesBehind("0.2.40", "0.3.0")).toBe(2);
    expect(releasesBehind(null, "0.2.33")).toBe(0);
  });
  it("judges nothing it has no data for", () => {
    const readings = assess({ customer: customerOf(cloud({ status: "sleeping" })), turns: [], runs: [], now: START });
    expect(readings.filter(row => row.breach !== null && row.breach !== false)).toEqual([]);
    expect(readings.find(row => row.signal === "replies")!.breach).toBeNull();
    expect(readings.find(row => row.signal === "silent")!.breach).toBeNull();
  });
  it("counts a workspace's turns by how they ended, in memory as in the database", async () => {
    const usage = memoryUsageStore(() => START);
    await usage.insert([turn(START - MINUTE, "failed", "rate_limit", "http_429"), turn(START - 2 * MINUTE, "failed", "rate_limit", "http_429"), turn(START - 3 * MINUTE, "ok"),
      { ...turn(START - MINUTE, "failed", "timeout"), workspaceId: "other" }]);
    expect(await usage.workspaceCounts("turn", ["ws_1"], START - HOUR, START + 1, 100)).toEqual([
      { workspaceId: "ws_1", outcome: "failed", reason: "rate_limit", detail: "http_429", engine: "api", count: 2 }, { workspaceId: "ws_1", outcome: "ok", engine: "api", count: 1 }]);
  });
});
