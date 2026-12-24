import { recallMessages, type RecallHit, type RecallRange } from "./message-db.ts";

/** session_search's word search: every word first; when that finds nothing, any of them, best matches first. */
export function searchOwnMessages(query: string, threadIds: readonly string[], limit = 12, range?: RecallRange): RecallHit[] {
  const every = recallMessages(query, threadIds, limit, range);
  return every.length ? every : recallMessages(query, threadIds, limit, range, "any");
}
