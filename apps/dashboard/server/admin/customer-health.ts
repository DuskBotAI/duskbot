// the customer health watch: every few minutes, each paying or trial customer's cloud is read against the signals in
// HEALTH_RULES (docs/customer-health.md). a line crossed opens an incident: what is safe and undoable is healed through
// the clouds service's own operator paths, the owner gets one "at risk" email and, when it clears, one "recovered" email,
// never a reminder. every step leaves one `health:` log line whose wording is fixed, so log-doctor groups each signal.
import type { Db } from "mongodb";
import type { UsageRecord } from "../analytics/usage.ts";
import type { UsageOutcome, UsageReason } from "../../../../shared/usage-signals.ts";
import type { StoredCloud } from "../clouds/types.ts";
import type { StoredSubscription } from "../billing/store.ts";
import type { StoredWorkspace } from "../store.ts";
import type { HealthMail } from "./alerts.ts";
import { isAdminTestAccount } from "./test-accounts.ts";
import { step } from "./ops/math.ts";
import type { OpsRuleState } from "./ops/store.ts";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

/** every threshold the watch uses; docs/customer-health.md repeats them in words */
export const HEALTH_RULES = {
  everyMs: 5 * MINUTE,
  /** replies: at least `min` finished in the window and `failShare` of them failed; clear again under `clearShare` */
  replies: { windowMs: 6 * HOUR, min: 8, failShare: 0.5, clearShare: 0.2 },
  /** routine runs that should have done their work, over a day */
  routines: { windowMs: DAY, min: 4, failShare: 0.5, clearShare: 0.2 },
  /** a bot marked busy with nothing moving this long is wedged: the home's own turn watchdog stops a silent turn by 2 hours */
  staleBusyMs: 2 * HOUR + 15 * MINUTE,
  /** a wedged bot still wedged this long after the incident opened is restarted (the home heals itself first) */
  restartAfterMs: 30 * MINUTE,
  /** the latest report counts for the bots' state only while this fresh */
  reportFreshMs: 15 * MINUTE,
  /** backups: a backup problem and no good backup for `staleMs`, for `forMs` */
  backups: { staleMs: 26 * HOUR, forMs: 6 * HOUR },
  /** wakes: this many failed starts in a day, a wake still pending after `slowMs`, or the start breaker open */
  wakes: { failures: 2, slowMs: 10 * MINUTE },
  /** version: two releases behind at once, or one release for `forMs` while it runs */
  version: { releases: 2, forMs: 2 * DAY },
  /** awake for `awakeMs` and no report for `silentMs` */
  silent: { awakeMs: 15 * MINUTE, silentMs: 30 * MINUTE },
  /** disk used share; held until under `clearShare` */
  disk: { share: 0.9, clearShare: 0.85 },
  /** a firing incident recovers only after its signal has been clear this long, so a flapping line is one incident */
  clearMs: HOUR,
  /** heals: tries per incident, the gap between tries, and how many the whole fleet may get in one pass */
  heal: { tries: 2, gapMs: 30 * MINUTE, perPass: 5, restartsPerPass: 2, restartWaitMs: 20 * MINUTE },
  /** the daily list of clouds at risk, after this hour (utc) */
  digestHourUtc: 8,
} as const;

export const HEALTH_SIGNALS = ["replies", "routines", "stale_busy", "backups", "wakes", "version", "silent", "disk"] as const;
export type HealthSignal = (typeof HEALTH_SIGNALS)[number];
export const SIGNAL_LABELS: Record<HealthSignal, string> = {
  replies: "replies failing", routines: "routines failing", stale_busy: "bot stuck busy", backups: "backups failing", wakes: "wakes failing",
  version: "version behind", silent: "cloud not reporting", disk: "disk nearly full",
};
export type HealKind = "restart" | "backup" | "update" | "wake";

