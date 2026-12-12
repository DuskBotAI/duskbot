import type { Dispatch } from "react";

import type { Action, Bot, Group, Task } from "@/state/store";
import { botOpensTo } from "@/state/thread-navigation";
import { t } from "./i18n";
import { localizedTaskTitle } from "./task-title";
import { apartThread } from "../../shared/wire";

export interface BotConversation {
  threadId: string;
  title: string;
  at: number;
  main: boolean;
  current: boolean;
  unread: boolean;
  busy: boolean;
  /** A Team Cloud's shared main chat, which keeps its name. */
  shared?: true;
}

const isListed = (task: Task, bot: Pick<Bot, "threadId">) =>
  task.openedBy?.kind !== "work" && !apartThread(task) && (task.threadId === bot.threadId || task.archivedAt === undefined);

const recency = (task: Pick<Task, "updatedAt" | "createdAt">) => task.updatedAt ?? task.createdAt ?? 0;

/** A bot's open conversations as its switcher lists them: the main one first, then the rest newest first. */
export function botConversations(bot: Pick<Bot, "threadId" | "mainThreadId" | "tasks">): BotConversation[] {
  const main = botOpensTo(bot, false);
  return (bot.tasks ?? [])
    .filter((task) => isListed(task, bot))
    .map((task) => ({
      threadId: task.threadId,
      title: task.title,
      at: recency(task),
      main: task.threadId === main,
      current: task.threadId === bot.threadId,
      unread: Boolean(task.unread) && task.threadId !== bot.threadId,
      busy: Boolean(task.busy),
      ...(task.sharedChat ? { shared: true as const } : {}),
    }))
    .sort((a, b) => Number(b.main) - Number(a.main) || b.at - a.at);
}

/** Only a bot with a second conversation grows a breadcrumb and a list; one conversation looks as it always has. */
export function hasSideConversations(bot: Pick<Bot, "threadId" | "mainThreadId" | "tasks">): boolean {
  return botConversations(bot).length > 1;
}

export function conversationLabel(conversation: Pick<BotConversation, "main" | "title">): string {
  if (conversation.main) return t("chat.conversations.main");
  return !conversation.title || conversation.title === "New thread" ? t("task.untitledConversation") : localizedTaskTitle(conversation.title);
}

export function setMainConversation(dispatch: Dispatch<Action>, botId: string, threadId: string): void {
  dispatch({ type: "updateBot", botId, patch: { mainThreadChoice: threadId } });
}

/** From this many conversations the switcher and the panel list offer a search. */
export const CONVERSATION_SEARCH_FROM = 6;

/** The conversations whose name (as listed) or title holds every word of `query`. */
export function filterConversations<C extends Pick<BotConversation, "main" | "title">>(conversations: readonly C[], query: string): C[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...conversations];
  return conversations.filter((conversation) => {
    const haystack = `${conversationLabel(conversation)} ${conversation.title ?? ""}`.toLocaleLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** A room's conversations as its panel lists them: the room's own chat first, then the rest newest first. */
export function roomConversations(group: Pick<Group, "threadId" | "tasks">): BotConversation[] {
  return (group.tasks ?? [])
    .filter((task) => task.threadId === group.threadId || task.archivedAt === undefined)
    .map((task) => ({
      threadId: task.threadId,
      title: task.title,
      at: recency(task),
      main: task.threadId === group.threadId,
      current: task.threadId === group.threadId,
      unread: false,
      busy: Boolean(task.working || task.busyBotId),
    }))
    .sort((a, b) => Number(b.main) - Number(a.main) || b.at - a.at);
}
