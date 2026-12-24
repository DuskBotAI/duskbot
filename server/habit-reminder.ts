import type { WireMessage } from "../shared/wire.ts";

/** Text messages in the chat, the person's and the bots', before the reminder starts riding each turn. */
export const HABIT_REMINDER_AFTER = 20;

export const HABIT_REMINDER = "Reminder: do the whole ask now, not a plan; say done only for what a tool really did; stop at once when told; result first; no narration between tool calls; no tool or file names; no time-of-day greeting in an ongoing chat.";

export function chatMessageCount(messages: ReadonlyArray<Pick<WireMessage, "kind">>): number {
  let count = 0;
  for (const message of messages) if (message.kind === "text") count += 1;
  return count;
}

export const VENT_HINT = "This message reads as venting: answer the feeling first, in one line of your own words (not theirs back), give no fix or advice they did not ask for, and add at most one gentle question or one small offer.";

const FEELING = /\b(?:ugh+|argh+|sigh|so tired|exhausted|drained|stressed|stressful|overwhelmed|frustrat(?:ed|ing)|annoyed|annoying|sick of|fed up|i hate|hate (?:this|it|mondays)|rough (?:day|week|morning)|long (?:day|week)|burn(?:ed|t) out|can'?t deal|anxious|upset|sad|disaster|nightmare|mondays)\b/i;
const ASKS = /\?|\b(?:can you|could you|would you|will you|please|pls|help me|remind|make|write|draft|find|set up|schedule|send|book|fix|show me|tell me|what|how|why|when|where)\b/i;

/** whether a person's message is mostly a feeling with no ask in it */
export function venting(text: string): boolean {
  const line = text.trim();
  return line.length > 0 && line.length <= 400 && FEELING.test(line) && !ASKS.test(line);
}

export const QUICK_QUESTION_HINT = "This is a quick question about this chat: when the chat above already holds the answer, answer it in a line or two without tools; use a tool only to check what the chat does not show.";

const REQUEST = /\b(?:can|could|would|will|wanna|want to) (?:you|u|ya)\b|\b(?:please|pls|plz)\b|^(?:go|do|make|send|post|write|check|look|find|search|run|start|stop|fix|set|add|remove|delete|cancel|book|buy|draft|create|update|show|tell|give|get|open|read|pull|schedule|remind|redo|retry|continue|keep)\b/i;
const FILLER = "(?:(?:yeah|yes|yep|ok(?:ay)?|so|and|but|wait|hey|like|um+|hmm+|oh|btw|also)[\\s,]+)*";
const QUESTION = new RegExp(`\\?\\s*$|^${FILLER}(?:are|is|was|were|did|do|does|have|has|had|ur|u|r|you|you're|youre|it's|its|all|everything|any|anything|how many|how much|what|which|when|where|who|why)\\b|\\b(?:right|correct|yeah|yes|no|ok|done|true|innit|yet)\\s*[?.!]*$`, "i");

/** whether a person's message only asks about where things stand (a yes/no or status question), with no request in it */
export function asksAboutChat(text: string): boolean {
  const line = text.trim();
  return line.length > 0 && line.length <= 200 && !line.includes("\n") && QUESTION.test(line) && !REQUEST.test(line);
}

/** the reminder for a long chat, the venting hint for a message that is only a feeling, and the quick-answer hint for a
 * status question */
export function habitReminder(chatMessages: number, text = ""): string {
  return (chatMessages >= HABIT_REMINDER_AFTER ? ` ${HABIT_REMINDER}` : "") + (venting(text) ? ` ${VENT_HINT}` : "")
    + (asksAboutChat(text) ? ` ${QUICK_QUESTION_HINT}` : "");
}

/** A turn's text as it replays in later turns: the hints were for that turn only, so they stop riding every replay. */
export function withoutTurnHints(text: string): string {
  let out = text;
  for (const hint of [HABIT_REMINDER, VENT_HINT, QUICK_QUESTION_HINT]) out = out.split(` ${hint}`).join("");
  return out;
}
