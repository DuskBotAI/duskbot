// session_search over whole conversations: the list of a bot's chats, and one chat read a stretch at a time. Which
// threads a call may see is decided by the caller (recallThreads, crossReadTarget); nothing here widens it.
import { conversationsDb, type RecallHit } from "./message-db.ts";
import type { Message } from "./store.ts";

export const CHAT_PAGE_CHARS = 12_000;
export const CHAT_PAGE_MESSAGES = 40;
export const CHAT_LINE_CHARS = 2_000;
export const CHAT_LIST_MAX = 50;
export const CHAT_LIST_DEFAULT = 20;

export type ChatCursor = { from: "start" | "end" } | { after: string } | { before: string } | { around: string };

export interface ChatLine {
  messageId: string;
  at: number;
  role: "user" | "bot";
  from?: string;
  peer?: string;
  text: string;
  /** The line was longer: session_search with its message_id reads it whole. */
  cut?: true;
}

export interface ChatPage {
  lines: ChatLine[];
  /** Messages in the whole conversation, and the 1-based position of the page's first one. */
  total: number;
  first: number;
  earlier: boolean;
  later: boolean;
}

/** A cursor from the tool's arguments; null when they name none, a string when they name two. */
export function chatCursor(args: { after?: string | null; before?: string | null; around?: string | null }): ChatCursor | string {
  const given = (["after", "before", "around"] as const).filter((key) => typeof args[key] === "string" && args[key]!.trim());
  if (given.length > 1) return "give only one of after, before or around";
  const key = given[0];
  if (!key) return { from: "start" };
  const id = args[key]!.trim();
  if (key === "before" && id === "end") return { from: "end" };
  if (key === "after" && id === "start") return { from: "start" };
  return key === "after" ? { after: id } : key === "before" ? { before: id } : { around: id };
}

/** What the person and the bot said, in the order the chat shows it: cards, tool rows and summaries are left out. */
export function chatLines(path: readonly Message[]): ChatLine[] {
  return path.flatMap((message) => {
    if (message.kind !== "text" || typeof message.text !== "string" || !message.text.trim()) return [];
    const text = message.text.trim();
    const cut = text.length > CHAT_LINE_CHARS;
    return [{
      messageId: message.id,
      at: message.at,
      role: message.role,
      ...(message.from?.name ? { from: message.from.name } : {}),
      ...(message.peerAsk?.name ? { peer: message.peerAsk.name } : {}),
      text: cut ? `${text.slice(0, CHAT_LINE_CHARS)}…` : text,
      ...(cut ? { cut: true as const } : {}),
    }];
  });
}

const cost = (line: ChatLine) => line.text.length + 80;

/** One stretch of a conversation within the page budget; null when the cursor's message is not in it. */
export function chatPage(lines: readonly ChatLine[], cursor: ChatCursor, budget = CHAT_PAGE_CHARS, most = CHAT_PAGE_MESSAGES): ChatPage | null {
  const indexOf = (id: string) => lines.findIndex((line) => line.messageId === id);
  let start: number;
  let end: number;
  const forward = (from: number, room: number): number => {
    let at = from;
    let spent = 0;
    while (at < lines.length && at - from < most && (at === from || spent + cost(lines[at]!) <= room)) spent += cost(lines[at++]!);
    return at;
  };
  const backward = (from: number, room: number, count = most): number => {
    let at = from;
    let spent = 0;
    while (at > 0 && from - at < count && (at === from || spent + cost(lines[at - 1]!) <= room)) spent += cost(lines[--at]!);
    return at;
  };
  if ("from" in cursor) {
    if (cursor.from === "start") { start = 0; end = forward(0, budget); }
    else { end = lines.length; start = backward(lines.length, budget); }
  } else if ("after" in cursor) {
    const at = indexOf(cursor.after);
    if (at < 0) return null;
    start = at + 1; end = forward(start, budget);
  } else if ("before" in cursor) {
    const at = indexOf(cursor.before);
    if (at < 0) return null;
    end = at; start = backward(at, budget);
  } else {
    const at = indexOf(cursor.around);
    if (at < 0) return null;
    start = backward(at, budget / 2, Math.floor(most / 2));
    const spent = lines.slice(start, at).reduce((sum, line) => sum + cost(line), 0);
    end = forward(at, budget - spent);
  }
  return { lines: lines.slice(start, end), total: lines.length, first: start + 1, earlier: start > 0, later: end < lines.length };
}

