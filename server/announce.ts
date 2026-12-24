// A reply that ends by naming a step of this turn's work it has not taken ("I'll write the draft now.", "Checking
// replies on every platform now.") instead of a result, a question or a promise for later.

/** A condition: the step waits on something else. */
const WAITS = /\b(?:once|when|whenever|after|if|again|back|until|wait|waiting|meanwhile|know|anytime|any time|next time)\b/i;
/** A named time: the step is a promise for later, not one left undone in this turn. */
export const LATER_TIME = /\b(?:later|tomorrow|tonight|soon|every (?:day|morning|evening|night|week|month|weekday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this (?:afternoon|evening)|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?|in (?:a few|an?|\d+|one|two|three|five|ten|twenty|thirty) (?:min(?:ute)?s?|hours?|days?|weeks?)|at \d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i;

const STEP = "check|look|read|open|run|fetch|pull|search|verify|test|try|write|create|update|fix|compare|build|draft|start|dig|go through|find|grab|get|gather|load|scan|calculate|work out|put together|make|finish|continue|move on|compile|summari[sz]e|list|add|save|set up|review|research|map out|outline|link|organi[sz]e|format|rewrite|edit|clean up|merge|sort|prepare|collect|tally|count|assemble|wrap up";
const OPENER = String.raw`^(?:(?:ok(?:ay)?|right|now|next|alright|got it)[,.!]?\s+)?`;
const ANNOUNCED = new RegExp(`${OPENER}(?:let me|let's|now i['’]ll|next,? i['’]ll|i['’]ll(?: now)?|i will(?: now)?|i['’]m (?:now )?going to|i am (?:now )?going to)\\s+(?:now\\s+)?(?:also\\s+|then\\s+)?(?:go ahead and\\s+)?(?:${STEP})\\b`, "i");
// "Continuing with the rest." names work under way only with a word that says it is still to come
const UNDER_WAY = new RegExp(`${OPENER}(?:now\\s+)?(?:writing|checking|continuing|drafting|working on|pulling|going through|moving on to|compiling|gathering|looking (?:at|into)|searching|reading|fetching|building|putting together|finishing)\\b`, "i");
const STILL_TO_COME = /\b(?:now|next|the rest|the remaining|remaining|rest of)\b|(?:\.\.\.|…)$/i;
const TAIL_MAX = 240;
const LONG_LAST_MAX = 200;

const lastParagraph = (text: string) => text.trim().split(/\n\s*\n/).at(-1)!.trim();
const lastSentence = (paragraph: string) => paragraph.split("\n").at(-1)!.trim().split(/(?<=[.!])\s+/).at(-1)!;

const namesStep = (sentence: string) => !LATER_TIME.test(sentence) && !WAITS.test(sentence)
  &&(ANNOUNCED.test(sentence) || (UNDER_WAY.test(sentence) && STILL_TO_COME.test(sentence)));

/** The reply ends by saying what it will do next in this turn, without having done it. */
export function announcesStep(text: string): boolean {
  const tail = lastParagraph(text);
  if (!tail || tail.includes("?")) return false;
  const last = lastSentence(tail);
  if (tail.length > TAIL_MAX) return last.length <= LONG_LAST_MAX && namesStep(last);
  if (LATER_TIME.test(last) || WAITS.test(last)) return false;
  return namesStep(last) || (tail.length <= 160 && /(?::|\.\.\.|…)$/.test(tail) && !/^(?:sources|links|notes?)\b/i.test(last));
}
