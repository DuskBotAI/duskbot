// session_search's whole-conversation calls: the list of a bot's chats and one chat read a stretch at a time. Security:
// the threads come only from the caller's recall view (its own chats and rooms, owner-only on a cloud) or a cross-read
// target the server already allowed; a room reading the bot's private chats is shown that it did.
import { searchOwnMessages } from "../own-message-search.ts";
import { CHAT_LIST_MAX, chatCursor, chatLines, chatPage, listChats, threadSummaries } from "../past-chats.ts";
import type { GroupRecord, Store } from "../store.ts";

type Recall = { roomByThread: ReadonlyMap<string, GroupRecord>; ownThreads: string[] };
type Other = { bot: { id: string; name: string }; threads: string[] } | null;
type Reply = { status: number; body: Record<string, unknown> };

export function createPastChats(deps: { store: Pick<Store, "taskByThread" | "groupByThread" | "activePath"> }) {
  const { store } = deps;
  const titleOf = (botId: string, recall: Recall | null, threadId: string) => {
    const room = recall?.roomByThread.get(threadId);
    return room ? (room.tasks ?? []).find((task) => task.threadId === threadId)?.title ?? room.name : store.taskByThread(botId, threadId)?.title;
  };
  function list(input: { botId: string; fromThreadId: string; other: Other; recall: () => Recall; q: string; range?: { since?: number; until?: number }; limit: number;
    disclose(threadIds: string[]): void }): Reply {
    const { other, fromThreadId, q, range } = input;
    const recall = other ? null : input.recall();
    const threadIds = other ? other.threads : recall!.ownThreads;
    const limit = Number.isFinite(input.limit) && input.limit > 0 ? Math.min(Math.trunc(input.limit), CHAT_LIST_MAX) : undefined;
    const chats = listChats({ threadIds, summaries: threadSummaries(threadIds), title: (id) => titleOf(other ? other.bot.id : input.botId, recall, id), currentThreadId: fromThreadId, range,
      ...(q ? { hits: searchOwnMessages(q, threadIds, 200, range) } : {}), ...(limit ? { limit } : {}) })
      .map((chat) => ({ ...chat, ...(recall?.roomByThread.has(chat.threadId) ? { room: true } : {}) }));
    // titles and openings are words too
    if (recall && store.groupByThread(fromThreadId)) input.disclose(chats.filter((chat) => !chat.current && !recall.roomByThread.has(chat.threadId)).map((chat) => chat.threadId));
    return { status: 200, body: { chats, ...(other ? { otherBot: other.bot.name } : {}) } };
  }
  function read(input: { botId: string; fromThreadId: string; threadId: string; other: Other; recall: () => Recall; params: URLSearchParams; disclose(threadIds: string[]): void }): Reply {
    const { other, threadId, fromThreadId, params } = input;
    const cursor = chatCursor({ after: params.get("after"), before: params.get("before"), around: params.get("around") });
    if (typeof cursor === "string") return { status: 400, body: { error: cursor } };
    const recall = other ? null : input.recall();
    if (!(other ? other.threads : recall!.ownThreads).includes(threadId)) return { status: 404, body: { error: other ? `no such chat in ${other.bot.name}'s chats` : "no such conversation of yours" } };
    const page = chatPage(chatLines(store.activePath(threadId)), cursor);
    if (!page) return { status: 404, body: { error: "that message is not in this conversation" } };
    const crossed = Boolean(recall && store.groupByThread(fromThreadId)) && threadId !== fromThreadId && !recall?.roomByThread.has(threadId);
    if (crossed) input.disclose([threadId]);
    const title = titleOf(other ? other.bot.id : input.botId, recall, threadId);
    return { status: 200, body: { ...page, threadId, current: threadId === fromThreadId, crossed, ...(title ? { title } : {}), ...(other ? { otherBot: other.bot.name } : {}) } };
  }
  return { list, read };
}
