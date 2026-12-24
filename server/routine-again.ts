import type { AppConfig } from "./config.ts";
import type { Routine, RoutineRun } from "./routines.ts";

/** Runs in a row that may each set their routine to run again; the run after the last one has to end without. */
export const AGAIN_PER_RUN = 3;
export const AGAIN_PER_DAY_DEFAULT = 6;
export const AGAIN_PER_DAY_MAX = 24;
export const AGAIN_MAX_MINUTES = 24 * 60;
const DAY_MS = 24 * 60 * 60_000;

export const ROUTINE_AGAIN_MESSAGES = {
  notInRun: "trigger action=again works only inside a run of an automation with a schedule or its own address: it runs that automation once more later.",
  minutes: `in_minutes: a whole number of minutes from 1 to ${AGAIN_MAX_MINUTES}.`,
  test: "A test run does not set another run.",
  paused: "This automation is paused, so it does not run again.",
  off: "Automations setting their own next run is switched off on this computer.",
  chain: `This automation has already set itself to run again ${AGAIN_PER_RUN} times in a row. Finish this run; its next scheduled run carries on.`,
} as const;
const dayCap = (cap: number) => `This automation has already set itself to run again ${cap} times in the last 24 hours, its limit. Finish this run; its next scheduled run carries on.`;

/** `features.routineWakeAgain`: times a day one routine may set itself to run again; 0 turns it off. */
export const againPerDay = (cfg: Pick<AppConfig, "features">): number => cfg.features?.routineWakeAgain ?? AGAIN_PER_DAY_DEFAULT;

export type AgainOutcome = { kind: "set" | "already"; run: RoutineRun } | { kind: "refused"; status: number; error: string };

/** Null when `run` may set its routine to run once more; otherwise the one it already set, or why not. */
export function againRefusal(run: RoutineRun | undefined, routine: Routine | undefined, runs: readonly RoutineRun[], perDay: number, now: number): AgainOutcome | null {
  const refused = (status: number, error: string): AgainOutcome => ({ kind: "refused", status, error });
  if (!run || !routine || routine.target !== "bot" || !["running", "waiting"].includes(run.status)) return refused(403, ROUTINE_AGAIN_MESSAGES.notInRun);
  if (run.dryRun) return refused(409, ROUTINE_AGAIN_MESSAGES.test);
  if (!routine.enabled) return refused(409, ROUTINE_AGAIN_MESSAGES.paused);
  if (perDay <= 0) return refused(403, ROUTINE_AGAIN_MESSAGES.off);
  const already = runs.find((one) => one.againOf === run.id && one.status === "queued");
  if (already) return { kind: "already", run: already };
  if ((run.againHops ?? 0) >= AGAIN_PER_RUN) return refused(429, ROUTINE_AGAIN_MESSAGES.chain);
  const today = runs.filter((one) => one.routineId === routine.id && one.againOf && one.createdAt > now - DAY_MS).length;
  return today >= perDay ? refused(429, dayCap(perDay)) : null;
}

/** trigger action=again from a routine run. Null for any other trigger request. */
export function routineAgainRequest(body: unknown, run: RoutineRun | null, scheduleAgain: (run: RoutineRun, at: number) => AgainOutcome, now: number): { status: number; body: Record<string, unknown> } | null {
  if (!body || typeof body !== "object" || (body as { action?: unknown }).action !== "again") return null;
  if (!run) return { status: 403, body: { error: ROUTINE_AGAIN_MESSAGES.notInRun } };
  const minutes = (body as { in_minutes?: unknown }).in_minutes;
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > AGAIN_MAX_MINUTES) return { status: 400, body: { error: ROUTINE_AGAIN_MESSAGES.minutes } };
  const outcome = scheduleAgain(run, now + minutes * 60_000);
  if (outcome.kind === "refused") return { status: outcome.status, body: { error: outcome.error } };
  const when = new Date(outcome.run.retryAt ?? outcome.run.scheduledFor).toISOString();
  return outcome.kind === "already"
    ? { status: 200, body: { text: `This run already set “${outcome.run.routineName}” to run again at ${when}; that stays.` } }
    : { status: 201, body: { text: `Set: “${outcome.run.routineName}” runs again at ${when}. That run does not see this one: keep what it should check in a note (action=note). Finish this run as usual.` } };
}
