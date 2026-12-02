// A schedule that kept checking a connected app can hand its work to that app's event: the new automation starts only
// when the event happens, and the schedule is paused, never deleted, so Undo turns it back on as it was.
import type { Routine } from "./routines.ts";

/** What the switch needs from the routine engine. */
export interface ReplacedSchedules {
  get(id: string): Routine | null;
  /** Whether a webhook address runs this schedule: other apps call it, and an app event would not answer them. */
  hasAddress(id: string): boolean;
  setEnabled(id: string, enabled: boolean): Routine | null;
}

/** Why this schedule keeps its clock, in a sentence for the bot; null when an app event may take its work. */
export function whyScheduleStays(routine: Routine, hasAddress: boolean): string | null {
  const name = `“${routine.name}”`;
  if (routine.target !== "bot") return `${name} runs a room's goal, so it keeps its schedule.`;
  if (routine.schedule.type === "once" || routine.schedule.type === "limit_reset") return `${name} runs at one moment, not to watch for something new, so it keeps its schedule.`;
  if (routine.deliver === "brief") return `${name} writes the daily brief, so it keeps its schedule.`;
  if (routine.checks?.length || routine.probe) return `${name} already checks in plain code and starts the AI only when something changed, so it keeps its schedule.`;
  if (routine.chain) return `${name} is part of a chain of routines, so it keeps its schedule.`;
  if (hasAddress) return `${name} has an address other apps call, so it keeps its schedule.`;
  return null;
}
