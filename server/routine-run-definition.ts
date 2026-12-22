import { cloneAttachments } from "./routine-attachments.ts";
import { cloneSchedule } from "./routine-schedules.ts";
import type { Routine, RoutineManager, RoutineManagerOptions, RoutineRequestOwner, RoutineRun, RoutineTarget } from "./routines.ts";

export type ResultsThreadAllocation = { botId: string; threadId: string };

export function cloneRoutine(routine: Routine): Routine {
  return { ...routine, schedule: cloneSchedule(routine.schedule), attachments: cloneAttachments(routine.attachments) };
}

export const routineRequestOwnerKey = (owner: RoutineRequestOwner): string => JSON.stringify([owner.requestId, owner.messageId, owner.botId, owner.threadId]);

export function cloneRun(run: RoutineRun): RoutineRun {
  return {
    ...run,
    ...(run.asked ? { asked: structuredClone(run.asked) } : {}),
    attachments: cloneAttachments(run.attachments),
    denials: run.denials ? [...run.denials] : undefined,
  };
}

export function resolveRoutineResultsThread(
  routine: Routine,
  resolve: RoutineManagerOptions["resolveResultsThread"],
  allocations: ResultsThreadAllocation[],
  now: number,
): string | undefined {
  if (routine.target !== "bot" || !resolve) return routine.resultsThreadId;
  // the chat a routine was made in, never the one a Run now came from: a run's destination is saved as the routine's
  const destination = resolve(routine, false);
  const own = destination?.main ? undefined : destination?.threadId;
  if (own !== routine.resultsThreadId) {
    if (own) allocations.push({ botId: routine.botId, threadId: own });
    if (own) routine.resultsThreadId = own;
    else delete routine.resultsThreadId;
    routine.updatedAt = Math.max(now, routine.updatedAt + 1);
  }
  return destination?.threadId;
}

export function routineRunDefinition(routine: Routine): Pick<RoutineRun,
  "routineName" | "prompt" | "durationMinutes" | "timeoutMinutes" | "attachments" | "target" | "groupId" | "botId" | "runOn" | "access" | "deliver"> {
  return {
    routineName: routine.name,
    prompt: routine.prompt,
    durationMinutes: routine.durationMinutes,
    ...(routine.timeoutMinutes === undefined ? {} : { timeoutMinutes: routine.timeoutMinutes }),
    attachments: cloneAttachments(routine.attachments),
    target: routine.target,
    groupId: routine.groupId,
    botId: routine.botId,
    runOn: routine.runOn ?? "maus",
    access: routine.access,
    deliver: routine.deliver,
  };
}

/** A bot's run works in its starred chat, as any message there would. A room goal, a run whose answer goes to the brief, a
 * read-and-draft run and a run of words from outside (a webhook, an app's event) keep a conversation of their own and
 * report into that chat. A wait's follow-up and another routine's hand-on are the bot's own work and join it.
 * Security invariant: a read-and-draft run is confined by its conversation (server/read-and-draft.ts), and outside words
 * stay in the conversation they came into (server/host/outside-lineage.ts), so neither joins one a person works in. */
export function runWorksInChat(run: Pick<RoutineRun, "target" | "triggerSource" | "eventSource" | "deliver" | "access">): boolean {
  if (run.target !== "bot" || run.deliver === "brief" || run.access === "read-and-draft") return false;
  return run.triggerSource !== "webhook" || run.eventSource === "wait" || run.eventSource === "routine";
}

/** The run worked in a conversation of its own, not one it joined, so that conversation stays the run's once it ends. */
export function ranApart(run: Pick<RoutineRun, "threadId" | "resultsThreadId" | "sourceThreadId">): boolean {
  return Boolean(run.threadId) && run.threadId !== run.resultsThreadId && run.threadId !== run.sourceThreadId;
}

export function missingTargetMessage(target: RoutineTarget): string {
  return target === "room-goal" ? "The assigned room or coordinator no longer exists" : "The assigned bot no longer exists";
}

/** An edit that points a routine at a bot or room, or turns it on, needs that target to exist; pausing or rewording one
 * whose target is gone does not, so a deleted bot's leftover routine never blocks the edits that tidy it up. */
export function editNeedsTarget(before: Pick<Routine, "target" | "botId" | "groupId" | "enabled">, after: Pick<Routine, "target" | "botId" | "groupId" | "enabled">): boolean {
  return after.target !== before.target || after.botId !== before.botId || after.groupId !== before.groupId || (after.enabled && !before.enabled);
}

/** The routine runs when a usage limit resets: a continuation of the person's own work, not an automation. */
export function limitResetRoutineOf(routines: Pick<RoutineManager, "listRoutines"> | null | undefined, routineId: string | undefined): boolean {
  return Boolean(routineId && routines?.listRoutines().some((routine) => routine.id === routineId && routine.schedule.type === "limit_reset"));
}
