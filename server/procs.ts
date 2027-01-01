// Windows differences for agent CLIs: CreateProcess cannot exec .cmd/.bat shims or shebang scripts (env-path
// resolves them without a shell), there is no process-group kill (taskkill /T), GUI-spawned consoles flash without
// windowsHide, and the command line is capped at 32,767 characters (prompts go on stdin or in files).
import {
  spawn,
  execFile,
  type ChildProcess,
  type ChildProcessByStdio,
  type ExecFileOptions,
  type SpawnOptions,
} from "node:child_process";
import { closeSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import type { Readable, Writable } from "node:stream";
import { basename, isAbsolute, join, resolve as resolvePath } from "node:path";
import { botBox, type WrappedSpawn } from "./bot-box/box.ts";
import { under, type BoxRequest } from "./bot-box/plan.ts";
import { engineMemory } from "./engine-memory.ts";
import { engineHomes } from "./engine-homes/engine-homes.ts";
import type { HomedSpawn } from "./engine-homes/layout.ts";
import { augmentedPath, findCliCandidates, resolveCliSpawn, type ResolvedSpawn } from "./env-path.ts";
import { guardsPrograms, hostStart, programPlace, ProgramRefused } from "./host-programs.ts";
import { spawnBotWork } from "./oom-score.ts";

export function resolveCli(cli: string, args: string[] = [], env?: NodeJS.ProcessEnv): ResolvedSpawn {
  return resolveCliSpawn(cli, args, env);
}

/** Headroom below CreateProcess' 32,767 UTF-16 code-unit limit for libuv's quoting and executable expansion. */
export const WINDOWS_SAFE_COMMAND_LINE_CHARS = 30_000;

export function estimatedWindowsCommandLineChars(resolved: ResolvedSpawn): number {
  return [resolved.command, ...resolved.args].reduce(
    (total, value) => total + JSON.stringify(value).length + 1,
    0,
  );
}

export function assertSafeCliArgv(
  resolved: ResolvedSpawn,
  platform: NodeJS.Platform = process.platform,
): void {
  if (platform !== "win32") return;
  if (estimatedWindowsCommandLineChars(resolved) <= WINDOWS_SAFE_COMMAND_LINE_CHARS) return;
  const error = new Error(
    "agent CLI launch arguments exceed Windows' safe command-line limit; pass large prompts through stdin or a file",
  ) as NodeJS.ErrnoException;
  error.code = "ENAMETOOLONG";
  throw error;
}

// Only spawnCli makes a private POSIX group; a plain child may share ours, so never signal its group.
const cliGroups = new WeakSet<ChildProcess>();
const stopping = new WeakMap<ChildProcess, Promise<boolean>>();

type LinuxProcess = { pid: number; parent: number; start: string; state: string };
const linuxTrees = new WeakMap<ChildProcess, Map<number, string>>();

function linuxProcess(pid: number): LinuxProcess | null {
  let stat: string;
  try {
    stat = readFileSync(`/proc/${pid}/stat`, "utf8");
  } catch (error) {
    if (["ENOENT", "ESRCH"].includes((error as NodeJS.ErrnoException).code ?? "")) return null;
    throw error;
  }
  const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  const start = fields[19];
  const state = fields[0];
  const parent = Number(fields[1]);
  if (!start || !state || !Number.isInteger(parent)) throw new Error("Unreadable Linux process identity");
  return { pid, parent, start, state };
}

/** Linux sandbox helpers can leave the CLI's process group and reparent during a protocol interrupt. */
export function captureCliTree(child: ChildProcess): void {
  if (process.platform !== "linux" || !cliGroups.has(child) || !child.pid) return;
  let tree = linuxTrees.get(child);
  if (!tree) {
    tree = new Map();
    linuxTrees.set(child, tree);
  }
  const snapshot = new Map<number, LinuxProcess>();
  let entries: string[];
  try { entries = readdirSync("/proc"); } catch { return; }
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    const pid = Number(entry);
    try {
      const current = linuxProcess(pid);
      if (current) snapshot.set(pid, current);
    } catch {}
  }
  const parents = new Set([...tree].filter(([pid, start]) => snapshot.get(pid)?.start === start).map(([pid]) => pid));
  let discovered: boolean;
  do {
    discovered = false;
    for (const current of snapshot.values()) {
      if (current.pid === process.pid || !parents.has(current.parent) || tree.get(current.pid) === current.start) continue;
      tree.set(current.pid, current.start);
      parents.add(current.pid);
      discovered = true;
    }
  } while (discovered);
}