export interface ChatRow {
  threadId: string;
  title?: string;
  startedAt: number;
  lastAt: number;
  messages: number;
  opening?: string;
  /** With words: how many of the chat's messages match, and the best one. */
  matches?: number;
  snippet?: string;
  messageId?: string;
  current: boolean;
}

/** The bot's chats with something said in them, newest activity first; with hits, only those chats, most matches first. */
export function listChats(input: {
  threadIds: readonly string[];
  summaries: ReadonlyMap<string, ThreadSummary>;
  title(threadId: string): string | undefined;
  currentThreadId: string;
  hits?: readonly RecallHit[];
  range?: { since?: number; until?: number };
  limit?: number;
}): ChatRow[] {
  const limit = Math.min(Math.max(1, Math.trunc(input.limit ?? CHAT_LIST_DEFAULT)), CHAT_LIST_MAX);
  const matched = new Map<string, { count: number; best: RecallHit }>();
  for (const hit of input.hits ?? []) {
    const seen = matched.get(hit.threadId);
    if (seen) seen.count++;
    else matched.set(hit.threadId, { count: 1, best: hit });
  }
  const rows = [...new Set(input.threadIds)].flatMap((threadId): ChatRow[] => {
    const summary = input.summaries.get(threadId);
    if (!summary) return [];
    if (input.hits && !matched.has(threadId)) return [];
    if (!input.hits && input.range?.since !== undefined && summary.lastAt < input.range.since) return [];
    if (!input.hits && input.range?.until !== undefined && summary.firstAt > input.range.until) return [];
    const match = matched.get(threadId);
    const title = input.title(threadId);
    return [{
      threadId,
      ...(title ? { title } : {}),
      startedAt: summary.firstAt,
      lastAt: summary.lastAt,
      messages: summary.messages,
      ...(summary.opening ? { opening: summary.opening } : {}),
      ...(match ? { matches: match.count, snippet: match.best.snippet, messageId: match.best.messageId } : {}),
      current: threadId === input.currentThreadId,
    }];
  });
  rows.sort((a, b) => (b.matches ?? 0) - (a.matches ?? 0) || b.lastAt - a.lastAt);
  return rows.slice(0, limit);
}

export interface ThreadSummary { firstAt: number; lastAt: number; messages: number; opening?: string }

/** Each listed conversation's said lines: when the first and last were, how many, and how the person opened it. */
export function threadSummaries(threadIds: readonly string[]): Map<string, ThreadSummary> {
  const ids = [...new Set(threadIds.filter(Boolean))], out = new Map<string, ThreadSummary>(), opened = (text: string | null) => text?.replace(/\s+/g, " ").trim().replace(/^(.{160}).+$/s, "$1…");
  for (let i = 0; i < ids.length; i += 400) {
    const slice = ids.slice(i, i + 400);
    const rows = conversationsDb().prepare("SELECT s.*, (SELECT substr(o.text, 1, 161) FROM messages o WHERE o.thread_id = s.thread_id AND o.kind = 'text' AND o.role = 'user' AND o.text IS NOT NULL " +
      "AND json_extract(o.json, '$.peerAsk') IS NULL ORDER BY o.at, o.rowid LIMIT 1) AS opening FROM (SELECT thread_id, MIN(at) AS first_at, MAX(at) AS last_at, COUNT(*) AS messages FROM messages " +
      `WHERE thread_id IN (${slice.map(() => "?").join(", ")}) AND kind = 'text' AND text IS NOT NULL AND trim(text) != '' GROUP BY thread_id) s`).all(...slice) as Array<{ thread_id: string; first_at: number; last_at: number; messages: number; opening: string | null }>;
    for (const row of rows) { const opening = opened(row.opening); out.set(row.thread_id, { firstAt: Number(row.first_at), lastAt: Number(row.last_at), messages: Number(row.messages), ...(opening ? { opening } : {}) }); }
  }
  return out;
}
