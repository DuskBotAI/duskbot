import type { Message } from "./store.ts";

/** Where a "delete from here down" lands: the message before the cut. The first message is never cut: a stored leaf of
 * null stands on the newest row, so the cut would come back. */
export function truncateLeaf(path: readonly Pick<Message, "id">[], messageId: string): { activeLeafId: string; removed: Set<string> } | null {
  const index = path.findIndex((message) => message.id === messageId);
  if (index < 1) return null;
  return { activeLeafId: path[index - 1]!.id, removed: new Set(path.slice(index).map((message) => message.id)) };
}
