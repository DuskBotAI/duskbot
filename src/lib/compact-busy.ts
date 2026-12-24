import { useSyncExternalStore } from "react";

// chats a /compact was refused in because a reply was still running; each one's card offers Stop
const refused = new Set<string>();
const listeners = new Set<() => void>();
const changed = () => { for (const listener of listeners) listener(); };

export function compactRefusedBusy(threadId: string): void {
  refused.add(threadId);
  changed();
}

export function clearCompactRefusal(threadId?: string): void {
  if (threadId === undefined ? !refused.size : !refused.delete(threadId)) return;
  if (threadId === undefined) refused.clear();
  changed();
}

export function compactRefused(threadId: string | undefined): boolean {
  return Boolean(threadId) && refused.has(threadId!);
}

export function useCompactRefused(threadId: string | undefined): boolean {
  const snapshot = () => compactRefused(threadId);
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, snapshot, snapshot);
}
