import type { RoutineManager, RoutineRun } from "./routines.ts";

/** A person's Run now: the run of this routine already queued or working answers it, so presses never stack runs. A
 * repeat set for later by the routine itself does not count. */
export function runNowOnce(manager: Pick<RoutineManager, "listRuns" | "runNow">, routineId: string, dryRun = false, now = Date.now()): RoutineRun | null {
  const underway = manager.listRuns().find((run) => run.routineId === routineId && ["queued", "running", "waiting"].includes(run.status) &&
    Boolean(run.dryRun) === dryRun && !(run.againOf && (run.retryAt ?? 0) > now));
  return underway ?? manager.runNow(routineId, undefined, dryRun);
}
