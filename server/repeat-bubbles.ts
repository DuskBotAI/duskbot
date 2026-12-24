import type { Message } from "./store.ts";

export const REPEAT_WINDOW_MS = 10 * 60_000;
const NEAR_SAME = 0.75;
const NEAR_MAX_WORDS = 40;

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const NEGATION = /^(?:not|no|never|none|nothing|nobody|cannot|t|nt|without)$/;
const stem = (word: string) => word.length > 4 ? word.replace(/(?:ing|ed|es|s)$/, "") : word;
const wordsOf = (text: string) => new Set(plain(text).split(" ").filter(Boolean).map(stem));
const picked = (words: Set<string>, keep: (word: string) => boolean) => [...words].filter(keep).sort().join(" ");

/** Two short lines saying the same thing in other words ("On it, I'll check with Scout now." and "On it, checking with
 * Scout now."); a different number or a negation on one side only always differs. */
export function nearSameLine(a: string, b: string): boolean {
  const x = wordsOf(a), y = wordsOf(b);
  if (x.size < 3 || y.size < 3 || x.size > NEAR_MAX_WORDS || y.size > NEAR_MAX_WORDS) return false;
  const digits = (word: string) => /\p{N}/u.test(word), negation = (word: string) => NEGATION.test(word);
  if (picked(x, digits) !== picked(y, digits) || picked(x, negation) !== picked(y, negation)) return false;
  let shared = 0;
  for (const word of x) if (y.has(word)) shared++;
  return shared / (x.size + y.size - shared) >= NEAR_SAME;
}

/** The bot already said this in the chat in the last ten minutes and the person has not written since: the same words
 * from a resumed or carried-on turn, or the same line in other words earlier in this very turn (a status line restated
 * after a tool call). Codex: "avoid duplicate user-visible messages within a turn or across turns". Someone asking
 * again gets the answer again, and in a room another member saying the same words is not a repeat. */
export function repeatedBubble(path: readonly Pick<Message, "role" | "kind" | "text" | "at" | "from" | "turnId">[], text: string, now: number, botId?: string, turnId?: string): boolean {
  const said = plain(text);
  if (!said) return false;
  for (let i = path.length - 1; i >= 0; i--) {
    const message = path[i]!;
    if (message.at < now - REPEAT_WINDOW_MS) return false;
    if (message.role === "user") return false;
    if (message.role !== "bot" || message.kind !== "text" || (botId && message.from && message.from.botId !== botId)) continue;
    if (plain(message.text ?? "") === said) return true;
    if (turnId && message.turnId === turnId && nearSameLine(message.text ?? "", text)) return true;
  }
  return false;
}