function linuxDescendantsStopped(child: ChildProcess): boolean {
  for (const [pid, start] of linuxTrees.get(child) ?? []) {
    if (pid === child.pid) continue;
    try {
      const current = linuxProcess(pid);
      if (current?.start === start && current.state !== "Z" && current.state !== "X") return false;
    } catch { return false; }
  }
  return true;
}

function linuxRootIdentityMatches(child: ChildProcess): boolean | undefined {
  const start = child.pid && linuxTrees.get(child)?.get(child.pid);
  if (!child.pid || process.platform !== "linux" || !cliGroups.has(child)) return true;
  if (!start) return undefined;
  try {
    const current = linuxProcess(child.pid);
    return !current || current.start === start;
  } catch { return undefined; }
}

function signalLinuxDescendants(child: ChildProcess, value: NodeJS.Signals): void {
  for (const [pid, start] of [...(linuxTrees.get(child) ?? [])].reverse()) {
    if (pid === child.pid || pid <= 1 || pid === process.pid) continue;
    try {
      const current = linuxProcess(pid);
      if (current?.start === start && current.state !== "Z" && current.state !== "X") process.kill(pid, value);
    } catch {}
  }
}

const MAX_ENDED_SESSIONS = 4_096;
const engineSessions = { live: new Set<number>(), ended: new Set<number>() };

/** POSIX session ids of the engines that run bots' turns (each leads its own session). A server opened by any
 * process in one counts as the bot's, even after the shell that started it exits. */
export function botEngineSessions(): { live: ReadonlySet<number>; ended: ReadonlySet<number> } {
  return engineSessions;
}

function rememberEngineSession(child: ChildProcess): void {
  const pid = child.pid;
  if (!pid) return;
  engineSessions.live.add(pid);
  child.once("exit", () => {
    engineSessions.live.delete(pid);
    engineSessions.ended.add(pid);
    if (engineSessions.ended.size > MAX_ENDED_SESSIONS) engineSessions.ended.delete(engineSessions.ended.values().next().value!);
  });
}

/** `bot`: an engine running bots' turns, whose own servers that bot's browser may open on a server host.
 * `duskbot`: everything else (logins, probes, the browser engine itself). */
export type CliOwner = "bot" | "duskbot";

/** The bot box (server/bot-box): a `bot` spawn runs in it where it is on; `box` asks for one for another owner, with more
 * paths or the host's network, and `false` keeps a spawn out of it. */
export interface BoxSpawnOptions {
  box?: boolean | Pick<BoxRequest, "rw" | "ro" | "net" | "botId" | "allowEnv">;
  /** On a Team Cloud, runs in its conversation's engine home though it is not a bot's engine (a keep-warm ping). */
  engineHome?: boolean;
  /** A bot's own work that is not its engine (its browser, a helper engine): memory runs out on it first, as on a `bot`
   * spawn (oom-score.ts), with no box and no engine tracking. */
  botWork?: boolean;
  /** A tool of the server's own that runs beside it, never in a box (docker, npm, the browser engine). On a Cloud home it
   * is looked up, and reads its settings, only where no bot can write (host-programs.ts). */
  host?: boolean;
  /** What a program that is no bot's needs in the box a Cloud home gives it: a sign-in's browser link folder and the
   * host's network for its loopback page, an installer's engine folders. */
  helper?: Pick<BoxRequest, "rw" | "ro" | "own" | "net" | "installs">;
}
export type CliSpawnOptions = SpawnOptions & BoxSpawnOptions;

export function readOnlyBotFolders(cwd?: string): readonly string[] {
  return botBox.readOnlyFor(cwd);
}

/** Folders a boxed conversation may also write (a Team Cloud's memory layers), so an engine's own file tools reach them. */
export function lentBotFolders(cwd?: string): readonly string[] {
  return botBox.lentFor(cwd);
}

