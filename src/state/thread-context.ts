// How full each thread's context was on its newest model call, read from the live usage frames. Live only: a thread
// nobody watched since the app opened has no figure.
import { useSyncExternalStore } from "react";
import type { RuntimeEvent } from "../../shared/runtime-events";

export interface ThreadContext { tokens: number; window?: number }

const MAX_THREADS = 500;
const threads = new Map<string, ThreadContext>();
const listeners = new Map<string, Set<() => void>>();

export function noteContextEvent(event: RuntimeEvent): void {
  if (event.type !== "thread.token-usage.updated" || typeof event.contextTokens !== "number" || event.contextTokens <= 0) return;
  const current = threads.get(event.threadId);
  const window = event.contextWindow ?? current?.window;
  if (current?.tokens === event.contextTokens && current.window === window) return;
  threads.delete(event.threadId);
  threads.set(event.threadId, { tokens: event.contextTokens, ...(window ? { window } : {}) });
  if (threads.size > MAX_THREADS) threads.delete(threads.keys().next().value!);
  for (const listener of Array.from(listeners.get(event.threadId) ?? [])) listener();
}

function subscribe(threadId: string | null | undefined, listener: () => void): () => void {
  if (!threadId) return () => {};
  let set = listeners.get(threadId);
  if (!set) listeners.set(threadId, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(threadId);
  };
}

export function threadContext(threadId: string | null | undefined): ThreadContext | undefined {
  return threadId ? threads.get(threadId) : undefined;
}

export function useThreadContext(threadId: string | null | undefined): ThreadContext | undefined {
  return useSyncExternalStore((listener) => subscribe(threadId, listener), () => threadContext(threadId), () => threadContext(threadId));
}

/** Tests only. */
export function resetThreadContext(): void {
  threads.clear();
}
