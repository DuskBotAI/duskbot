// The egress guard. InstaBox bills what a machine uploads to the internet past the workspace's shared monthly pool, and
// a machine can send 400 to 600 Mbit/s (measured 2026-11-12), so one home running a proxy or a file host could cost
// hundreds of dollars a month. Each
// home's upload in the calendar month (UTC) is read from the provider's own meter (usage().egressBytes) every
// EGRESS_READ_MS while it runs. Past `alert` GB the operator hears once; from the first of the plan's `steps` its upload
// is limited inside the machine (InstaBox has no network limit in its API) and the owner sees why, and each later step
// limits it more, down to kilobits; a burst (`burst` GB within its hours) puts the first step on at any total. Past
// `pause` the machine is paused, and stays asleep, until the 1st, but for an operator's allowance (the pause later) and
// its owner's export (one wake at full speed, bounded by size and time, then paused again). Everything lifts on the
// 1st. The limit runs inside a VM whose owner has root, so it is put back at every read and after every wake, and a
// limited machine whose meter shows more than its step lets through is paused at once; the pause is the bound it cannot
// undo.
import { BILLING_CONFIG } from "../../dashboard/server/billing/plans.ts";
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { monthOf } from "./power/ceiling.ts";
import type { MachineProvider } from "./provider.ts";

export const GB = 1e9;
/** how often a running home's meter is read (the meter itself showed a 100 MB upload within seconds, 2026-11-12) */
export const EGRESS_READ_MS = 5 * 60_000;
/** a limit that would not go in is tried again this often */
const RETRY_MS = 5 * 60_000;
const HOUR = 3_600_000;
const bytesPerSecond = (mbit: number) => Math.round(mbit * 1e6 / 8);
/** upload a machine limited to `mbit` may show past what the limit lets through: half again the rate, plus two minutes
 *  for the meter, which InstaBox updates within about 30 seconds */
export function egressTampered(sent: number, ms: number, mbit: number): boolean { return sent > bytesPerSecond(mbit) * (1.5 * ms / 1000 + 120); }

/** from `gb` this month the upload is limited to `mbit` (fractions allowed: 0.256 is 256 kbit/s) */
export interface EgressStep { gb: number; mbit: number }
/** GB a month: the operator's alert, the slowing steps (rising GB, falling Mbit/s) and the pause; `burst`: more than `gb`
 *  sent within `hours` puts the first step on at once, whatever the month's total */
export interface EgressLimits { alert: number; steps: readonly EgressStep[]; pause: number; burst?: { gb: number; hours: number } }
export type EgressLevel = "ok" | "alert" | "slow" | "pause";

export interface EgressState {
  month: string;
  /** the machine `bytes` is read from */
  serverId: string | null;
  /** the current machine's upload this month, as last read */
  bytes: number;
  /** earlier machines' upload this month (a recovery, a revived archive) */
  carried: number;
  readAt: number | null;
  alertedAt: number | null;
  slowAt: number | null;
  pausedAt: number | null;
  /** the limit was last seen in place on this machine at `at`, at `mbit` since `since` */
  limited: { serverId: string; at: number; since: number; mbit: number } | null;
  /** the reading the tamper rule measures from: an hour after the limit first went in, once the meter shows only limited hours */
  watch: { serverId: string; bytes: number; at: number } | null;
  limitTryAt: number | null;
  limitFailures: number;
  /** a machine an earlier month's limit is still on, lifted when it next runs */
  lift: string | null;
  /** the operator's allowance this month: the pause comes this many GB later, the steps stay */
  extraGb?: number;
  pauseReason?: "over_pause" | "limit_removed" | null;
  /** a one-off wake at full speed so the owner can take their bots home: ends at `until`, at `bound` bytes, or once the
   *  machine sleeps again after `upAt` */
  exportPass?: { at: number; bound: number; until: number; upAt: number | null } | null;
  exportPasses?: number;
  /** the home's routines were held for an export pass; released at its next ordinary wake, whatever the month */
  routinesHeld?: boolean;
  /** [time, month total], at most one per half hour over the burst window */
  marks?: Array<[number, number]>;
  /** this month's backup reads: they leave through the machine's own link but are never its owner's upload */
  backupBytes?: number;
}

