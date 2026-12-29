// No sudo, no shell, no terminal: the package name comes from the driver's own install descriptor, never a request, and
// npm runs with a fixed argument list as this process's user into an app-owned prefix.
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join, relative, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { quietClaude } from "./claude-in-use.ts";
import { CLAUDE_CODE_PACKAGE, KEPT_COPY } from "./claude-install.ts";
import type { EngineInstall, StandaloneRelease } from "./contracts.ts";
import { DATA_DIR, stripWorkspaceCredentialEnv } from "./config.ts";
import { claudeStartFailure } from "./drivers/claude-cli-models.ts";
import { npmEnginesPrefix } from "./engine-roots.ts";
import { registerStandaloneBinDirs, standaloneAssetFor, standaloneRunEnv } from "./engine-standalone.ts";
import { STANDALONE_RELEASES } from "./standalone-releases.ts";
import { scriptInstallerOf } from "./engine-script-install.ts";
import { augmentedPath, findCliCandidates, registerPathDir, resetPathCache } from "./env-path.ts";
import { hostNpmEnvironment, installsInto } from "./host-programs.ts";
import { execCli, killCliTree, spawnCli } from "./procs.ts";
import { fixtureServer, inTemporaryFolder } from "./real-engines.ts";
import { emptyPrefix, parseDryRun, treeBytes, unpackedTotal, watchFolder, type ProgressSink } from "./install-progress.ts";

const MAX_OUTPUT = 64 * 1024;
const DEFAULT_TIMEOUT_MS = 10 * 60_000;
export const PROBE_TIMEOUT_MS = 30_000;

export function enginesPrefix(baseDir = DATA_DIR): string {
  return npmEnginesPrefix(baseDir);
}

/** Where that prefix puts executables: `bin/` on POSIX, the prefix itself on Windows. */
export function enginesBinDir(baseDir = DATA_DIR, platform: NodeJS.Platform = process.platform): string {
  return platform === "win32" ? enginesPrefix(baseDir) : join(enginesPrefix(baseDir), "bin");
}

/** Called once at boot: engines npm installed here win over any other copy on PATH. A standalone build the app installed
 * goes last instead, so a copy the person installs themselves takes over. */
export function registerEnginesBinDir(baseDir = DATA_DIR, releases: readonly StandaloneRelease[] = STANDALONE_RELEASES): void {
  registerPathDir(enginesBinDir(baseDir));
  registerStandaloneBinDirs(baseDir, releases);
}

/** For an engine the app can install as its own build: the copy npm put in the app's folder (before that build existed)
 * ranks last, behind the person's PATH and the app's own build. */
export function standaloneEnginePath(path: string, baseDir = DATA_DIR): string {
  const npm = enginesBinDir(baseDir);
  const parts = path.split(delimiter);
  return parts.includes(npm) ? [...parts.filter((part) => part !== npm), npm].join(delimiter) : path;
}

/** The PATH such an engine's CLI is looked up on when it is spawned. Windows picks a spawn's program from the app's PATH
 * whatever the child's PATH says, so there it stays the app's. */
export function standaloneLookupPath(baseDir = DATA_DIR, path: string = augmentedPath()): string {
  return process.platform === "win32" ? path : standaloneEnginePath(path, baseDir);
}

/** A spawn environment for an engine with a standalone release: the npm folder last on its PATH, and the release's run
 * settings when its CLI is the app's own copy. */
export function applyStandaloneSpawnEnv(release: StandaloneRelease, env: Record<string, string | undefined>, cli: string, baseDir = DATA_DIR): void {
  const path = env.PATH ?? augmentedPath();
  env.PATH = standaloneEnginePath(path, baseDir);
  Object.assign(env, standaloneRunEnv(release, cli, baseDir, standaloneLookupPath(baseDir, path)));
}

export function npmPackageOf(install: EngineInstall | undefined): string | null {
  if (install?.npmPackage) return install.npmPackage;
  const line = install?.command?.linux ?? install?.command?.darwin ?? install?.command?.win32;
  const match = line ? /^npm install -g ((?:@[\w.-]+\/)?[\w.-]+)$/.exec(line.trim()) : null;
  return match ? match[1]! : null;
}

