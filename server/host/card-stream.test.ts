import { describe, expect, it } from "vitest";
import { cardsAsText } from "../../shared/chat-card.ts";
import { createCardStream } from "./card-stream.ts";

const REPLY = "Sure, here it is:\n\n```card\n# Road trip\nDistance: 50 to 800 km, 300\nSpeed: 60 to 130 km/h, 100\nTime = Distance / Speed hours\n[Show stops]\n```\nAnything else?";
const CODE = "Run this:\n```js\nconst a = `b`;\n```\nThen `npm i`, ok?\n~~~\nplain\n~~~\ndone";

/** Streams `text` in pieces of `size` and gives everything that was shown on the way. */
function stream(text: string, size: number): string[] {
  const cards = createCardStream(), shown: string[] = [];
  for (let at = 0; at < text.length; at += size) shown.push(cards.delta("t", text.slice(at, at + size)));
  return shown;
}

describe("a reply streaming with a card in it", () => {
  it.each([1, 2, 3, 7, 40, 1_000])("never shows a fence or the card's own spelling, in pieces of %i", (size) => {
    const shown = stream(REPLY, size);
    for (let end = 1; end <= shown.length; end++) expect(shown.slice(0, end).join("")).not.toMatch(/`|card\n|= Distance|\[Show/);
    expect(shown.join("").replace(/\n+/g, "\n")).toBe(cardsAsText(REPLY).replace(/\n+/g, "\n"));
  });

  it.each([1, 2, 5, 1_000])("passes ordinary replies and code through whole, in pieces of %i", (size) => {
    expect(stream(CODE, size).join("")).toBe(CODE);
  });

  it("starts afresh with the next reply, and keeps threads apart", () => {
    const cards = createCardStream();
    expect(cards.delta("a", "```card\nGate: B12\n")).toBe("");
    expect(cards.delta("b", "hello")).toBe("hello");
    cards.reset("a");
    expect(cards.delta("a", "Hi there")).toBe("Hi there");
  });
});
