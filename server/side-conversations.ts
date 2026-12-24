// A bot keeps one long main conversation; a conversation the person starts beside it (/new, New conversation) is a side
// one: writing in it never makes it main (main-thread.ts), and one left without a word written is archived, not kept.
import { apartThread } from "../shared/wire.ts";
import type { Store } from "./store.ts";

type SideStore = Pick<Store, "tasks" | "patchTask" | "activePath">;

/** Whether a conversation the person starts now is a side one: they already have another open conversation here. */
export function startsSideConversation(store: Pick<Store, "tasks">, botId: string, exceptThreadId?: string): boolean {
  return store.tasks(botId).some((task) => task.threadId !== exceptThreadId && !apartThread(task) && task.archivedAt === undefined && !task.openedBy);
}

/** Marks a conversation the person just started as a side one when they already have another open conversation here. */
export function markSideConversation(store: Pick<Store, "tasks" | "patchTask">, botId: string, threadId: string): boolean {
  if (!startsSideConversation(store, botId, threadId)) return false;
  store.patchTask(botId, threadId, { side: true });
  return true;
}

/** Archives each side conversation of the bot that nothing was written in, other than the one still open. */
export function archiveEmptySideConversations(store: SideStore, botId: string, openThreadId: string, busy: (threadId: string) => boolean = () => false, now = Date.now()): string[] {
  const archived: string[] = [];
  for (const task of store.tasks(botId)) {
    if (task.side !== true || task.archivedAt !== undefined || task.pinned === true || task.threadId === openThreadId || busy(task.threadId)) continue;
    if (store.activePath(task.threadId).some((message) => message.role === "user")) continue;
    store.patchTask(botId, task.threadId, { archivedAt: now });
    archived.push(task.threadId);
  }
  return archived;
}

/** The main chat was deleted and `main` took its place: a side conversation that became main stops being a side one, so a
 * word written in another conversation never moves main off it. */
export function keepPromotedMain(store: Pick<Store, "taskByThread" | "patchTask">, botId: string, main: string | undefined): void {
  if (main && store.taskByThread(botId, main)?.side) store.patchTask(botId, main, { side: undefined });
}
