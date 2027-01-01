// the customer health watch: every few minutes, each paying or trial customer's cloud is read against the signals in
// HEALTH_RULES (docs/customer-health.md). a line crossed opens an incident: what is safe and undoable is healed through
// the clouds service's own operator paths, the owner gets one "at risk" email and, when it clears, one "recovered" email,
// never a reminder. every step leaves one `health:` log line whose wording is fixed, so log-doctor groups each signal.
import type { Db } from "mongodb";
import type { UsageCount } from "../analytics/usage.ts";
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
  /** a wedged home still wedged this long after the incident opened is restarted (the home heals itself first), and
   *  only while nothing but the stuck work holds it: no other bot busy, no person on it, no call, computer or upkeep */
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
  /** this many clouds at risk for one signal at once is a fleet problem (a release, an outage): one email for all of them
   *  and no heals for that signal until it is over */
  fleet: { min: 3 },
  /** an open incident with nothing to judge it by for this long closes without an email */
  noDataCloseMs: 3 * DAY,
  /** the daily list, after this hour (utc): the incidents still open that opened in the day before it, none on a day without */
  digestHourUtc: 8,
  /** usage count groups read in one pass; past it the rates are read from what came back and a warning is logged */
  maxGroups: 20_000,
} as const;

export const HEALTH_SIGNALS = ["replies", "routines", "stale_busy", "backups", "wakes", "version", "silent", "disk"] as const;
export type HealthSignal = (typeof HEALTH_SIGNALS)[number];
export const SIGNAL_LABELS: Record<HealthSignal, string> = {
  replies: "replies failing", routines: "routines failing", stale_busy: "bot stuck busy", backups: "backups failing", wakes: "wakes failing",
  version: "version behind", silent: "cloud not reporting", disk: "disk nearly full",
};
export type HealKind = "restart" | "backup" | "wake";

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
  busy?: string[]; stuckAlert?: string | null; wakeStartedAt?: number | null; endedAt?: number | null; backupProblem?: string | null;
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
  /** the newest home release offered to this cloud, else null */
  pendingUpdate: string | null;
}
/** the clouds the watch reads: a live plan (paying, in trial, or with a payment problem) on a cloud that is not ended,
 *  never a test account's (test-accounts.ts), an admin's, App Review's demo cloud or a plan the operator gave (`opsMade`) */
