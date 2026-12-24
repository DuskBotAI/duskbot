import { describe, expect, it, vi } from "vitest";

import { readRunReply } from "./automation-reports.ts";
import { botMadeChat, createBackgroundReports, hideBotMadeChats, type BackgroundReportDeps } from "./background-threads.ts";
import type { BotRecord, Message, StoreChange, TaskRecord } from "./store.ts";

function fixture(tasks: Array<Partial<TaskRecord> & { threadId: string }>, options: { busy?: Set<string>; mayReport?: boolean; rooms?: Record<string, string[]> } = {}) {
  const bot = { id: "bot", name: "Pepper", color: "blue", threadId: "main", tasks: tasks.map((task) => ({ title: "t", createdAt: 1, ...task })) } as unknown as BotRecord;
  const lines = new Map<string, Message[]>();
  const listeners: Array<(change: StoreChange) => void> = [];
  let n = 0;
  const store = {
    bot: () => bot,
    bots: [bot],
    botByThread: (threadId: string) => (bot.tasks!.some((task) => task.threadId === threadId) ? bot : undefined),
    taskByThread: (_botId: string, threadId: string) => bot.tasks!.find((task) => task.threadId === threadId),
    groupByThread: (threadId: string) => options.rooms?.[threadId] ? { id: "room", dm: false, memberIds: options.rooms[threadId] } : undefined,
    messagesFor: (threadId: string) => lines.get(threadId) ?? [],
    appendMessage: (threadId: string, line: Omit<Message, "id" | "at">) => {
      const message = { ...line, id: `m${++n}`, at: n } as Message;
      lines.set(threadId, [...(lines.get(threadId) ?? []), message]);
      for (const listener of listeners) listener({ type: "message", threadId, message });
      return message;
    },
    patchMessage: (threadId: string, id: string, patch: Partial<Message>) => {
      const message = (lines.get(threadId) ?? []).find((line) => line.id === id)!;
      Object.assign(message, patch);
      for (const listener of listeners) listener({ type: "message.patch", threadId, message });
      return message;
    },
    patchTask: vi.fn((_botId: string, threadId: string, patch: Partial<TaskRecord>) => Object.assign(bot.tasks!.find((task) => task.threadId === threadId)!, patch)),
    onChange: (listener: (change: StoreChange) => void) => { listeners.push(listener); return () => undefined; },
  };
  const deps = {
    store: store as unknown as BackgroundReportDeps["store"],
    mainThread: () => "main",
    busy: (_botId: string, threadId: string) => options.busy?.has(threadId) ?? false,
    wrote: vi.fn(), notify: vi.fn(),
    reportText: (message: Message) => { const reply = readRunReply(message.text ?? "", Boolean(message.attachments?.length)); return reply.quiet ? null : reply.text; },
    mayReport: () => options.mayReport ?? true,
    waitingCardText: (message: Message) => message.kind === "signin" ? "I need you to sign in to example.com." : null,
  } satisfies BackgroundReportDeps;
  const reports = createBackgroundReports(deps);
  const reply = (threadId: string, text: string) => {
    const line = store.appendMessage(threadId, { role: "bot", kind: "text", text, turnId: "turn" } as Omit<Message, "id" | "at">);
    store.patchMessage(threadId, line.id, { turnTerminal: true });
    return line;
  };
  return { store, deps, reports, reply, lines: (threadId: string) => store.messagesFor(threadId) };
}

const teammateWork = { threadId: "work", title: "@Chief · work", background: true as const, openedBy: { botId: "chief", name: "Chief", kind: "work" as const, at: 1 } };