export function npmAvailable(): boolean {
  return findCliCandidates("npm").length > 0;
}

export type ServerInstall = NonNullable<EngineInstall["server"]>;

/** The vendor's own pinned build when it has one for this platform (no Node.js needed), otherwise npm when npm is here,
 * otherwise the vendor's own installer script for this platform. */
export function serverInstallFor(install: EngineInstall | undefined, npmPresent: boolean = npmAvailable(), platform: NodeJS.Platform = process.platform): ServerInstall | null {
  if (!install || install.managed) return null;
  const asset = standaloneAssetFor(install.standalone);
  const pkg = npmPresent ? npmPackageOf(install) : null;
  if (install.standalone && asset) {
    return { standalone: { version: install.standalone.version, downloadBytes: asset.approxBytes }, ...(pkg ? { package: pkg } : {}) };
  }
  if (pkg) return { package: pkg };
  return scriptInstallerOf(install, platform) ? { script: true } : null;
}

interface InstallOptions {
  baseDir?: string;
  cli?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  path?: string;
  onProgress?: ProgressSink;
  /** An exact release (1.2.3) instead of the latest. */
  version?: string;
  /** Tests only: what the dry run and the real install run instead of npm. */
  npm?: NpmRunner;
}

type NpmRunner = (args: string[], env: NodeJS.ProcessEnv, cwd: string, timeoutMs: number) => Promise<{ code: number | null; output: string }>;

const running = new Map<string, Promise<void>>();

/** Install or update one npm engine. Concurrent clicks share one npm run. */
export function installNpmEngine(pkg: string, options: InstallOptions = {}): Promise<void> {
  const key = `${options.baseDir ?? DATA_DIR} ${pkg}`;
  const existing = running.get(key);
  if (existing) return existing;
  if (options.version !== undefined && !/^\d+\.\d+\.\d+$/.test(options.version)) return Promise.reject(new Error(`Not a release version: ${options.version}`));
  const run = installOnce(pkg, options).finally(() => running.delete(key));
  running.set(key, run);
  return run;
}

function npmInstallEnv(base: NodeJS.ProcessEnv = process.env, path: string = augmentedPath()): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...base,
    PATH: path,
    NO_COLOR: "1",
    npm_config_update_notifier: "false",
    npm_config_fund: "false",
    npm_config_audit: "false",
  };
  // Workspace credentials (xai/box/voice keys) are not npm's to see.
  stripWorkspaceCredentialEnv(env as Record<string, string | undefined>);
  return env;
}

// npm 11 skips a dependency's install script unless the package is named here (Claude Code needs one), and Codex ships
// its native binary as a platform optional dependency, which a user-level `omit=optional` must not drop.
const npmInstallArgs = (prefix: string, pkg: string, version = "latest"): string[] =>
  ["install", "-g", "--prefix", prefix, "--loglevel=error", "--include=optional", `--allow-scripts=${pkg}`, `${pkg}@${version}`];

/** npm's name for the newest release, or null when it cannot say. */
export async function npmLatest(pkg: string, base?: NodeJS.ProcessEnv): Promise<string | null> {
  const asked = await runNpm(["view", `${pkg}@latest`, "version", "--loglevel=error"], npmInstallEnv(base), tmpdir(), PROBE_TIMEOUT_MS).catch(() => null);
  return asked?.code === 0 ? /^\d+\.\d+\.\d+$/m.exec(stripVTControlCharacters(asked.output))?.[0] ?? null : null;
}

/** npm works in the first; the second holds what was in use until its successor has proved itself in its place. */
const STAGE = ".dusk-stage-", BEFORE = KEPT_COPY, RECORD = "parts.json";
const replacing = new Map<string, Promise<void>>(), recovering = new Map<string, Promise<boolean>>();
/** The names of the folders above that a swap of this process works with right now. */
const working = new Set<string>();

interface SwapFiles { rename(from: string, to: string): void; remove(path: string): void }
const diskFiles: SwapFiles = { rename: renameSync, remove: (path) => rmSync(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }) };