export function healthCustomers(input: {
  clouds: readonly StoredCloud[]; subscriptions: readonly StoredSubscription[]; workspaces: readonly StoredWorkspace[];
  email(accountId: string): string | null; plan(cloud: StoredCloud): string; pendingUpdate(cloud: StoredCloud): string | null;
  reviewEmail: string | null; adminEmails: readonly string[]; opsMade(sub: StoredSubscription): boolean; now: number;
}): HealthCustomer[] {
  const admins = new Set(input.adminEmails.map(email => email.trim().toLowerCase()));
  const subs = new Map(input.subscriptions.map(sub => [sub.id, sub])), workspaces = new Map(input.workspaces.map(row => [row.id, row]));
  return input.clouds.flatMap(cloud => {
    const sub = cloud.subscriptionId ? subs.get(cloud.subscriptionId) : undefined;
    if (!sub || (sub.status !== "active" && sub.status !== "payment_problem") || cloud.review || cloud.ended || cloud.suspended !== null) return [];
    if (["checkout", "destroyed", "destroying"].includes(cloud.status)) return [];
    const email = input.email(cloud.accountId);
    if (isAdminTestAccount(email, input.reviewEmail) || (email && admins.has(email.trim().toLowerCase())) || input.opsMade(sub)) return [];
    return [{ cloud, email, plan: input.plan(cloud), trial: sub.trialEndsAt !== undefined && input.now < sub.trialEndsAt, workspace: cloud.workspaceId ? workspaces.get(cloud.workspaceId) ?? null : null,
      pendingUpdate: cloud.status === "running" ? input.pendingUpdate(cloud) : null }];
  });
}
/** a number of turns or runs that ended the same way */
interface TurnLike { outcome: UsageOutcome; reason?: UsageReason; detail?: string; engine?: string; count?: number }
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
  const n = (row: TurnLike) => row.count ?? 1, sum = (list: TurnLike[]) => list.reduce((total, row) => total + n(row), 0);
  const doneRows = rows.filter(row => row.outcome !== "cancelled" && !(signal === "routines" && row.reason && NOT_A_RUN_FAILURE.has(row.reason)));
  const failedRows = doneRows.filter(row => row.outcome === "failed"), done = sum(doneRows), failed = sum(failedRows);
  const base = { signal, forMs: 0, theirs: false, heal: null } as const;
  if (done < rule.min) return { ...base, breach: null, held: false, value: `${plural(done, signal === "replies" ? "reply" : "routine run", signal === "replies" ? "replies" : "routine runs")} in the last ${window}, too few to judge` };
  const reasons = new Map<string, number>(), details = new Map<string, number>(), engines = new Map<string, number>();
  for (const row of failedRows) {
    const reason = row.reason ?? "unknown";
    reasons.set(reason, (reasons.get(reason) ?? 0) + n(row));
    if (row.detail) details.set(row.detail, (details.get(row.detail) ?? 0) + n(row));
    if (row.engine) engines.set(row.engine, (engines.get(row.engine) ?? 0) + n(row));
  }
  const top = most(reasons), detail = most(details)?.[0], engine = most(engines)?.[0];
  const share = failed / done, theirs = !!top && THEIRS.has(top[0]);
  const what = signal === "replies" ? `${failed} of ${done} replies failed` : `${failed} of ${done} routine runs failed`;
  const why = top ? `, mostly ${reasonLabel(top[0])} (${top[1]}${detail ? `, ${detail}` : ""}${engine && engine !== "other" ? `, on ${engine}` : ""})` : "";
  return { ...base, theirs, breach: share >= rule.failShare, held: share >= rule.clearShare, value: `${what} in the last ${window} (${pct(failed, done)})${why}.` };
}

/** home busy codes a restart may cut: the stuck work itself and its afterglow; anything else (a person on it, a call,
 *  a computer, upkeep, a Team Cloud) means a restart would hurt more than the stuck bot does */
const RESTARTABLE_BUSY: ReadonlySet<string> = new Set(["turn", "run", "recent-work"]);

