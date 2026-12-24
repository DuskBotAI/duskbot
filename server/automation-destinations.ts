// Where an automation's runs work and report: the bot's starred chat, else its main chat (the one chat that holds all its
// automations; the person opens others with /new), or the room a routine was made in while that is open. No chat is ever made for them. On a Cloud home a chat the owner writes in never gets words they did not
// choose, so it stays theirs: a routine someone else wrote reports into that person's own chat, and an outside event's
// run keeps its result in its own hidden conversation.
import { CLOUD_OUTSIDE_KEY } from "./cloud-sharing.ts";
import { runWorksInChat } from "./routine-run-definition.ts";
import type { Routine, RoutineRun } from "./routines.ts";
import { apartThread } from "../shared/wire.ts";
import { threadTitleFrom, type Store, type TaskRecord } from "./store.ts";

export interface AutomationDestinationDeps {
  store: Pick<Store, "bot" | "groupByThread" | "groupTaskByThread" | "roomThreadOf" | "taskByThread" | "tasks">;
  mainThread(botId: string): string | undefined;
  /** A Team Cloud: a routine reports to the bot's shared chat, never into one person's chat a teammate could write it for. */
  team?: boolean;
  /** Off a Cloud: nobody but the owner uses this workspace, so every routine and chat here is theirs. */
  onePerson?(): boolean;
  /** Only on a Cloud home. */
  cloud: {
    owner: string;
    /** Who a routine's chat counts as opened by. */
    opener(routineId: string): string;
    /** No guest ever wrote in this chat. */
    ownersChat(threadId: string): boolean;
    /** Who opened this chat. */
    starter(threadId: string): string | undefined;
  } | null;
}

function legacyResultsThread(routineName: string, task: TaskRecord): boolean {
  return task.title.endsWith(" · Results") || task.title === threadTitleFrom(`${routineName} · Results`);
}

