// Updates a running managed home can't be broken by (shared/update-guard.ts). The newest release this service offers
// (DUSK_MANAGED_HOME_RELEASE_FILE, read again when it changes, else the package it was started with; a release file that
// lists cloud ids is offered to those clouds only, the rest keep the package the service started with) is installed only
// when its signature verifies, it is newer than what the home runs, at or above the signed floor and not blocked, and
// only while the home is idle: no turn, routine run, upload or backup, or as part of a wake, before the home serves
// anyone. The home self-tests on the new version (server/update-state.ts); a failed self-test, or the next two runs
// failing in a row, rolls it back to the version before (`omb-home rollback`, never below the floor). The home itself
// tells its owner, in one line. A managed home also waits a while for its person (PERSON_HOLDS): an install restarts
// the home and reloads their window.
import { readFileSync, statSync } from "node:fs";
import { acceptPolicy, compareVersions, forgive, freshUpdateRecord, idleForUpdate, refusal, review, rolledBack, sawRun, selfTested, settle, startTrial, taskFailure, excuseRun, TRIAL_MS, type Release, type UpdatePolicy, type UpdateRecord, type Verdict } from "../../../shared/update-guard.ts";
import type { RunFailure } from "../../../shared/usage-signals.ts";
import { RetryableCloudError } from "../../dashboard/server/clouds/http.ts";
import type { HomeClient, StoredCloud } from "../../dashboard/server/clouds/types.ts";
import type { Audit } from "./audit.ts";
import { COMPUTER_CHECK_MS, type ComputerHealthChecks } from "./computer-health.ts";
import type { MachineImage, MachineProvider } from "./provider.ts";
import { verifyRelease, type ReleaseKey } from "./release-signing.ts";

/** a home package on offer: its signature names its version; an unsigned one (loopback and the e2e harness only) may say it */
export interface HomeRelease { sha256: string; url?: string; file?: string; signature?: string; version?: string; clouds?: readonly string[] }
/** `forgiven`: rollbacks (version@at) already cleared from failed_here as the computer's, never twice */
/** `personHeld`: since when the person on the home has held this install or rollback (`key`), for PERSON_HOLD_MAX_MS */
/** `workHeld`: since when work the home reports as running (a turn, a run) has held this install, for WORK_HOLD_MAX_MS */
/** `taskRead`: counted failed trial runs whose saved cause was already read, so each is read once */
/** `forceAt`: when the operator asked to update now: the next install skips the person and work holds, until it is tried
 *  or FORCE_UPDATE_MAX_MS goes by. `forceRetry`: a version failed here that this forced install may try once more */
export interface HomeUpdateState { guard: UpdateRecord; refused: string | null; stuck: boolean; retryAt: number | null; forgiven?: string[]; personHeld?: { key: string; since: number } | null; workHeld?: { key: string; since: number } | null; forceAt?: number | null; forceRetry?: string | null; taskRead?: string[] }

/** known open risk: a home on these versions exits at every start once phone-relay.json holds a tunnel (its bundled link
 *  agent runs as a command), so it gets no link grant and its saved tunnel is moved aside before it starts */
export const RELAY_EXITS_ON: readonly string[] = ["0.2.26"];
/** the version a managed home runs, as its update record knows it; null before the record exists */
export const homeVersion = (c: StoredCloud): string | null => c.managed?.update?.guard.current?.version ?? null;
export const relayExits = (version: string | null) => version !== null && RELAY_EXITS_ON.includes(version);
/** a link grant goes only to a home whose version is known and loads its phone relay safely */
export const takesLinkGrant = (c: StoredCloud) => { const version = homeVersion(c); return version !== null && !relayExits(version); };

/** how long a new version gets to answer and pass its self-test */
export const SELF_TEST_WAIT_MS = 5 * 60_000;
const INSTALL_RETRY_MS = 60 * 60_000;
/** busy hints (server/cloud-power.ts) that a person is on the home: a wake they wait on, the app in use or focused. An
 *  install there restarted the home 2 minutes after its owner woke it and left their window loading (2026-11-28) */
export const PERSON_HOLDS: readonly string[] = ["just-woke", "recent-activity", "focus"];
/** a release a person alone has held this long installs at the next moment with no work running: a 12-hour hold kept
 *  homes in daily use a release behind for most of a day (2026-12-05) */
