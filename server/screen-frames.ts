import type { Message } from "./store.ts";

/** Drop png bytes from older screen frames so a long turn does not keep every capture in memory. */
export function pruneScreenFrames(messages: Message[], keep = 4): Message[] {
  const pruned: Message[] = [];
  let seen = 0;
  for (let i = messages.length - 1; i >= 0 && seen < messages.length; i--) {
    const m = messages[i];
    if (m.kind !== "screen" || !m.png) continue;
    seen += 1;
    if (seen > keep) {
      m.png = undefined;
      pruned.push(m);
    }
  }
  return pruned;
}
