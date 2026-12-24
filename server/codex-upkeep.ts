// Keeps the Codex CLI the engines run current, because ChatGPT lists a new model to Codex only from a CLI version on
// (gpt-6.3-astra: codex-cli 0.177.1). Only where Codex is set up and signed in. A release is checked (provenance, integrity,
// signatures), installed beside the build in use, probed, and switched to between turns; a build that then crashes or
// keeps failing turns is switched back and never tried again. dusk.bot's catalog can pause updates, cap or block versions.
import type { ProviderRegistry } from "./harness/registry.ts";
import type { CodexUpdatePolicy } from "./model-catalog/dusk-models.ts";
import { onCodexRun, type CodexRun } from "./codex-launch-watch.ts";
import { codexProbeEnv, probeCodexModels, probeCodexVersion, type CodexProbe } from "./codex-probe.ts";
import { checkCodexRelease, CodexReleaseRefused, type CheckedCodexRelease } from "./codex-release-check.ts";
import {
  activateManagedCodex, benchCodexVersion, CODEX_MIN_FREE_BYTES, codexDiskFreeBytes, codexVersionHeld, withCodexLock, deactivateManagedCodex, managedCodexBinDir, pruneManagedCodex, readCodexVersionsState,
  stageCodexVersion, writeCodexVersionsState, type CodexVersionsState,
} from "./codex-versions.ts";
import { findCliCandidates } from "./env-path.ts";
import { onBatteryPower } from "./power-source.ts";
import { codexVersionBehind, createCodexReleaseAgeReader, type CodexRelease } from "./drivers/codex-release.ts";
import { dirname } from "node:path";

export { CODEX_PACKAGE } from "./codex-release-check.ts";
/** The oldest Codex kept: ChatGPT's newer models (gpt-6.2-sol) need 0.166. Below it a release never waits out the soak. */
export const CODEX_MIN_VERSION = "0.166.0";
/** A release that lists no model the build in use lacks, or a new major version, waits this long, so a broken one is
 * usually pulled or fixed first. */
export const CODEX_SOAK_MS = 48 * 60 * 60_000;
/** The youngest a release may be before an early switch: a release pulled within minutes of publishing never lands. */
export const CODEX_EARLY_MIN_AGE_MS = 20 * 60_000;
/** Turns a switched-to build must serve before it is trusted; this many failing in a row switch back. */
export const CODEX_PROBATION_TURNS = 3;

export const CODEX_CHECK_MS = 5 * 60_000;
const FIRST_CHECK_MS = 60_000;
const BUSY_RETRY_MS = 60_000;
const MAX_BACKOFF_MS = 60 * 60_000;
/** A probed build waiting for the turns to end is switched to without probing it again for this long. */
const STAGED_FRESH_MS = 60 * 60_000;

export interface CodexUpkeepDeps {
  /** Codex is set up in dusk bot here (an enabled engine on the default `codex` command) and signed in. */
  inUse(): boolean;
  /** The version of the copy the engines run, null when none answers. */
  installedVersion(): Promise<string | null>;
  /** The newest stable release, null when the lookup fails. */
  latestRelease(): Promise<CodexRelease | null>;
  policy(): CodexUpdatePolicy | null;
  now(): number;
  turnsRunning(): number;
  /** On battery the check (which starts `codex --version`) waits for mains power. */
  onBattery(): boolean;
  /** Runs one check while no other server sharing this data folder runs one; null when another does. */
  exclusive<T>(work: () => Promise<T>): Promise<T | null>;
  /** On a dusk cloud the data disk is the person's quota: only the build in use is kept. */
  keepPrevious: boolean;
  freeBytes(): number | null;
  state(): CodexVersionsState;
  save(state: CodexVersionsState): void;
  /** The registry's provenance and integrity for both packages; CodexReleaseRefused when they do not hold. */
  check(version: string): Promise<CheckedCodexRelease>;
  /** Installs a checked release beside the others (scripts off, signatures verified) and answers its launcher. */
  stage(release: CheckedCodexRelease): Promise<string>;
  probeVersion(launcher: string, version: string): Promise<CodexProbe<string>>;
  probeModels(launcher: string): Promise<CodexProbe<string[]>>;
  /** The model ids the copy in use lists. */
  currentModels(): Promise<CodexProbe<string[]>>;
  /** The command a run was started with resolves to the managed build. */
  managedCli(cli: string): boolean;
  activate(version: string): void;
  deactivate(): void;
  prune(keep: ReadonlyArray<string | null>): void;
  /** After a switch: the engines read their CLI and model lists again. */
  updated(): Promise<void>;
  log(line: string): void;
}