interface ReplaceOptions extends Pick<InstallOptions, "env" | "path" | "timeoutMs" | "onProgress" | "npm" | "version"> {
  /** The command the package provides. */
  cli: string;
  /** Says no to a proven copy before it goes in; the folder then stays as it was. */
  accept?: (version: string) => boolean;
  /** Tests only: a disk that refuses. */
  files?: SwapFiles;
}

/** Puts the newest `pkg` in the npm folder `prefix`, whatever npm's own default folder is. npm works in a folder beside the
 * one in use, and only a copy that proves it starts there is moved in. The one before is kept whole until its successor has
 * proved itself in its place too, and comes back when it does not, also after the server stopped half way. Windows refuses to
 * move a folder whose program is running, and then nothing has changed. */
export function replaceNpmPackage(prefix: string, pkg: string, options: ReplaceOptions): Promise<void> {
  const key = `${prefix} ${pkg}`;
  const run = replacing.get(key) ?? replaceOnce(prefix, pkg, options).finally(() => replacing.delete(key));
  replacing.set(key, run);
  return run;
}

const windows = process.platform === "win32";
const binDirOf = (prefix: string) => windows ? prefix : join(prefix, "bin");
const shimsOf = (cli: string) => windows ? [cli, `${cli}.cmd`, `${cli}.ps1`] : [cli];
const programOf = (prefix: string, cli: string) => join(binDirOf(prefix), windows ? `${cli}.cmd` : cli);

/** A part of an install: the package's folder or one of its commands, `at` relative to the prefix. */
interface Part { name: string; at: string; had: boolean }
/** What a swap notes before its first move: `put` tells the package it puts in from one a person installs later. */
interface SwapRecord { put: string | null; parts: Part[] }

async function replaceOnce(prefix: string, pkg: string, options: ReplaceOptions): Promise<void> {
  if (!installsInto(prefix)) throw new Error(`${prefix} is not writable for updates: bots can write there`);
  const files = options.files ?? diskFiles, modules = npmModulesDir(prefix);
  mkdirSync(dirname(join(modules, pkg)), { recursive: true });
  mkdirSync(binDirOf(prefix), { recursive: true });
  const env = npmInstallEnv(options.env, options.path);
  await recovering.get(`${prefix} ${pkg}`);
  await recoverOnce(prefix, pkg, options.cli, env, files);
  const stage = workFolder(modules, STAGE);
  try {
    const args = npmInstallArgs(stage, pkg, options.version), timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS, fresh = programOf(stage, options.cli);
    await measuredInstall(pkg, args, env, stage, timeoutMs, options);
    if (!existsSync(fresh)) throw new Error(`${pkg} installed, but it did not provide a \`${options.cli}\` command. Check the package name in this engine's install descriptor.`);
    // npm exits 0 even after dropping an optional dependency it failed to download; a second run fetches it.
    let proof = await provePackage(pkg, fresh, env);
    if ("failure" in proof) {
      await runInstall(pkg, args, env, stage, timeoutMs, options.npm);
      proof = await provePackage(pkg, fresh, env);
    }
    if ("failure" in proof) throw new Error(doesNotStart(pkg, options.cli, proof.failure));
    if (options.accept && !options.accept(proof.version)) return;
    const release = await quietClaude(programOf(prefix, options.cli));
    try { await swapIn(prefix, stage, pkg, options.cli, env, files); } finally { release(); }
  } finally {
    discard(stage, files);
    working.delete(basename(stage));
    resetPathCache();
  }
}

