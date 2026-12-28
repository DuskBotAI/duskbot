// Which processes run each copy of Claude Code, so a copy is never swapped under one, and none starts while it is swapped.
import type { ChildProcess } from "node:child_process";
import { claudeCopy } from "./claude-install.ts";

/** Longer than a background call may take (a minute), so one that runs always gets to finish. */
export const CLAUDE_QUIET_MS = 75_000;

const running = new Map<string, Set<ChildProcess>>();
/** Any copy: while one is swapped its command may be missing, so a start cannot tell which copy it would get. */
const swaps = new Set<Promise<void>>();

export function trackClaude<T extends ChildProcess>(cli: string, child: T): T {
  const copy = claudeCopy(cli), all = running.get(copy) ?? new Set();
  running.set(copy, all.add(child));
  const gone = () => { all.delete(child); };
  child.once("close", gone);
  child.once("error", gone);
  return child;
}

/** Resolves once no swap is under way; await it right before a start. */
export async function claudeFree(): Promise<void> {
  while (swaps.size) await Promise.all(swaps);
}

/** Holds new starts back and waits for the ones that run this copy; the answer lets go again. Rejects, holding nothing,
 * when one does not end in time. */
export async function quietClaude(cli: string, waitMs = CLAUDE_QUIET_MS): Promise<() => void> {
  const copy = claudeCopy(cli);
  let letGo = () => {};
  const swap = new Promise<void>((resolve) => { letGo = resolve; });
  swaps.add(swap);
  const release = () => { swaps.delete(swap); letGo(); };
  const until = Date.now() + waitMs;
  while ([...running.get(copy) ?? []].some((child) => child.exitCode === null && child.signalCode === null)) {
    if (Date.now() >= until) {
      release();
      throw new Error("a call to Claude is still running on this copy");
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return release;
}
