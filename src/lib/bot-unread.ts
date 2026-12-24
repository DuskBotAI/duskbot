
import { hiddenFromSidebar } from "@/lib/default-bot";
import type { DefaultBotFields } from "../../shared/default-bot";
import { apartThread } from "../../shared/wire";

type UnreadBot = {
  unread?: boolean;
  threadId?: string;
  mainThreadId?: string;
  tasks?: ReadonlyArray<{ threadId?: string; unread?: boolean; routineRunId?: string; background?: true; archivedAt?: number; openAsks?: number }> | null;
};

/** Whether the one conversation a bot's chat shows (its main thread, else its current one) has a reply not yet read.
 * Threads are not listed, so an unread line in another of its threads is not one the person could open and clear. */
export function botShowsUnread(bot: UnreadBot): boolean {
  if (!bot.tasks?.length) return Boolean(bot.unread);
  const home = bot.mainThreadId && bot.tasks.some((task) => task.threadId === bot.mainThreadId) ? bot.mainThreadId : bot.threadId;
  const shown = home === undefined ? undefined : bot.tasks.find((task) => task.threadId === home);
  if (!shown) return bot.tasks.some((task) => Boolean(task.unread) && !apartThread(task) && task.archivedAt === undefined);
  return Boolean(shown.unread) && !apartThread(shown) && shown.archivedAt === undefined;
}

/** The asks waiting on the person in a bot's conversations: on a team, the ones in their inbox. */
export function openAsksOf(bot: Pick<UnreadBot, "tasks">): number {
  return (bot.tasks ?? []).reduce((sum, task) => sum + (task.openAsks ?? 0), 0);
}

/** What one bot adds to the unread count: one while it shows unread, or each ask waiting in it when they are more. */
export function botUnreadCount(bot: UnreadBot): number {
  return Math.max(botShowsUnread(bot) ? 1 : 0, openAsksOf(bot));
}

/** The count on the app's icon: only the bots and rooms the sidebar lists, so every one counted can be opened and read. */
export function appUnreadCount(bots: ReadonlyArray<UnreadBot & DefaultBotFields & { hidden?: boolean }>, groups: ReadonlyArray<{ unread?: boolean }>, viewer: string | null | undefined): number {
  return bots.filter((bot) => !bot.hidden && !hiddenFromSidebar(bot, viewer)).reduce((sum, bot) => sum + botUnreadCount(bot), 0) +
    groups.filter((group) => group.unread).length;
}

const SHOWN_COUNT = /^\(\d+\) /;

/** Puts the count in front of the page's own title, in place of a count shown before. */
export function titleWithUnread(title: string, count: number): string {
  const own = title.replace(SHOWN_COUNT, "");
  return count > 0 ? `(${count}) ${own}` : own;
}

export function showBrowserUnread(count: number): void {
  document.title = titleWithUnread(document.title, count);
  // Chromium and Safari badge an installed web app's icon from this; other browsers lack the API.
  const badge = count > 0 ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.();
  void badge?.catch(() => {});
}
