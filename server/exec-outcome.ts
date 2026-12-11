/** Why a bot's command stopped before it finished on its own. */
export type ExecStop = "timeout" | "memory" | "killed";

const EXEC_OUTPUT_LIMIT = 20_000;

/** The line standing in for the middle of a long output: how much is gone and the one way to read it, since running
 * the same command again prints the same cut. */
export function execOmission(chars: number): string {
  return `[… ${chars} characters omitted here. To read them, run the command again with its output saved to a file (… > out.txt 2>&1), then read just the part you need: grep -n 'word' out.txt, sed -n '200,300p' out.txt or tail -n 100 out.txt. …]`;
}

export function clipExecOutput(text: string, limit = EXEC_OUTPUT_LIMIT): string {
  if (text.length <= limit) return text;
  const head = Math.floor(limit / 5);
  return `${text.slice(0, head)}\n${execOmission(text.length - limit)}\n${text.slice(text.length - (limit - head))}`;
}

const SIGKILL_EXIT = 137;
const TIMEOUT_EXIT = 124;

/** Reads the box's own memory cgroup before and after the command (cgroup v2, else v1; gVisor may have neither). */
const MEMORY_PROBE =
  'k() { { sed -n "s/^oom_kill //p" /sys/fs/cgroup/memory.events || sed -n "s/^oom_kill //p" /sys/fs/cgroup/memory/memory.oom_control; } 2>/dev/null | head -n 1; }; ' +
  'l() { cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory/memory.limit_in_bytes 2>/dev/null | head -n 1; }; ';

/** `sh -c` script for `<script> dusk-exec <seconds> <command> <marker>`: runs the command under `timeout` and ends stderr
 * with `<marker><exit code> <oom kills before> <oom kills after> <memory limit>`, "-" for what the box can't tell. */
export const EXEC_WRAPPER = MEMORY_PROBE +
  'b=$(k); timeout -k 5 "$1" sh -lc "$2"; code=$?; a=$(k); m=$(l); printf "\\n%s%s %s %s %s\\n" "$3" "$code" "${b:--}" "${a:--}" "${m:--}" >&2';

export interface ExecMemory { oomKillsBefore: number | null; oomKillsAfter: number | null; limitBytes: number | null }

const count = (field: string | undefined) => field && /^\d+$/.test(field) ? Number(field) : null;

/** The fields after the marker: the exit code (1 when unreadable) and what the box said about its memory. */
export function parseExecMarker(rest: string): { exitCode: number; memory: ExecMemory } {
  const [code, before, after, limit] = rest.trim().split(/\s+/);
  const exitCode = Number.parseInt(code ?? "", 10);
  return {
    exitCode: Number.isInteger(exitCode) ? exitCode : 1,
    memory: { oomKillsBefore: count(before), oomKillsAfter: count(after), limitBytes: count(limit) },
  };
}

/**
 * `timeout -k 5` exits 124 at its limit, or 137 when the command also ignored SIGTERM, so 137 alone says only "SIGKILL".
 * Before the limit that SIGKILL came from elsewhere, almost always the kernel's OOM killer; the box's own oom_kill count
 * confirms it where the cgroup can be read.
 */
export function execStop(input: { exitCode: number; seconds: number; ranMs: number; memory?: ExecMemory }): ExecStop | null {
  if (input.exitCode === 0) return null;
  const { oomKillsBefore: before = null, oomKillsAfter: after = null } = input.memory ?? {};
  // a count that grew while the command failed some other way was another process's kill: the command's own error stands
  if (input.exitCode === SIGKILL_EXIT && before !== null && after !== null && after > before) return "memory";
  if (input.exitCode === TIMEOUT_EXIT) return "timeout";
  if (input.exitCode !== SIGKILL_EXIT) return null;
  return input.ranMs >= input.seconds * 1000 ? "timeout" : "killed";
}

const gb = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(1).replace(/\.0$/, "")} GB`;
const LIGHTER =
  "Run less at once, then try again: one install or build at a time, npm install --maxsockets=2 (or pnpm --network-concurrency=2), " +
  "NODE_OPTIONS=--max-old-space-size=1024 for a Node build, make -j1 or cargo build -j1, and close browser tabs you no longer need. " +
  "Running the same command again unchanged will most likely be killed again.";

/** The first line of a stopped command's tool result: what happened and what the bot can change. */
export function execStopText(stop: ExecStop, limitBytes?: number | null): string {
  if (stop === "timeout") return "The command was stopped: it ran past its time limit.";
  const limit = limitBytes && limitBytes < 2 ** 60 ? ` (${gb(limitBytes)} limit, shared with everything else running there)` : "";
  if (stop === "memory") return `The command was killed: the computer ran out of memory${limit}. ${LIGHTER}`;
  return `The command was killed (signal 9) before its time limit, most likely because the computer ran out of memory${limit}. ${LIGHTER}`;
}