export const PERSON_HOLD_MAX_MS = 30 * 60_000;
/** a release held this long by work that never stops installs at the next moment no run is due: a turn stuck as running
 *  on an old version kept one cloud on 0.2.32 for a week while every fix for it waited behind it (2026-12-03). The
 *  home stops counting its own capped holds as work after as long (CLOUD_HOLD_CAP_MS) */
export const WORK_HOLD_MAX_MS = 6 * 3_600_000;
/** a cloud trial whose self-test passed and whose counted runs all went through settles after this, awake or asleep:
 *  homes that sleep through most days kept trials open for a week, and an open trial holds every later release */
export const QUIET_TRIAL_MS = 3 * 3_600_000;
/** a release installed as part of a wake that has not brought the home up this long after is rolled back, and the
 *  wake goes on on the version before */
export const WAKE_START_WAIT_MS = 2 * 60_000;
/** an install restarts the home: never this close to a scheduled run, which the busy list read earlier in the pass
 *  cannot show yet once it starts */
export const DUE_RUN_GUARD_MS = 3 * 60_000;
/** an operator's "update now" that found no moment to install (the computer down, the home not answering) lapses after
 *  this, so it never restarts the home under its person much later */
export const FORCE_UPDATE_MAX_MS = 6 * 3_600_000;
/** Releases rolled back on runs_failed in this window, while docker gates were down on homes set up before 2026-11-19:
 *  their runs failed for want of their computer, not for the release. A cloud whose last rollback is in the window gets
 *  these versions back once, offered again once its computer answers. `to` runs past this fix's deploy: until then the
 *  old reconciler blamed releases the same way. */
export const MISBLAMED = { from: Date.UTC(2026, 10, 21), to: Date.UTC(2026, 11, 15), versions: ["0.2.26", "0.2.27"] } as const;
const MISBLAMED_KEY = "misblamed-2026-11";
const SHA256 = /^[a-f0-9]{64}$/;
const CHECK = /^[a-z0-9:_-]{1,40}=(ok|failed|skipped)$/;

type Detail = Record<string, string | number | boolean | null>;
/** which part of the trial's judgement failed it, for the rollback's audit */
type TrialFailure = "self_test_failed" | "version_elsewhere" | "timeout" | "report_null" | "old_version" | "start_failed";

/** DUSK_MANAGED_HOME_RELEASE_FILE: `{ sha256, signature, url | file, clouds? }`, read again whenever it changes; `clouds`
 * (cloud ids) limits the offer to those clouds, for a canary, and an empty or missing list offers it to every cloud */
export function createReleaseFile(file: string | null | undefined): () => HomeRelease | null {
  let held: { mtime: number; value: HomeRelease | null } | null = null;
  return () => {
    if (!file) return null;
    let mtime: number;
    try { mtime = statSync(file).mtimeMs; } catch { return held?.value ?? null; }
    if (held?.mtime !== mtime) {
      let value: HomeRelease | null = null;
      try {
        const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
        if (typeof raw.sha256 === "string" && SHA256.test(raw.sha256) && (typeof raw.url === "string" || typeof raw.file === "string")) {
          value = { sha256: raw.sha256, ...(typeof raw.url === "string" ? { url: raw.url } : { file: raw.file as string }),
            ...(typeof raw.signature === "string" ? { signature: raw.signature } : {}), ...(typeof raw.version === "string" ? { version: raw.version } : {}),
            ...(Array.isArray(raw.clouds) && raw.clouds.length ? { clouds: raw.clouds.filter((id): id is string => typeof id === "string") } : {}) };
        }
      } catch { value = held?.value ?? null; }
      held = { mtime, value };
    }
    return held.value;
  };
}

/** review() with the cloud's quiet settle: a self-test passed and QUIET_TRIAL_MS without a failed counted run */
export function trialVerdict(guard: UpdateRecord, now: number): Verdict {
  const verdict = review(guard, now), trial = guard.trial;
  if (verdict.action !== "wait" || !trial || trial.selfTest !== "passed") return verdict;
  return now - trial.at >= QUIET_TRIAL_MS && trial.runs.every(run => run.ok) ? { action: "settle" } : verdict;
}

export const offeredTo = (release: HomeRelease, cloudId: string) => !release.clouds?.length || release.clouds.includes(cloudId);

export interface HomeUpdateDeps {
  provider: MachineProvider;
  image: MachineImage;
  home: HomeClient;
  audit: Audit;
  releaseKeys: readonly ReleaseKey[];
  requireSigned: boolean;
  /** what this service offers now, newest first: the release file, then the package it started with */
  releases(): Array<HomeRelease | null>;
  policy(): UpdatePolicy | null;
  /** the bot computers' docker and gate (computer-health.ts): checked before an install, after a restart, and when a
   *  trial's run fails */
  computer?: ComputerHealthChecks;
  now(): number;
  save(cloud: StoredCloud): void;
}

