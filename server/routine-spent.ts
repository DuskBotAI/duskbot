import { isSpentOnceRoutine } from "../shared/routines.ts";
import type { Routine, RoutineRun } from "./routines.ts";

/** One-time routines that are done: their time passed, nothing of them is still to come or under way, any failure was
 * seen, and no other routine reads from or runs after them. Each is removed with `remove`; its runs stay in history. */
export function removeSpentOnce(routines: readonly Routine[], runs: readonly RoutineRun[], now: number, remove: (id: string) => void): void {
  const linked = new Set(routines.flatMap((routine) => [...(routine.chain?.readFrom ?? []), ...(routine.chain?.after ?? [])]));
  const spent = routines.filter((routine) => routine.schedule.type === "once" && routine.nextRunAt == null && !linked.has(routine.id) &&
    isSpentOnceRoutine(routine, runs, now)).map((routine) => routine.id);
  for (const id of spent) {
    try { remove(id); } catch (error) { console.error(`routines: could not remove the finished one-time routine ${id}`, error); }
  }
}
