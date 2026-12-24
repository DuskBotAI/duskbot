import type { DatabaseSync, StatementSync } from "node:sqlite";
import { threadPreviewRows } from "./message-db-rows.ts";
import type { ThreadPage } from "./thread-pages.ts";

interface TailMark {
  /** How many rows the conversation holds, counted up to 2. */
  rows: 0 | 1 | 2;
  lastId: string | null;
  /** The leaf the conversation stored, null when it stored none. */
  leafId: string | null;
}

const marks = new WeakMap<DatabaseSync, StatementSync>();
const TAIL_MARKS = `SELECT t.value AS threadId,
  (SELECT COUNT(*) FROM (SELECT 1 FROM messages WHERE thread_id = t.value LIMIT 2)) AS rows,
  (SELECT id FROM messages WHERE thread_id = t.value ORDER BY rowid DESC LIMIT 1) AS lastId,
  (SELECT active_leaf_id FROM thread_state WHERE thread_id = t.value) AS leafId
  FROM json_each(?) t`;

/** What a one-row page of each conversation needs, in one query and without parsing a row. */
function tailMarks(database: DatabaseSync, threadIds: readonly string[]): Map<string, TailMark> {
  if (!threadIds.length) return new Map();
  let statement = marks.get(database);
  if (!statement) { statement = database.prepare(TAIL_MARKS); marks.set(database, statement); }
  const rows = statement.all(JSON.stringify(threadIds)) as Array<{ threadId: string; rows: 0 | 1 | 2; lastId: string | null; leafId: string | null }>;
  return new Map(rows.map(({ threadId, ...mark }) => [threadId, mark]));
}

/** How the store answers for a conversation: which conversation holds its messages, whether it is loaded, and its tail page. */
export interface PreviewSource {
  roomOf(threadId: string): string;
  loaded(room: string): boolean;
  tail(room: string, limit: number): ThreadPage;
}

/** For each conversation, what the sidebar shows of it (`messages`) and its one-row page's `hasMore` and leaf. Stored
 * conversations that are not loaded share one query; the rest take the tail page's path, which also imports a legacy file. */
export function threadPreviewPages(database: DatabaseSync, threadIds: readonly string[], limit: number, source: PreviewSource): Map<string, ThreadPage> {
  const pageLimit = Math.min(limit, 1);
  const rooms = new Map(threadIds.map((threadId) => [threadId, source.roomOf(threadId)]));
  const known = pageLimit === 1 ? tailMarks(database, [...new Set(rooms.values())].filter((room) => !source.loaded(room))) : new Map<string, TailMark>();
  return new Map([...rooms].map(([threadId, room]) => {
    const mark = known.get(room);
    const page = mark && mark.rows > 0 ? { hasMore: mark.rows > 1, activeLeafId: mark.leafId || mark.lastId } : source.tail(room, pageLimit);
    return [threadId, { messages: threadPreviewRows(database, room, limit), hasMore: page.hasMore, activeLeafId: page.activeLeafId }];
  }));
}
