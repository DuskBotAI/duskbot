// Which processes run each copy of Claude Code, so a copy is never swapped under one, and none starts while it is swapped.
import type { ChildProcess } from "node:child_process";
import { readlinkSync, realpathSync } from "node:fs";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { claudeCopy } from "./claude-install.ts";
import { augmentedPath, findCliCandidates } from "./env-path.ts";

/** Longer than a background call may take (a minute), so one that runs always gets to finish. */
export const CLAUDE_QUIET_MS = 75_000;

const running = new Map<string, Set<ChildProcess>>();
interface Swap { copy: string; seat: string; done: Promise<void> }
const swaps = new Set<Swap>();

export function trackClaude<T extends ChildProcess>(cli: string, child: T): T {
  const copy = claudeCopy(cli), all = running.get(copy) ?? new Set();
  running.set(copy, all.add(child));
  const gone = () => { all.delete(child); };
  child.once("close", gone);
  child.once("error", gone);
  return child;
}

/** A command's place, the same while nothing is there; npm's three Windows commands share one. */
function seatOf(path: string): string {
  let dir = dirname(path);
  try { dir = realpathSync.native(dir); } catch {}
  return process.platform === "win32" ? join(dir, basename(path).replace(/\.(?:cmd|ps1|exe|bat)$/i, "")).toLowerCase() : join(dir, basename(path));
}

/** Whether `cli` starts the copy being replaced, also in the moment its command is missing. */
function starts(cli: string, { copy, seat }: Swap): boolean {
  if (claudeCopy(cli) === copy) return true;
  if (!/[/\\]/.test(cli)) {
    for (const dir of augmentedPath().split(delimiter).filter(Boolean)) {
      if (seatOf(join(dir, cli)) === seat) return true;
      if (findCliCandidates(cli, dir).length) return false;
    }
    return false;
  }
  for (let path = cli, links = 0; links < 10; links += 1) {
    if (seatOf(path) === seat) return true;
    try { path = resolve(dirname(path), readlinkSync(path)); } catch { return false; }
  }
  return false;
}

/** Resolves once the copy `cli` starts is not being replaced; await it right before a start. */
export async function claudeFree(cli: string): Promise<void> {
  for (let swap; (swap = [...swaps].find((one) => starts(cli, one))); ) await swap.done;
}

/** Holds new starts of this copy back and waits for the ones that run; the answer lets go again. Rejects, holding nothing,
 * when one does not end in time. */
export async function quietClaude(cli: string, waitMs = CLAUDE_QUIET_MS): Promise<() => void> {
  const copy = claudeCopy(cli);
  let letGo = () => {};
  const swap: Swap = { copy, seat: seatOf(cli), done: new Promise<void>((resolve) => { letGo = resolve; }) };
  swaps.add(swap);
  const release = () => { swaps.delete(swap); letGo(); };
  const until = Date.now() + waitMs;
  // one that was let through a moment ago is tracked by the next round
  do {
    if (Date.now() >= until) {
      release();
      throw new Error("a call to Claude is still running on this copy");
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  } while ([...running.get(copy) ?? []].some((child) => child.exitCode === null && child.signalCode === null));
  return release;
}