/** failures caused by the customer's own AI account: ours to report, not to heal */
const THEIRS: ReadonlySet<string> = new Set(["rate_limit", "quota", "auth"]);
/** routine ends that are no failure of the cloud: a plan hold, the bot's own verdict, a question nobody answered */
const NOT_A_RUN_FAILURE: ReadonlySet<string> = new Set(["held", "bot_failed", "unanswered"]);
const REASON_LABELS: Partial<Record<UsageReason, string>> = {
  rate_limit: "rate limit on their AI account", quota: "out of credit on their AI account", auth: "AI signed out or its key refused", timeout: "timeouts",
  crashed: "engine crash", cli_exit_early: "engine crash", cli_missing: "engine missing", no_reply: "no reply from the AI", missed: "cloud asleep",
  not_ready: "cloud asleep", restarted: "dusk bot restarting", network: "network trouble", provider_down: "AI provider down", tool: "tool errors",
  context: "chat too long", model_not_found: "model not found", bad_request: "bad requests", refused: "refused by the AI's policy", script: "routine scripts failing",
};
const reasonLabel = (reason: string) => REASON_LABELS[reason as UsageReason] ?? reason.replace(/_/g, " ");

/** the fields of a managed cloud's record this watch reads (apps/cloud-service/src/state.ts) */
interface ManagedLike {
  busy?: string[]; stuckAlert?: string | null; wakeStartedAt?: number | null; backupProblem?: string | null;
  backups?: Array<{ at: number }>; power?: { failures?: number[]; breaker?: { openUntil: number } | null };
  update?: { guard?: { current?: { version?: string } | null } };
}
const managedOf = (cloud: StoredCloud) => (cloud.managed ?? null) as ManagedLike | null;

/** one customer's cloud as the watch reads it */
export interface HealthCustomer {
  cloud: StoredCloud;
  email: string | null;
  plan: string;
  trial: boolean;
  workspace: StoredWorkspace | null;
  /** the home release "update now" would install, else null */
  pendingUpdate: string | null;
}
/** the clouds the watch reads: a live plan (paying, in trial, or with a payment problem) on a cloud that is not ended,
 *  never a test account's (test-accounts.ts) or App Review's demo cloud */
export function healthCustomers(input: {
  clouds: readonly StoredCloud[]; subscriptions: readonly StoredSubscription[]; workspaces: readonly StoredWorkspace[];
  email(accountId: string): string | null; plan(cloud: StoredCloud): string; pendingUpdate(cloud: StoredCloud): string | null;
  reviewEmail: string | null; now: number;
}): HealthCustomer[] {
  const subs = new Map(input.subscriptions.map(sub => [sub.id, sub])), workspaces = new Map(input.workspaces.map(row => [row.id, row]));
  return input.clouds.flatMap(cloud => {
    const sub = cloud.subscriptionId ? subs.get(cloud.subscriptionId) : undefined;
    if (!sub || (sub.status !== "active" && sub.status !== "payment_problem") || cloud.review || cloud.ended || cloud.suspended !== null) return [];
    if (["checkout", "destroyed", "destroying"].includes(cloud.status)) return [];
    const email = input.email(cloud.accountId);
    if (isAdminTestAccount(email, input.reviewEmail)) return [];
    return [{ cloud, email, plan: input.plan(cloud), trial: sub.trialEndsAt !== undefined && input.now < sub.trialEndsAt, workspace: cloud.workspaceId ? workspaces.get(cloud.workspaceId) ?? null : null,
      pendingUpdate: cloud.status === "running" ? input.pendingUpdate(cloud) : null }];
  });
}
interface TurnLike { outcome: UsageOutcome; reason?: UsageReason; detail?: string; engine?: string }
export interface HealthFacts { customer: HealthCustomer; turns: TurnLike[]; runs: TurnLike[]; now: number }
export interface HealthReading {
  signal: HealthSignal;
  /** null: nothing to judge by (no traffic, no report), so the incident keeps its state */
  breach: boolean | null;
  /** still past the clear line while back under the open line */
  held: boolean;
  forMs: number;
  /** one plain sentence with the numbers */
  value: string;
  theirs: boolean;
  heal: HealKind | null;
}