/** The box for this spawn, or null when it runs as is. A spawn in an engine home has that home in place of HOME. */
export function boxedSpawn(resolved: ResolvedSpawn, opts: CliSpawnOptions, owner: CliOwner, homed: HomedSpawn | null = null): WrappedSpawn | null {
  // Where the box is required, an engine in a conversation's home (a keep-warm fork in the bot's folder) is a bot's too.
  const bots = owner === "bot" || (opts.engineHome === true && botBox.isRequired());
  const home = homed ? { home: homed.home, shared: homed.shared } : {};
  if (opts.box !== false && !bots && !opts.box) {
    const request = helperBox(resolved, opts);
    return request && botBox.wrap({ ...request, ...home });
  }
  if (opts.box === false || (!bots && !opts.box)) return null;
  const request = typeof opts.box === "object" ? opts.box : {};
  return botBox.wrap({ command: resolved.command, args: resolved.args, cwd: typeof opts.cwd === "string" ? opts.cwd : undefined, env: opts.env ?? process.env, ...request, ...home });
}

/** On a Cloud home a check, a sign-in, a model list or a tool server the server starts for itself runs in a box too: it
 * reads HOME, which bots write to, and the box's process namespace ends everything it started, in a session of its own or
 * not. Null for the server's own tools, off a Cloud home, with no box here, and for a program that is not installed (whose
 * plain start then fails the way callers expect). */
function helperBox(resolved: ResolvedSpawn, opts: CliSpawnOptions): BoxRequest | null {
  if (opts.host || !guardsPrograms()) return null;
  const env = opts.env ?? process.env, { command, args } = resolved, path = env.PATH ?? augmentedPath();
  // Security: a path set for an AI is checked again here, as it starts (routes/instances.ts checked it when it was set).
  if (isAbsolute(command) && existsSync(command) && !programPlace(command) && !findCliCandidates(basename(command), path).includes(command)) throw new ProgramRefused();
  if (!botBox.enabled() || !(isAbsolute(command) ? existsSync(command) : findCliCandidates(command, path).length)) return null;
  const cwd = typeof opts.cwd === "string" ? resolvePath(opts.cwd) : null;
  // the server's own folder is only where a caller had no better one
  const place = cwd !== null && (cwd !== resolvePath(process.cwd()) || [homedir(), tmpdir()].some((root) => under(cwd, resolvePath(root)))) ? { cwd } : {};
  return {
    command, args, env, ...place, ...opts.helper,
    // what the caller set for this program, beside the names every box gets
    allowEnv: Object.keys(env).filter((name) => env[name] !== process.env[name]),
  };
}

interface Launch { command: string; args: string[]; options: SpawnOptions; boxed: WrappedSpawn | null }

function launchOf(resolved: ResolvedSpawn, opts: CliSpawnOptions, owner: CliOwner): Launch {
  const homed = owner === "bot" || opts.engineHome ? engineHomes.forSpawn(opts.env ?? process.env) : null;
  const options: CliSpawnOptions = homed ? { ...opts, env: homed.env } : opts;
  const boxed = boxedSpawn(resolved, options, owner, homed);
  const { box: _box, engineHome: _engineHome, botWork: _botWork, host: _host, helper: _helper, ...spawnOpts } = options;
  if (!boxed) {
    // Security: a tool of the server's own, or a program no box could take: neither is looked up where bots write.
    const beside = guardsPrograms() && (opts.host || (owner !== "bot" && !opts.box && botBox.enabled()));
    return { ...resolved, boxed, options: beside ? { ...spawnOpts, env: hostStart(resolved.command, spawnOpts.env) } : spawnOpts };
  }
  // The box's extra descriptors (its seccomp filter) follow stdio; only a plain three-entry stdio can take them.
  const stdio = boxed.extraFds.length && Array.isArray(spawnOpts.stdio) && spawnOpts.stdio.length === 3 ? [...spawnOpts.stdio, ...boxed.extraFds] : spawnOpts.stdio;
  return { command: boxed.command, args: boxed.args, options: { ...spawnOpts, env: boxed.env, stdio }, boxed };
}

export function spawnCli(
  cli: string,
  args: string[],
  opts: CliSpawnOptions,
  owner: CliOwner = "duskbot",
): ChildProcessByStdio<Writable, Readable, Readable> {
  return spawnResolved(resolveCli(cli, args), opts, owner) as ChildProcessByStdio<Writable, Readable, Readable>;
}

