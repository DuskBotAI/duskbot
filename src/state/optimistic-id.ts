const OPTIMISTIC = "optimistic-";

export const optimisticMessageId = (sendId: string): string => `${OPTIMISTIC}${sendId}`;

/** A message this device is still sending: the server's copy has another id. */
export const isOptimisticId = (id: string): boolean => id.startsWith(OPTIMISTIC);
