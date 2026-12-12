// Keeps the Codex CLI the engines run current, because ChatGPT lists a new model to Codex only from a CLI version on
// (gpt-6.3-astra: codex-cli 0.177.1). A new release is installed beside the build in use (codex-versions.ts), checked,
// and switched to between turns; a build that then fails to start is switched back and never tried again.
import type { ModelCatalog } from "./contracts.ts";
import type { ProviderRegistry } from "./harness/registry.ts";
import { onCodexLaunch } from "./codex-launch-watch.ts";
import {
  activateManagedCodex, deactivateManagedCodex, pruneManagedCodex, readCodexVersionsState, stageCodexVersion, writeCodexVersionsState,
  type CodexVersionsState,
} from "./codex-versions.ts";
import { augmentedPath } from "./env-path.ts";
import { execCli } from "./procs.ts";
import { codexVersionBehind, createCodexReleaseAgeReader, type CodexRelease } from "./drivers/codex-release.ts";
import { readCodexAppServerModelCatalog } from "./drivers/codex-catalog.ts";

export { CODEX_PACKAGE } from "./codex-versions.ts";
/** The oldest Codex kept: ChatGPT's newer models (gpt-6.2-sol) need 0.166. Below it a release never waits out the soak. */
export const CODEX_MIN_VERSION = "0.166.0";
/** A release that lists no model the build in use lacks waits this long, so a broken one is usually pulled or fixed first. */
export const CODEX_SOAK_MS = 48 * 60 * 60_000;

export const CODEX_CHECK_MS = 5 * 60_000;
const FIRST_CHECK_MS = 60_000;
const BUSY_RETRY_MS = 60_000;
const MAX_BACKOFF_MS = 60 * 60_000;

export interface CodexUpkeepDeps {
  /** What `codex --version` says for the copy the engines run, null when none starts. */
  installedVersion(): Promise<string | null>;
  /** The newest stable release, null when the lookup fails. */
  latestRelease(): Promise<CodexRelease | null>;
  now(): number;
  turnsRunning(): number;
  /** A dusk cloud ships Codex and needs one; elsewhere nothing is installed for a person who has none. */
  required: boolean;
  state(): CodexVersionsState;
  save(state: CodexVersionsState): void;
  /** Installs this exact version beside the others and answers its launcher. */
  stage(version: string, integrity: string): Promise<string>;
  /** The launcher's own model list once it started, reported its version and answered the app-server handshake; null otherwise. */
  verify(launcher: string, version: string): Promise<ModelCatalog | null>;
  /** The model ids the copy in use lists, null when it does not answer. */
  currentModels(): Promise<string[] | null>;
  activate(version: string): void;
  deactivate(): void;
  prune(keep: ReadonlyArray<string | null>): void;
  /** After a switch: the engines read their CLI and model lists again. */
  updated(): Promise<void>;
  log(line: string): void;
}

export type CodexUpkeepResult =
  | { result: "absent" }
  | { result: "current"; version: string | null }
  | { result: "soaking"; version: string | null; release: string }
  | { result: "busy" }
  | { result: "rejected"; release: string }
  | { result: "updated"; from: string | null; to: string }
  | { result: "failed" };

const bare = (version: string | null) => version?.match(/(\d+\.\d+\.\d+)/)?.[1] ?? null;

function belowMinimum(installed: string | null): boolean {
  return !installed || codexVersionBehind(installed, CODEX_MIN_VERSION);
}

/** Whether a checked release is switched to now: it adds a model, lifts a copy below the minimum, or is out of its soak.
 * A release without a known publish time never counts as soaked. */
export function codexSwitchDue(installed: string | null, staged: { adds: boolean }, release: CodexRelease, now: number): boolean {
  return staged.adds || belowMinimum(installed) || (release.publishedAt !== null && now - release.publishedAt >= CODEX_SOAK_MS);
}

