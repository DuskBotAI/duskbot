// The last line on a Cloud home (docs/bot-box.md): a program still running there after what started it has ended is
// stopped. Everything the server starts is its child until it exits, and what runs in a box ends with the box, so a
// program of the server's user, in the home's own cgroup, whose parent is gone belongs to nothing. What the server keeps
// that way on purpose (the edge, the browser engine and its Chrome, a shared SSH connection) is known by the file it
// runs, which only root or the app can write.
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { basename } from "node:path";

import { appInstalled, programPlace } from "./host-programs.ts";

export const ORPHAN_SWEEP_MS = 20_000;
/** Each pass stops what the last one's stop let start again. */
const PASSES = 5;

export interface HomeProcess { pid: number; ppid: number; session: number; start: string; name: string; uid: number }

export interface SweepHost {
  /** Every process of this home's cgroup. */
  processes(): HomeProcess[];
  /** The file a process runs, or null when it cannot be read. */
  program(pid: number): string | null;
  /** Whether that file is one only root or the app can write. */
  trusted(file: string): boolean;
  args(pid: number): string;
  kill(pid: number): void;
  self: { pid: number; ppid: number; uid: number };
}

export interface SweepOptions {
  host?: SweepHost;
  /** Sessions still in use though their first process may be gone: running turns, and jobs a person started. */
  sessions(): Iterable<number>;
  /** The folder of the server's shared SSH connections. */
  sshDir: string;
  log?: (line: string) => void;
}

/** Programs that go on without a parent by design, by the name of the file they run. */
const KEPT = /^(?:caddy|agent-browser(?:-[\w.-]+)?|chrome|chromium|chrome-headless-shell|headless_shell|chrome_crashpad_handler|chrome-sandbox)$/;

function kept(process: HomeProcess, host: SweepHost, sshDir: string): boolean {
  const file = host.program(process.pid);
  if (!file || !host.trusted(file)) return false;
  // ssh names a shared connection's process after its socket
  return KEPT.test(basename(file).replace(/ \(deleted\)$/, "")) || (basename(file) === "ssh" && host.args(process.pid).includes(sshDir));
}

/** The processes nothing owns: of the server's user, their parent gone, and not kept or in a session still in use. */
export function orphans(all: readonly HomeProcess[], options: Pick<SweepOptions, "sessions" | "sshDir"> & { host: SweepHost }): HomeProcess[] {
  const { host } = options, { self } = host, sessions = new Set(options.sessions());
  // what ran before the server's supervisor did is not the home's: a shell, or the agent that started all this
  const first = all.find((one) => one.pid === self.ppid && one.pid !== 1) ?? all.find((one) => one.pid === self.pid);
  const older = (one: HomeProcess) => first !== undefined && Number(one.start) < Number(first.start);
  return all.filter((one) => one.ppid === 1 && one.uid === self.uid && one.pid !== self.pid && one.pid !== self.ppid
    && !older(one) && !sessions.has(one.session) && !kept(one, host, options.sshDir));
}

const identity = (one: HomeProcess) => `${one.pid}:${one.start}`;
/** A program names itself, so its name is only ever logged as a plain word. */
const plainName = (name: string) => name.replace(/[^\w.-]/g, "").slice(0, 15) || "unnamed";

export function createOrphanSweep(options: SweepOptions) {
  const host = options.host ?? linuxHost();
  const log = options.log ?? ((line: string) => console.warn(line));
  let seen = new Set<string>();
  /** Ends what was already parentless on the pass before, with everything it started: a program on its way out, or handing
   * over to its daemon, is parentless for a moment. Answers the names of what it ended. */
  const sweep = (): string[] => {
    const parentless = orphans(host.processes(), { ...options, host });
    const due = new Map(parentless.filter((one) => seen.has(identity(one))).map((one) => [identity(one), one]));
    seen = new Set(parentless.map(identity));
    for (let pass = 0; due.size && pass < PASSES; pass += 1) {
      const all = host.processes(), sessions = new Set([...due.values()].map((one) => one.session));
      const again = new Set(orphans(all, { ...options, host }).filter((one) => sessions.has(one.session)).map((one) => one.pid));
      const family = new Map(all.filter((one) => due.has(identity(one)) || again.has(one.pid)).map((one) => [one.pid, one]));
      for (let grew = true; grew;) {
        grew = false;
        for (const one of all) if (!family.has(one.pid) && family.has(one.ppid) && one.uid === host.self.uid) { family.set(one.pid, one); grew = true; }
      }
      if (!family.size) break;
      // parents come first, so what restarts a program is gone before the program is
      for (const one of family.values()) { due.set(identity(one), one); host.kill(one.pid); }
    }
    const names = [...new Set([...due.values()].map((one) => plainName(one.name)))].sort();
    if (names.length) log(`cloud home: ended ${due.size} program${due.size === 1 ? "" : "s"} left running with nothing behind ${due.size === 1 ? "it" : "them"}: ${names.join(", ")}`);
    return names;
  };
  let timer: NodeJS.Timeout | undefined;
  return {
    sweep,
    start(everyMs = ORPHAN_SWEEP_MS): void {
      timer ??= setInterval(() => { try { sweep(); } catch (error) { log(`cloud home: the program sweep failed: ${error instanceof Error ? error.message : String(error)}`); } }, everyMs);
      timer.unref();
    },
    stop(): void { clearInterval(timer); timer = undefined; },
  };
}

/** The cgroup v2 path of a process, or null. */
function cgroupOf(pid: number | "self"): string | null {
  try { return /^0::(.*)$/m.exec(readFileSync(`/proc/${pid}/cgroup`, "utf8"))?.[1] ?? null; } catch { return null; }
}

function linuxHost(): SweepHost {
  const uid = process.getuid?.() ?? -1;
  return {
    self: { pid: process.pid, ppid: process.ppid, uid },
    processes() {
      const own = cgroupOf("self");
      if (own === null) return [];
      return readdirSync("/proc").filter((name) => /^\d+$/.test(name)).flatMap((name): HomeProcess[] => {
        const pid = Number(name);
        try {
          const group = cgroupOf(pid);
          if (group !== own && !group?.startsWith(`${own === "/" ? "" : own}/`)) return [];
          const stat = readFileSync(`/proc/${name}/stat`, "utf8"), end = stat.lastIndexOf(")");
          const fields = stat.slice(end + 2).split(" ");
          if (fields[0] === "Z" || fields[0] === "X") return [];
          return [{ pid, ppid: Number(fields[1]), session: Number(fields[3]), start: fields[19] ?? "", name: stat.slice(stat.indexOf("(") + 1, end), uid: lstatSync(`/proc/${name}`).uid }];
        } catch { return []; }
      });
    },
    program(pid) { try { return readlinkSync(`/proc/${pid}/exe`); } catch { return null; } },
    // an update may have removed the version a browser still runs
    trusted: (file) => appInstalled(file.replace(/ \(deleted\)$/, "")) || programPlace(file) !== null,
    args(pid) { try { return readFileSync(`/proc/${pid}/cmdline`, "utf8").replaceAll("\0", " "); } catch { return ""; } },
    kill(pid) { if (pid > 1 && pid !== process.pid) try { process.kill(pid, "SIGKILL"); } catch { /* already gone */ } },
  };
}