/** what the reconciler knows of the home this pass */
/** `nextDueAt`: the home's next scheduled run, as it last said */
export interface HomeUpdateContext { origin: string; upstream: string; secret: string; busy: readonly string[] | null; nextDueAt?: number | null }

export function createHomeUpdates(deps: HomeUpdateDeps) {
  const log = (c: StoredCloud, action: string, reason: string, detail?: Record<string, string | number | boolean | null>, actor: "reconciler" | "operator" = "reconciler") =>
    deps.audit.record({ cloudId: c.id, action, actor, reason, serverId: c.serverId, ...(detail ? { detail } : {}) });

  function versionOf(pkg: HomeRelease): string | null {
    if (pkg.signature) {
      try { return verifyRelease(pkg.signature, { kind: "home-package", sha256: pkg.sha256 }, deps.releaseKeys).version; } catch { return null; }
    }
    return deps.requireSigned ? null : pkg.version ?? null;
  }
  function known(sha256: string | null): Release | null {
    if (!sha256) return null;
    const pkg = deps.releases().find(p => p?.sha256 === sha256);
    const version = pkg ? versionOf(pkg) : null;
    return version ? { version, sha256 } : null;
  }
  function stateOf(c: StoredCloud): HomeUpdateState {
    const b = c.managed!;
    const u = (b.update ??= { guard: freshUpdateRecord(known(b.installed)), refused: null, stuck: false, retryAt: null });
    // a fresh machine (a recovery, a rebuild) runs whatever its setup installed: that is the version now, with nothing before it
    if (!u.guard.trial && b.installed && u.guard.current?.sha256 !== b.installed) { u.guard.current = known(b.installed); u.guard.previous = null; }
    return u;
  }

  /** the newest release offered to this cloud, unless it is what the home runs, and why it may not install, if it may not */
  function offerFor(c: StoredCloud, guard: UpdateRecord) {
    const pkg = deps.releases().find((p): p is HomeRelease => p !== null && offeredTo(p, c.id));
    if (!pkg || pkg.sha256 === c.managed!.installed) return null;
    const version = versionOf(pkg), offer = version ? { version, sha256: pkg.sha256 } : null;
    return { pkg, version, offer, why: offer ? refusal(guard, offer) : "invalid" as const };
  }

  /** true while the person on the home holds this restart (`key`), up to PERSON_HOLD_MAX_MS from the first hold */
  function personWaits(c: StoredCloud, u: HomeUpdateState, busy: readonly string[], key: string, version: string | null): boolean {
    if (!busy.some(code => PERSON_HOLDS.includes(code))) return false;
    const now = deps.now();
    if (u.personHeld?.key !== key) { u.personHeld = { key, since: now }; log(c, "update_waiting", "in_use", { version }); deps.save(c); }
    return now - u.personHeld.since < PERSON_HOLD_MAX_MS;
  }

  /** true while running work holds this install (`key`), up to WORK_HOLD_MAX_MS from the first hold */
  function workWaits(c: StoredCloud, u: HomeUpdateState, key: string): boolean {
    const now = deps.now();
    if (u.workHeld?.key !== key) { u.workHeld = { key, since: now }; deps.save(c); return true; }
    return now - u.workHeld.since < WORK_HOLD_MAX_MS;
  }

  /** `computerDownAt`: the rollback is for a computer found down right after the install; when the version before does
   *  not bring it back either, the release did not cause it and is offered again once the computer answers */
  async function rollback(c: StoredCloud, x: HomeUpdateContext, u: HomeUpdateState, verdict: Extract<Verdict, { action: "rollback" }>, computerDownAt?: number, why: Detail = {}) {
    const from = u.guard.current?.version ?? null;
    const done = await deps.provider.run(c.serverId!, deps.image.rollbackCommand, 300);
    if (!done.ok || !done.stdout.includes("rolled back")) {
      log(c, "update_rollback_failed", verdict.reason, { from, to: verdict.to.version });
      console.warn(`managed: cloud ${c.id}: the rollback from ${from} to ${verdict.to.version} failed; it is tried again`);
      throw new RetryableCloudError("Cloud update rollback failed.");
    }
    const { failedRuns } = rolledBack(u.guard, verdict.to, verdict.reason, deps.now());
    c.managed!.installed = verdict.to.sha256; u.stuck = false;
    log(c, "update_rolled_back", verdict.reason, { from, to: verdict.to.version, rerunFree: failedRuns.length, ...why });
    console.log(`managed: cloud ${c.id}: the update to ${from} was rolled back to ${verdict.to.version} (${verdict.reason})`);
    deps.save(c);
    if (relayExits(verdict.to.version)) await asideRelay(c);
    const started = await deps.provider.run(c.serverId!, deps.image.startCommand(x.origin, x.upstream), 120);
    if (!started.ok) throw new RetryableCloudError("Cloud home did not start after a rollback.");
    const after = await deps.computer?.check(c, "after_rollback", computerDownAt === undefined ? deps.now() : Math.max(deps.now(), computerDownAt + 1), true);
    if (computerDownAt !== undefined && after?.health === "down" && from && forgive(u.guard, from)) {
      u.refused = null;
      log(c, "update_forgiven", "computer_down", { versions: from });
      deps.save(c);
    }
  }

  /** a runs_failed rollback the computer caused gives its version back once: inside MISBLAMED, or when a check from the
   *  trial's day to just after the rollback found docker or the gate not answering. It installs again only once the
   *  computer answers (the check before an install) */
  function forgiveMisblamed(c: StoredCloud, u: HomeUpdateState) {
    const last = u.guard.last;
    if (last?.kind !== "rolled_back" || last.reason !== "runs_failed" || u.guard.trial) return;
    const inWindow = last.at >= MISBLAMED.from && last.at < MISBLAMED.to && !u.forgiven?.includes(MISBLAMED_KEY);
    const key = inWindow ? MISBLAMED_KEY : `${last.version}@${last.at}`;
    if (u.forgiven?.includes(key)) return;
    const computerDown = (c.managed?.computer?.history ?? []).some(([at, infra]) => infra && at >= last.at - TRIAL_MS && at <= last.at + COMPUTER_CHECK_MS);
    if (!inWindow && !computerDown) return;
    const versions = inWindow ? [...new Set<string>([last.version, ...MISBLAMED.versions])] : [last.version];
    const cleared = versions.filter(v => forgive(u.guard, v));
    u.forgiven = [...(u.forgiven ?? []), key].slice(-20);
    if (cleared.length) { u.refused = null; log(c, "update_forgiven", inWindow ? "computer_down_2026_11" : "computer_down", { versions: cleared.join(":") }); }
    deps.save(c);
  }

  async function asideRelay(c: StoredCloud) {
    const done = await deps.provider.run(c.serverId!, deps.image.phoneRelayAsideCommand, 60);
    if (!done.ok) console.warn(`managed: cloud ${c.id}: its saved phone relay tunnel could not be moved aside before it starts`);
    else if (done.stdout.includes("moved aside")) log(c, "phone_relay_aside", "relay_exits", { version: homeVersion(c) });
  }

  /** the trial's verdict this pass: the home's own report of its self-test and runs; null while its self-test runs */
  async function judge(c: StoredCloud, x: HomeUpdateContext, u: HomeUpdateState): Promise<{ verdict: Verdict; why: Detail } | null> {
    const trial = u.guard.trial!, now = deps.now();
    const report = await deps.home.update?.(x.upstream, x.secret).catch(() => null) ?? null;
    let verdict: Verdict = { action: "wait" }, why: Detail = {};
    if (trial.selfTest === "pending") {
      const reported = report?.version ?? null, timedOut = now - trial.at > SELF_TEST_WAIT_MS;
      // the version before still answering is a start not yet through, not a failed one: the self-test window decides
      const old = reported !== null && reported !== trial.to.version && reported === trial.from?.version;
      const failure: TrialFailure | null = report?.selfTest === "failed" && !old ? "self_test_failed"
        : reported !== null && reported !== trial.to.version && !old ? "version_elsewhere"
        : (old || report?.selfTest !== "passed") && timedOut ? report === null ? "report_null" : old ? "old_version" : "timeout" : null;
      if (failure) {
        why = { why: failure, ...(reported !== null && reported !== trial.to.version ? { reported } : {}), ...(failure === "self_test_failed" ? await checksOf(c) : {}) };
        verdict = selfTested(u.guard, false, now);
      } else if (report?.selfTest === "passed" && !old) verdict = selfTested(u.guard, true, now);
      else return null;
    }
    const fresh = (report?.runs ?? []).filter(run => run.at >= trial.at && !trial.runs.some(r => r.id === run.id) && !trial.excused?.includes(run.id));
    const unexplained = fresh.filter(run => !run.ok && !run.infra && !run.task);
    // failed runs this trial counted before their cause was read: read once each
    const counted = trial.runs.filter(r => !r.ok && !u.taskRead?.includes(r.id)).map(r => r.id);
    const answer = await taskFailuresOf(c, [...counted, ...unexplained.map(run => run.id)]), read = answer ?? [];
    if (counted.length && deps.image.runFailuresCommand && answer !== null) {
      const cleared = counted.filter(id => read.includes(id));
      for (const id of cleared) excuseRun(u.guard, id);
      u.taskRead = [...(u.taskRead ?? []), ...counted].slice(-20);
      if (cleared.length) log(c, "update_runs_excused", "task_failed", { version: trial.to.version, runs: cleared.length });
      deps.save(c);
    }
    const task = new Set([...fresh.filter(run => !run.ok && run.task).map(run => run.id), ...read]);
    const failed = unexplained.filter(run => !task.has(run.id));
    // a failed run is the release's only when the computer answered at the first check after it
    if (failed.length && deps.computer) await deps.computer.check(c, "trial_run_failed", Math.max(...failed.map(run => run.at)));
    let excused = 0, taskExcused = 0;
    for (const run of fresh) {
      if (verdict.action !== "wait") break;
      const isTask = !run.ok && task.has(run.id);
      const infra = !run.ok && !isTask && (run.infra === true || deps.computer?.downAfter(c, run.at) === true);
      if (infra) excused += 1;
      if (isTask) taskExcused += 1;
      verdict = sawRun(u.guard, { id: run.id, ok: run.ok, infra, task: isTask }, now);
    }
    if (excused) log(c, "update_runs_excused", "computer_unreachable", { version: trial.to.version, runs: excused });
    if (taskExcused) log(c, "update_runs_excused", "task_failed", { version: trial.to.version, runs: taskExcused });
    return { verdict: verdict.action === "wait" ? trialVerdict(u.guard, now) : verdict, why };
  }

  /** the failed self-test's checks as the home saved them, read before a rollback starts the version before (which
   *  self-tests again over them); the home's update report does not carry them */
  async function checksOf(c: StoredCloud): Promise<Detail> {
    if (!deps.image.selfTestChecksCommand) return {};
    const done = await deps.provider.run(c.serverId!, deps.image.selfTestChecksCommand, 30).catch(() => null);
    const words = done?.ok ? done.stdout.trim().split(/\s+/) : [];
    const tested = words.find(w => /^version=\d+\.\d+\.\d+$/.test(w))?.slice(8) ?? null;
    const checks = words.filter(w => CHECK.test(w));
    // the audit keeps only [A-Za-z0-9_.:-]: name:result pairs, joined by "."
    return checks.length ? { tested, checks: checks.slice(0, 12).map(w => w.replace("=", ":")).join("."), failedChecks: checks.filter(w => w.endsWith("=failed")).map(w => w.slice(0, -7)).join(".") } : {};
  }

  /** of the failed runs `ids`, the ones that failed for the task itself (taskFailure), read from the home's saved runs;
   *  null when the read fails, so every one still counts */
  async function taskFailuresOf(c: StoredCloud, ids: readonly string[]): Promise<string[] | null> {
    if (!ids.length || !deps.image.runFailuresCommand) return [];
    const done = await deps.provider.run(c.serverId!, deps.image.runFailuresCommand(ids), 30).catch(() => null);
    if (!done?.ok) { console.warn(`managed: cloud ${c.id}: its failed trial runs could not be read; they count against the release`); return null; }
    const wanted = new Set(ids), text = (value: unknown) => typeof value === "string" ? value : undefined;
    return done.stdout.split("\n").flatMap(line => {
      let run: Record<string, unknown>;
      try { run = JSON.parse(line) as Record<string, unknown>; } catch { return []; }
      if (!run || typeof run !== "object" || typeof run.id !== "string" || !wanted.has(run.id) || typeof run.status !== "string") return [];
      const failure = { status: run.status, error: text(run.error), failedFor: text(run.failedFor) as RunFailure["failedFor"], errorCode: text(run.errorCode), stopReason: text(run.stopReason) };
      return taskFailure(failure) ? [run.id] : [];
    });
  }

  function acceptCurrentPolicy(c: StoredCloud, u: HomeUpdateState) {
    const policy = deps.policy();
    if (policy && acceptPolicy(u.guard, policy)) { log(c, "update_policy", "signed", { serial: policy.serial, floor: policy.floor, blocked: policy.blocked.length }); deps.save(c); }
  }

  function settleTrial(c: StoredCloud, u: HomeUpdateState, asleep = false) {
    const to = u.guard.trial!.to.version;
    settle(u.guard, deps.now());
    log(c, "update_settled", "trial_passed", { version: to, ...(asleep ? { asleep } : {}) });
    deps.save(c);
  }

  /** the release to install now and whether the operator forced it; null with none, or with a refusal (audited once) */
  function nextInstall(c: StoredCloud, u: HomeUpdateState): { pkg: HomeRelease; offer: Release; forced: boolean } | null {
    const now = deps.now();
    if (u.forceAt != null && now - u.forceAt >= FORCE_UPDATE_MAX_MS) { u.forceAt = null; u.forceRetry = null; log(c, "update_now_lapsed", "operator", { version: u.guard.current?.version ?? null }, "operator"); deps.save(c); }
    if (u.guard.trial) return null;
    const found = offerFor(c, u.guard);
    if (!found) return null;
    const { pkg, version, offer } = found;
    let { why } = found;
    const forced = u.forceAt != null;
    if (why === "failed_here" && forced && offer && u.forceRetry === offer.version) {
      forgive(u.guard, offer.version); u.refused = null;
      log(c, "update_forgiven", "operator", { versions: offer.version }, "operator");
      why = refusal(u.guard, offer);
    }
    if (why || !offer) {
      const refused = why ?? "invalid";
      if (u.refused !== `${pkg.sha256}:${refused}`) { u.refused = `${pkg.sha256}:${refused}`; log(c, "update_refused", refused, { version }); deps.save(c); }
      return null;
    }
    return { pkg, offer, forced };
  }

  /** no install retry pending, no run due, the computer not down: a home whose computer is down is repaired first, as a
   *  trial there would blame the release for it */
  function mayInstall(c: StoredCloud, u: HomeUpdateState, x: HomeUpdateContext): boolean {
    const now = deps.now();
    if (u.retryAt !== null && u.retryAt > now) return false;
    if (x.nextDueAt != null && Math.abs(x.nextDueAt - now) < DUE_RUN_GUARD_MS) return false;
    return !deps.computer?.downRecently(c);
  }

  /** installs `pkg`, starts its trial and the home on it; true when it used the pass (anything past the computer check) */
  async function install(c: StoredCloud, x: HomeUpdateContext, u: HomeUpdateState, pkg: HomeRelease, offer: Release, reason: "operator" | "work_overdue" | "idle" | "wake"): Promise<boolean> {
    const now = deps.now(), serverId = c.serverId!;
    const before = await deps.computer?.check(c, "before_update", now - 2 * 60_000, true);
    if (before?.health === "down") return false;
    if (pkg.file) await deps.provider.upload(serverId, deps.image.packagePath, readFileSync(pkg.file));
    const floor = pkg.signature ? u.guard.policy.floor : null;
    const done = await deps.provider.run(serverId, deps.image.installCommand(pkg.sha256, pkg.url, pkg.signature, floor), 600);
    if (!done.ok || !done.stdout.includes("installed")) {
      u.retryAt = now + INSTALL_RETRY_MS; u.forceAt = null; u.forceRetry = null;
      log(c, "update_install_failed", done.stdout.includes("older package") ? "older" : done.stdout.includes("below floor") ? "below_floor" : "install", { version: offer.version, ...(reason === "wake" ? { wake: true } : {}) });
      deps.save(c);
      return true;
    }
    const from = u.guard.current?.version ?? null;
    startTrial(u.guard, offer, now); u.retryAt = null; u.refused = null; u.personHeld = null; u.workHeld = null; u.forceAt = null; u.forceRetry = null; c.managed!.installed = pkg.sha256;
    log(c, "update_applied", reason, { from, to: offer.version });
    deps.save(c);
    const started = await deps.provider.run(serverId, deps.image.startCommand(x.origin, x.upstream), 120);
    if (!started.ok) {
      // a first boot slower than the start's minute of health polls (a big home) gets the self-test window like any
      // other: judge() rolls it back if it has not passed by then, rescueWake() sooner during a wake
      if (started.stdout.includes("not answering")) { log(c, "update_start_slow", "not_answering", { version: offer.version }); deps.save(c); return true; }
      const failed = selfTested(u.guard, false, deps.now());
      if (failed.action === "rollback") await rollback(c, x, u, failed, undefined, { why: "start_failed" });
      return true;
    }
    // an omb-home from before 2026-11-19 leaves the gate on the older package's code
    const after = await deps.computer?.check(c, "after_update", Math.max(deps.now(), (before?.at ?? 0) + 1), true);
    // the package carries the gate: a computer that answered before the install and stays down after it, its gate and
    // docker restarted, was taken down by the release. Its trial runs would all be excused as the computer's
    if (after?.health === "down" && (before?.health === "ok" || before?.health === "healed")) {
      log(c, "update_computer_down", "after_update", { version: offer.version, what: after.down });
      const failed = selfTested(u.guard, false, deps.now());
      if (failed.action === "rollback") await rollback(c, x, u, failed, after.at, { why: "computer_down" });
    }
    return true;
  }

  /**
   * One update step for a running home, after its power read. True when the step used this pass (an install, a rollback,
   * a self-test still running): the reconciler stops there, and never sleeps a home in the middle of one.
   */
  async function step(c: StoredCloud, x: HomeUpdateContext): Promise<boolean> {
    if (!c.serverId || !c.managed) return false;
    const u = stateOf(c), now = deps.now();
    acceptCurrentPolicy(c, u);
    forgiveMisblamed(c, u);
    const judged = u.guard.trial ? await judge(c, x, u) : { verdict: trialVerdict(u.guard, now), why: {} };
    if (judged === null) { deps.save(c); return true; }
    const { verdict, why: failure } = judged;
    if (verdict.action === "settle") settleTrial(c, u);
    if (verdict.action === "stuck") {
      if (!u.stuck) { u.stuck = true; log(c, "update_stuck", verdict.reason, { version: u.guard.current?.version ?? null }); console.warn(`managed: ALERT cloud ${c.id}: ${u.guard.current?.version} should be rolled back (${verdict.reason}) but nothing allowed is left to go back to`); deps.save(c); }
      return false;
    }
    if (verdict.action === "rollback") {
      // a failed self-test follows an install at an idle moment; anything later waits for one, so no run is cut short
      if (verdict.reason !== "self_test" && !(x.busy && idleForUpdate(x.busy))) return false;
      if (verdict.reason !== "self_test" && personWaits(c, u, x.busy!, `rollback:${verdict.to.sha256}`, verdict.to.version)) return false;
      u.personHeld = null;
      await rollback(c, x, u, verdict, undefined, failure);
      return true;
    }
    const next = nextInstall(c, u);
    if (!next || !x.busy) return false;
    const { pkg, offer, forced } = next;
    // staged: it waits for an idle moment
    const working = !idleForUpdate(x.busy);
    if (!working && u.workHeld) u.workHeld = null;
    if (working && !forced && workWaits(c, u, `install:${pkg.sha256}`)) return false;
    if (!mayInstall(c, u, x)) return false;
    if (!forced && personWaits(c, u, x.busy, `install:${pkg.sha256}`, offer.version)) return false;
    return install(c, x, u, pkg, offer, forced ? "operator" : working ? "work_overdue" : "idle");
  }

  /** bookkeeping for a home that is not running: a newer policy, and a trial that passed settles. Rollbacks and installs
   *  need the machine and wait for it */
  function tend(c: StoredCloud) {
    const u = c.managed?.update;
    if (!u) return;
    acceptCurrentPolicy(c, u);
    if (u.guard.trial && trialVerdict(u.guard, deps.now()).action === "settle") settleTrial(c, u, true);
  }

  /** part of a wake, before the home serves anyone: the pending release installs and the home starts on it, so a wake
   *  runs the newest release. Nothing runs on a home still waking, so no person or work hold applies; a run due within
   *  DUE_RUN_GUARD_MS leaves it to the next idle moment. A failed install leaves the version it had to start */
  async function wake(c: StoredCloud, x: HomeUpdateContext): Promise<void> {
    if (!c.serverId || !c.managed) return;
    const u = stateOf(c);
    acceptCurrentPolicy(c, u);
    forgiveMisblamed(c, u);
    if (u.guard.trial && trialVerdict(u.guard, deps.now()).action === "settle") settleTrial(c, u);
    const next = nextInstall(c, u);
    if (!next || !mayInstall(c, u, x)) return;
    await install(c, x, u, next.pkg, next.offer, next.forced ? "operator" : "wake");
  }

  /** a release installed by this wake (started at `wakeStartedAt`) whose home has not answered for WAKE_START_WAIT_MS is
   *  rolled back and the version before started. True when it rolled back, so the wake checks the home again */
  async function rescueWake(c: StoredCloud, x: HomeUpdateContext, wakeStartedAt: number): Promise<boolean> {
    const u = c.managed?.update, trial = u?.guard.trial;
    if (!u || !trial || trial.selfTest !== "pending" || trial.at < wakeStartedAt || deps.now() - trial.at < WAKE_START_WAIT_MS) return false;
    const failed = selfTested(u.guard, false, deps.now());
    if (failed.action !== "rollback") return false;
    await rollback(c, x, u, failed, undefined, { why: "wake_start_failed" });
    return true;
  }

  /** the operator ends a version's trial early (a test cloud whose routines don't run): only once its self-test passed,
   *  so a newer release may install at the next idle moment; audited with the operator's reason */
  function endTrial(c: StoredCloud, reason: string): { ended: string } | { refused: "no_trial" | "self_test_pending" } {
    const u = c.managed?.update;
    if (!u?.guard.trial) return { refused: "no_trial" };
    if (u.guard.trial.selfTest !== "passed") return { refused: "self_test_pending" };
    const version = u.guard.trial.to.version;
    settle(u.guard, deps.now());
    log(c, "update_settled", "operator", { version, why: reason }, "operator");
    deps.save(c);
    return { ended: version };
  }
  /** the version "update now" would install on this cloud: the newest offered to it that verifies, is newer than what it
   *  runs and the signed policy allows, including one that failed here (the operator's retry); null with none, or while a
   *  version is on a trial it has not passed yet. reads only, changes nothing */
  function pendingUpdate(c: StoredCloud): string | null {
    if (!c.managed || !c.serverId) return null;
    const guard = structuredClone(c.managed.update?.guard ?? freshUpdateRecord(known(c.managed.installed)));
    if (guard.trial && trialVerdict(guard, deps.now()).action === "settle") settle(guard, deps.now());
    if (guard.trial) return null;
    if (c.managed.installed && guard.current?.sha256 !== c.managed.installed) { guard.current = known(c.managed.installed); guard.previous = null; }
    const policy = deps.policy();
    if (policy) acceptPolicy(guard, policy);
    const found = offerFor(c, guard);
    if (found?.why === "failed_here" && found.offer && forgive(guard, found.offer.version)) return refusal(guard, found.offer) ? null : found.version;
    return found && !found.why ? found.version : null;
  }
  /** the operator's "update now" for a home whose person or stuck work holds its install: the next pass installs the
   *  pending release through the same checks, trial and rollback, skipping only those two holds; a version failed here is
   *  forgiven for that one forced install, so another rollback refuses it again. audited */
  function updateNow(c: StoredCloud, reason: string): { queued: string } | { refused: "no_update" } {
    const version = pendingUpdate(c);
    if (!version) return { refused: "no_update" };
    const u = stateOf(c), retry = u.guard.failed.includes(version);
    u.forceAt = deps.now(); u.retryAt = null; u.forceRetry = retry ? version : null;
    log(c, "update_now", "operator", { version, why: reason, ...(retry ? { retry: "failed_here" } : {}) }, "operator");
    deps.save(c);
    return { queued: version };
  }
  /** the package a new machine's setup installs: the newest release offered to this cloud that verifies and the signed
   *  policy allows, else null for the one the service started with. a home set up on the start package waited for its
   *  update while its person was on it, so new clouds spent their first hours on a release weeks old (2026-11-28) */
  function setupRelease(c: StoredCloud): HomeRelease | null {
    const policy = deps.policy(), record = freshUpdateRecord(null);
    if (policy) acceptPolicy(record, policy);
    let best: { pkg: HomeRelease; version: string } | null = null;
    for (const pkg of deps.releases()) {
      if (!pkg || !offeredTo(pkg, c.id)) continue;
      const version = versionOf(pkg);
      if (!version || refusal(record, { version, sha256: pkg.sha256 })) continue;
      if (!best || compareVersions(version, best.version) > 0) best = { pkg, version };
    }
    return best?.pkg ?? null;
  }
  return { step, tend, wake, rescueWake, endTrial, pendingUpdate, updateNow, asideRelay, setupRelease, state: (c: StoredCloud) => c.managed?.update ?? null };
}
export type HomeUpdates = ReturnType<typeof createHomeUpdates>;