export type CodexUpkeepResult =
  | { result: "absent" }
  | { result: "paused" }
  | { result: "on-battery" }
  | { result: "elsewhere" }
  | { result: "current"; version: string | null }
  | { result: "soaking"; version: string | null; release: string }
  | { result: "no-room" }
  | { result: "busy" }
  | { result: "rejected"; release: string }
  | { result: "updated"; from: string | null; to: string }
  | { result: "rolled-back"; from: string; to: string | null }
  | { result: "failed" };

const major = (version: string) => version.split(".")[0];
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A provenance, integrity or signature refusal: never installed again. */
function refuse(deps: CodexUpkeepDeps, version: string, why: string): CodexUpkeepResult {
  const state = deps.state();
  deps.save({ ...state, bad: [...state.bad.filter((known) => known !== version), version], staged: null, checked: null });
  deps.prune([state.current, state.previous]);
  deps.log(`codex upkeep: ${version} refused: ${why}`);
  return { result: "rejected", release: version };
}

/** A build that crashed or reported another version: benched for a day, refused on its third strike. */
function bench(deps: CodexUpkeepDeps, version: string, why: string): CodexUpkeepResult {
  const state = benchCodexVersion(deps.state(), version, deps.now());
  deps.save({ ...state, staged: null, checked: null });
  deps.prune([state.current, state.previous]);
  deps.log(`codex upkeep: ${version} set aside: ${why}`);
  return { result: "rejected", release: version };
}

/** Back to the build before (when it may still run), else to the person's own copy, which is never gone below. */
async function switchBack(deps: CodexUpkeepDeps, state: CodexVersionsState, why: string, strike: boolean): Promise<CodexUpkeepResult> {
  const from = state.current!;
  const now = deps.now();
  const blocked = new Set(deps.policy()?.blocked ?? []);
  const previous = state.previous;
  const to = previous && previous !== from && !blocked.has(previous) && !codexVersionHeld(state, previous, now) && !codexVersionBehind(previous, CODEX_MIN_VERSION) ? previous : null;
  const after = strike ? benchCodexVersion(state, from, now) : state;
  deps.save({ ...after, current: to, previous: null, probation: null, staged: null, checked: null });
  if (to) deps.activate(to);
  else deps.deactivate();
  deps.prune([to]);
  deps.log(`codex upkeep: switched ${from} back to ${to ?? "the copy installed before it"}: ${why}`);
  await deps.updated().catch(() => {});
  return { result: "rolled-back", from, to };
}

const newer = (a: string, b: string) => codexVersionBehind(b, a);
const highest = (...versions: Array<string | null | undefined>) => versions.reduce<string>((top, version) => (version && newer(version, top) ? version : top), CODEX_MIN_VERSION);

export async function codexUpkeepOnce(deps: CodexUpkeepDeps): Promise<CodexUpkeepResult> {
  return (await deps.exclusive(() => upkeepOnce(deps))) ?? { result: "elsewhere" };
}

