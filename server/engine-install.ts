// No sudo, no shell, no terminal: the package name comes from the driver's own install descriptor, never a request, and
// npm runs with a fixed argument list as this process's user into an app-owned prefix.
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { CLAUDE_CODE_PACKAGE } from "./claude-install.ts";
import type { EngineInstall, StandaloneRelease } from "./contracts.ts";
import { DATA_DIR, stripWorkspaceCredentialEnv } from "./config.ts";
import { npmEnginesPrefix } from "./engine-roots.ts";
import { registerStandaloneBinDirs, standaloneAssetFor, standaloneRunEnv } from "./engine-standalone.ts";
import { STANDALONE_RELEASES } from "./standalone-releases.ts";
import { scriptInstallerOf } from "./engine-script-install.ts";
import { augmentedPath, findCliCandidates, registerPathDir, resetPathCache } from "./env-path.ts";
import { execCli, killCliTree, spawnCli } from "./procs.ts";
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

const STAGE = ".dusk-stage-";
const replacing = new Map<string, Promise<void>>();

interface ReplaceOptions extends Pick<InstallOptions, "env" | "path" | "timeoutMs" | "onProgress" | "npm" | "version"> {
  /** The command the package provides; it has to answer `--version`. */
  cli: string;
  /** Says no to a proven copy before it goes in; the folder then stays as it was. */
  accept?: (version: string) => boolean;
}

/** Puts the newest `pkg` in the npm folder `prefix`, whatever npm's own default folder is. npm works in a folder beside the
 * one in use, and only a copy that answers `--version` there is moved in; when it does not answer in its place either, the
 * one before comes back. Windows refuses to move a folder whose program is running, and then nothing has changed. */
export function replaceNpmPackage(prefix: string, pkg: string, options: ReplaceOptions): Promise<void> {
  const key = `${prefix} ${pkg}`;
  const run = replacing.get(key) ?? replaceOnce(prefix, pkg, options).finally(() => replacing.delete(key));
  replacing.set(key, run);
  return run;
}

const binDirOf = (prefix: string) => process.platform === "win32" ? prefix : join(prefix, "bin");
const shimsOf = (cli: string) => process.platform === "win32" ? [cli, `${cli}.cmd`, `${cli}.ps1`] : [cli];

async function replaceOnce(prefix: string, pkg: string, options: ReplaceOptions): Promise<void> {
  const modules = npmModulesDir(prefix), home = join(modules, pkg), bin = binDirOf(prefix);
  mkdirSync(dirname(home), { recursive: true });
  mkdirSync(bin, { recursive: true });
  recoverStages(modules, pkg);
  const stage = mkdtempSync(join(modules, `${STAGE}${process.pid}-`)), kept = join(stage, "before");
  try {
    const env = npmInstallEnv(options.env, options.path), args = npmInstallArgs(stage, pkg, options.version);
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS, fresh = join(binDirOf(stage), shimsOf(options.cli).at(process.platform === "win32" ? 1 : 0)!);
    await measuredInstall(pkg, args, env, stage, timeoutMs, options);
    if (!existsSync(fresh)) throw new Error(`${pkg} installed, but it did not provide a \`${options.cli}\` command. Check the package name in this engine's install descriptor.`);
    // npm exits 0 even after dropping an optional dependency it failed to download; a second run fetches it.
    let proof = await proveCli(fresh, env);
    if ("failure" in proof) {
      await runInstall(pkg, args, env, stage, timeoutMs, options.npm);
      proof = await proveCli(fresh, env);
    }
    if ("failure" in proof) throw new Error(doesNotStart(pkg, options.cli, proof.failure));
    if (options.accept && !options.accept(proof.version)) return;

    const undo: Array<() => void> = [];
    try {
      mkdirSync(kept);
      const move = async (from: string, to: string, aside: string) => {
        if (present(to)) {
          await renameWhenFree(to, aside);
          undo.unshift(() => { rmSync(to, { recursive: true, force: true }); renameSync(aside, to); });
        } else undo.unshift(() => rmSync(to, { recursive: true, force: true }));
        renameSync(from, to);
      };
      await move(join(npmModulesDir(stage), pkg), home, join(kept, "package"));
      for (const shim of shimsOf(options.cli)) if (present(join(binDirOf(stage), shim))) await move(join(binDirOf(stage), shim), join(bin, shim), join(kept, `bin-${shim}`));
      proof = await proveCli(join(bin, shimsOf(options.cli).at(process.platform === "win32" ? 1 : 0)!), env);
      if ("failure" in proof) throw new Error(doesNotStart(pkg, options.cli, proof.failure));
    } catch (error) {
      for (const step of undo) step();
      throw error;
    }
  } finally {
    rmSync(stage, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    resetPathCache();
  }
}

const present = (path: string): boolean => { try { lstatSync(path); return true; } catch { return false; } };

/** A server that stopped between the two moves left the copy before in its stage: it goes back, then the stage goes. */
function recoverStages(modules: string, pkg: string): void {
  for (const name of readdirSync(modules)) {
    const pid = Number(new RegExp(`^\\${STAGE}(\\d+)-`).exec(name)?.[1]);
    if (!pid || (pid !== process.pid && processAlive(pid) && Date.now() - statSync(join(modules, name)).mtimeMs < 60 * 60_000)) continue;
    const kept = join(modules, name, "before", "package");
    if (!present(join(modules, pkg)) && present(kept)) renameSync(kept, join(modules, pkg));
    rmSync(join(modules, name), { recursive: true, force: true });
  }
}

function processAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (error) { return (error as NodeJS.ErrnoException).code === "EPERM"; }
}

/** Windows keeps a folder in place for a moment after the program in it ended. */
async function renameWhenFree(from: string, to: string): Promise<void> {
  for (let tries = 0; ; tries += 1) {
    try { return renameSync(from, to); } catch (error) {
      if (process.platform !== "win32" || tries >= 9) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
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

function proveCli(cli: string, env: NodeJS.ProcessEnv): Promise<{ version: string } | { failure: string }> {
  return new Promise((resolveProbe) => {
    execCli(cli, ["--version"], { env: { ...env, PATH: augmentedPath() }, timeout: PROBE_TIMEOUT_MS, killSignal: "SIGKILL", maxBuffer: MAX_OUTPUT }, (error, stdout, stderr) => {
      if (!error) return resolveProbe({ version: stdout.trim() });
      const lines = stripVTControlCharacters(`${stderr ?? ""}\n${stdout}`).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      const said = lines.find((line) => /^\w*Error: /.test(line)) ?? lines[0] ?? error.message;
      resolveProbe({ failure: said.slice(0, 400) });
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
      child = spawnCli("npm", args, { env, cwd, stdio: ["pipe", "pipe", "pipe"] });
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