describe("a thread a bot works in apart", () => {
  it("lands what each turn ends with in the starred chat once, as an automation line read as information", () => {
    const f = fixture([{ threadId: "main" }, teammateWork]);
    f.reply("work", "Draft is ready.");
    f.store.patchMessage("work", f.lines("work")[0]!.id, { turnTerminal: true });
    const landed = f.lines("main");
    expect(landed).toHaveLength(1);
    expect(landed[0]).toMatchObject({ role: "bot", kind: "text", text: "Draft is ready.", automation: { trigger: "teammate", name: "Chief", executionThreadId: "work", routineId: "work" } });
    expect(f.store.patchTask).toHaveBeenCalledWith("bot", "main", { unread: true });
    expect(f.deps.notify).toHaveBeenCalledWith("done", expect.anything(), "main", "Draft is ready.");
  });

  it("says nothing for a turn that ended with no words, and nothing from a visible chat", () => {
    const f = fixture([{ threadId: "main" }, { threadId: "side" }, teammateWork]);
    f.reply("work", "  ");
    f.reply("side", "Hello");
    expect(f.lines("main")).toEqual([]);
  });

  it("never copies a quiet NOTHING NEW reply into the starred chat, nor tells anyone about it", () => {
    const f = fixture([{ threadId: "main" }, teammateWork]);
    f.reply("work", "NOTHING NEW");
    f.reply("work", "Checked the inbox.\nNOTHING NEW");
    f.reply("work", "NOTHING NEW\n\nNo new invoices since this morning.");
    expect(f.lines("main")).toEqual([]);
    expect(f.deps.notify).not.toHaveBeenCalled();
    expect(f.store.patchTask).not.toHaveBeenCalled();
    f.reply("work", "NOTHING NEW\nAcme's invoice #4411 is 3 days overdue.");
    expect(f.lines("main").map((line) => line.text)).toEqual(["Acme's invoice #4411 is 3 days overdue."]);
    expect(f.deps.notify).toHaveBeenCalledWith("done", expect.anything(), "main", "Acme's invoice #4411 is 3 days overdue.");
  });

  it("holds the line while a turn runs in the starred chat, and writes it on the next flush", () => {
    const busy = new Set(["main"]);
    const f = fixture([{ threadId: "main" }, teammateWork], { busy });
    f.reply("work", "Done.");
    expect(f.lines("main")).toEqual([]);
    busy.clear();
    f.reports.flush();
    f.reports.flush();
    expect(f.lines("main").map((line) => line.text)).toEqual(["Done."]);
  });

  it("copies a card it waits on, keeps the copy in step, and names a sign-in", () => {
    const f = fixture([{ threadId: "main" }, { threadId: "api", title: "ask", background: true, botApi: true }]);
    const card = f.store.appendMessage("api", { role: "bot", kind: "options", card: { title: "Send it?", subtitle: "", options: ["Allow", "Deny"], requestId: "req-1" } } as Omit<Message, "id" | "at">);
    const copy = f.lines("main")[0]!;
    expect(copy).toMatchObject({ kind: "options", card: { requestId: "req-1" }, automation: { copyOf: card.id, needsYou: true, trigger: "api", executionThreadId: "api" } });
    f.store.patchMessage("api", card.id, { card: { ...card.card!, answered: "Allow" } });
    expect(f.lines("main")[0]!.card?.answered).toBe("Allow");
    f.store.appendMessage("api", { role: "bot", kind: "signin" } as Omit<Message, "id" | "at">);
    expect(f.lines("main")[1]).toMatchObject({ kind: "text", text: "I need you to sign in to example.com.", automation: { needsYou: true } });
  });

  it("drops the card a dropped copy stands for once its thread stopped working, so the bot no longer waits on it", () => {
    const busy = new Set(["work"]);
    const f = fixture([{ threadId: "main" }, teammateWork], { busy });
    const question = { title: "Your bot has a question", subtitle: "Which repo?", options: ["web", "api"], requestId: "q1", requestType: "question" as const };
    const asked = f.store.appendMessage("work", { role: "bot", kind: "options", card: question } as Omit<Message, "id" | "at">);
    const copy = f.lines("main")[0]!;
    const source = () => f.lines("work").find((line) => line.id === asked.id)!.card;
    f.store.patchMessage("main", copy.id, { card: { ...copy.card!, answered: "unavailable", dismissed: true } });
    expect(source()).toEqual(question);
    busy.clear();
    f.store.patchMessage("main", copy.id, { card: { ...copy.card!, answered: "unavailable", dismissed: true } });
    expect(source()).toMatchObject({ answered: "unavailable", dismissed: true });
  });

  it("drops the card once the thread that asked settles, when its copy was dropped mid-turn", () => {
    const busy = new Set(["work"]);
    const f = fixture([{ threadId: "main" }, teammateWork], { busy });
    const question = { title: "Your bot has a question", subtitle: "Which repo?", options: ["web", "api"], requestId: "q2", requestType: "question" as const };
    const asked = f.store.appendMessage("work", { role: "bot", kind: "options", card: question } as Omit<Message, "id" | "at">);
    const copy = f.lines("main")[0]!;
    f.store.patchMessage("main", copy.id, { card: { ...copy.card!, answered: "unavailable", dismissed: true } });
    const source = () => f.lines("work").find((line) => line.id === asked.id)!.card;
    expect(source()).toEqual(question);
    f.reports.flush();
    expect(source()).toEqual(question);
    busy.clear();
    f.reports.flush();
    expect(source()).toMatchObject({ answered: "unavailable", dismissed: true });
  });

  it("lands a webhook's post as it arrives", () => {
    const f = fixture([{ threadId: "main" }, { threadId: "updates", title: "Updates", background: true }]);
    f.store.appendMessage("updates", { role: "bot", kind: "text", text: "Deploy finished", webhookPost: true } as Omit<Message, "id" | "at">);
    expect(f.lines("main")[0]).toMatchObject({ text: "Deploy finished", automation: { trigger: "post", name: "Updates" } });
  });

  it("reports a job it opened from a room into that room, as its member", () => {
    const f = fixture([{ threadId: "main" }, { threadId: "job", title: "QA", background: true, openedBy: { botId: "bot", name: "Pepper", threadId: "room-thread", at: 1 } }], { rooms: { "room-thread": ["bot"] } });
    f.reply("job", "QA passed.");
    expect(f.lines("main")).toEqual([]);
    expect(f.lines("room-thread")[0]).toMatchObject({ text: "QA passed.", from: { botId: "bot" }, automation: { trigger: "thread" } });
  });

  it("keeps its result to itself where it may not report, and never reports a room job's lane or a routine's run", () => {
    const f = fixture([{ threadId: "main" }, teammateWork], { mayReport: false });
    f.reply("work", "Secret.");
    expect(f.lines("main")).toEqual([]);
    const g = fixture([{ threadId: "main" }, { ...teammateWork, openedBy: { ...teammateWork.openedBy, roomLane: true } }, { threadId: "run", background: true, routineRunId: "r1" }]);
    g.reply("work", "Lane.");
    g.reply("run", "Run.");
    expect(g.lines("main")).toEqual([]);
  });
});