/** every signal of one cloud, from what is already stored; pure, so the tests drive it with plain records */
export function assess(facts: HealthFacts): HealthReading[] {
  const { customer, now } = facts, cloud = customer.cloud, m = managedOf(cloud);
  // whoever holds the cloud's link key reports as its workspace (a computer its backup was restored on); only a server's report is the cloud's own
  const fromComputer = customer.workspace !== null && customer.workspace.kind !== "vps", workspace = fromComputer ? null : customer.workspace, report = workspace?.report ?? null;
  const running = cloud.status === "running", lastReport = workspace?.lastReportAt ?? null;
  const fresh = lastReport !== null && now - lastReport <= HEALTH_RULES.reportFreshMs;
  const out: HealthReading[] = [
    failureShare("replies", fromComputer ? [] : facts.turns, HEALTH_RULES.replies, "6 hours"),
    failureShare("routines", fromComputer ? [] : facts.runs, HEALTH_RULES.routines, "24 hours"),
  ];

  const stuck = (m?.stuckAlert ?? "").split(",").filter(code => code === "turn" || code === "run");
  // a bot with no activity time can't be judged: it is neither wedged nor proof of health
  const busyBots = running && fresh ? (report?.bots ?? []).filter(bot => bot.busy) : [];
  const wedged = busyBots.filter(bot => bot.lastActiveAt !== null && now - bot.lastActiveAt >= HEALTH_RULES.staleBusyMs);
  const unknown = busyBots.some(bot => bot.lastActiveAt === null);
  const quietFor = wedged.length ? now - Math.max(...wedged.map(bot => bot.lastActiveAt!)) : 0;
  const onlyStuck = wedged.length === busyBots.length && (m?.busy ?? []).every(code => RESTARTABLE_BUSY.has(code));
  out.push({ signal: "stale_busy", forMs: 0, theirs: false, held: false, heal: onlyStuck ? "restart" : null,
    breach: !running ? null : wedged.length || stuck.length ? true : fresh && !unknown ? false : null,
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
    const planEnded = m.endedAt != null;
    const pendingFor = !running && !planEnded && m.wakeStartedAt ? now - m.wakeStartedAt : 0;
    const breaker = !!m.power?.breaker && m.power.breaker.openUntil > now;
    const slow = pendingFor > HEALTH_RULES.wakes.slowMs;
    const asked = cloud.wantPower === "on" && !!cloud.wakeRequestedAt;
    out.push({ signal: "wakes", forMs: 0, theirs: false, held: false, heal: !running && asked && !breaker && slow ? "wake" : null,
      breach: failures >= HEALTH_RULES.wakes.failures || slow || breaker,
      value: [failures ? `${plural(failures, "start")} failed in the last day` : "", slow ? `a wake has been pending ${minutes(pendingFor)}` : "", breaker ? "the start breaker is open" : ""].filter(Boolean).join(", ") + "." });

    // the home's own updater installs at idle; the watch only reports a cloud left behind, never forces an install
    const version = m.update?.guard?.current?.version ?? workspace?.version ?? null, behind = releasesBehind(version, customer.pendingUpdate);
    out.push({ signal: "version", forMs: behind >= HEALTH_RULES.version.releases ? 0 : HEALTH_RULES.version.forMs, theirs: false, held: false, heal: null,
      breach: running ? behind > 0 : null,
      value: behind > 0 ? `runs ${version ?? "an unknown version"} while ${customer.pendingUpdate} is out (${plural(behind, "release")} behind).` : `runs ${version ?? "an unknown version"}, the newest it can take.` });
  }

  const awakeFor = running ? now - cloud.powerSince : 0, silentFor = lastReport === null ? awakeFor : now - lastReport;
  out.push({ signal: "silent", forMs: 0, theirs: false, held: false, heal: null,
    breach: running && !fromComputer && awakeFor >= HEALTH_RULES.silent.awakeMs ? silentFor >= HEALTH_RULES.silent.silentMs : null,
    value: fromComputer ? "a computer reports in its place, so its own last report is unknown." : lastReport === null ? `awake ${minutes(awakeFor)} and it has never reported.` : `awake, last report ${minutes(now - lastReport)} ago.` });

  const disk = report?.machine?.disk ?? null;
  if (disk && disk.totalBytes > 0) {
    const share = disk.usedBytes / disk.totalBytes;
    out.push({ signal: "disk", forMs: 0, theirs: false, heal: null, breach: share >= HEALTH_RULES.disk.share, held: share >= HEALTH_RULES.disk.clearShare,
      value: `disk ${pct(disk.usedBytes, disk.totalBytes)} full (${Math.round(disk.usedBytes / 1e9)} of ${Math.round(disk.totalBytes / 1e9)} gb).` });
  } else if (fromComputer) out.push({ signal: "disk", forMs: 0, theirs: false, heal: null, breach: null, held: false, value: "a computer reports in its place, so its own disk is unknown." });
  return out;
}

export interface HealRecord { kind: HealKind; at: number; ok: boolean | null; note: string }
/** one cloud's one signal, or a fleet row (`cloudId` "fleet"): the rule state (ops/math.ts `step`) plus what an email
 *  and the admin list need */
export interface HealthState extends OpsRuleState {
  cloudId: string; accountId: string; signal: HealthSignal;
  /** when the incident's line was first crossed; with `id`, the key of its emails */
  openedAt: number | null;
  /** the last reading past the clear line, for HEALTH_RULES.clearMs */
  lastBreachAt: number | null;
  /** the last reading with anything to judge by, for HEALTH_RULES.noDataCloseMs */
  lastDataAt?: number | null;
  /** how the owner heard of this incident: its own email, the fleet email, or not at all (version, the daily list only) */
  mailed?: "cloud" | "fleet" | null;
  email: string | null; plan: string; trial: boolean; cloudName: string; theirs: boolean;
  heals: HealRecord[];
  /** a restart in flight: asked to stop, then to start; survives a restart of this service */
  restart: { phase: "stopping" | "starting"; at: number } | null;
}
const FLEET = "fleet";

export interface HealthStore { all(): Promise<HealthState[]>; put(rows: readonly HealthState[]): Promise<void> }
export function memoryHealthStore(): HealthStore {
  const rows = new Map<string, HealthState>();
  return {
    async all() { return [...rows.values()].map(row => structuredClone(row)); },
    async put(list) { for (const row of list) rows.set(row.id, structuredClone(row)); },
  };
}
type HealthDoc = Omit<HealthState, "id"> & { _id: string };
/** health_watch: one document per cloud and signal (and per fleet signal); bounded by the clouds, so nothing expires */
export async function mongoHealthStore(db: Db): Promise<HealthStore> {
  const rows = db.collection<HealthDoc>("health_watch");
  // an index step never holds the service's start
  void rows.createIndexes([{ key: { state: 1 } }, { key: { cloudId: 1 } }]).catch((error: Error & { code?: number }) => console.warn(`health: the health_watch indexes were not made (${error.code ?? error.name})`));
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
  /** asks a pending wake again */
  wake(cloud: StoredCloud): Promise<string>;
  /** a restart of the home: stopped through the operator's pause, started again once it is down */
  stop(cloud: StoredCloud): Promise<void>;
  /** starts the home and gives it back its wanted power "on", whatever a stop left */
  start(cloud: StoredCloud): Promise<void>;
}
export interface HealthAlerts {
  problem(row: HealthMail): Promise<boolean>;
  recovered(row: HealthMail): Promise<boolean>;
  fleet(label: string, key: string, rows: HealthMail[], over: boolean): Promise<boolean>;
  digest(rows: HealthMail[], day: number): Promise<boolean>;
}
export interface HealthWatchOptions {
  store: HealthStore;
  /** every paying or trial customer's live cloud, test accounts already left out */
  customers(): HealthCustomer[];
  /** these workspaces' turns or runs since `since`, counted by how they ended */
  counts(kind: "turn" | "run", workspaceIds: string[], since: number, until: number, limit: number): Promise<UsageCount[]>;
  /** a cloud by id now, for a restart that outlives a pass */
  cloud(id: string): StoredCloud | null;
  /** null: the watch detects and emails, and heals nothing */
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
    signal, openedAt: null, lastBreachAt: null, lastDataAt: null, mailed: null, email: customer.email, plan: customer.plan, trial: customer.trial, cloudName: cloud.name, theirs: false, heals: [], restart: null };
}
function fleetState(signal: HealthSignal, now: number): HealthState {
  return { id: `${FLEET}|${signal}`, state: "ok", since: null, value: null, incidentId: null, lastFiredAt: null, updatedAt: now, cloudId: FLEET, accountId: "", signal, openedAt: null,
    lastBreachAt: null, lastDataAt: null, mailed: null, email: null, plan: "", trial: false, cloudName: "", theirs: false, heals: [], restart: null };
}
const mailOf = (row: HealthState): HealthMail => ({ id: row.id, openedAt: row.openedAt ?? row.since ?? 0, email: row.email, accountId: row.accountId, cloudName: row.cloudName, plan: row.plan,
  trial: row.trial, label: SIGNAL_LABELS[row.signal], value: row.value ?? "", heals: row.heals.filter(heal => heal.at >= (row.openedAt ?? 0)).map(heal => heal.note), theirs: row.theirs });