/** a plan's thresholds in GB (billing/plans.ts), the smallest plan's for a kind it does not name */
export function egressLimits(kind: string): EgressLimits {
  const table = BILLING_CONFIG.egressGb as Record<string, EgressLimits>;
  return table[kind] ?? BILLING_CONFIG.egressGb.shared_s;
}
export function egressLevel(bytes: number, limits: EgressLimits): EgressLevel {
  const slow = limits.steps[0]?.gb ?? limits.pause;
  return bytes >= limits.pause * GB ? "pause" : bytes >= slow * GB ? "slow" : bytes >= limits.alert * GB ? "alert" : "ok";
}
/** the upload limit in Mbit/s at this month's `bytes`: the last step reached, null below the first */
export function egressMbit(bytes: number, limits: EgressLimits): number | null {
  let mbit: number | null = null;
  for (const step of limits.steps) if (bytes >= step.gb * GB) mbit = step.mbit;
  return mbit;
}
export const egressTotal = (e: Pick<EgressState, "bytes" | "carried" | "backupBytes">) => Math.max(0, e.carried + e.bytes - (e.backupBytes ?? 0));
/** when this month's limits lift: the 1st, 00:00 UTC */
export const egressUntil = (t: number) => monthOf(t).end;
/** an export pass: the last backup's size and half again, at least 5 GB, for at most two hours, three a month */
export const EXPORT_PASS_MIN = 5 * GB;
export const EXPORT_PASS_MS = 2 * HOUR;
export const EXPORT_PASSES = 3;
const MARK_MS = 30 * 60_000;
const pauseReason = (e: EgressState, base: EgressLimits) => e.pauseReason ?? (egressTotal(e) >= base.pause * GB ? "over_pause" : "limit_removed");

export function freshEgress(month: string, serverId: string | null, lift: string | null = null): EgressState {
  return { month, serverId, bytes: 0, carried: 0, readAt: null, alertedAt: null, slowAt: null, pausedAt: null, limited: null, watch: null, limitTryAt: null, limitFailures: 0, lift };
}

// the machine's way out: the interface its default route uses; nft as root (the machine user has passwordless sudo).
// InstaBox's kernel has no shaping qdisc (no tbf, htb or fq; checked 2026-11-12), so the limit is an nftables byte
// policer: packets past the rate are dropped and TCP backs off to it (a 100 MB upload measured 0.64 MB/s at 5 Mbit/s)
const PATH = `export PATH="$PATH:/usr/sbin:/sbin"`;
const DEV = `${PATH}; dev=$(ip -o route get 1.1.1.1 2>/dev/null | sed -n 's/.* dev \\([^ ]*\\).*/\\1/p'); [ -n "$dev" ] || { echo "no route"; exit 3; }`;
const TABLE = "inet dusk_egress";
// one table replaced whole in one transaction (made first so the delete always finds it); the burst holds more than
// one 64 KB offloaded segment and, at the faster steps, about 100 ms of the rate so TCP keeps its pace
function rules(mbit: number): string {
  const rate = bytesPerSecond(mbit), burst = Math.max(262_144, Math.round(rate / 10));
  return `table ${TABLE}\\ndelete table ${TABLE}\\ntable ${TABLE} {\\n limit cap { rate over ${rate} bytes/second burst ${burst} bytes; }\\n`
    + ` chain sent { type filter hook output priority 0; policy accept; oifname "%s" limit name "cap" drop; }\\n`
    + ` chain passed { type filter hook forward priority 0; policy accept; oifname "%s" limit name "cap" drop; }\\n}\\n`;
}
/** every packet the machine sends (its bot computers' too, they are forwarded through it) through one shared bucket of
 *  `mbit` Mbit/s; run again with another rate it replaces the one in place */
export function egressLimitCommand(mbit: number): string {
  if (!Number.isFinite(mbit) || mbit <= 0 || mbit > 10_000) throw new Error(`egress: bad limit ${mbit}`);
  return `${DEV}; printf '${rules(mbit)}' "$dev" "$dev" | sudo -n nft -f - && sudo -n nft list table ${TABLE} | grep -q 'limit name' && echo "limited $dev"`;
}
export const EGRESS_LIFT_COMMAND = `${PATH}; if sudo -n nft list table ${TABLE} >/dev/null 2>&1; then sudo -n nft delete table ${TABLE} || exit 1; fi; echo lifted`;

export interface EgressGuardDeps {
  provider: Pick<MachineProvider, "usage" | "run">;
  now(): number;
  save(c: StoredCloud): void;
  log(c: StoredCloud, action: string, reason: string, detail?: Record<string, string | number | boolean | null>): void;
  /** the operator's alert; each one is sent once per home per month */
  alert(c: StoredCloud, text: string): void;
  limits?(c: StoredCloud): EgressLimits;
  /** holds (true) or releases the home's routines; resolves true once the home took it */
  routines?(c: StoredCloud, held: boolean): Promise<boolean>;
}

