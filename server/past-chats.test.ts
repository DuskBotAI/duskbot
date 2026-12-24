import { describe, expect, it } from "vitest";
import type { Message } from "./store.ts";
import { CHAT_LINE_CHARS, chatCursor, chatLines, chatPage, listChats } from "./past-chats.ts";

const said = (id: string, role: "user" | "bot", text: string, at: number): Message => ({ id, role, kind: "text", text, at } as Message);

describe("chatLines", () => {
  it("keeps only what was said, in order, and cuts a long line", () => {
    const path = [
      said("a", "user", "Launch is March 3", 1),
      { id: "t", role: "bot", kind: "activity", at: 2, tool: { name: "Bash", ok: true } } as Message,
      said("b", "bot", "x".repeat(CHAT_LINE_CHARS + 50), 3),
      said("c", "user", "   ", 4),
    ];
    const lines = chatLines(path);
    expect(lines.map((line) => line.messageId)).toEqual(["a", "b"]);
    expect(lines[1]).toMatchObject({ cut: true });
    expect(lines[1]!.text.length).toBe(CHAT_LINE_CHARS + 1);
  });
});

describe("chatPage", () => {
  const lines = chatLines(Array.from({ length: 30 }, (_, i) => said(`m${i}`, i % 2 ? "bot" : "user", `line ${i} ${"w".repeat(400)}`, i)));
  it("reads from the start within the budget and says there is more", () => {
    const page = chatPage(lines, { from: "start" }, 2_000)!;
    expect(page.first).toBe(1);
    expect(page.lines[0]!.messageId).toBe("m0");
    expect(page.lines.length).toBe(4);
    expect(page).toMatchObject({ total: 30, earlier: false, later: true });
  });
  it("pages forward and back from a message, and the end", () => {
    expect(chatPage(lines, { after: "m3" }, 2_000)!.lines[0]!.messageId).toBe("m4");
    const before = chatPage(lines, { before: "m10" }, 2_000)!;
    expect(before.lines.at(-1)!.messageId).toBe("m9");
    const end = chatPage(lines, { from: "end" }, 2_000)!;
    expect(end.lines.at(-1)!.messageId).toBe("m29");
    expect(end).toMatchObject({ later: false, earlier: true });
  });
  it("centres on a hit", () => {
    const page = chatPage(lines, { around: "m15" }, 2_000)!;
    const ids = page.lines.map((line) => line.messageId);
    expect(ids).toContain("m15");
    expect(ids[0]).not.toBe("m15");
    expect(ids.at(-1)).not.toBe("m15");
  });
  it("always returns at least one line, and null for a message not in the chat", () => {
    expect(chatPage(lines, { from: "start" }, 10)!.lines).toHaveLength(1);
    expect(chatPage(lines, { after: "elsewhere" })).toBeNull();
  });
});

describe("chatCursor", () => {
  it("reads the tool's arguments", () => {
    expect(chatCursor({})).toEqual({ from: "start" });
    expect(chatCursor({ before: "end" })).toEqual({ from: "end" });
    expect(chatCursor({ around: " m1 " })).toEqual({ around: "m1" });
    expect(chatCursor({ after: "a", before: "b" })).toBeTypeOf("string");
  });
});

describe("listChats", () => {
  const summaries = new Map([
    ["t1", { firstAt: 100, lastAt: 200, messages: 4, opening: "Plan the launch" }],
    ["t2", { firstAt: 300, lastAt: 900, messages: 2 }],
    ["t3", { firstAt: 50, lastAt: 60, messages: 8 }],
  ]);
  const base = { threadIds: ["t1", "t2", "t3", "empty"], summaries, title: (id: string) => (id === "t1" ? "Launch" : undefined), currentThreadId: "t2" };
  it("lists chats with something said, latest first, and marks this one", () => {
    const rows = listChats(base);
    expect(rows.map((row) => row.threadId)).toEqual(["t2", "t1", "t3"]);
    expect(rows[0]).toMatchObject({ current: true });
    expect(rows[1]).toMatchObject({ title: "Launch", opening: "Plan the launch", messages: 4 });
  });
  it("filters by a window and by matching messages, most matches first", () => {
    expect(listChats({ ...base, range: { since: 150 } }).map((row) => row.threadId)).toEqual(["t2", "t1"]);
    const hit = (threadId: string, messageId: string) => ({ threadId, messageId, at: 1, role: "user", snippet: `[launch] ${messageId}` });
    const rows = listChats({ ...base, hits: [hit("t3", "x1"), hit("t1", "y1"), hit("t3", "x2")] });
    expect(rows.map((row) => [row.threadId, row.matches, row.messageId])).toEqual([["t3", 2, "x1"], ["t1", 1, "y1"]]);
  });
  it("caps the list", () => {
    expect(listChats({ ...base, limit: 1 })).toHaveLength(1);
    expect(listChats({ ...base, limit: 9_999 })).toHaveLength(3);
  });
});
