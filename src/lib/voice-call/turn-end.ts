import { soundsUnfinished } from "./vad";

/** Quiet after the last word before a turn goes, by how finished the words sound: a question goes as soon as the
 * person stops, a full sentence after a short beat, words with no ending wait out a breath, a trailing "and" or "um"
 * waits longest. Someone thinking out loud (a long turn) gets a longer beat between sentences. */
export const TURN_QUIET_MS = { asked: 0, sentence: 850, open: 1_200, thinking: 1_500, unfinished: 2_200 } as const;

/** Words past which a turn reads as thinking out loud rather than a quick ask. */
export const THINKING_WORDS = 22;

const CLOSERS = `["'”’)\\]]*`;
const ASKED = new RegExp(`[?!？！]${CLOSERS}$`, "u");
const SENTENCE = new RegExp(`(?<!\\.)[.。]${CLOSERS}$`, "u");
// a sentence that announces more is coming: "Here's the plan." "I have three ideas." "I want to workshop an idea."
const ANNOUNCES = /(?:^|[.?!]\s+)(?:(?:ok(?:ay)?|so|right|alright)[,\s]+)*(?:here'?s (?:the|my|what|an?|how)\b|i(?:'ve| have| got) (?:an?|two|three|four|five|some|a few|\d+) (?:ideas?|thoughts?|things?|questions?|options?)\b|i(?: want(?: you)? to| wanna|'d like to) (?:workshop|brainstorm|think through|talk (?:through|about)|run (?:something|an? idea|this))\b|let me (?:think|explain)\b|(?:the|my) (?:idea|plan|thinking|question) is\b)[^.?!:]{0,40}[.:]?$/iu;

export function turnQuietMs(said: string): number {
  const text = said.trim();
  if (!text || soundsUnfinished(text) || text.endsWith(":") || ANNOUNCES.test(text)) return TURN_QUIET_MS.unfinished;
  if (ASKED.test(text)) return TURN_QUIET_MS.asked;
  const long = text.split(/\s+/).length >= THINKING_WORDS;
  if (SENTENCE.test(text)) return long ? TURN_QUIET_MS.thinking : TURN_QUIET_MS.sentence;
  return long ? TURN_QUIET_MS.thinking : TURN_QUIET_MS.open;
}
