import { describe, expect, it } from "vitest";
import { parseCard } from "../shared/chat-card.ts";
import { plainPreviewText } from "../src/lib/plain-preview.ts";
import { markdownToTelegramHtml } from "./messengers/text.ts";
import { summarize } from "./notify.ts";
import { toSlackMrkdwn } from "./slack/mrkdwn.ts";
import { CARD_PROMPT } from "./system-prompt.ts";
import { speakable } from "./tts/speech-text.ts";
import { cardsAsText } from "../shared/chat-card.ts";

const REPLY = "Here it is:\n\n```card\n# Dinner bill\nBill: $20 to $200, $60\nTip: 0% to 30%, 18%\nTotal = Bill * (1 + Tip / 100)\n- [x] Book a table\n[Split it by 4]\n```";

/** Nothing of the card's own spelling may reach a reader outside the app. */
const clean = (text: string) => { expect(text).not.toMatch(/```|card\b|\[x\]|\* \(|=|# /); return text; };

describe("a reply with a card, read outside the chat", () => {
  it("reads as plain lines in Slack and Telegram", () => {
    expect(clean(toSlackMrkdwn(REPLY))).toBe("Here it is:\n\n*Dinner bill*\nBill: $60\nTip: 18%\nTotal: $70.80\n☑ Book a table\n→ Split it by 4");
    expect(clean(markdownToTelegramHtml(cardsAsText(REPLY)))).toContain("<b>Dinner bill</b>\nBill: $60");
  });

  it("reads as one line in a notification and the chat list", () => {
    for (const line of [summarize(REPLY, 240, { markdown: true }), plainPreviewText(REPLY)]) {
      expect(clean(line)).toBe("Here it is: Dinner bill Bill: $60 Tip: 18% Total: $70.80 ☑ Book a table");
    }
  });

  it("is spoken as words", () => {
    const said = clean(speakable(REPLY));
    expect(said).toContain("Total: $70.80");
    expect(said).not.toMatch(/code block|Split it/);
  });
});

describe("the card prompt", () => {
  it("teaches only lines the card reader draws", () => {
    const example = /```card\n([\s\S]*?)\n```/.exec(CARD_PROMPT)![1]!;
    expect(parseCard(example)!.items.map((item) => item.kind)).toEqual(["title", "slider", "slider", "result", "result"]);
    const taught = [...CARD_PROMPT.split("Other lines:")[1]!.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);
    expect(parseCard(taught.join("\n"))!.items.map((item) => item.kind)).toEqual(["fact", "progress", "chart", "step", "button"]);
  });

  it("stays short", () => {
    expect(CARD_PROMPT.length).toBeLessThan(1_000);
  });
});