async function swapIn(prefix: string, stage: string, pkg: string, cli: string, env: NodeJS.ProcessEnv, files: SwapFiles): Promise<void> {
  const modules = npmModulesDir(prefix), before = workFolder(modules, BEFORE);
  const parts: Part[] = [["package", join(modules, pkg)], ...shimsOf(cli).map((shim) => [`bin-${shim}`, join(binDirOf(prefix), shim)])]
    .map(([name, path]) => ({ name: name!, at: relative(prefix, path!), had: present(path!) }))
    .filter(({ at }) => present(join(stage, at)));
  try {
    writeFileSync(join(before, RECORD), JSON.stringify({ put: folderId(join(stage, relative(prefix, join(modules, pkg)))), parts } satisfies SwapRecord));
    for (const { name, at, had } of parts) {
      if (had) await renameWhenFree(join(prefix, at), join(before, name), files);
      await renameWhenFree(join(stage, at), join(prefix, at), files);
    }
    const proof = await provePackage(pkg, programOf(prefix, cli), env);
    if ("failure" in proof) throw new Error(doesNotStart(pkg, cli, proof.failure));
    discard(before, files);
  } catch (error) {
    await putBack(prefix, pkg, before, files);
    throw error;
  } finally {
    working.delete(basename(before));
  }
}

/** The parts `before` holds go back to their places; what stands there is moved, never deleted, first. A part that cannot go
 * back yet stays in `before`, and the commands start the kept copy from there until it can. */
async function putBack(prefix: string, pkg: string, before: string, files: SwapFiles): Promise<void> {
  const parts = recordOf(before, prefix, pkg)?.parts;
  if (!parts) return discard(before, files);
  let whole = true;
  for (const { name, at, had } of parts) {
    const place = join(prefix, at), kept = join(before, name);
    if (had && !present(kept)) continue;
    try {
      if (present(place)) await renameWhenFree(place, join(before, `rejected-${Date.now()}-${name}`), files);
      if (had) await renameWhenFree(kept, place, files);
    } catch {
      whole = false;
      if (name === "package" && had) break;
    }
  }
  if (whole) return discard(before, files);
  const folder = present(join(before, "package")) ? `${basename(before)}/package` : null;
  for (const { name, at } of parts) if (name !== "package") commandFor(folder, pkg, join(before, name), join(prefix, at));
}

/** Writes a command again from its kept copy, for a package in `folder` when it is not in its own: npm's commands name their
 * package's folder, in a link or in a script. */
function commandFor(folder: string | null, pkg: string, kept: string, place: string): void {
  try {
    const source = present(kept) ? kept : folder && place;
    if (!source) return;
    const text = (said: string) => folder ? said.replaceAll(pkg, folder).replaceAll(pkg.replaceAll("/", "\\"), folder.replaceAll("/", "\\")) : said;
    const link = lstatSync(source).isSymbolicLink(), own = text(link ? readlinkSync(source) : readFileSync(source, "utf8"));
    rmSync(place, { force: true });
    if (link) symlinkSync(own, place); else writeFileSync(place, own, { mode: 0o755 });
  } catch {}
}

/** Finishes what a stopped server, or a disk that refused, left in this npm folder. The one before comes back only over a
 * command that is missing or cannot run, and never over a package somebody installed since; it is kept until the one in place
 * has fully proved itself. True when it put one back. */
async function recoverOnce(prefix: string, pkg: string, cli: string, env: NodeJS.ProcessEnv, files: SwapFiles = diskFiles): Promise<boolean> {
  let restored = false;
  const program = programOf(prefix, cli), home = join(npmModulesDir(prefix), pkg);
  for (const folder of leftovers(npmModulesDir(prefix))) {
    const record = basename(folder).startsWith(BEFORE) ? recordOf(folder, prefix, pkg) : null;
    if (record) {
      // with the kept package gone from here, the one in place is that one
      const returned = record.parts.some(({ name, had }) => name === "package" && had) && !present(join(folder, "package"));
      const theirs = !returned && present(home) && folderId(home) !== record.put;
      const answer = await proveCli(program, env);
      if (!theirs && (startsFrom(folder, program) || ("failure" in answer && !answer.unsure))) {
        await putBack(prefix, pkg, folder, files);
        restored = true;
        continue;
      }
      if ("failure" in answer || "failure" in await provePackage(pkg, program, env)) continue;
    }
    discard(folder, files);
  }
  if (restored) resetPathCache();
  return restored;
}

function startsFrom(before: string, program: string): boolean {
  try { return (lstatSync(program).isSymbolicLink() ? readlinkSync(program) : readFileSync(program, "utf8")).includes(basename(before)); } catch { return false; }
}