async function upkeepOnce(deps: CodexUpkeepDeps): Promise<CodexUpkeepResult> {
  const policy = deps.policy();
  const blocked = new Set(policy?.blocked ?? []);
  let state = deps.state();
  // dusk.bot blocking the build in use takes it off at once, whatever else holds: the one downgrade there is.
  if (state.current && blocked.has(state.current)) {
    if (deps.turnsRunning() > 0) return { result: "busy" };
    return switchBack(deps, state, "dusk.bot blocked it", false);
  }
  if (!deps.inUse()) return { result: "absent" };
  if (policy && !policy.auto) return { result: "paused" };
  if (deps.onBattery()) return { result: "on-battery" };
  const installed = await deps.installedVersion();
  const latest = await deps.latestRelease();
  if (!latest) return { result: "failed" };
  let target = latest.version;
  let ownerChosen = false;
  if (policy?.max && codexVersionBehind(policy.max, target)) {
    target = policy.max;
    ownerChosen = true;
  }
  const now = deps.now();
  // Never below the supported floor, dusk.bot's min, or the copy the person had; never older than what runs now.
  const floor = highest(policy?.min, state.baseline);
  if (codexVersionBehind(target, floor) || (installed && !codexVersionBehind(installed, target))) {
    if (state.checked || state.staged) deps.save({ ...state, checked: null, staged: null });
    return { result: "current", version: installed };
  }
  if (blocked.has(target) || codexVersionHeld(state, target, now)) return { result: "current", version: installed };
  const urgent = !installed || codexVersionBehind(installed, highest(policy?.min)) || blocked.has(installed) || codexVersionHeld(state, installed, now);
  const age = target === latest.version && latest.publishedAt !== null ? now - latest.publishedAt : null;
  const soaked = ownerChosen || (age !== null && age >= CODEX_SOAK_MS);
  const early = !urgent && !soaked && installed !== null && major(installed) === major(target) && age !== null && age >= CODEX_EARLY_MIN_AGE_MS;
  if (!urgent && !soaked && (!early || state.checked?.version === target)) return { result: "soaking", version: installed, release: target };
  const free = deps.freeBytes();
  if (free !== null && free < CODEX_MIN_FREE_BYTES) return { result: "no-room" };

  // An early switch needs the copy in use's own list, read before anything new is installed (and before the new build's
  // read rewrites Codex's shared model cache). Without it nothing is installed, and the next try backs off.
  const before = early ? await deps.currentModels() : null;
  if (before && before.kind !== "ok") {
    deps.log(`codex upkeep: could not read ${installed}'s models (${before.why}); not installing ${target} early`);
    return { result: "failed" };
  }
  let release: CheckedCodexRelease;
  let launcher: string;
  try {
    release = await deps.check(target);
    launcher = await deps.stage(release);
  } catch (error) {
    if (error instanceof CodexReleaseRefused) return refuse(deps, target, error.message);
    deps.log(`codex upkeep: could not install ${target} beside ${installed ?? "nothing"}: ${message(error)}`);
    return { result: "failed" };
  }
  const ready = state.staged?.version === target && now - state.staged.at < STAGED_FRESH_MS;
  if (!ready) {
    const version = await deps.probeVersion(launcher, target);
    if (version.kind === "broken") return bench(deps, target, version.why);
    if (version.kind === "inconclusive") {
      deps.prune([state.current, state.previous]);
      deps.log(`codex upkeep: could not check ${target} yet: ${version.why}`);
      return { result: "failed" };
    }
    const after = await deps.probeModels(launcher);
    if (after.kind === "broken") return bench(deps, target, after.why);
    if (after.kind === "inconclusive") {
      deps.prune([state.current, state.previous]);
      deps.log(`codex upkeep: could not check ${target}'s models yet: ${after.why}`);
      return { result: "failed" };
    }
    if (before?.kind === "ok") {
      const added = after.value.filter((id) => !before.value.includes(id));
      if (!added.length) {
        deps.save({ ...deps.state(), checked: { version: target }, staged: null });
        deps.prune([state.current, state.previous]);
        return { result: "soaking", version: installed, release: target };
      }
      deps.log(`codex upkeep: ${target} lists ${added.join(", ")} that ${installed} does not`);
    }
    state = { ...deps.state(), staged: { version: target, at: now } };
    deps.save(state);
  }
  if (deps.turnsRunning() > 0) return { result: "busy" };
  state = deps.state();
  const previous = deps.keepPrevious ? state.current : null;
  const baseline = state.baseline ?? (state.current === null ? installed : null);
  deps.save({ ...state, current: target, previous, baseline, probation: { version: target, okTurns: 0, failedTurns: 0 }, staged: null, checked: null });
  deps.activate(target);
  deps.prune([target, previous]);
  deps.log(`codex upkeep: switched ${installed ?? "nothing"} -> ${target}`);
  await deps.updated().catch((error: unknown) => deps.log(`codex upkeep: engines could not be read again: ${message(error)}`));
  return { result: "updated", from: installed, to: target };
}