export function createAutomationDestinations(deps: AutomationDestinationDeps) {
  const { store, cloud } = deps;
  /** The person's own open chat with the bot: the one the routine was made in, else the one they last used. */
  const personsChat = (botId: string, person: string, preferred?: string): string | undefined => {
    const own = store.tasks(botId).filter((task) => !apartThread(task) && task.archivedAt === undefined && cloud?.starter(task.threadId) === person);
    return (own.find((task) => task.threadId === preferred) ?? own.sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt))[0])?.threadId;
  };
  /** The room conversation `threadId` belongs to, while `botId` is still a member and it is not archived. */
  const openRoom = (botId: string, threadId: string): string | undefined => {
    const room = store.groupByThread(threadId);
    if (!room || room.dm || !room.memberIds.includes(botId)) return undefined;
    const roomThread = store.roomThreadOf(threadId);
    if (roomThread === room.threadId) return roomThread;
    const conversation = store.groupTaskByThread(room.id, roomThread);
    return conversation && conversation.archivedAt === undefined ? roomThread : undefined;
  };
  /** The open room conversation a routine was made in: its runs report there, as the bot promised in that room. */
  const sourceRoom = (routine: Pick<Routine, "id" | "botId" | "sourceThreadId">): string | undefined => {
    const bot = store.bot(routine.botId);
    if (deps.team || !routine.sourceThreadId || !bot || bot.hidden || store.taskByThread(bot.id, routine.sourceThreadId)) return undefined;
    if (cloud && cloud.opener(routine.id) !== cloud.owner) return undefined;
    return openRoom(bot.id, routine.sourceThreadId);
  };
  /** The bot's own open chat a routine was made in, where it may join: on a Cloud only one no guest wrote in. */
  const sourceChat = (botId: string, threadId: string | undefined): string | undefined => {
    const task = threadId ? store.taskByThread(botId, threadId) : undefined;
    return task && !apartThread(task) && task.archivedAt === undefined && (!cloud || cloud.ownersChat(task.threadId)) ? task.threadId : undefined;
  };
  return {
    sourceRoom,
    openRoom,
    /** The chat of its own an outside event's run reports into on a Cloud: never the person's, and never a wait's, which reports to the chat that set it. */
    eventChat(run: Pick<RoutineRun, "botId" | "routineName" | "resultsThreadId" | "eventSource">): string | undefined {
      const task = cloud && run.eventSource !== "wait" && run.resultsThreadId ? store.taskByThread(run.botId, run.resultsThreadId) : undefined;
      return task && legacyResultsThread(run.routineName, task) ? task.threadId : undefined;
    },
    routine(routine: Routine, forceNew: boolean): { threadId: string; main?: true } | undefined {
      const bot = store.bot(routine.botId);
      const opener = cloud?.opener(routine.id);
      const room = forceNew ? undefined : sourceRoom(routine);
      if (room) return { threadId: room };
      const main = bot && !bot.hidden ? deps.mainThread(bot.id) : undefined;
      // A routine outside work wrote reports nowhere a person already works, whatever chat it names.
      const chosen = !forceNew && opener !== CLOUD_OUTSIDE_KEY && routine.resultsThreadId && bot && !bot.hidden ? store.taskByThread(bot.id, routine.resultsThreadId) : undefined;
      // where several people use one workspace, a routine keeps the chat it was given
      if (chosen && !chosen.routineRunId && !cloud && deps.onePerson && !deps.onePerson()) return { threadId: chosen.threadId };
      if (main && (!cloud || opener === cloud.owner)) return { threadId: main, main: true };
      const own = !forceNew && !deps.team && bot && !bot.hidden && (!cloud || opener === cloud.owner) ? sourceChat(bot.id, routine.sourceThreadId) : undefined;
      if (own) return { threadId: own, main: true };
      if (chosen && !chosen.routineRunId) return { threadId: chosen.threadId };
      const threadId = cloud && opener !== CLOUD_OUTSIDE_KEY ? personsChat(routine.botId, opener!, routine.sourceThreadId) : undefined;
      return threadId ? { threadId } : undefined;
    },
    /** The chat a bot's run works in, as any turn there would: the starred (main) chat, else the open one its routine was
     * made in; or undefined when it works apart and reports there.
     * Security invariant: a chat's lineage and level belong to its person, so a run joins it only where it is the owner's:
     * off a Cloud only while nobody else uses the workspace, on a Cloud for a routine the owner wrote and a chat no guest
     * wrote in, never on a Team Cloud, and never for a run whose words came from outside (runWorksInChat). */
    runChat(run: Pick<RoutineRun, "target" | "botId" | "routineId" | "triggerSource" | "eventSource" | "deliver" | "access" | "resultsThreadId" | "sourceThreadId">): string | undefined {
      if (!runWorksInChat(run) || deps.team) return undefined;
      const bot = store.bot(run.botId);
      if (!bot || bot.hidden) return undefined;
      // a run that reports to an open room, or was started from one, stays apart and reports there
      const room = run.resultsThreadId ?? run.sourceThreadId;
      if (room && !store.taskByThread(bot.id, room) && openRoom(bot.id, room)) return undefined;
      // the bot's own follow-up (a wait, a routine's hand-on) joins only from a chat no guest wrote in
      const ownWork = run.triggerSource === "webhook" && (run.eventSource === "wait" || run.eventSource === "routine");
      if (cloud ? (ownWork ? !run.resultsThreadId || !cloud.ownersChat(run.resultsThreadId) : run.triggerSource === "webhook" || cloud.opener(run.routineId) !== cloud.owner) : !deps.onePerson?.()) return undefined;
      const main = deps.mainThread(bot.id);
      if (main && (!cloud || cloud.ownersChat(main))) return main;
      return sourceChat(bot.id, run.sourceThreadId) ?? (ownWork ? sourceChat(bot.id, run.resultsThreadId) : undefined);
    },
    /** Off a Cloud an outside event's run reports into the starred chat; on a Cloud home it keeps its result to itself. */
    event({ botId }: { webhookId: string; webhookName: string; botId: string }): string | undefined {
      const bot = store.bot(botId);
      return bot && !bot.hidden && !cloud ? deps.mainThread(botId) : undefined;
    },
  };
}