export async function codexUpkeepOnce(deps: CodexUpkeepDeps): Promise<CodexUpkeepResult> {
  const installed = await deps.installedVersion();
  if (!installed && !deps.required) return { result: "absent" };
  const release = await deps.latestRelease();
  if (!release) return { result: "failed" };
  let state = deps.state();
  if (state.bad.includes(release.version) || (installed && !codexVersionBehind(installed, release.version))) {
    if (state.staged) deps.save({ ...state, staged: null });
    return { result: "current", version: installed };
  }
  if (state.staged?.version !== release.version) {
    if (!release.integrity) {
      deps.log(`codex upkeep: the registry gave no integrity for ${release.version}; not installing it`);
      return { result: "failed" };
    }
    // The copy in use is read first: the new build's own read can rewrite Codex's shared model cache.
    const before = installed ? await deps.currentModels() : null;
    let launcher: string;
    try {
      launcher = await deps.stage(release.version, release.integrity);
    } catch (error) {
      deps.log(`codex upkeep: could not install ${release.version} beside ${installed ?? "nothing"}: ${error instanceof Error ? error.message : String(error)}`);
      return { result: "failed" };
    }
    const listed = await deps.verify(launcher, release.version);
    if (!listed) {
      deps.log(`codex upkeep: ${release.version} did not pass its check (start, version, model list); keeping ${installed ?? "nothing"}`);
      state = deps.state();
      deps.save({ ...state, bad: [...state.bad, release.version], staged: null });
      deps.prune([state.current, state.previous]);
      return { result: "rejected", release: release.version };
    }
    const adds = !before || listed.options.some((option) => !before.includes(option.id));
    state = { ...deps.state(), staged: { version: release.version, adds } };
    deps.save(state);
    deps.prune([state.current, state.previous, release.version]);
    if (adds) deps.log(`codex upkeep: ${release.version} lists ${listed.options.filter((option) => !before?.includes(option.id)).map((option) => option.id).join(", ") || "models"} that ${installed ?? "nothing"} does not`);
  }
  const staged = state.staged!;
  if (!codexSwitchDue(installed, staged, release, deps.now())) return { result: "soaking", version: installed, release: release.version };
  if (deps.turnsRunning() > 0) return { result: "busy" };
  const from = state.current;
  deps.save({ ...state, current: release.version, previous: from ?? null, probation: true, staged: null });
  deps.activate(release.version);
  deps.prune([release.version, from]);
  deps.log(`codex upkeep: switched ${installed ?? "nothing"} -> ${release.version}${staged.adds ? " (new models)" : ""}`);
  await deps.updated().catch((error: unknown) => deps.log(`codex upkeep: engines could not be read again: ${error instanceof Error ? error.message : String(error)}`));
  return { result: "updated", from: bare(installed), to: release.version };
}

/** A launch after a switch: a start ends the probation, a failure switches back to the build before and marks this one bad. */
export async function codexLaunchSettled(deps: Pick<CodexUpkeepDeps, "state" | "save" | "activate" | "deactivate" | "updated" | "log">, started: boolean): Promise<"kept" | "rolled-back" | "none"> {
  const state = deps.state();
  if (!state.probation || !state.current) return "none";
  if (started) {
    deps.save({ ...state, probation: false });
    return "kept";
  }
  const failed = state.current;
  deps.save({ ...state, current: state.previous, previous: null, probation: false, bad: [...state.bad, failed], staged: null });
  if (state.previous) deps.activate(state.previous);
  else deps.deactivate();
  deps.log(`codex upkeep: ${failed} failed to start; switched back to ${state.previous ?? "the copy installed before it"}`);
  await deps.updated().catch(() => {});
  return "rolled-back";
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

export function startCodexUpkeep(deps: CodexUpkeepDeps, timing: CodexUpkeepTiming = CODEX_UPKEEP_TIMING, random: () => number = Math.random): { stop(): void; checkSoon(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let running = false;
  let failures = 0;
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
      deps.log(`codex upkeep: check failed: ${error instanceof Error ? error.message : String(error)}`);
      failures += 1;
      next = Math.min(timing.every * 2 ** failures, timing.maxBackoff);
    } finally {
      running = false;
    }
    schedule(next);
  };
  const unwatch = onCodexLaunch((started) => { void codexLaunchSettled(deps, started); });
  schedule(timing.first);
  return {
    stop: () => { stopped = true; unwatch(); if (timer) clearTimeout(timer); },
    checkSoon: () => { if (!running && failures === 0) schedule(0); },
  };
}

/** On by default everywhere; DUSK_CODEX_AUTO_UPDATE=0 turns it off. */
export function codexAutoUpdateEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DUSK_CODEX_AUTO_UPDATE !== "0";
}

/** POSIX looks `codex` up on the spawn's own PATH, so it is the one the engines spawn with: the app's folder first. */
export function readCodexVersion(cli = "codex"): Promise<string | null> {
  return new Promise((resolve) => {
    execCli(cli, ["--version"], { env: { ...process.env, PATH: augmentedPath() }, timeout: 30_000, killSignal: "SIGKILL", maxBuffer: 64 * 1024 }, (error, stdout) => {
      const version = error ? "" : String(stdout).trim().split("\n")[0]!.trim();
      resolve(version || null);
    });
  });
}

const probeEnv = () => ({ ...process.env, PATH: augmentedPath() });
/** The registry is read once per check (about every 5 minutes), never from a cached answer. */
const readRelease = createCodexReleaseAgeReader(fetch, Date.now, 0);

export function codexUpkeepFor(
  registry: Pick<ProviderRegistry, "entries" | "forgetSnapshots" | "readEngine">,
  options: { dataDir: string; required: boolean; turnsRunning: () => number; log: (line: string) => void; modelsChanged?: () => void },
): CodexUpkeepDeps {
  const { dataDir } = options;
  return {
    installedVersion: () => readCodexVersion(),
    latestRelease: readRelease,
    now: Date.now,
    turnsRunning: options.turnsRunning,
    required: options.required,
    state: () => readCodexVersionsState(dataDir),
    save: (state) => writeCodexVersionsState(dataDir, state),
    stage: (version, integrity) => stageCodexVersion(version, integrity, { dataDir }),
    verify: async (launcher, version) => {
      const reported = await readCodexVersion(launcher);
      if (bare(reported) !== version) return null;
      return readCodexAppServerModelCatalog(launcher, probeEnv(), 20_000);
    },
    currentModels: async () => (await readCodexAppServerModelCatalog("codex", probeEnv(), 20_000))?.options.map((option) => option.id) ?? null,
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
