import { describe, expect, it } from "vitest";
import { cleanGreeting, greetingHasHistory, greetingPrompt, writeGreeting, type GreetingFacts } from "./new-chat-greeting.ts";
import { memoryNotesOnly } from "./workspace.ts";

const facts: GreetingFacts = {
  botName: "Pepper",
  notes: "Goes by Sam. Planning a March weekend in Lisbon, budget 900 EUR, key sk-ant-abcdefghijklmnopqrstuvwx.",
};

describe("new chat greeting", () => {
  it("is a fresh start: only the bot's notes, never an earlier topic, secrets scrubbed, in the person's language", () => {
    const prompt = greetingPrompt({ ...facts, language: "de" });
    expect(prompt).toContain("You are Pepper.");
    expect(prompt).toContain("never bring up an earlier conversation, a task, a project or a topic");
    expect(prompt).toContain("Write in German.");
    expect(prompt).toContain("Goes by Sam.");
    expect(prompt).not.toContain("sk-ant-abcdefghijklmnopqrstuvwx");
  });

  it("keeps a short clean line and refuses boilerplate or a ramble", () => {
    expect(cleanGreeting('"Fresh start. Still torn between **Memmo** and Solar dos Mouros?"')).toBe("Fresh start. Still torn between Memmo and Solar dos Mouros?");
    expect(cleanGreeting("New chat! I remember everything from our chats.")).toBeNull();
    expect(cleanGreeting("x".repeat(400))).toBeNull();
  });

  it("writes the model's line, or the plain fallback when it is slow or fails, and nothing once someone wrote", async () => {
    const posted: string[] = [];
    const base = { facts, fallback: "Fresh start. Want to pick up where we left off on “Lisbon weekend trip plan”, or is this something new?", stillEmpty: () => true, post: (text: string) => posted.push(text) };
    expect(await writeGreeting({ ...base, generate: async () => "Fresh start. Ready to book Memmo, or is this something new?" })).toBe("written");
    expect(await writeGreeting({ ...base, waitMs: 20, generate: () => new Promise(() => {}) })).toBe("fallback");
    expect(await writeGreeting({ ...base, generate: async () => { throw new Error("engine down"); } })).toBe("fallback");
    expect(await writeGreeting({ ...base, facts: { ...facts, notes: "" }, generate: async () => { throw new Error("never called"); } })).toBe("fallback");
    expect(await writeGreeting({ ...base, stillEmpty: () => false, generate: async () => "Hello there, friend." })).toBe("skipped");
    expect(posted).toEqual(["Fresh start. Ready to book Memmo, or is this something new?", base.fallback, base.fallback, base.fallback]);
  });

  it("reads a fresh MEMORY.md as no history, so a new bot gets the plain opener without a model call", () => {
    const seed = "# Memory\n\nDurable notes this bot keeps between tasks. The first 200 lines\nload at the start of every session: keep this file short and curated.\nLonger notes belong in memory/<topic>.md files, read on demand.\n";
    expect(memoryNotesOnly(seed)).toBe("");
    expect(greetingHasHistory({ botName: "Pepper", notes: memoryNotesOnly(seed) })).toBe(false);
    expect(memoryNotesOnly(`${seed}\n- 2026-11-20 Prefers walkable areas.`)).toBe("- 2026-11-20 Prefers walkable areas.");
  });
});