export function createHealthWatch(options: HealthWatchOptions) {
  const { store, now } = options;
  const log = options.log ?? { warn: (line: string) => console.warn(line), info: (line: string) => console.info(line) };
  /** the one line per step; its words are fixed and its numbers vary, so log-doctor's signature groups by signal and event */
  const line = (event: string, row: Pick<HealthState, "signal" | "cloudId">, text: string) => `health: ${event} ${row.signal} ${row.cloudId === FLEET ? "fleet" : `/clouds/${row.cloudId}`}: ${text}`;
  const code = (error: unknown) => (error as { code?: string }).code ?? (error instanceof Error ? error.name : "error");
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
    if (kind === "restart") {
      // the intent is saved before the stop, so a pass after a crash here still starts the home again
      row.restart = { phase: "stopping", at: time };
      await store.put([row]);
      try {
        await heals.stop(cloud);
        record.ok = true; record.note = "restarting its home (stopped, starts again once it is down)";
        log.info(line("heal", row, record.note));
      } catch (error) {
        record.ok = false; record.note = `restart could not run (${code(error)})`;
        log.warn(line("heal_failed", row, record.note));
        await restore(row, cloud);
      }
      return;
    }
    try {
      record.note = await heals[kind](cloud);
      record.ok = true;
      log.info(line("heal", row, record.note));
    } catch (error) {
      record.ok = false;
      record.note = `${kind} could not run (${code(error)})`;
      log.warn(line("heal_failed", row, record.note));
    }
  }

  /** a restart that stopped short: the home is started again so it never stays down because of the watch */
  async function restore(row: HealthState, cloud: StoredCloud) {
    try { await options.heals!.start(cloud); row.restart = null; log.info(line("heal", row, "the restart was given up; its home was started again")); }
    catch (error) { row.restart = { phase: "starting", at: now() }; log.warn(line("heal_failed", row, `starting its home again after a restart could not run (${code(error)}); it is asked again next pass`)); }
  }

  /** a restart started in an earlier pass: start the home once it is down; past restartWaitMs, start it anyway and stop */
  async function finishRestart(row: HealthState) {
    const restart = row.restart, cloud = options.cloud(row.cloudId);
    if (!restart || !options.heals) return;
    if (!cloud || cloud.ended || cloud.status === "destroyed" || cloud.status === "destroying") { row.restart = null; return; }
    const time = now(), late = time - restart.at > HEALTH_RULES.heal.restartWaitMs;
    if (restart.phase === "starting" && cloud.status === "running" && cloud.wantPower === "on") { row.restart = null; log.info(line("heal", row, "home running again after its restart")); return; }
    if (restart.phase === "stopping" && (cloud.status === "stopped" || cloud.status === "sleeping")) {
      try { await options.heals.start(cloud); row.restart = { phase: "starting", at: time }; log.info(line("heal", row, "home stopped; starting it again")); }
      catch (error) { log.warn(line("heal_failed", row, `the start after a restart could not run (${code(error)}); it is asked again next pass`)); }
      return;
    }
    if (restart.phase === "starting" && cloud.wantPower !== "on") { await restore(row, cloud); return; }
    if (late) {
      log.warn(line("heal_failed", row, `the restart did not finish in ${HEALTH_RULES.heal.restartWaitMs / MINUTE} minutes (status ${cloud.status})`));
      await restore(row, cloud);
    }
  }

  const byWorkspace = (list: UsageCount[]) => {
    const map = new Map<string, TurnLike[]>();
    for (const row of list) { const rows = map.get(row.workspaceId) ?? []; rows.push(row); map.set(row.workspaceId, rows); }
    return map;
  };

  async function pass() {
    const time = now(), customers = options.customers(), limit = HEALTH_RULES.maxGroups;
    const ids = customers.map(c => c.cloud.workspaceId).filter((id): id is string => !!id);
    const [turns, runs, stored] = await Promise.all([
      options.counts("turn", ids, time - HEALTH_RULES.replies.windowMs, time + 1, limit),
      options.counts("run", ids, time - HEALTH_RULES.routines.windowMs, time + 1, limit),
      store.all(),
    ]);
    for (const [kind, list] of [["turns", turns], ["runs", runs]] as const) if (list.length >= limit) log.warn(`health: truncated ${kind}: more than ${limit} usage groups; rates are read from the first ${limit}`);
    const states = new Map(stored.map(row => [row.id, row]));
    const turnsOf = byWorkspace(turns), runsOf = byWorkspace(runs);
    const changed = new Map<string, HealthState>(), save = (row: HealthState) => { states.set(row.id, row); changed.set(row.id, row); };
    const budget = { left: HEALTH_RULES.heal.perPass, restarts: HEALTH_RULES.heal.restartsPerPass };

    for (const row of states.values()) if (row.restart) { await finishRestart(row); save(row); }

    // every reading first, so a signal firing on many clouds at once is seen as one fleet problem before any email or heal
    type Step = { row: HealthState; prev: HealthState; reading: HealthReading; event: "fire" | "recover" | "close" | null; cloud: StoredCloud };
    const steps: Step[] = [], seen = new Set<string>();
    for (const customer of customers) {
      const workspace = customer.cloud.workspaceId ?? "";
      for (const reading of assess({ customer, now: time, turns: turnsOf.get(workspace) ?? [], runs: runsOf.get(workspace) ?? [] })) {
        const id = `${customer.cloud.id}|${reading.signal}`;
        seen.add(id);
        const prev = states.get(id) ?? freshState(customer, reading.signal, time);
        const breachNow = reading.breach === true || (reading.breach !== null && reading.held);
        const lastBreachAt = breachNow ? time : prev.lastBreachAt;
        const lastDataAt = reading.breach !== null ? time : prev.lastDataAt ?? prev.since ?? time;
        const held = reading.held || (lastBreachAt !== null && time - lastBreachAt < HEALTH_RULES.clearMs);
        const { next, event } = step(prev, { breach: reading.breach, value: reading.value, held }, reading.forMs, time);
        const row: HealthState = { ...prev, ...next, lastBreachAt, lastDataAt, email: customer.email, plan: customer.plan, trial: customer.trial, cloudName: customer.cloud.name,
          theirs: event === "fire" || prev.state !== "firing" ? reading.theirs : prev.theirs, heals: prev.heals, restart: prev.restart };
        let kind: Step["event"] = event;
        if (row.state === "firing" && !event && reading.breach === null && time - lastDataAt >= HEALTH_RULES.noDataCloseMs) {
          kind = "close";
          Object.assign(row, { state: "ok", since: null });
        }
        steps.push({ row, prev, reading, event: kind, cloud: customer.cloud });
        if (kind || row.value !== prev.value || row.state !== prev.state || !states.has(id)) save(row);
        else states.set(id, row);
      }
    }

    const firingBy = new Map<HealthSignal, Step[]>();
    for (const one of steps) if (one.row.state === "firing") firingBy.set(one.row.signal, [...(firingBy.get(one.row.signal) ?? []), one]);
    const fleet = new Set([...firingBy].filter(([, list]) => list.length >= HEALTH_RULES.fleet.min).map(([signal]) => signal));

    for (const one of steps) {
      const { row, prev, reading } = one, fleetWide = fleet.has(row.signal);
      if (one.event === "fire") {
        row.openedAt = row.since ?? time;
        row.mailed = fleetWide ? "fleet" : row.signal === "version" ? null : "cloud";
        if (!fleetWide && reading.heal && !reading.theirs) await heal(row, reading.heal, one.cloud, budget);
        log.warn(line("problem", row, `${reading.value}${row.theirs ? " (their own AI account; not healed)" : ""}${fleetWide ? " (part of a fleet problem; not healed)" : ""}`));
        // saved before the email: a failed write sends nothing rather than sending twice
        await store.put([row]);
        if (row.mailed === "cloud") await options.alerts.problem(mailOf(row)).catch(() => log.warn(line("mail_failed", row, "the at-risk email could not be sent")));
      } else if (one.event === "recover" || one.event === "close") {
        const was = prev.mailed, opened = prev.openedAt;
        log.info(line(one.event === "recover" ? "recovered" : "closed", row, one.event === "recover" ? reading.value : "nothing to judge it by for 3 days; closed without an email"));
        row.openedAt = null; row.mailed = null;
        await store.put([row]);
        if (one.event === "recover" && was === "cloud") await options.alerts.recovered(mailOf({ ...prev, ...row, openedAt: opened, value: reading.value }))
          .catch(() => log.warn(line("mail_failed", row, "the recovered email could not be sent")));
      } else if (row.state === "firing" && !fleetWide && reading.heal && !reading.theirs && reading.breach) {
        const before = row.heals;
        await heal(row, reading.heal, one.cloud, budget);
        if (row.heals !== before) save(row);
      }
    }

    // one email per fleet problem: it opens when enough clouds share a signal, and is over when none is left
    for (const signal of HEALTH_SIGNALS) {
      const list = firingBy.get(signal) ?? [], id = `${FLEET}|${signal}`, prev = states.get(id) ?? fleetState(signal, time);
      if (!list.length && prev.state === "ok") continue;
      const { next, event } = step(prev, { breach: list.length >= HEALTH_RULES.fleet.min, value: `${plural(list.length, "cloud")}`, held: list.length > 0 }, 0, time);
      const row: HealthState = { ...prev, ...next };
      if (event === "fire") {
        row.openedAt = row.since ?? time; row.mailed = "fleet";
        log.warn(line("problem", row, `${plural(list.length, "cloud")} at once; one email for all of them, no heals for this signal until it is over`));
        await store.put([row]);
        await options.alerts.fleet(SIGNAL_LABELS[signal], `${id}|${row.openedAt}`, list.map(one => mailOf(one.row)), false).catch(() => log.warn(line("mail_failed", row, "the fleet email could not be sent")));
      } else if (event === "recover") {
        log.info(line("recovered", row, "no cloud has it any more"));
        const opened = prev.openedAt;
        row.openedAt = null; row.mailed = null;
        await store.put([row]);
        await options.alerts.fleet(SIGNAL_LABELS[signal], `${id}|${opened}`, [], true).catch(() => log.warn(line("mail_failed", row, "the fleet recovered email could not be sent")));
      }
      if (event || row.value !== prev.value) save(row);
    }

    // a cloud that stopped being a paying or trial customer's (ended, deleted, a test account) closes without an email
    for (const row of states.values()) {
      if (row.cloudId === FLEET || seen.has(row.id) || row.state === "ok") continue;
      log.info(line("closed", row, "no longer a paying or trial cloud; closed without an email"));
      // a restart in flight still finishes: closing never leaves a home stopped
      save({ ...row, state: "ok", since: null, openedAt: null, mailed: null, updatedAt: time });
    }
    await store.put([...changed.values()]);

    // the daily list holds only what is new since the last one: an incident still open from before is never a reminder
    const today = Math.floor(time / DAY) * DAY, digestAt = today + HEALTH_RULES.digestHourUtc * HOUR;
    if (time >= digestAt) {
      const since = digestAt - DAY;
      const fresh = [...states.values()].filter(row => row.cloudId !== FLEET && row.state === "firing" && (row.openedAt ?? 0) >= since && (row.openedAt ?? 0) < digestAt);
      await options.alerts.digest(fresh.map(mailOf), today).catch(() => log.warn("health: mail_failed digest: the at-risk list could not be sent"));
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
    const rows = (await store.all()).filter(row => row.state === "firing" && row.cloudId !== FLEET);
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
