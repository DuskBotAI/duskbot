import type { Message } from "./store.ts";

export function selectBranchLeaf(messages: readonly Message[], messageId: string): string | null {
  let found = false;
  let first: Message | undefined;
  for (const message of messages) {
    if (message.id === messageId) found = true;
    if (message.parentId === messageId && (!first || message.at >= first.at)) first = message;
  }
  if (!found) return null;
  let cur = first?.id ?? messageId;
  if (first && messages.some((m) => m.parentId === cur)) {
    const newest = new Map<string, Message>();
    for (const message of messages) {
      if (message.parentId == null) continue;
      const previous = newest.get(message.parentId);
      if (!previous || message.at >= previous.at) newest.set(message.parentId, message);
    }
    for (let depth = 0; ; depth++) {
      const child = newest.get(cur);
      if (!child) break;
      if (depth >= newest.size) return null;
      cur = child.id;
    }
  }
  return cur;
}
