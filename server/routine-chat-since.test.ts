import { describe, expect, it } from "vitest";

import { chatLines, failureStreakBlock, readableRoutineChat, routineChatNote, routineRunContext, windowStart, type RoutineChatGate } from "./routine-chat-since.ts";
import type { Routine, RoutineRun } from "./routines.ts";
import type { Message } from "./store.ts";

const routine = { id: "r1", name: "X promo follow-through", botId: "smm", target: "bot", enabled: true, createdAt: 0, prompt: "Check metrics on Nitter." } as Routine;
const run = (id: string, startedAt: number, status: RoutineRun["status"], extra: Partial<RoutineRun> = {}) => ({
  id, routineId: "r1", botId: "smm", target: "bot", status, createdAt: startedAt, startedAt, finishedAt: startedAt + 60, threadId: "main", ...extra,
}) as RoutineRun;
const line = (id: string, at: number, role: "user" | "bot", text: string, extra: Partial<Message> = {}) => ({ id, at, role, kind: "text", text, ...extra }) as Message;
const start = (id: string, at: number) => line(id, at, "user", "[Scheduled routine \"X promo follow-through\", do this now:]", { routineStart: { name: routine.name, routineId: "r1" } });

describe("what a routine run is told about its earlier failures", () => {
  it("lists the reasons of the failures in a row, newest first, and asks for a different way", () => {
    const runs = [run("a", 100, "completed"), run("b", 200, "failed", { error: "Nitter denied access", failedFor: "bot_failed" }),
      run("c", 300, "failed", { error: "Nitter returned 403", failedFor: "bot_failed" }), run("d", 400, "failed", { error: "Skipped", failedFor: "missed" })];
    const block = failureStreakBlock(run("now", 500, "running"), runs);
    expect(block).toContain("The last 3 runs of this automation did not finish");
    expect(block.indexOf("Nitter returned 403")).toBeLessThan(block.indexOf("Nitter denied access"));
    expect(block).not.toContain("Skipped");
    expect(block).toContain("Do not repeat what failed");
    expect(failureStreakBlock(run("now", 500, "running"), runs.slice(0, 1))).toBe("");
  });

  it("opens the window at the last run that did not fail, reaching back across a failure streak", () => {
    const runs = [run("a", 100, "completed"), run("b", 200, "failed"), run("c", 300, "failed")];
    expect(windowStart(run("now", 400, "running"), routine, runs)).toBe(100);
    expect(windowStart(run("now", 400, "running"), routine, [run("a", 100, "failed"), run("b", 200, "completed")])).toBe(200);
    expect(windowStart(run("now", 400, "running"), routine, [])).toBe(0);
  });
});

describe("what the person said in the routine's chats", () => {
  it("keeps the person's reply to a run and the bot's answer, not unrelated talk or the runs' own lines", () => {
    const messages = [
      line("old", 50, "user", "u cant access this?? https://nitter.example/llms.txt?key=abc"),
      start("s1", 100), line("rep", 110, "bot", "Nitter returned 403, so metrics were unavailable."),
      line("why", 120, "user", "why tf"), line("ans", 130, "bot", "The Nitter pages refused me."),
      line("chat", 140, "user", "what should i cook tonight"), line("cook", 150, "bot", "Pasta."),
      line("fix", 160, "user", "use https://nitter.example/llms.txt?key=abc it works"), line("ok", 170, "bot", "yep, your link works. my bad"),
    ];
    const lines = chatLines(messages, routine, 90, false);
    expect(lines.map((one) => one.text)).toEqual(["why tf", "The Nitter pages refused me.", "use https://nitter.example/llms.txt?key=abc it works", "yep, your link works. my bad"]);
    expect(chatLines(messages, routine, 90, true).map((one) => one.text)).toContain("what should i cook tonight");
  });

  it("puts the correction and the nudge to save it into the next run's context, after a failure, from the chat an older run reported to", () => {
    const runs = [run("a", 100, "failed", { error: "Nitter denied access", failedFor: "bot_failed", threadId: "run-chat", resultsThreadId: "results" })];
    const chats: Record<string, Message[]> = {
      "run-chat": [start("s1", 100), line("rep", 110, "bot", "Nitter denied access.")],
      results: [line("fix", 160, "user", "u cant access this?? https://nitter.example/llms.txt?key=abc"), line("ok", 170, "bot", "yep, your link works")],
    };
    const context = routineRunContext(run("now", 400, "running", { threadId: "main" }), routine, runs, (_routine, threadId) => chats[threadId] ?? []);
    expect(context).toContain("The last run of this automation did not finish");
    expect(context).toContain("<chat-since-last-run>");
    expect(context).toContain("person: u cant access this?? https://nitter.example/llms.txt?key=abc");
    expect(context).toContain("you: yep, your link works");
    expect(context).toContain("trigger action=update trigger_id=r1");
    expect(context.length).toBeLessThan(4_500);
  });

  it("reads nothing for a webhook run or where the chat is not the owner's", () => {
    const chats = () => [line("fix", 160, "user", "https://nitter.example/?key=abc")];
    expect(routineRunContext(run("now", 400, "running", { triggerSource: "webhook" }), routine, [], chats)).toBe("");
    expect(routineRunContext(run("now", 400, "running"), routine, [], () => null)).toBe("");
  });
});

describe("whose chats a routine's runs may read", () => {
  const gate = (over: Partial<RoutineChatGate>): RoutineChatGate => ({ cloud: null, onePerson: () => true, botChat: () => true, ...over });
  it("only the owner's own one-on-one chats", () => {
    expect(readableRoutineChat(gate({}), routine, "main")).toBe(true);
    expect(readableRoutineChat(gate({ onePerson: () => false }), routine, "main")).toBe(false);
    expect(readableRoutineChat(gate({ team: true }), routine, "main")).toBe(false);
    expect(readableRoutineChat(gate({ botChat: () => false }), routine, "room")).toBe(false);
    const cloud = (opener: string, ownersChat: boolean) => gate({ cloud: { owner: "o", opener: () => opener, ownersChat: () => ownersChat } });
    expect(readableRoutineChat(cloud("o", true), routine, "main")).toBe(true);
    expect(readableRoutineChat(cloud("o", false), routine, "guest")).toBe(false);
    expect(readableRoutineChat(cloud("guest", true), routine, "main")).toBe(false);
  });
});

describe("the nudge to save a correction, in the person's turn", () => {
  const readable = () => true;
  it("names a failing routine in the starred chat and asks to save the correction with trigger action=update", () => {
    const note = routineChatNote("main", "smm", "main", [{ ...routine, failureStreak: 5 }], null, readable);
    expect(note).toContain("X promo follow-through");
    expect(note).toContain("trigger_id r1, its last 5 runs did not finish");
    expect(note).toContain("save that into its instructions now with trigger action=update");
    expect(note).toContain("a link exactly as given");
    expect(note).toContain("A secret in a correction (a key= or token= value in a link, a password, an API key) never goes into the instructions");
    expect(note).toContain("name only that label there");
  });

  it("stays out of the starred chat while its routines run well, and out of chats the run may not read", () => {
    expect(routineChatNote("main", "smm", "main", [routine], null, readable)).toBe("");
    expect(routineChatNote("main", "smm", "main", [{ ...routine, failureStreak: 2 }], null, () => false)).toBe("");
    expect(routineChatNote("main", "other", "main", [{ ...routine, failureStreak: 2 }], null, readable)).toBe("");
    expect(routineChatNote("results", "smm", "main", [{ ...routine, resultsThreadId: "results" }], null, readable)).toContain("trigger_id r1");
  });
});
