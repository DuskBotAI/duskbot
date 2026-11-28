import type { Message } from "./store.ts";

/** Where a "delete from here down" lands: the parent of the cut, or null when the cut is the root. */
export function truncateLeaf(path: readonly Pick<Message, "id" | "parentId">[], messageId: string): {
  activeLeafId: string | null;
  removed: Set<string>;
} | null {
  const index = path.findIndex((message) => message.id === messageId);
  if (index < 0) return null;
  return {
    activeLeafId: path[index]!.parentId ?? null,
    removed: new Set(path.slice(index).map((message) => message.id)),
  };
}