/** `spawnCli` for a program already resolved, with any stdio. */
export function spawnResolved(resolved: ResolvedSpawn, opts: CliSpawnOptions, owner: CliOwner = "duskbot"): ChildProcess {
  assertSafeCliArgv(resolved);
  const { command, args, options, boxed } = launchOf(resolved, opts, owner);
  const start = () => spawn(command, args, {
    ...options,
    // POSIX: own group so kill(-pid) reaps child MCP servers; Windows: taskkill /T does it.
    ...(process.platform === "win32" ? { windowsHide: true } : { detached: true }),
  });
  let child: ChildProcess;
  try {
    child = owner === "bot" || opts.botWork ? spawnBotWork(start) : start();
  } finally {
    for (const fd of boxed?.extraFds ?? []) try { closeSync(fd); } catch {}
  }
  // The broker token minted for this process dies with it.
  if (boxed?.token) child.once("exit", boxed.release);
  if (process.platform !== "win32") cliGroups.add(child);
  if (process.platform === "linux" && child.pid) {
    const tree = new Map<number, string>();
    try {
      const root = linuxProcess(child.pid);
      if (root) tree.set(root.pid, root.start);
    } catch {}
    linuxTrees.set(child, tree);
  }
  if (process.platform !== "win32" && owner === "bot") {
    rememberEngineSession(child);
    engineMemory.track(child);
  }

  // On Windows a stdin write between taskkill and pipe close errors asynchronously; unlistened, that crashes the harness.
  child.stdin?.on("error", () => {});
  return child;
}

const EXEC_KILL_GRACE_MS = 2_000;

/** A plain `spawn` of a program already resolved, which on a Cloud home is checked and boxed like any other helper. */
export function spawnHelper(resolved: ResolvedSpawn, opts: SpawnOptions): ChildProcess {
  return guardsPrograms() ? spawnResolved(resolved, opts) : spawn(resolved.command, resolved.args, { ...opts, windowsHide: true });
}

/** `input` is written to the program, whose stdin then ends (a Cloud home's run only: execFile hands its caller the child). */
export type ExecCliOptions = ExecFileOptions & Pick<BoxSpawnOptions, "host" | "helper"> & { input?: string };

type ExecDone = (err: Error | null, stdout: string, stderr?: string) => void;

export function execCli(
  cli: string,
  args: string[],
  opts: ExecCliOptions,
  cb: ExecDone,
): void {
  if (guardsPrograms()) return execContained(cli, args, opts, cb);
  const resolved = resolveCli(cli, args);
  try {
    assertSafeCliArgv(resolved);
  } catch (error) {
    queueMicrotask(() => cb(error instanceof Error ? error : new Error(String(error)), "", ""));
    return;
  }
  let escalate: NodeJS.Timeout | undefined;
  let deadline: NodeJS.Timeout | undefined;
  let timedOut = false;
  let child: ChildProcess;
  try {
    child = execFile(resolved.command, resolved.args, { ...opts, windowsHide: true, encoding: "utf8" }, (err, stdout, stderr) => {
      clearTimeout(escalate);
      clearTimeout(deadline);
      cb(err ?? (timedOut ? cutOffError(cli, opts.timeout) : null), stdout, stderr);
    });
  } catch (error) {
    // Node throws EINVAL (not an "error" event) for a .cmd/.bat it will not start without a shell
    queueMicrotask(() => cb(error instanceof Error ? error : new Error(String(error)), "", ""));
    return;
  }
  // Node (24) calls back only once the child exits, and a CLI wrapper that traps SIGTERM outlives the timeout's signal.
  // Only the child is stopped: execFile starts no process group, so a grandchild that ignores SIGTERM can outlive it.
  // When its timeout fires after the child exited but before Node saw the exit, Node (24) drops the output and still
  // reports success; this timer is queued just after Node's, so it marks that run as timed out.
  if (opts.timeout) {
    escalate = setTimeout(() => void killCliTree(child, 0), opts.timeout + EXEC_KILL_GRACE_MS);
    escalate.unref?.();
    deadline = setTimeout(() => {
      timedOut = true;
    }, opts.timeout);
    deadline.unref?.();
  }
}

const EXEC_MAX_BUFFER = 1024 * 1024;

/** `execFile` on a Cloud home, through spawnCli: execFile can hand a box no extra descriptor and starts no group, so what
 * the program started could outlive it. Errors carry the fields execFile gives them. */