const pct = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;
const minutes = (ms: number) => ms < 2 * HOUR ? `${Math.round(ms / MINUTE)} minutes` : `${Math.round(ms / HOUR)} hours`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const most = (counts: Map<string, number>) => [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? null;

/** how many releases `target` is past `running`: the patch distance within one minor version, else 2 */
export function releasesBehind(running: string | null, target: string | null): number {
  if (!target || !running || running === target) return 0;
  const a = running.split(".").map(Number), b = target.split(".").map(Number);
  if (a.length !== 3 || b.length !== 3 || [...a, ...b].some(part => !Number.isInteger(part))) return 1;
  if (a[0] !== b[0] || a[1] !== b[1]) return b[0]! > a[0]! || (b[0] === a[0] && b[1]! > a[1]!) ? 2 : 0;
  return Math.max(0, b[2]! - a[2]!);
}

function failureShare(signal: "replies" | "routines", rows: TurnLike[], rule: { min: number; failShare: number; clearShare: number }, window: string): HealthReading {
  const done = rows.filter(row => row.outcome !== "cancelled" && !(signal === "routines" && row.reason && NOT_A_RUN_FAILURE.has(row.reason)));
  const failed = done.filter(row => row.outcome === "failed");
  const base = { signal, forMs: 0, theirs: false, heal: null } as const;
  if (done.length < rule.min) return { ...base, breach: null, held: false, value: `${plural(done.length, signal === "replies" ? "reply" : "routine run", signal === "replies" ? "replies" : "routine runs")} in the last ${window}, too few to judge` };
  const reasons = new Map<string, number>(), details = new Map<string, number>(), engines = new Map<string, number>();
  for (const row of failed) {
    const reason = row.reason ?? "unknown";
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    if (row.detail) details.set(row.detail, (details.get(row.detail) ?? 0) + 1);
    if (row.engine) engines.set(row.engine, (engines.get(row.engine) ?? 0) + 1);
  }
  const top = most(reasons), detail = most(details)?.[0], engine = most(engines)?.[0];
  const share = failed.length / done.length, theirs = !!top && THEIRS.has(top[0]);
  const what = signal === "replies" ? `${failed.length} of ${done.length} replies failed` : `${failed.length} of ${done.length} routine runs failed`;
  const why = top ? `, mostly ${reasonLabel(top[0])} (${top[1]}${detail ? `, ${detail}` : ""}${engine && engine !== "other" ? `, on ${engine}` : ""})` : "";
  return { ...base, theirs, breach: share >= rule.failShare, held: share >= rule.clearShare, value: `${what} in the last ${window} (${pct(failed.length, done.length)})${why}.` };
}

/** every signal of one cloud, from what is already stored; pure, so the tests drive it with plain records */
export function assess(facts: HealthFacts): HealthReading[] {
  const { customer, now } = facts, cloud = customer.cloud, m = managedOf(cloud), report = customer.workspace?.report ?? null;
  const running = cloud.status === "running", lastReport = customer.workspace?.lastReportAt ?? null;
  const fresh = lastReport !== null && now - lastReport <= HEALTH_RULES.reportFreshMs;
  const out: HealthReading[] = [
    failureShare("replies", facts.turns, HEALTH_RULES.replies, "6 hours"),
    failureShare("routines", facts.runs, HEALTH_RULES.routines, "24 hours"),
  ];

  const stuck = (m?.stuckAlert ?? "").split(",").filter(code => code === "turn" || code === "run");
  const wedged = running && fresh ? (report?.bots ?? []).filter(bot => bot.busy && now - (bot.lastActiveAt ?? 0) >= HEALTH_RULES.staleBusyMs) : [];
  const quietFor = wedged.length ? now - Math.max(...wedged.map(bot => bot.lastActiveAt ?? 0)) : 0;
  out.push({ signal: "stale_busy", forMs: 0, theirs: false, held: false, heal: "restart",
    breach: !running ? null : wedged.length || stuck.length ? true : fresh ? false : null,
    value: wedged.length ? `${plural(wedged.length, "bot")} marked busy with nothing moving for ${minutes(quietFor)}; new messages wait behind ${wedged.length === 1 ? "it" : "them"}.`
      : stuck.length ? `its home reports a ${stuck.join(" and ")} hold stuck with nothing moving for hours.` : "no bot is stuck busy." });

  if (m) {
    const newest = Math.max(0, ...(m.backups ?? []).map(backup => backup.at)) || null;
    const age = newest === null ? null : now - newest, oldEnough = now - (cloud.provisionedAt ?? cloud.createdAt) >= HEALTH_RULES.backups.staleMs;
    const failing = !!m.backupProblem && (age === null ? oldEnough : age > HEALTH_RULES.backups.staleMs);
    out.push({ signal: "backups", forMs: HEALTH_RULES.backups.forMs, theirs: false, held: false, heal: running ? "backup" : null, breach: failing,
      value: failing ? `backups failing (${String(m.backupProblem).replace(/[^\w .,:()/-]/g, "").slice(0, 80)}); ${age === null ? "it has no backup yet" : `the newest is ${minutes(age)} old`}.`
        : `newest backup ${age === null ? "not made yet" : `${minutes(age)} old`}.` });

    const failures = (m.power?.failures ?? []).filter(at => now - at < DAY).length;
    const pendingFor = !running && m.wakeStartedAt ? now - m.wakeStartedAt : 0;
    const breaker = !!m.power?.breaker && m.power.breaker.openUntil > now;
    const slow = pendingFor > HEALTH_RULES.wakes.slowMs;
    const asked = cloud.wantPower === "on" && !!cloud.wakeRequestedAt;
    out.push({ signal: "wakes", forMs: 0, theirs: false, held: false, heal: !running && asked && !breaker && slow ? "wake" : null,
      breach: failures >= HEALTH_RULES.wakes.failures || slow || breaker,
      value: [failures ? `${plural(failures, "start")} failed in the last day` : "", slow ? `a wake has been pending ${minutes(pendingFor)}` : "", breaker ? "the start breaker is open" : ""].filter(Boolean).join(", ") + "." });

    const version = m.update?.guard?.current?.version ?? customer.workspace?.version ?? null, behind = releasesBehind(version, customer.pendingUpdate);
    const idle = (m.busy ?? []).length === 0;
    out.push({ signal: "version", forMs: behind >= HEALTH_RULES.version.releases ? 0 : HEALTH_RULES.version.forMs, theirs: false, held: false, heal: idle ? "update" : null,
      breach: running ? behind > 0 : null,
      value: behind > 0 ? `runs ${version ?? "an unknown version"} while ${customer.pendingUpdate} is out (${plural(behind, "release")} behind).` : `runs ${version ?? "an unknown version"}, the newest it can take.` });
  }

  const awakeFor = running ? now - cloud.powerSince : 0, silentFor = lastReport === null ? awakeFor : now - lastReport;
  out.push({ signal: "silent", forMs: 0, theirs: false, held: false, heal: null,
    breach: running && awakeFor >= HEALTH_RULES.silent.awakeMs ? silentFor >= HEALTH_RULES.silent.silentMs : null,
    value: lastReport === null ? `awake ${minutes(awakeFor)} and it has never reported.` : `awake, last report ${minutes(now - lastReport)} ago.` });

  const disk = report?.machine?.disk ?? null;
  if (disk && disk.totalBytes > 0) {
    const share = disk.usedBytes / disk.totalBytes;
    out.push({ signal: "disk", forMs: 0, theirs: false, heal: null, breach: share >= HEALTH_RULES.disk.share, held: share >= HEALTH_RULES.disk.clearShare,
      value: `disk ${pct(disk.usedBytes, disk.totalBytes)} full (${Math.round(disk.usedBytes / 1e9)} of ${Math.round(disk.totalBytes / 1e9)} gb).` });
  }
  return out;
}

export interface HealRecord { kind: HealKind; at: number; ok: boolean | null; note: string }
/** one cloud's one signal: the rule state (ops/math.ts `step`) plus what an email and the admin list need */
export interface HealthState extends OpsRuleState {
  cloudId: string; accountId: string; signal: HealthSignal;
  /** when the incident fired; the key of its two emails together with `id` */
  openedAt: number | null;
  /** the last reading past the clear line, for HEALTH_RULES.clearMs */
  lastBreachAt: number | null;
  email: string | null; plan: string; trial: boolean; cloudName: string; theirs: boolean;
  heals: HealRecord[];
  /** a restart in flight: asked to stop, then to start; survives a restart of this service */
  restart: { phase: "stopping" | "starting"; at: number } | null;
}

export interface HealthStore { all(): Promise<HealthState[]>; put(rows: readonly HealthState[]): Promise<void> }
export function memoryHealthStore(): HealthStore {
  const rows = new Map<string, HealthState>();
  return {
    async all() { return [...rows.values()].map(row => structuredClone(row)); },
    async put(list) { for (const row of list) rows.set(row.id, structuredClone(row)); },
  };
}
type HealthDoc = Omit<HealthState, "id"> & { _id: string };
/** health_watch: one document per cloud and signal; bounded by the clouds, so nothing expires */
export async function mongoHealthStore(db: Db): Promise<HealthStore> {
  const rows = db.collection<HealthDoc>("health_watch");
  await rows.createIndexes([{ key: { state: 1 } }, { key: { cloudId: 1 } }]);
  return {
    async all() { return (await rows.find({}).toArray()).map(({ _id, ...rest }) => ({ id: _id, ...rest })); },
    async put(list) {
      if (!list.length) return;
      await rows.bulkWrite(list.map(({ id, ...rest }) => ({ replaceOne: { filter: { _id: id }, replacement: rest, upsert: true } })), { ordered: false });
    },
  };
}

/** the clouds service's own operator paths the watch heals through; each answers what it did in one plain line */
export interface HealthHeals {
  backup(cloud: StoredCloud): Promise<string>;
  update(cloud: StoredCloud): Promise<string>;
  /** asks a pending wake again */
  wake(cloud: StoredCloud): Promise<string>;
  /** a restart of the home: stopped through the operator's pause, started again once it is down */
  stop(cloud: StoredCloud): Promise<void>;
  start(cloud: StoredCloud): Promise<void>;
}
export interface HealthAlerts {
  problem(row: HealthMail): Promise<boolean>;
  recovered(row: HealthMail): Promise<boolean>;
  digest(rows: HealthMail[], day: number): Promise<boolean>;
}
export interface HealthWatchOptions {
  store: HealthStore;
  /** every paying or trial customer's live cloud, test accounts already left out */
  customers(): HealthCustomer[];
  /** these workspaces' usage records of one kind since `since` */
  records(kind: "turn" | "run", workspaceIds: string[], since: number, until: number): Promise<UsageRecord[]>;
  /** a cloud by id now, for a restart that outlives a pass */
  cloud(id: string): StoredCloud | null;
  heals: HealthHeals | null;
  alerts: HealthAlerts;
  now: () => number;
  log?: { warn(line: string): void; info(line: string): void };
  /** off in tests, which call tick() themselves */
  timer?: boolean;
}

/** a freshly seen cloud and signal */
function freshState(customer: HealthCustomer, signal: HealthSignal, now: number): HealthState {
  const cloud = customer.cloud;
  return { id: `${cloud.id}|${signal}`, state: "ok", since: null, value: null, incidentId: null, lastFiredAt: null, updatedAt: now, cloudId: cloud.id, accountId: cloud.accountId,
    signal, openedAt: null, lastBreachAt: null, email: customer.email, plan: customer.plan, trial: customer.trial, cloudName: cloud.name, theirs: false, heals: [], restart: null };
}
const mailOf = (row: HealthState): HealthMail => ({ id: row.id, openedAt: row.openedAt ?? row.since ?? 0, email: row.email, accountId: row.accountId, cloudName: row.cloudName, plan: row.plan,
  trial: row.trial, label: SIGNAL_LABELS[row.signal], value: row.value ?? "", heals: row.heals.filter(heal => heal.at >= (row.openedAt ?? 0)).map(heal => heal.note), theirs: row.theirs });

export function createHealthWatch(options: HealthWatchOptions) {
  const { store, now } = options;
  const log = options.log ?? { warn: (line: string) => console.warn(line), info: (line: string) => console.info(line) };
  /** the one line per step; its words are fixed and its numbers vary, so log-doctor's signature groups by signal and event */
  const line = (event: string, row: Pick<HealthState, "signal" | "cloudId">, text: string) => `health: ${event} ${row.signal} /clouds/${row.cloudId}: ${text}`;
  let running: Promise<void> | null = null, closed = false;

  async function heal(row: HealthState, kind: HealKind, cloud: StoredCloud, budget: { left: number; restarts: number }) {
    const heals = options.heals;
    if (!heals || budget.left <= 0 || row.restart) return;
    const time = now(), mine = row.heals.filter(entry => entry.kind === kind && entry.at >= (row.openedAt ?? 0));
    if (mine.length >= HEALTH_RULES.heal.tries || (mine.at(-1) && time - mine.at(-1)!.at < HEALTH_RULES.heal.gapMs)) return;
    if (kind === "restart") {
      if (budget.restarts <= 0 || time - (row.openedAt ?? time) < HEALTH_RULES.restartAfterMs || mine.length >= 1) return;
      budget.restarts--;
    }
    budget.left--;
    const record: HealRecord = { kind, at: time, ok: null, note: "" };
    row.heals = [...row.heals, record].slice(-10);
    try {
      if (kind === "restart") {
        // the intent is saved before the stop, so a pass after a crash here still starts the home again
        row.restart = { phase: "stopping", at: time };
        await store.put([row]);
        await heals.stop(cloud);
        record.note = "restarting its home (stopped, starts again once it is down)";
      } else record.note = await heals[kind](cloud);
      record.ok = true;
      log.info(line("heal", row, record.note));
    } catch (error) {
      record.ok = false;
      record.note = `${kind} could not run (${error instanceof Error ? (error as { code?: string }).code ?? error.name : "error"})`;
      if (kind === "restart") row.restart = null;
      log.warn(line("heal_failed", row, record.note));
    }
  }

  /** a restart started in an earlier pass: start the home once it is down, give up after restartWaitMs */
  async function finishRestart(row: HealthState) {
    const restart = row.restart, cloud = options.cloud(row.cloudId);
    if (!restart || !options.heals) return;
    const time = now(), late = time - restart.at > HEALTH_RULES.heal.restartWaitMs;
    if (!cloud || cloud.ended || cloud.status === "destroyed" || cloud.status === "destroying") { row.restart = null; return; }
    if (restart.phase === "stopping" && (cloud.status === "stopped" || cloud.status === "sleeping")) {
      try { await options.heals.start(cloud); row.restart = { phase: "starting", at: time }; log.info(line("heal", row, "home stopped; starting it again")); }
      catch (error) { log.warn(line("heal_failed", row, `the start after a restart could not run (${(error as { code?: string }).code ?? "error"}); it is asked again next pass`)); }
      return;
    }
    if (restart.phase === "starting" && cloud.status === "running") { row.restart = null; log.info(line("heal", row, "home running again after its restart")); return; }
    if (late) {
      row.restart = null;
      log.warn(line("heal_failed", row, `the restart did not finish in ${HEALTH_RULES.heal.restartWaitMs / MINUTE} minutes (status ${cloud.status})`));
    }
  }

  async function pass() {
    const time = now(), customers = options.customers();
    const ids = customers.map(c => c.cloud.workspaceId).filter((id): id is string => !!id);
    const [turns, runs, stored] = await Promise.all([
      options.records("turn", ids, time - HEALTH_RULES.replies.windowMs, time + 1),
      options.records("run", ids, time - HEALTH_RULES.routines.windowMs, time + 1),
      store.all(),
    ]);
    const states = new Map(stored.map(row => [row.id, row]));
    const byWorkspace = (list: UsageRecord[]) => {
      const map = new Map<string, TurnLike[]>();
      for (const record of list) { const rows = map.get(record.workspaceId) ?? []; rows.push(record.data as TurnLike); map.set(record.workspaceId, rows); }
      return map;
    };
    const turnsOf = byWorkspace(turns), runsOf = byWorkspace(runs);
    const changed = new Map<string, HealthState>(), budget = { left: HEALTH_RULES.heal.perPass, restarts: HEALTH_RULES.heal.restartsPerPass };
    const seen = new Set<string>();

    for (const row of states.values()) if (row.restart) { await finishRestart(row); changed.set(row.id, row); }

    for (const customer of customers) {
      const workspace = customer.cloud.workspaceId ?? "";
      const readings = assess({ customer, now: time, turns: turnsOf.get(workspace) ?? [], runs: runsOf.get(workspace) ?? [] });
      for (const reading of readings) {
        const id = `${customer.cloud.id}|${reading.signal}`;
        seen.add(id);
        const prev = states.get(id) ?? freshState(customer, reading.signal, time);
        const breachNow = reading.breach === true || (reading.breach !== null && reading.held);
        const lastBreachAt = breachNow ? time : prev.lastBreachAt;
        const held = reading.held || (lastBreachAt !== null && time - lastBreachAt < HEALTH_RULES.clearMs);
        const { next, event } = step(prev, { breach: reading.breach, value: reading.value, held }, reading.forMs, time);
        const row: HealthState = { ...prev, ...next, lastBreachAt, email: customer.email, plan: customer.plan, trial: customer.trial, cloudName: customer.cloud.name,
          theirs: event === "fire" || prev.state !== "firing" ? reading.theirs : prev.theirs, heals: prev.heals, restart: prev.restart };
        if (event === "fire") {
          row.openedAt = time;
          if (reading.heal && !reading.theirs) await heal(row, reading.heal, customer.cloud, budget);
          log.warn(line("problem", row, `${reading.value}${row.theirs ? " (their own AI account; not healed)" : ""}`));
          await options.alerts.problem(mailOf(row)).catch(() => log.warn(line("mail_failed", row, "the at-risk email could not be sent")));
        } else if (event === "recover") {
          log.info(line("recovered", row, reading.value));
          await options.alerts.recovered(mailOf({ ...prev, ...row, value: reading.value })).catch(() => log.warn(line("mail_failed", row, "the recovered email could not be sent")));
          row.openedAt = null;
        } else if (row.state === "firing" && reading.heal && !reading.theirs && reading.breach) await heal(row, reading.heal, customer.cloud, budget);
        if (event || row.value !== prev.value || row.state !== prev.state || row.heals !== prev.heals || row.restart !== prev.restart || !states.has(id)) changed.set(id, row);
        states.set(id, row);
      }
    }

    // a cloud that stopped being a paying or trial customer's (ended, deleted, a test account) closes without an email
    for (const row of states.values()) {
      if (seen.has(row.id) || row.state === "ok") continue;
      log.info(line("closed", row, "no longer a paying or trial cloud; the incident is closed without an email"));
      // a restart in flight still finishes: closing never leaves a home stopped
      changed.set(row.id, { ...row, state: "ok", since: null, openedAt: null, updatedAt: time });
      states.set(row.id, changed.get(row.id)!);
    }
    await store.put([...changed.values()]);

    const today = Math.floor(time / DAY) * DAY;
    if (time >= today + HEALTH_RULES.digestHourUtc * HOUR) {
      const atRisk = [...states.values()].filter(row => row.state === "firing").map(mailOf);
      await options.alerts.digest(atRisk, today).catch(() => log.warn("health: mail_failed digest: the at-risk list could not be sent"));
    }
  }

  /** one pass; a second call while one runs joins it */
  function tick(): Promise<void> {
    if (closed) return Promise.resolve();
    running ??= pass().catch((error: unknown) => log.warn(`health: pass_failed: the health watch pass stopped (${error instanceof Error ? error.name : "error"}: ${error instanceof Error ? error.message.slice(0, 160) : ""})`))
      .finally(() => { running = null; });
    return running;
  }

  /** the incidents open now, for the admin's at-risk list */
  async function atRisk() {
    const rows = (await store.all()).filter(row => row.state === "firing");
    return rows.sort((a, b) => (a.openedAt ?? 0) - (b.openedAt ?? 0)).map(row => ({ id: row.id, cloudId: row.cloudId, accountId: row.accountId, email: row.email, plan: row.plan, trial: row.trial,
      cloudName: row.cloudName, signal: row.signal, label: SIGNAL_LABELS[row.signal], value: row.value ?? "", openedAt: row.openedAt ?? row.since ?? null, theirs: row.theirs,
      lastHeal: row.heals.at(-1) ? { note: row.heals.at(-1)!.note, at: row.heals.at(-1)!.at, ok: row.heals.at(-1)!.ok } : null }));
  }

  const timer = options.timer === false ? null : setInterval(() => { void tick(); }, HEALTH_RULES.everyMs);
  timer?.unref();
  return { tick, atRisk, close() { closed = true; if (timer) clearInterval(timer); } };
}
export type HealthWatch = ReturnType<typeof createHealthWatch>;
export type AtRiskRow = Awaited<ReturnType<HealthWatch["atRisk"]>>[number];