export function createEgressGuard(deps: EgressGuardDeps) {
  const { now } = deps;
  const baseOf = (c: StoredCloud) => deps.limits?.(c) ?? egressLimits(c.kind);
  const limitsOf = (c: StoredCloud): EgressLimits => {
    const base = baseOf(c), extra = c.managed?.egress?.extraGb ?? 0;
    return extra > 0 ? { ...base, pause: base.pause + extra } : base;
  };
  const passOf = (e: EgressState, t: number) => {
    const p = e.exportPass;
    return p && t < p.until && egressTotal(e) < p.bound ? p : null;
  };
  const gb = (bytes: number) => Math.round(bytes / GB * 10) / 10;

  /** this month's record for the home, carried into a new month or onto a new machine */
  function current(c: StoredCloud): { e: EgressState; changed: boolean } {
    const b = c.managed!, month = monthOf(now()).key;
    let e = b.egress ?? null, changed = false;
    if (!e || e.month !== month) {
      // a new month starts clean; a limit still on a machine is lifted the next time it runs
      const lift = e?.limited && e.limited.serverId === c.serverId ? e.limited.serverId : e?.lift ?? null, held = e?.routinesHeld === true;
      if (e?.slowAt != null || e?.pausedAt != null) deps.log(c, "egress_lifted", "new_month", { month });
      e = b.egress = freshEgress(month, c.serverId, lift); changed = true;
      if (held) e.routinesHeld = true;
    }
    if (e.serverId !== c.serverId) { e.carried += e.bytes; e.bytes = 0; e.serverId = c.serverId; e.readAt = null; changed = true; }
    return { e, changed };
  }

  /** more than the plan's burst GB within its hours, measured from the earliest mark in that window (or the month's
   *  start, at zero): slowed at once, at the first step */
  function burst(c: StoredCloud, e: EgressState, t: number) {
    const rule = baseOf(c).burst, total = egressTotal(e);
    if (!rule) return;
    const from = t - rule.hours * HOUR, marks = (e.marks ?? []).filter(([at]) => at >= from);
    const base = monthOf(t).start >= from ? 0 : marks[0]?.[1] ?? null;
    if (!marks.length || t - marks.at(-1)![0] >= MARK_MS) marks.push([t, total]);
    e.marks = marks;
    if (base === null || total - base < rule.gb * GB || e.slowAt !== null) return;
    const mbit = limitsOf(c).steps[0]?.mbit ?? null;
    e.slowAt = t;
    deps.log(c, "egress_slowed", "burst", { gb: gb(total - base), hours: rule.hours, mbit });
    deps.alert(c, `cloud ${c.id} sent ${gb(total - base)} GB to the internet within ${rule.hours} hours; its upload is limited to ${mbit} Mbit/s until ${new Date(egressUntil(t)).toISOString().slice(0, 10)}`);
  }

  /** one look: the meter read when due, the levels crossed acted on once each, the limit kept in place on a running machine */
  async function step(c: StoredCloud, up: boolean): Promise<void> {
    if (!c.managed || !c.serverId) return;
    const serverId = c.serverId, t = now();
    const { e, changed } = current(c);
    let dirty = changed;
    if (e.lift && e.lift !== serverId) { e.lift = null; dirty = true; }
    if (e.exportPass) {
      const p = e.exportPass, why = t >= p.until ? "time" : egressTotal(e) >= p.bound ? "bytes" : !up && p.upAt !== null ? "slept" : null;
      if (why) { e.exportPass = null; dirty = true; deps.log(c, "egress_export_ended", why, { gb: gb(egressTotal(e)) }); }
    }
    if (!up) { if (dirty) deps.save(c); return; }
    const pass = passOf(e, t);
    if (pass) {
      if (pass.upAt === null) { pass.upAt = t; dirty = true; }
      // full speed for the export; the limit goes back on at the first wake after the pass
      if (e.limited) {
        const lifted = await deps.provider.run(serverId, EGRESS_LIFT_COMMAND, 30).catch(() => null);
        if (lifted?.ok) { e.limited = null; e.watch = null; deps.log(c, "egress_limit_removed", "export"); }
        dirty = true;
      }
      if (!e.routinesHeld && deps.routines && await deps.routines(c, true).catch(() => false)) { e.routinesHeld = true; dirty = true; }
    } else if (e.routinesHeld && e.pausedAt === null && deps.routines && await deps.routines(c, false).catch(() => false)) {
      e.routinesHeld = false; dirty = true;
    }
    if (e.lift) {
      const lifted = await deps.provider.run(serverId, EGRESS_LIFT_COMMAND, 30).catch(() => null);
      if (lifted?.ok) { e.lift = null; deps.log(c, "egress_limit_removed", "new_month"); }
      dirty = true;
    }
    const due = e.readAt === null || t - e.readAt >= EGRESS_READ_MS;
    if (due) {
      const usage = await deps.provider.usage(serverId, monthOf(t).start).catch(() => null);
      e.readAt = t; dirty = true;
      if (usage) { e.bytes = Math.max(e.bytes, usage.egressBytes); burst(c, e, t); }
      // the limit runs where the owner has root: upload faster than it allows means it was taken off, and that pauses
      const on = e.limited?.serverId === serverId ? e.limited : null;
      if (usage && on && e.pausedAt === null && Number.isFinite(on.mbit)) {
        if (e.watch?.serverId !== serverId) { if (t - on.since >= HOUR) e.watch = { serverId, bytes: e.bytes, at: t }; }
        else if (t - e.watch.at >= 30 * 60_000 && egressTampered(e.bytes - e.watch.bytes, t - e.watch.at, on.mbit)) {
          e.pausedAt = t; e.pauseReason = "limit_removed";
          deps.log(c, "egress_paused", "limit_removed", { gb: gb(egressTotal(e)) });
          deps.alert(c, `cloud ${c.id} sent ${gb(e.bytes - e.watch.bytes)} GB to the internet in ${Math.round((t - e.watch.at) / 60_000)} minutes while limited to ${on.mbit} Mbit/s (the limit was removed); it is paused until ${new Date(egressUntil(t)).toISOString().slice(0, 10)}`);
        }
      }
      const limits = limitsOf(c), total = egressTotal(e), level = egressLevel(total, limits);
      if (level !== "ok" && e.alertedAt === null) {
        e.alertedAt = t;
        deps.log(c, "egress_alert", "over_alert", { gb: gb(total) });
        deps.alert(c, `cloud ${c.id} sent ${gb(total)} GB to the internet this month (alert at ${limits.alert} GB, slowed ${limits.steps.map(s => `to ${s.mbit} Mbit/s at ${s.gb}`).join(", ")}, paused at ${limits.pause})`);
      }
      if ((level === "slow" || level === "pause") && e.slowAt === null) { e.slowAt = t; deps.log(c, "egress_slowed", "over_slow", { gb: gb(total), mbit: egressMbit(total, limits) }); }
      if (level === "pause" && e.pausedAt === null) {
        e.pausedAt = t; e.pauseReason = "over_pause";
        deps.log(c, "egress_paused", "over_pause", { gb: gb(total) });
        deps.alert(c, `cloud ${c.id} sent ${gb(total)} GB to the internet this month; it is paused until ${new Date(egressUntil(t)).toISOString().slice(0, 10)}`);
      }
    }
    // a cold boot drops the limit and the owner has root: put back after each wake and at every read
    // the step for this month's total so far; a slowed machine keeps at least the first step's limit
    const limits = limitsOf(c), mbit = egressMbit(egressTotal(e), limits) ?? limits.steps[0]?.mbit ?? null;
    const stale = !e.limited || e.limited.serverId !== serverId || e.limited.at < c.powerSince || e.limited.mbit !== mbit;
    if (e.slowAt !== null && e.pausedAt === null && mbit !== null && (due || stale && (e.limited !== null || e.limitTryAt === null || t - e.limitTryAt >= RETRY_MS))) {
      e.limitTryAt = t; dirty = true;
      const done = await deps.provider.run(serverId, egressLimitCommand(mbit), 30).catch(() => null);
      if (done?.ok && done.stdout.includes("limited")) {
        // a new step starts the tamper rule's watch over: the readings before it were at a faster rate
        const same = e.limited?.serverId === serverId && e.limited.mbit === mbit;
        if (!same) { deps.log(c, "egress_limit_applied", "slowed", { mbit }); e.watch = null; }
        e.limited = { serverId, at: t, since: same ? e.limited!.since : t, mbit }; e.limitFailures = 0;
      } else {
        e.limited = null; e.watch = null; e.limitFailures++;
        if (e.limitFailures === 3) deps.alert(c, `cloud ${c.id}: its upload could not be limited (${(done?.stdout ?? "no answer").trim().slice(0, 60)}); it is paused at ${limitsOf(c).pause} GB`);
      }
    }
    if (dirty) deps.save(c);
  }

  return {
    step,
    /** A backup's read leaves through the machine's own link, so the limit comes off for it: a home slowed to 0.256
     *  Mbit/s moved 34 MB of its backup in 17 minutes, would need 36 hours for 4 GiB, and every read timed out
     *  (2026-12-10). The bytes it moved never count as the owner's upload. The returned `done` puts the limit back at
     *  once and starts the tamper watch over, so the backup is never taken for a removed limit */
    async backupWindow(c: StoredCloud): Promise<(moved: number) => Promise<void>> {
      if (!c.managed || !c.serverId) return async () => {};
      const serverId = c.serverId, { e } = current(c), wasLimited = e.limited?.serverId === serverId;
      if (wasLimited) {
        const lifted = await deps.provider.run(serverId, EGRESS_LIFT_COMMAND, 30).catch(() => null);
        if (lifted?.ok) { e.limited = null; e.watch = null; deps.log(c, "egress_limit_removed", "backup"); }
      }
      deps.save(c);
      let closed = false;
      return async (moved: number) => {
        if (closed) return;
        closed = true;
        const { e: after } = current(c);
        after.backupBytes = (after.backupBytes ?? 0) + Math.max(0, moved); after.watch = null; after.limitTryAt = null;
        deps.save(c);
        if (wasLimited && c.serverId === serverId) await step(c, true).catch(() => {});
      };
    },
    /** paused for its upload: kept asleep until the month ends, but through an export pass */
    paused(c: StoredCloud): boolean {
      const e = c.managed?.egress;
      return !!e && e.pausedAt !== null && e.month === monthOf(now()).key && !passOf(e, now());
    },
    /** paused for its upload, export pass or not: nothing but its owner's export wakes it */
    blocked(c: StoredCloud): boolean {
      const e = c.managed?.egress;
      return !!e && e.pausedAt !== null && e.month === monthOf(now()).key;
    },
    /** the operator's allowance: the pause `extra` GB later this month; a home paused for reaching the pause (not for a
     *  removed limit) whose total is now under it may wake again, still at the last step */
    allow(c: StoredCloud, extra: number): { extraGb: number; lifted: boolean } {
      if (!c.managed) throw new Error("egress: not a managed cloud");
      const { e } = current(c);
      e.extraGb = (e.extraGb ?? 0) + extra;
      const lifted = e.pausedAt !== null && pauseReason(e, baseOf(c)) === "over_pause" && egressTotal(e) < limitsOf(c).pause * GB;
      if (lifted) { e.pausedAt = null; e.pauseReason = null; e.exportPass = null; deps.log(c, "egress_lifted", "allowance", { gb: gb(egressTotal(e)), pause: limitsOf(c).pause }); }
      deps.save(c);
      return { extraGb: e.extraGb, lifted };
    },
    /** a one-off pass for its owner's export: `estimate` bytes (its last backup) and half again, at least EXPORT_PASS_MIN */
    exportPass(c: StoredCloud, estimate: number): { started: boolean; bound: number } | { refused: "not_paused" | "spent" } {
      const e = c.managed?.egress, t = now();
      if (!e || e.pausedAt === null || e.month !== monthOf(t).key) return { refused: "not_paused" };
      const live = passOf(e, t);
      if (live) return { started: false, bound: live.bound };
      if ((e.exportPasses ?? 0) >= EXPORT_PASSES) return { refused: "spent" };
      const bound = egressTotal(e) + Math.max(EXPORT_PASS_MIN, Math.round(Math.max(0, estimate) * 1.5));
      e.exportPass = { at: t, bound, until: t + EXPORT_PASS_MS, upAt: null };
      e.exportPasses = (e.exportPasses ?? 0) + 1;
      deps.log(c, "egress_export_pass", "owner_export", { gb: gb(egressTotal(e)), bound: gb(bound) });
      deps.save(c);
      return { started: true, bound };
    },
    /** what the owner and the operator see */
    view(c: StoredCloud): { bytes: number; state: "ok" | "alerted" | "slowed" | "paused"; until: number | null; limited: boolean } | null {
      const e = c.managed?.egress;
      if (!e || e.month !== monthOf(now()).key) return null;
      const state = e.pausedAt !== null ? "paused" : e.slowAt !== null ? "slowed" : e.alertedAt !== null ? "alerted" : "ok";
      return { bytes: egressTotal(e), state, until: state === "paused" || state === "slowed" ? egressUntil(now()) : null, limited: e.limited !== null && e.limited.serverId === c.serverId };
    },
  };
}
export type EgressGuard = ReturnType<typeof createEgressGuard>;
