// Codex builds the app keeps side by side, so a new release is installed and checked next to the one in use and the
// switch is one rename, with the previous build still on disk to switch back to. Only the official package, at an exact
// version, whose integrity npm recorded matches the registry's for that version.
//
// tools/codex/
//   <version>/      an npm folder holding @openai/codex@<version>
//   bin/codex       what runs: a link to the version in use (codex.cmd on Windows), first on PATH
//   state.json      which version bin/ holds, the one before it, releases that failed, the one waiting its turn
// A CLI the person installed themselves is never touched; while bin/ holds nothing, theirs runs.
import { randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { writeFileAtomic } from "./atomic.ts";
import { stripWorkspaceCredentialEnv } from "./config.ts";
import { codexVersionsRoot } from "./engine-roots.ts";
import { runNpm } from "./engine-install.ts";
import { augmentedPath, registerPathDir, resetPathCache } from "./env-path.ts";

export const CODEX_PACKAGE = "@openai/codex";
const VERSION = /^\d+\.\d+\.\d+$/;
const INSTALL_TIMEOUT_MS = 10 * 60_000;
const STAGING = ".staging-";

export interface StagedCodex {
  version: string;
  /** It lists a model the build in use does not, so it does not wait out the soak. */
  adds: boolean;
}

export interface CodexVersionsState {
  /** The managed build bin/ points at; null while the person's own copy runs. */
  current: string | null;
  /** What ran before `current` (null: the person's own copy), kept on disk to switch back to. */
  previous: string | null;
  /** True from a switch until a turn's Codex has started on it: a launch failure meanwhile switches back. */
  probation: boolean;
  /** Releases that failed their check or their first start; never installed again. */
  bad: string[];
  /** Installed and checked, waiting for its soak or for no turn to be running. */
  staged: StagedCodex | null;
}

const EMPTY: CodexVersionsState = { current: null, previous: null, probation: false, bad: [], staged: null };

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

export function readCodexVersionsState(dataDir: string): CodexVersionsState {
  try {
    const raw = JSON.parse(readFileSync(statePath(dataDir), "utf8")) as Record<string, unknown>;
    const staged = raw.staged as { version?: unknown; adds?: unknown } | null | undefined;
    const stagedVersion = versionOrNull(staged?.version);
    return {
      current: versionOrNull(raw.current),
      previous: versionOrNull(raw.previous),
      probation: raw.probation === true,
      bad: Array.isArray(raw.bad) ? raw.bad.flatMap((value) => versionOrNull(value) ?? []).slice(-50) : [],
      staged: stagedVersion ? { version: stagedVersion, adds: staged?.adds === true } : null,
    };
  } catch {
    return { ...EMPTY, bad: [] };
  }
}

export function writeCodexVersionsState(dataDir: string, state: CodexVersionsState): void {
  mkdirSync(codexVersionsRoot(dataDir), { recursive: true });
  writeFileAtomic(statePath(dataDir), JSON.stringify(state), { durable: false });
}

/** What npm recorded for the package in this folder's lockfile: the version and the integrity it checked the tarball against. */
function lockedPackage(dir: string): { version: string; integrity: string } | null {
  try {
    const lock = JSON.parse(readFileSync(join(dir, "package-lock.json"), "utf8")) as { packages?: Record<string, { version?: unknown; integrity?: unknown }> };
    const entry = lock.packages?.[`node_modules/${CODEX_PACKAGE}`];
    return typeof entry?.version === "string" && typeof entry.integrity === "string" ? { version: entry.version, integrity: entry.integrity } : null;
  } catch {
    return null;
  }
}

export type NpmRunner = (args: string[], env: NodeJS.ProcessEnv, cwd: string, timeoutMs: number) => Promise<{ code: number | null; output: string }>;

/**
 * Installs one exact version into its own folder beside the others, or finds it already there, and answers its launcher.
 * The build is unpacked into a temporary folder and renamed into place only once npm recorded the expected version and the
 * registry's integrity for it, so a half-written or substituted install is never at `<version>/`.
 */
export async function stageCodexVersion(
  version: string,
  integrity: string,
  options: { dataDir: string; npm?: NpmRunner; platform?: NodeJS.Platform; env?: NodeJS.ProcessEnv },
): Promise<string> {
  if (!VERSION.test(version)) throw new Error(`not a release version: ${version}`);
  const root = codexVersionsRoot(options.dataDir);
  const target = join(root, version);
  const launcher = managedCodexProgram(options.dataDir, version, options.platform);
  const matches = (dir: string) => {
    const locked = lockedPackage(dir);
    return locked !== null && locked.version === version && locked.integrity === integrity;
  };
  if (existsSync(target)) {
    if (matches(target) && existsSync(launcher)) return launcher;
    rmSync(target, { recursive: true, force: true });
  }
  const staging = join(root, `${STAGING}${version}-${randomUUID().slice(0, 8)}`);
  mkdirSync(staging, { recursive: true });
  try {
    writeFileSync(join(staging, "package.json"), JSON.stringify({ private: true }));
    const env: NodeJS.ProcessEnv = {
      ...(options.env ?? process.env),
      PATH: augmentedPath(),
      NO_COLOR: "1",
      npm_config_update_notifier: "false",
      npm_config_fund: "false",
      npm_config_audit: "false",
    };
    stripWorkspaceCredentialEnv(env as Record<string, string | undefined>);
    // Codex ships its native build as a platform optional dependency, which a user-level `omit=optional` must not drop. It
    // runs no install script, and npm 11 refuses --allow-scripts in a project folder (EALLOWSCRIPTS).
    const args = ["install", "--prefix", staging, "--loglevel=error", "--include=optional", "--save-exact", `${CODEX_PACKAGE}@${version}`];
    const result = await (options.npm ?? runNpm)(args, env, staging, INSTALL_TIMEOUT_MS);
    if (result.code !== 0) {
      const said = result.output.split(/\r?\n/).map((line) => line.trim()).find((line) => /^npm error (?!A complete log)/.test(line));
      throw new Error(`npm could not install ${CODEX_PACKAGE}@${version} (exit ${result.code}${said ? `: ${said.slice(0, 200)}` : ""})`);
    }
    const locked = lockedPackage(staging);
    if (!locked || locked.version !== version) throw new Error(`npm did not install ${CODEX_PACKAGE}@${version}`);
    if (locked.integrity !== integrity) throw new Error(`${CODEX_PACKAGE}@${version} does not match the registry's integrity`);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
    renameSync(staging, target);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  if (!existsSync(launcher)) throw new Error(`${CODEX_PACKAGE}@${version} installed without a codex command`);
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

/** Removes every version folder (and leftover staging folder) except `keep`. */
export function pruneManagedCodex(dataDir: string, keep: ReadonlyArray<string | null>): void {
  const root = codexVersionsRoot(dataDir);
  let names: string[];
  try {
    names = readdirSync(root);
  } catch {
    return;
  }
  for (const name of names) {
    if (!(VERSION.test(name) || name.startsWith(STAGING)) || keep.includes(name)) continue;
    rmSync(join(root, name), { recursive: true, force: true });
  }
}
