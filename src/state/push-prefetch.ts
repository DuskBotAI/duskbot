let reader: ((threadId: string) => void) | null = null;

/** Reads a chat a notification is about into this device's cache, so opening it from the notification draws its newest
 * messages at once. Marks nothing read; a chat on screen, already current or already being read is left alone. */
export function prefetchChat(threadId: string): void {
  reader?.(threadId);
}

export function servePrefetch(read: (threadId: string) => void): () => void {
  reader = read;
  return () => { if (reader === read) reader = null; };
}