/** Looks beside every place `cli` could be for a swap that did not finish, and finishes it. */
export async function recoverClaude(cli: string, env?: NodeJS.ProcessEnv): Promise<boolean> {
  const dirs = /[/\\]/.test(cli) ? [dirname(cli)] : augmentedPath().split(delimiter);
  try { if (/[/\\]/.test(cli)) dirs.push(dirname(resolve(dirname(cli), readlinkSync(cli)))); } catch {}
  let restored = false;
  for (const prefix of new Set(dirs.filter((dir) => windows || basename(dir) === "bin").map((dir) => windows ? dir : dirname(dir)))) {
    const key = `${prefix} ${CLAUDE_CODE_PACKAGE}`;
    if (!installsInto(prefix) || replacing.has(key) || !leftovers(npmModulesDir(prefix)).length || (fixtureServer() && !inTemporaryFolder(prefix))) continue;
    const run = recovering.get(key) ?? recoverOnce(prefix, CLAUDE_CODE_PACKAGE, "claude", npmInstallEnv(env)).catch(() => false).finally(() => recovering.delete(key));
    recovering.set(key, run);
    if (await run) restored = true;
  }
  return restored;
}

const looked = new Set<string>();
/** `read` with that done first: once after a start, as another copy further down PATH can hide that one is missing, and
 * whenever nothing answers. */
export async function readRecovered<T extends object>(cli: string, read: () => Promise<T>): Promise<T> {
  const place = `${cli}\n${augmentedPath()}`;
  if (!looked.has(place)) {
    looked.add(place);
    await recoverClaude(cli);
  }
  const first = await read();
  return "version" in first || !(await recoverClaude(cli)) ? first : read();
}

function workFolder(modules: string, kind: string): string {
  const folder = mkdtempSync(join(modules, `${kind}${process.pid}-`));
  working.add(basename(folder));
  return folder;
}

/** Ours, and no swap's that runs now, in this process or another: a swap takes seconds, npm's part minutes. */
function leftovers(modules: string): string[] {
  let names: string[];
  try { names = readdirSync(modules); } catch { return []; }
  return names.filter((name) => {
    const folder = join(modules, name), kind = [STAGE, BEFORE].find((prefix) => name.startsWith(prefix));
    if (!kind || working.has(name)) return false;
    const pid = Number(name.slice(kind.length).split("-")[0]);
    try { return pid === process.pid || !processAlive(pid) || Date.now() - statSync(folder).mtimeMs > (kind === BEFORE ? 3 : 60) * 60_000; } catch { return false; }
  }).map((name) => join(modules, name));
}

/** Security: a record moves files, so one that names any place but the package's and its commands' is none. */
function recordOf(before: string, prefix: string, pkg: string): SwapRecord | null {
  const ours = ({ name, at }: Part) => name === "package" ? at === relative(prefix, join(npmModulesDir(prefix), pkg))
    : /^bin-[\w.-]+$/.test(name) && at === relative(prefix, join(binDirOf(prefix), name.slice(4)));
  try {
    const record = JSON.parse(readFileSync(join(before, RECORD), "utf8")) as SwapRecord;
    return record.parts.every(ours) ? record : null;
  } catch { return null; }
}

/** A folder keeps this when it is moved; a new one in its place has another. */
function folderId(path: string): string | null {
  try { const { ino, birthtimeMs } = statSync(path); return `${ino}:${birthtimeMs}`; } catch { return null; }
}

/** What cannot be deleted now is deleted at a later update; without its record it is no backup any more. */
function discard(folder: string, files: SwapFiles): void {
  try {
    files.remove(join(folder, RECORD));
    files.remove(folder);
  } catch {}
}

const present = (path: string): boolean => { try { lstatSync(path); return true; } catch { return false; } };

function processAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (error) { return (error as NodeJS.ErrnoException).code === "EPERM"; }
}