/**
 * A run the driver reported, while a switched-to build is on probation. Only runs of the managed build at that version
 * count (not an engine set to another command, nor a process started before the switch). A launch that fails or a crash
 * switches back at once; CODEX_PROBATION_TURNS failing turns in a row switch back unless the build before had failing
 * turns too; that many good turns end the probation.
 */
export async function codexRunSeen(
  deps: Pick<CodexUpkeepDeps, "state" | "save" | "activate" | "deactivate" | "prune" | "updated" | "log" | "policy" | "managedCli" | "now">,
  run: CodexRun,
  earlierFailing = false,
): Promise<"none" | "counted" | "trusted" | "rolled-back"> {
  const state = deps.state();
  const probation = state.probation;
  if (!probation || state.current !== probation.version || !deps.managedCli(run.cli)) return "none";
  const unknownLaunch = run.kind === "launch" && !run.started && run.version === null;
  if (run.version !== probation.version && !unknownLaunch) return "none";
  if (run.kind === "launch") {
    if (run.started) return "none";
    await switchBack(deps as CodexUpkeepDeps, state, "its app-server did not start", true);
    return "rolled-back";
  }
  if (run.outcome === "crashed") {
    await switchBack(deps as CodexUpkeepDeps, state, "its app-server crashed during a turn", true);
    return "rolled-back";
  }
  if (run.outcome === "failed") {
    const failedTurns = probation.failedTurns + 1;
    if (failedTurns >= CODEX_PROBATION_TURNS && !earlierFailing) {
      await switchBack(deps as CodexUpkeepDeps, state, `${failedTurns} turns in a row failed`, true);
      return "rolled-back";
    }
    deps.save({ ...state, probation: { ...probation, failedTurns } });
    return "counted";
  }
  const okTurns = probation.okTurns + 1;
  if (okTurns >= CODEX_PROBATION_TURNS) {
    deps.save({ ...state, probation: null });
    return "trusted";
  }
  deps.save({ ...state, probation: { ...probation, okTurns, failedTurns: 0 } });
  return "counted";
}

export interface CodexUpkeepTiming {
  first: number;
  every: number;
  busy: number;
  maxBackoff: number;
  /** 0..1, a share of each wait added or taken at random so servers that started together do not check together. */
  jitter: number;
}

export const CODEX_UPKEEP_TIMING: CodexUpkeepTiming = { first: FIRST_CHECK_MS, every: CODEX_CHECK_MS, busy: BUSY_RETRY_MS, maxBackoff: MAX_BACKOFF_MS, jitter: 0.2 };

