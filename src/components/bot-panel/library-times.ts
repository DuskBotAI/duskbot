import type { Message } from "@/state/store";

export function libraryTimes(messages: readonly Message[]) {
  const messageAt = new Map<string, number>();
  const changedAt = new Map<string, number>();
  for (const message of messages) {
    if (!messageAt.has(message.id)) messageAt.set(message.id, message.at);
    const files = message.digest?.files;
    if (!files) continue;
    for (const path of files.added) changedAt.set(path, message.at);
    for (const path of files.changed) changedAt.set(path, message.at);
  }
  return { messageAt, changedAt };
}
