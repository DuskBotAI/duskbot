import { describe, expect, it } from "vitest";
import { nothingNewToCompact } from "./chat-commands.ts";

const text = (role: "user" | "bot", words: string, extra = {}) => ({ kind: "text", role, text: words, ...extra });
const record = { kind: "compaction", role: "bot" };

describe("/compact with nothing new", () => {
  it("has nothing to fold in an empty chat, or one with only the bot's greeting", () => {
    expect(nothingNewToCompact([])).toBe(true);
    expect(nothingNewToCompact([text("bot", "Fresh start.", { newChatGreeting: true })])).toBe(true);
  });

  it("has nothing new right after a compaction, a stopped reply's row included, and something once words follow", () => {
    expect(nothingNewToCompact([text("user", "hi"), record, { kind: "activity", role: "bot" }])).toBe(true);
    expect(nothingNewToCompact([text("user", "hi"), record, text("user", "and the Q3 numbers?")])).toBe(false);
    expect(nothingNewToCompact([text("user", "hi")])).toBe(false);
  });
});