export function startCodexUpkeep(deps: CodexUpkeepDeps, timing: CodexUpkeepTiming = CODEX_UPKEEP_TIMING, random: () => number = Math.random): { stop(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let running = false;
  let failures = 0;
  // The last turns of builds not on probation: if they failed as well, a failing new build is not the one to blame.
  const earlier: boolean[] = [];
  const spread = (ms: number) => Math.max(0, Math.round(ms * (1 + timing.jitter * (random() * 2 - 1))));
  const schedule = (ms: number) => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void tick(), spread(ms));
    timer.unref?.();
  };
  const tick = async () => {
    if (running) return;
    running = true;
    let next = timing.every;
    try {
      const outcome = await codexUpkeepOnce(deps);
      if (outcome.result === "busy") next = timing.busy;
      if (outcome.result === "failed") {
        failures += 1;
        next = Math.min(timing.every * 2 ** failures, timing.maxBackoff);
      } else failures = 0;
    } catch (error) {
      deps.log(`codex upkeep: check failed: ${message(error)}`);
      failures += 1;
      next = Math.min(timing.every * 2 ** failures, timing.maxBackoff);
    } finally {
      running = false;
    }
    schedule(next);
  };
  const unwatch = onCodexRun((run) => {
    const probation = deps.state().probation;
    if (run.kind === "turn" && run.version !== probation?.version) {
      earlier.push(run.outcome !== "ok");
      if (earlier.length > 10) earlier.shift();
    }
    void codexRunSeen(deps, run, earlier.some(Boolean)).catch((error: unknown) => deps.log(`codex upkeep: ${message(error)}`));
  });
  schedule(timing.first);
  return { stop: () => { stopped = true; unwatch(); if (timer) clearTimeout(timer); } };
}

/** On by default everywhere; DUSK_CODEX_AUTO_UPDATE=0 turns it off on this server, `"codex": { "auto": false }` in
 * dusk.bot's catalog everywhere. */
export function codexAutoUpdateEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DUSK_CODEX_AUTO_UPDATE !== "0";
}

/** The registry is read once per check (about every 5 minutes), never from a cached answer. */
const readRelease = createCodexReleaseAgeReader(fetch, Date.now, 0);

export function codexUpkeepFor(
  registry: Pick<ProviderRegistry, "entries" | "forgetSnapshots" | "readEngine" | "instances" | "cliTarget" | "knownSnapshot" | "codexPolicy">,
  options: { dataDir: string; cloud: boolean; turnsRunning: () => number; log: (line: string) => void; modelsChanged?: () => void },
): CodexUpkeepDeps {
  const { dataDir } = options;
  const env = () => codexProbeEnv();
  return {
    inUse: () => registry.instances().some((instance) => instance.driverKind === "codex" && instance.enabled !== false
      && registry.cliTarget(instance.instanceId)?.cli === "codex" && registry.knownSnapshot(instance.instanceId)?.authenticated === true),
    installedVersion: async () => {
      const probe = await probeCodexVersion("codex", null, env());
      return probe.kind === "ok" ? probe.value : null;
    },
    latestRelease: readRelease,
    policy: () => registry.codexPolicy(),
    onBattery: () => onBatteryPower(),
    exclusive: (work) => withCodexLock(dataDir, work),
    now: Date.now,
    turnsRunning: options.turnsRunning,
    keepPrevious: !options.cloud,
    freeBytes: () => codexDiskFreeBytes(dataDir),
    state: () => readCodexVersionsState(dataDir),
    save: (state) => writeCodexVersionsState(dataDir, state),
    check: (version) => checkCodexRelease(version),
    stage: (release) => stageCodexVersion(release, { dataDir }),
    probeVersion: (launcher, version) => probeCodexVersion(launcher, version, env()),
    probeModels: (launcher) => probeCodexModels(launcher, env()),
    currentModels: () => probeCodexModels("codex", env()),
    managedCli: (cli) => cli === "codex" && dirname(findCliCandidates("codex")[0] ?? "") === managedCodexBinDir(dataDir),
    activate: (version) => activateManagedCodex(dataDir, version),
    deactivate: () => deactivateManagedCodex(dataDir),
    prune: (keep) => pruneManagedCodex(dataDir, keep),
    updated: async () => {
      registry.forgetSnapshots();
      const codex = registry.entries().filter((entry) => entry.live?.driverKind === "codex");
      await Promise.all(codex.map((entry) => registry.readEngine(entry.instanceId, true)));
      options.modelsChanged?.();
    },
    log: options.log,
  };
}
