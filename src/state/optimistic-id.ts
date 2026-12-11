const OPTIMISTIC = "optimistic-";

export const optimisticMessageId = (sendId: string): string => `${OPTIMISTIC}${sendId}`;

/** A message this device is still sending: the server's copy has another id. */
export const isOptimisticId = (id: string): boolean => id.startsWith(OPTIMISTIC);

/** A send made on this device lands within this of being made, however it was made (a voice call, a quick reply). */
const SENT_HERE_MS = 10_000;
const sentHere = new Map<string, number>();

export function noteSentHere(threadId: string, at = Date.now()): void {
  sentHere.set(threadId, at);
}

/** Whether this device sent into the thread lately: a person's message landing now is most likely that send. */
export function sentHereLately(threadId: string, at = Date.now()): boolean {
  const sent = sentHere.get(threadId);
  return sent !== undefined && at - sent < SENT_HERE_MS;
}
