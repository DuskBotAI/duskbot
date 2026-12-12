// Codex builds the app keeps side by side, so a new release is installed and checked next to the one in use and the
// switch is one rename, with the previous build still on disk to switch back to.
//
// tools/codex/
//   <version>/      an npm folder holding @openai/codex@<version> and this platform's build
//   bin/codex       what runs: a link to the version in use (codex.cmd on Windows), first on PATH
//   state.json      which version bin/ holds, the one before it, releases that failed, the one waiting its turn
// A CLI the person installed themselves is never touched; while bin/ holds nothing, theirs runs.
//
// Security invariant: nothing of a release runs before npm installed it with scripts off, from the public registry only
// (no user or project npmrc), the lockfile records the registry's integrity for both the launcher and the platform build,
// and `npm audit signatures` verified the registry signatures and provenance attestations of both.
import { randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, statfsSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";

import { writeFileAtomic } from "./atomic.ts";
import { CODEX_PACKAGE, CodexReleaseRefused, NPM_REGISTRY, type CheckedCodexRelease } from "./codex-release-check.ts";
import { codexVersionsRoot } from "./engine-roots.ts";
import { runNpm } from "./engine-install.ts";
import { augmentedPath, registerPathDir, resetPathCache } from "./env-path.ts";

const VERSION = /^\d+\.\d+\.\d+$/;
const INSTALL_TIMEOUT_MS = 15 * 60_000;
const AUDIT_TIMEOUT_MS = 2 * 60_000;
const STAGING = ".staging-";
const NPM_CACHE = ".npm-cache";
const STALE_STAGING_MS = 24 * 60 * 60_000;
/** Below this much free space on the data disk no new build is installed (one build unpacks to about 420 MB). */
export const CODEX_MIN_FREE_BYTES = 2 * 1024 ** 3;

export interface CodexProbation {
  version: string;
  okTurns: number;
  failedTurns: number;
}

export interface CodexBench {
  version: string;
  until: number;
  strikes: number;
}

/** A release that failed this many times is refused for good. */
export const CODEX_MAX_STRIKES = 3;
const BENCH_MS = 24 * 60 * 60_000;

export interface CodexVersionsState {
  /** The managed build bin/ points at; null while the person's own copy runs. */
  current: string | null;
  /** What ran before `current` (null: the person's own copy), kept on disk to switch back to. */
  previous: string | null;
  /** From a switch until the new build has served a few turns: a crash or repeated failures meanwhile switch back. */
  probation: CodexProbation | null;
  /** Releases refused for good: their provenance, integrity or signatures did not hold, or they failed three times. */
  bad: string[];
  /** Releases that crashed or failed their first turns: tried again once `until` passes, at most CODEX_MAX_STRIKES times. */
  benched: CodexBench[];
  /** The version of the person's own copy when dusk bot first switched away from it: never gone below. */
  baseline: string | null;
  /** A release checked early that lists no model the copy in use lacks: it waits out the soak, and is not asked again. */
  checked: { version: string } | null;
  /** Installed, verified and probed, waiting for no turn to be running. */
  staged: { version: string; at: number } | null;
}

const empty = (): CodexVersionsState => ({ current: null, previous: null, probation: null, bad: [], benched: [], baseline: null, checked: null, staged: null });

/** Refused for good, or benched and not yet due a retry. */
export function codexVersionHeld(state: CodexVersionsState, version: string, now: number): boolean {
  return state.bad.includes(version) || state.benched.some((bench) => bench.version === version && bench.until > now);
}

/** A crash or failing turns: benched for a day, or refused for good on the last strike. */
export function benchCodexVersion(state: CodexVersionsState, version: string, now: number): CodexVersionsState {
  const strikes = (state.benched.find((bench) => bench.version === version)?.strikes ?? 0) + 1;
  const benched = state.benched.filter((bench) => bench.version !== version);
  return strikes >= CODEX_MAX_STRIKES
    ? { ...state, benched, bad: [...state.bad.filter((known) => known !== version), version] }
    : { ...state, benched: [...benched, { version, until: now + BENCH_MS, strikes }] };
}

const program = (platform: NodeJS.Platform) => (platform === "win32" ? "codex.cmd" : "codex");

export function managedCodexBinDir(dataDir: string): string {
  return join(codexVersionsRoot(dataDir), "bin");
}

/** The npm launcher of one installed version. */
export function managedCodexProgram(dataDir: string, version: string, platform: NodeJS.Platform = process.platform): string {
  return join(codexVersionsRoot(dataDir), version, "node_modules", ".bin", program(platform));
}

function statePath(dataDir: string): string {
  return join(codexVersionsRoot(dataDir), "state.json");
}

const versionOrNull = (value: unknown): string | null => (typeof value === "string" && VERSION.test(value) ? value : null);
const count = (value: unknown) => (Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : 0);

export function readCodexVersionsState(dataDir: string): CodexVersionsState {
  try {
    const raw = JSON.parse(readFileSync(statePath(dataDir), "utf8")) as Record<string, unknown>;
    const probation = raw.probation as { version?: unknown; okTurns?: unknown; failedTurns?: unknown } | null | undefined;
    const checked = versionOrNull((raw.checked as { version?: unknown } | null | undefined)?.version);
    const staged = raw.staged as { version?: unknown; at?: unknown } | null | undefined;
    const stagedVersion = versionOrNull(staged?.version);
    return {
      current: versionOrNull(raw.current),
      previous: versionOrNull(raw.previous),
      probation: versionOrNull(probation?.version) ? { version: probation!.version as string, okTurns: count(probation!.okTurns), failedTurns: count(probation!.failedTurns) } : null,
      bad: Array.isArray(raw.bad) ? raw.bad.flatMap((value) => versionOrNull(value) ?? []).slice(-50) : [],
      benched: Array.isArray(raw.benched) ? (raw.benched as Array<{ version?: unknown; until?: unknown; strikes?: unknown }>).flatMap((bench) => {
        const version = versionOrNull(bench?.version);
        return version && typeof bench.until === "number" ? [{ version, until: bench.until, strikes: count(bench.strikes) }] : [];
      }).slice(-50) : [],
      baseline: versionOrNull(raw.baseline),
      checked: checked ? { version: checked } : null,
      staged: stagedVersion && typeof staged?.at === "number" ? { version: stagedVersion, at: staged.at } : null,
    };
  } catch {
    return empty();
  }
}

export function writeCodexVersionsState(dataDir: string, state: CodexVersionsState): void {
  mkdirSync(codexVersionsRoot(dataDir), { recursive: true });
  writeFileAtomic(statePath(dataDir), JSON.stringify(state), { durable: false });
}

/** Free bytes on the disk the builds go to, null when unknown. */
export function codexDiskFreeBytes(dataDir: string): number | null {
  try {
    const root = codexVersionsRoot(dataDir);
    const stat = statfsSync(existsSync(root) ? root : dataDir);
    return stat.bavail * stat.bsize;
  } catch {
    return null;
  }
}

/** What npm recorded in this folder's lockfile for one installed package, keyed by its folder under node_modules. */
function locked(dir: string, folder: string): { version: string; integrity: string } | null {
  try {
    const lock = JSON.parse(readFileSync(join(dir, "package-lock.json"), "utf8")) as { packages?: Record<string, { version?: unknown; integrity?: unknown }> };
    const entry = lock.packages?.[`node_modules/${folder}`];
    return typeof entry?.version === "string" && typeof entry.integrity === "string" ? { version: entry.version, integrity: entry.integrity } : null;
  } catch {
    return null;
  }
}

function matchesRelease(dir: string, release: CheckedCodexRelease): string | null {
  const launcher = locked(dir, CODEX_PACKAGE);
  if (!launcher || launcher.version !== release.version) return `npm did not install ${CODEX_PACKAGE}@${release.version}`;
  if (launcher.integrity !== release.launcher.integrity) return `${CODEX_PACKAGE}@${release.version} does not match the registry's integrity`;
  const build = locked(dir, `${CODEX_PACKAGE}-${release.platform}`);
  if (!build || build.version !== release.build.version) return `npm did not install ${CODEX_PACKAGE}@${release.build.version}`;
  if (build.integrity !== release.build.integrity) return `${CODEX_PACKAGE}@${release.build.version} does not match the registry's integrity`;
  return null;
}

export type NpmRunner = (args: string[], env: NodeJS.ProcessEnv, cwd: string, timeoutMs: number) => Promise<{ code: number | null; output: string }>;

const NPM_ENV_KEEP = /^(PATH|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|SystemRoot|COMSPEC|PATHEXT|TMPDIR|TEMP|TMP|LANG|LC_ALL|HTTPS?_PROXY|https?_proxy|NO_PROXY|no_proxy|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS)$/;

/** npm with only what it needs from this process: no `npm_config_*`, no keys, the public registry, and an empty
 * user and global npmrc so neither a person's nor a project's config can point it elsewhere or turn scripts on. */
function npmCall(staging: string, env: NodeJS.ProcessEnv): { env: NodeJS.ProcessEnv; config: string[] } {
  // two files: npm 11 refuses one file loaded as both ("double-loading config")
  const user = join(staging, ".npmrc-user");
  const global = join(staging, ".npmrc-global");
  writeFileSync(user, "");
  writeFileSync(global, "");
  const kept = Object.fromEntries(Object.entries(env).filter(([name, value]) => NPM_ENV_KEEP.test(name) && value !== undefined));
  return {
    env: { ...kept, PATH: augmentedPath(), NO_COLOR: "1", npm_config_update_notifier: "false" },
    // its own cache, deleted with the staging folder: the shared ~/.npm would keep ~170 MB per release
    config: [`--registry=${NPM_REGISTRY}`, `--userconfig=${user}`, `--globalconfig=${global}`, `--cache=${join(staging, NPM_CACHE)}`, "--ignore-scripts", "--no-fund", "--loglevel=error"],
  };
}

const npmSaid = (output: string) => {
  const lines = output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return (lines.find((line) => /^npm error (?!A complete log)/.test(line)) ?? lines[0])?.slice(0, 200);
};

function stagingName(): string {
  return `${STAGING}${hostname().replace(/[^\w-]/g, "_").slice(0, 40)}-${process.pid}-${randomUUID().slice(0, 8)}`;
}

/**
 * Installs one checked release into its own folder beside the others, or finds it already there, and answers its launcher.
 * Throws CodexReleaseRefused when what npm installed is not what the registry vouched for, any other error when the
 * install could not finish (offline, npm missing): those are tried again later.
 */
export async function stageCodexVersion(
  release: CheckedCodexRelease,
  options: { dataDir: string; npm?: NpmRunner; platform?: NodeJS.Platform; env?: NodeJS.ProcessEnv },
): Promise<string> {
  const { version } = release;
  if (!VERSION.test(version)) throw new CodexReleaseRefused(`not a release version: ${version}`);
  const root = codexVersionsRoot(options.dataDir);
  const target = join(root, version);
  const launcher = managedCodexProgram(options.dataDir, version, options.platform);
  if (existsSync(target)) {
    if (matchesRelease(target, release) === null && existsSync(launcher)) return launcher;
    rmSync(target, { recursive: true, force: true });
  }
  const staging = join(root, stagingName());
  mkdirSync(staging, { recursive: true });
  const npm = options.npm ?? runNpm;
  try {
    writeFileSync(join(staging, "package.json"), JSON.stringify({ private: true }));
    const call = npmCall(staging, options.env ?? process.env);
    // Codex ships its native build as a platform optional dependency, which a user-level `omit=optional` must not drop.
    const installed = await npm(["install", "--prefix", staging, ...call.config, "--include=optional", "--save-exact", `${CODEX_PACKAGE}@${version}`], call.env, staging, INSTALL_TIMEOUT_MS);
    if (installed.code !== 0) throw new Error(`npm could not install ${CODEX_PACKAGE}@${version} (exit ${installed.code}${npmSaid(installed.output) ? `: ${npmSaid(installed.output)}` : ""})`);
    const mismatch = matchesRelease(staging, release);
    if (mismatch) throw new CodexReleaseRefused(mismatch);
    const audit = await npm(["audit", "signatures", "--prefix", staging, ...call.config], call.env, staging, AUDIT_TIMEOUT_MS);
    const attested = Number(/(\d+) packages? ha(?:s|ve) verified attestations?/.exec(audit.output)?.[1] ?? 0);
    const signed = Number(/(\d+) packages? ha(?:s|ve) verified registry signatures?/.exec(audit.output)?.[1] ?? 0);
    if (audit.code !== 0 || /\binvalid\b|\bmissing\b/i.test(audit.output) || attested < 2 || signed < 2) {
      if (audit.code === 0 || /invalid|missing|attestation|signature/i.test(audit.output)) {
        throw new CodexReleaseRefused(`npm could not verify the signatures and provenance of ${CODEX_PACKAGE}@${version} (${attested} attested, ${signed} signed)`);
      }
      throw new Error(`npm audit signatures did not finish (exit ${audit.code})`);
    }
    if (!existsSync(join(staging, "node_modules", ".bin", program(options.platform ?? process.platform)))) throw new CodexReleaseRefused(`${CODEX_PACKAGE}@${version} installed without a codex command`);
    for (const scratch of [NPM_CACHE, ".npmrc-user", ".npmrc-global"]) rmSync(join(staging, scratch), { recursive: true, force: true });
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
    renameSync(staging, target);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  return launcher;
}

/** Points bin/ at one installed version with a single rename, then puts bin/ first on PATH. */
export function activateManagedCodex(dataDir: string, version: string, platform: NodeJS.Platform = process.platform): void {
  if (!VERSION.test(version)) throw new Error(`not a release version: ${version}`);
  const bin = managedCodexBinDir(dataDir);
  mkdirSync(bin, { recursive: true });
  const link = join(bin, program(platform));
  const temp = `${link}.${randomUUID().slice(0, 8)}.tmp`;
  if (platform === "win32") {
    writeFileSync(temp, `@"%~dp0..\\${version}\\node_modules\\.bin\\codex.cmd" %*\r\n`);
  } else {
    symlinkSync(join("..", version, "node_modules", ".bin", "codex"), temp);
  }
  renameSync(temp, link);
  registerPathDir(bin);
  resetPathCache();
}

/** Empties bin/, so the person's own copy (or none) runs again. */
export function deactivateManagedCodex(dataDir: string, platform: NodeJS.Platform = process.platform): void {
  const link = join(managedCodexBinDir(dataDir), program(platform));
  try {
    if (lstatSync(link)) unlinkSync(link);
  } catch {}
  resetPathCache();
}

/** At start: bin/ goes first on PATH when it holds a version, ahead of the app's npm folder and the person's own copies. */
export function registerManagedCodexBin(dataDir: string, platform: NodeJS.Platform = process.platform): boolean {
  const state = readCodexVersionsState(dataDir);
  if (!state.current || !existsSync(managedCodexProgram(dataDir, state.current, platform))) return false;
  registerPathDir(managedCodexBinDir(dataDir));
  return true;
}

/** The version bin/ points at now, null when it holds none. */
export function linkedVersion(dataDir: string, platform: NodeJS.Platform = process.platform): string | null {
  const link = join(managedCodexBinDir(dataDir), program(platform));
  try {
    const target = platform === "win32" ? readFileSync(link, "utf8") : readlinkSync(link);
    return /(?:^|[\\/])(\d+\.\d+\.\d+)[\\/]node_modules/.exec(target)?.[1] ?? null;
  } catch {
    return null;
  }
}

const LOCK = ".upkeep.lock";
const LOCK_STALE_MS = 30 * 60_000;

/**
 * Runs `work` only while no other server sharing this data folder is updating Codex: a lock file created exclusively,
 * taken over once it is half an hour old (its owner died). Null when another holds it.
 */
export async function withCodexLock<T>(dataDir: string, work: () => Promise<T>, now = Date.now()): Promise<T | null> {
  const root = codexVersionsRoot(dataDir);
  mkdirSync(root, { recursive: true });
  const lock = join(root, LOCK);
  const owner = `${hostname()} ${process.pid} ${randomUUID()}`;
  try {
    writeFileSync(lock, owner, { flag: "wx" });
  } catch {
    try {
      if (now - statSync(lock).mtimeMs < LOCK_STALE_MS) return null;
      writeFileSync(lock, owner);
    } catch {
      return null;
    }
  }
  try {
    return await work();
  } finally {
    try {
      if (readFileSync(lock, "utf8") === owner) unlinkSync(lock);
    } catch {}
  }
}

/** Removes every version folder except `keep`, and staging folders this process left or any over a day old (a data
 * folder another server shares may be installing into its own right now). */
export function pruneManagedCodex(dataDir: string, keep: ReadonlyArray<string | null>, now = Date.now()): void {
  const root = codexVersionsRoot(dataDir);
  let names: string[];
  try {
    names = readdirSync(root);
  } catch {
    return;
  }
  const mine = `${STAGING}${hostname().replace(/[^\w-]/g, "_").slice(0, 40)}-${process.pid}-`;
  // What bin/ points at and what the saved state names are in use, whatever the caller thought.
  const state = readCodexVersionsState(dataDir);
  const live = new Set([...keep, state.current, state.previous, linkedVersion(dataDir)].filter((name): name is string => Boolean(name)));
  for (const name of names) {
    if (VERSION.test(name)) {
      if (!live.has(name)) rmSync(join(root, name), { recursive: true, force: true });
      continue;
    }
    if (!name.startsWith(STAGING)) continue;
    let old = false;
    try {
      old = now - statSync(join(root, name)).mtimeMs > STALE_STAGING_MS;
    } catch {}
    if (name.startsWith(mine) || old) rmSync(join(root, name), { recursive: true, force: true });
  }
}
