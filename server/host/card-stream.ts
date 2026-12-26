// A streaming reply's card, held back until it is whole and then sent in plain lines, so no client is ever shown a fence
// or a card's own spelling while the bot writes. The card itself comes with the message once it lands.
import { cardsAsText, isCardFence } from "../../shared/chat-card.ts";

interface Held {
  /** Text not sent yet: a line that may open a fence, or a card so far. */
  text: string;
  lineStart: boolean;
  fence: { mark: string; card: boolean } | null;
}

const OPENING = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[^\n]*$/;
const MAY_OPEN = /^ {0,3}(?:`{1,}|~{1,})?[^\n]*$/;
const closes = (line: string, mark: string) => line.trim().length >= mark.length && line.trim() === mark[0]!.repeat(line.trim().length);

export function createCardStream() {
  const threads = new Map<string, Held>();
  return {
    reset(threadId: string): void {
      threads.delete(threadId);
    },
    /** What of the reply may be shown after this delta: usually the delta itself. */
    delta(threadId: string, delta: string): string {
      const held = threads.get(threadId) ?? { text: "", lineStart: true, fence: null };
      threads.set(threadId, held);
      held.text += delta;
      let shown = "";
      for (;;) {
        const end = held.text.indexOf("\n");
        if (end < 0) break;
        const line = held.text.slice(0, end);
        if (held.fence?.card) {
          // the whole card is kept in `text` until its closing line is in
          const lines = held.text.split("\n");
          const last = lines.findIndex((one, index) => index > 0 && index < lines.length - 1 && closes(one, held.fence!.mark));
          if (last < 0) return shown;
          shown += `${cardsAsText(lines.slice(0, last + 1).join("\n"))}\n`;
          held.text = lines.slice(last + 1).join("\n");
          held.fence = null;
          held.lineStart = true;
          continue;
        }
        const opened = held.lineStart && !held.fence ? OPENING.exec(line) : null;
        if (opened) {
          held.fence = { mark: opened[1]!, card: isCardFence(opened[2]!) };
          if (held.fence.card) continue;
        } else if (held.fence && held.lineStart && closes(line, held.fence.mark)) held.fence = null;
        shown += `${line}\n`;
        held.text = held.text.slice(end + 1);
        held.lineStart = true;
      }
      if (held.fence?.card) return shown;
      // a line that has begun as a fence might, waits for its end
      const waits = held.lineStart && !held.fence && /^ {0,3}(?:`|~|$)/.test(held.text) && MAY_OPEN.test(held.text) && held.text !== "";
      if (waits) return shown;
      if (held.text) held.lineStart = false;
      shown += held.text;
      held.text = "";
      return shown;
    },
  };
}