/** Windows keeps a folder in place for a moment after the program in it ended, or while a scanner reads it. */
async function renameWhenFree(from: string, to: string, files: SwapFiles): Promise<void> {
  for (let tries = 0; ; tries += 1) {
    try { return files.rename(from, to); } catch (error) {
      if (!windows || tries >= 14) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

/** `--version` alone also answers from a Claude that cannot start a session, so that one is asked a question as well. */
async function provePackage(pkg: string, cli: string, env: NodeJS.ProcessEnv): Promise<{ version: string } | { failure: string }> {
  const proof = await proveCli(cli, env);
  if ("failure" in proof || pkg !== CLAUDE_CODE_PACKAGE) return proof;
  const failure = await claudeStartFailure(cli, env, proof.version);
  return failure === null ? proof : { failure };
}

const doesNotStart = (pkg: string, cli: string, failure: string) =>
  `npm installed ${pkg}, but \`${cli}\` does not start: ${failure}\nnpm can leave out a platform package when its download fails, even after a retry. Check this server's network connection, then install again from Settings.`;

async function installOnce(pkg: string, options: InstallOptions): Promise<void> {
  const prefix = enginesPrefix(options.baseDir);
  mkdirSync(prefix, { recursive: true });
  // The app's folder is first on PATH, so a Claude that does not start there would hide a working one.
  if (pkg === CLAUDE_CODE_PACKAGE && options.cli) {
    await replaceNpmPackage(prefix, pkg, { ...options, cli: options.cli });
    registerPathDir(enginesBinDir(options.baseDir));
    return;
  }
  const env = npmInstallEnv(options.env, options.path);
  const args = npmInstallArgs(prefix, pkg, options.version);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  await measuredInstall(pkg, args, env, prefix, timeoutMs, options);
  const binDir = enginesBinDir(options.baseDir);
  registerPathDir(binDir);
  resetPathCache();
  if (!options.cli) return;
  const installed = findCliCandidates(options.cli).find((path) => path.startsWith(binDir));
  if (!installed) {
    throw new Error(`${pkg} installed, but it did not provide a \`${options.cli}\` command. Check the package name in this engine's install descriptor.`);
  }
  // npm exits 0 even after dropping an optional dependency it failed to download, so prove the CLI starts; a second run fetches it.
  let failure = await probeCli(installed, env);
  if (failure === null) return;
  await runInstall(pkg, args, env, prefix, timeoutMs, options.npm);
  failure = await probeCli(installed, env);
  if (failure === null) return;
  // the app's folder is first on PATH: left there, it would hide a copy that starts
  rmSync(join(npmModulesDir(prefix), pkg), { recursive: true, force: true });
  for (const name of [options.cli, `${options.cli}.cmd`, `${options.cli}.ps1`]) rmSync(join(binDir, name), { force: true });
  resetPathCache();
  throw new Error(doesNotStart(pkg, options.cli, failure));
}

export function npmModulesDir(prefix: string, platform: NodeJS.Platform = process.platform): string {
  return platform === "win32" ? join(prefix, "node_modules") : join(prefix, "lib", "node_modules");
}

/** The bytes npm would unpack for `pkg`, from a dry run into an empty prefix and the registry's sizes; null when unknown. */
async function plannedBytes(pkg: string, env: NodeJS.ProcessEnv, timeoutMs: number, npm: NpmRunner): Promise<number | null> {
  const plan = await emptyPrefix().catch(() => null);
  if (!plan) return null;
  try {
    const result = await npm(["install", "-g", "--prefix", plan.path, "--dry-run", "--include=optional", `${pkg}@latest`], env, plan.path, Math.min(timeoutMs, 60_000));
    if (result.code !== 0) return null;
    return await unpackedTotal(parseDryRun(stripVTControlCharacters(result.output)), { registry: env.npm_config_registry });
  } catch {
    return null;
  } finally {
    await plan.remove();
  }
}

/** npm prints no byte counts, so the install folder's growth is measured against what the dry run says it will unpack. */
async function measuredInstall(pkg: string, args: string[], env: NodeJS.ProcessEnv, prefix: string, timeoutMs: number, options: InstallOptions): Promise<void> {
  const npm = options.npm ?? runNpm;
  const sink = options.onProgress;
  if (!sink) return runInstall(pkg, args, env, prefix, timeoutMs, npm);
  const folder = npmModulesDir(prefix);
  const watch = watchFolder(folder, await treeBytes(folder), plannedBytes(pkg, env, timeoutMs, npm), sink);
  try {
    await runInstall(pkg, args, env, prefix, timeoutMs, npm);
    watch.setup();
  } finally {
    watch.stop();
  }
}

async function runInstall(pkg: string, args: string[], env: NodeJS.ProcessEnv, prefix: string, timeoutMs: number, npm: NpmRunner = runNpm): Promise<void> {
  const result = await npm(args, env, prefix, timeoutMs);
  if (result.code !== 0) {
    throw new Error(`npm could not install ${pkg} on this server.${tail(result.output)}`);
  }
}

/** A throwing Node launcher prints its source line first, so its `Error:` line is the one worth showing. */
const probeCli = async (cli: string, env: NodeJS.ProcessEnv): Promise<string | null> => {
  const proof = await proveCli(cli, env);
  return "failure" in proof ? proof.failure : null;
};

/** `unsure`: this computer could not run or finish it just now, which says nothing about the copy. EINVAL is no such code:
 * Windows gives it for a `.cmd` that is missing or whose program is. */
function proveCli(cli: string, env: NodeJS.ProcessEnv): Promise<{ version: string } | { failure: string; unsure?: boolean }> {
  return new Promise((resolveProbe) => {
    execCli(cli, ["--version"], { env: { ...env, PATH: augmentedPath() }, timeout: PROBE_TIMEOUT_MS, killSignal: "SIGKILL", maxBuffer: MAX_OUTPUT }, (error, stdout, stderr) => {
      if (!error) return resolveProbe({ version: stdout.trim() });
      const lines = stripVTControlCharacters(`${stderr ?? ""}\n${stdout}`).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      const said = lines.find((line) => /^\w*Error: /.test(line)) ?? lines[0] ?? error.message;
      const { code, killed, signal } = error as { code?: unknown; killed?: boolean; signal?: string };
      const unsure = killed === true || signal === "SIGKILL" || (typeof code === "string" && !["ENOENT", "EACCES", "ENOEXEC", "EINVAL"].includes(code));
      resolveProbe({ failure: said.slice(0, 400), ...(unsure ? { unsure } : {}) });
    });
  });
}

function tail(output: string): string {
  const clean = stripVTControlCharacters(output).trim();
  if (!clean) return "";
  const lines = clean.split(/\r?\n/).filter((line) => line.trim()).slice(-6);
  return `\n${lines.join("\n").slice(-600)}`;
}

export function runNpm(args: string[], env: NodeJS.ProcessEnv, cwd: string, timeoutMs: number): Promise<{ code: number | null; output: string }> {
  return new Promise((resolveRun, rejectRun) => {
    let child: ReturnType<typeof spawnCli>;
    try {
      child = spawnCli("npm", args, { env: { ...env, ...hostNpmEnvironment() }, cwd, stdio: ["pipe", "pipe", "pipe"], host: true });
    } catch {
      rejectRun(new Error("npm could not start on this server. Install Node.js with npm for the user running dusk bot, then try again."));
      return;
    }
    child.stdin.end();
    let output = "";
    const receive = (chunk: Buffer) => {
      if (output.length < MAX_OUTPUT) output += chunk.toString("utf8").slice(0, MAX_OUTPUT - output.length);
    };
    child.stdout.on("data", receive);
    child.stderr.on("data", receive);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      void killCliTree(child).then((stopped) => {
        rejectRun(new Error(stopped
          ? "The install took too long and was stopped. Check the server's network connection and try again."
          : "The install took too long, but npm could not be confirmed stopped. Ask the server administrator to stop the install process before trying again."));
      });
    }, timeoutMs);
    timer.unref();
    child.once("error", (error: NodeJS.ErrnoException) => {
      if (timedOut) return;
      clearTimeout(timer);
      rejectRun(new Error(error.code === "ENOENT"
        ? "npm is not installed on this server. Install Node.js with npm for the user running dusk bot, then try again."
        : "npm could not start on this server. Check that Node.js is installed for the user running dusk bot."));
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (timedOut) return;
      resolveRun({ code, output });
    });
  });
}