function execContained(cli: string, args: string[], opts: ExecCliOptions, cb: ExecDone): void {
  const { timeout = 0, maxBuffer = EXEC_MAX_BUFFER, killSignal, encoding: _encoding, input, ...rest } = opts;
  let child: ReturnType<typeof spawnCli>;
  try {
    child = spawnCli(cli, args, { ...rest, stdio: ["pipe", "pipe", "pipe"] });
  } catch (error) {
    queueMicrotask(() => cb(error instanceof Error ? error : new Error(String(error)), "", ""));
    return;
  }
  child.stdin.end(input);
  const out = { stdout: "", stderr: "" };
  let done = false, cut: Error | null = null;
  const finish = (error: Error | null) => {
    if (done) return;
    done = true;
    clearTimeout(deadline);
    cb(error && Object.assign(error, { cmd: [cli, ...args].join(" "), stdout: out.stdout, stderr: out.stderr }), out.stdout, out.stderr);
  };
  const stop = (error: Error) => {
    if (cut || done) return;
    cut = error;
    // its pipes may be held by something that will not stop: answer once the stop was tried
    void killCliTree(child, killSignal === "SIGKILL" ? 0 : EXEC_KILL_GRACE_MS).finally(() => finish(error));
  };
  const deadline = timeout ? setTimeout(() => stop(cutOffError(cli, timeout)), timeout) : undefined;
  deadline?.unref?.();
  for (const name of ["stdout", "stderr"] as const) {
    child[name].setEncoding("utf8").on("data", (chunk: string) => {
      const room = maxBuffer - out[name].length;
      out[name] += chunk.slice(0, room);
      if (chunk.length > room) stop(Object.assign(new RangeError(`${name} maxBuffer length exceeded`), { code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER" }));
    });
  }
  child.once("error", (error) => finish(error));
  child.once("close", (code, signal) => finish(cut ?? (code === 0 ? null
    : Object.assign(new Error(`Command failed: ${[cli, ...args].join(" ")}\n${out.stderr}`), { code, signal, killed: false }))));
}

function cutOffError(cli: string, timeout: number | undefined): Error {
  return Object.assign(new Error(`${cli} timed out after ${timeout} ms`), { killed: true, code: null, signal: null });
}

/** Concurrent probes on a busy machine can outlast the timeout, so a CLI that answered before keeps its last version. */
export function cliVersionReader(cli: string): (err: Error | null, stdout: string) => { version: string } | { reason: string } {
  let last: string | null = null;
  return (err, stdout) => {
    const version = err ? "" : stdout.trim();
    if (version) return { version: (last = version) };
    const failure = err as (NodeJS.ErrnoException & { killed?: boolean }) | null;
    const timedOut = failure?.killed === true && typeof failure.code !== "string";
    if (timedOut && last) return { version: last };
    return { reason: timedOut ? `\`${cli}\` took longer than 8 seconds to answer --version. The machine may be busy; check again.` : `\`${cli}\` CLI not found` };
  };
}

/** Node reports a missing cwd as the CLI's own ENOENT, so pass `cwd` to tell a moved folder from a missing CLI. */
type SpawnFailure = { message: string; setup: boolean };

export function describeSpawnFailure(err: NodeJS.ErrnoException, cli: string, cwd?: string): SpawnFailure {
  if (err.code === "ENOENT") {
    if (cwd && !existsSync(cwd))
      return { message: `This bot's folder ${basename(cwd) || cwd} was moved or deleted. Pick a folder in the bot's settings.`, setup: false };
    return { message: `\`${cli}\` isn't installed, or isn't on this app's PATH`, setup: true };
  }
  // Windows, for a .cmd that is missing or whose program is: there is nothing to start
  if (err.code === "EINVAL" && err.syscall === "spawn") return { message: `\`${cli}\` isn't installed, or isn't on this app's PATH`, setup: true };
  if (err.code === "EACCES" || err.code === "EPERM")
    return { message: `\`${cli}\` isn't executable: check its file permissions`, setup: true };
  if (err.code === "ENAMETOOLONG")
    return {
      message: `\`${cli}\` received too much launch data for Windows; update this provider or pass its prompt through stdin/a file`,
      setup: false,
    };
  return { message: `spawn failed: ${err.message}`, setup: false };
}

/** timeoutMs is the TERM grace; SIGKILL gets one more second. Linux also stops captured detached descendants. */
export function killCliTree(child: ChildProcess, timeoutMs = 5_000): Promise<boolean> {
  const existing = stopping.get(child);
  if (existing) return existing;
  const pid = child.pid;
  if (!pid) return Promise.resolve(true);
  if (!Number.isInteger(pid) || pid <= 1 || pid === process.pid) return Promise.resolve(false);

  captureCliTree(child);
  const run = stopCliTree(child, pid, Number.isFinite(timeoutMs) ? Math.max(0, timeoutMs) : 5_000);
  stopping.set(child, run);
  // Remember success, so a delayed caller cannot signal a reused PID/group.
  void run.then((stopped) => { if (!stopped) stopping.delete(child); });
  return run;
}

/** Waits up to graceMs for the child to close by itself, then stops its tree. */
export function closedOrKilled(child: ChildProcess, graceMs = 5_000): Promise<boolean> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise<boolean>((resolveStop) => {
    const done = () => { clearTimeout(timer); resolveStop(true); };
    child.once("close", done);
    const timer = setTimeout(() => {
      child.off("close", done);
      void killCliTree(child).then(resolveStop, () => resolveStop(false));
    }, graceMs);
    timer.unref?.();
  });
}

async function stopCliTree(child: ChildProcess, pid: number, timeoutMs: number): Promise<boolean> {
  const exited = () => child.exitCode !== null || child.signalCode !== null;
  if (process.platform !== "win32") {
    const group = cliGroups.has(child);
    const settled = () => {
      if (!exited() || !linuxDescendantsStopped(child)) return false;
      if (!group || linuxRootIdentityMatches(child) === false) return true;
      if (linuxRootIdentityMatches(child) === undefined) return false;
      try {
        process.kill(-pid, 0);
        return false;
      } catch (error) {
        // EPERM and other failures do not prove that the group is gone.
        return (error as NodeJS.ErrnoException).code === "ESRCH";
      }
    };
    const signal = (value: NodeJS.Signals) => {
      captureCliTree(child);
      signalLinuxDescendants(child, value);
      try {
        if (group && (!exited() || linuxRootIdentityMatches(child) === true)) process.kill(-pid, value);
        else if (!group && !exited()) child.kill(value);
      } catch {
        if (!exited()) {
          try { child.kill(value); } catch {}
        }
      }
    };
    const wait = async (ms: number) => {
      const deadline = Date.now() + ms;
      while (!settled()) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          // Timers run before libuv's poll phase reads SIGCHLD: a blocked loop reaches the deadline with the exit unread.
          await new Promise((resolve) => setImmediate(resolve));
          return settled();
        }
        await exitOrDelay(child, Math.min(25, remaining));
      }
      return true;
    };
    if (settled()) return true;
    signal("SIGTERM");
    if (await wait(timeoutMs)) return true;
    signal("SIGKILL");
    return wait(1_000);
  }

  if (exited()) return true;

  return new Promise((resolve) => {
    let timer: NodeJS.Timeout;
    let finished = false;
    const done = (stopped: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      child.off("close", closed);
      child.off("exit", closed);
      resolve(stopped);
    };
    const closed = () => done(true);
    child.once("close", closed);
    // as on macOS and Linux, the forced stop gets one more second than the grace, so a grace of 0 still sees taskkill finish
    timer = setTimeout(() => done(false), timeoutMs + 1_000);
    timer.unref?.();

    execFile("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, (err) => {
      if (finished) return;
      if (!err) {
        // taskkill can finish before Node sees the exit, and callers may rename the executable at once: wait for both, not for inherited pipes.
        if (exited()) done(true);
        else child.once("exit", closed);
        return;
      }
      try {
        child.kill();
      } catch {
      }
      // taskkill /T also fails when one process in the tree could not be stopped; that one may still hold the pipes the CLI
      // inherited, so "close" never comes. The CLI itself exiting is what counts.
      if (exited()) done(true);
      else child.once("exit", closed);
    });
  });
}

function exitOrDelay(child: ChildProcess, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      child.off("exit", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    child.once("exit", done);
  });
}

/** True once the process itself has exited, within `ms`; members it left in its group are not counted. */
export async function waitForExit(child: ChildProcess, ms: number): Promise<boolean> {
  const exited = () => child.exitCode !== null || child.signalCode !== null;
  const deadline = Date.now() + ms;
  while (!exited() && Date.now() < deadline) await exitOrDelay(child, Math.min(250, deadline - Date.now()));
  if (!exited()) await new Promise((resolve) => setImmediate(resolve));
  return exited();
}

/** Unix socket on POSIX, named pipe on Windows (Node cannot listen on a filesystem socket path there: EACCES). */
export function brokerSocketPath(dataDir: string, tag: string): string {
  return process.platform === "win32"
    // Named pipes share a global namespace that DATA_DIR cannot isolate.
    ? `\\\\.\\pipe\\duskbot-perm-${process.pid}-${tag}`
    : join(dataDir, `perm-${tag}.sock`);
}