describe("chats a bot made by itself before", () => {
  const made = (task: Partial<TaskRecord>) => ({ threadId: "x", title: "Chat", createdAt: 1, ...task }) as TaskRecord;

  it("are the ones a bot or a caller opened and the automatic ones, while the person never wrote there", () => {
    expect(botMadeChat(made({ openedBy: { botId: "b", name: "B", at: 1 } }))).toBe(true);
    expect(botMadeChat(made({ botApi: true }))).toBe(true);
    for (const title of ["Daily · Results", "Updates", "What Pepper can do"]) expect(botMadeChat(made({ title }))).toBe(true);
    expect(botMadeChat(made({ title: "Daily · Results", askedAt: 5 }))).toBe(false);
    expect(botMadeChat(made({ title: "Planning" }))).toBe(false);
    expect(botMadeChat(made({ openedBy: { botId: "b", name: "B", at: 1 }, pinned: true }))).toBe(false);
  });

  it("are hidden, never deleted, and never the bot's open or starred chat", () => {
    const bots = [{ id: "bot", threadId: "open", tasks: [made({ threadId: "open", title: "Updates" }), made({ threadId: "starred", title: "What Pepper can do" }),
      made({ threadId: "results", title: "Daily · Results" }), made({ threadId: "mine", title: "Planning" })] }] as unknown as BotRecord[];
    const patchTask = vi.fn();
    expect(hideBotMadeChats({ bots, patchTask } as never, () => "starred")).toBe(1);
    expect(patchTask).toHaveBeenCalledWith("bot", "results", { background: true });
  });
});
