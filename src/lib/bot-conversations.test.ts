import { describe, expect, it } from "vitest";
import { botConversations, filterConversations } from "./bot-conversations";

const row = (title: string, main = false) => ({ threadId: title, title, at: 0, main, current: false, unread: false, busy: false });

describe("conversation search", () => {
  const rows = [row("Lisbon weekend trip plan", true), row("Heater repair email to landlord"), row("Ramen spots nearby")];

  it("finds a conversation by every word of its title, case aside", () => {
    expect(filterConversations(rows, "heater EMAIL").map((c) => c.title)).toEqual(["Heater repair email to landlord"]);
    expect(filterConversations(rows, "heater ramen")).toEqual([]);
  });

  it("finds the main chat by its own title, though it is listed as Main chat", () => {
    expect(filterConversations(rows, "lisbon").map((c) => c.main)).toEqual([true]);
    expect(filterConversations(rows, "main chat").map((c) => c.main)).toEqual([true]);
  });

  it("lists everything for a blank search", () => {
    expect(filterConversations(rows, "  ")).toHaveLength(3);
  });
});

describe("which threads a bot lists", () => {
  const bot = { threadId: "main", mainThreadId: "main", tasks: [
    { threadId: "main", title: "Main", createdAt: 1 },
    { threadId: "side", title: "Side", createdAt: 2 },
    { threadId: "run", title: "Run", createdAt: 3, routineRunId: "r" },
    { threadId: "apart", title: "Worked apart", createdAt: 4, background: true as const },
  ] };

  it("leaves out a routine's run and a thread the bot works in apart", () => {
    expect(botConversations(bot).map((c) => c.threadId).sort()).toEqual(["main", "side"]);
  });
});
