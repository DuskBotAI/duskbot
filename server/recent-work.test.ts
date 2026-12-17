import { describe, expect, it } from "vitest";

import {
  botThreads,
  correctedChatTitles,
  parseSince,
  parseUntil,
  recentWorkLines,
  recentWorkPrompt,
  RECENT_WORK_MAX_CHARS,
  teammatesWork,
  teammatesWorkPrompt,
  turnOutcomeLine,
  whenLabel,
  type RecentWorkStore,
} from "./recent-work.ts";
import type { GroupRecord, TaskRecord } from "./store.ts";

const task = (threadId: string, title: string): TaskRecord => ({ threadId, title, createdAt: 1, resumeCursors: {} } as TaskRecord);
const group = (partial: Partial<GroupRecord> & Pick<GroupRecord, "id" | "threadId" | "name" | "memberIds">): GroupRecord =>
  ({ defaultResponder: { kind: "user" }, bulletin: "", unread: false, createdAt: 1, ...partial } as GroupRecord);

const store: RecentWorkStore = {
  groups: [
    group({ id: "g1", threadId: "room-ops", name: "Ops", memberIds: ["me", "them"], tasks: [{ threadId: "room-ops-t1", title: "Deploy day", createdAt: 1 }] }),
    group({ id: "g2", threadId: "room-other", name: "Not mine", memberIds: ["them"] }),
    group({ id: "g3", threadId: "dm-them", name: "DM", memberIds: ["me", "them"], dm: true }),
  ],
  taskByThread: (botId, threadId) => (botId === "me" && threadId === "main" ? task("main", "Getting started") : undefined),
};
const me = { id: "me", threadId: "main", tasks: [task("t-inv", "Invoice reconciliation"), task("t-inv", "duplicate id")] };

describe("botThreads", () => {
  it("leaves out an automation run's own conversation: its result already sits in the chat it reported to", () => {
    const withRun = { ...me, tasks: [...me.tasks, { ...task("run-1", "Inbox brief · Oct 21"), routineRunId: "run-1" }] };
    expect(botThreads(store, withRun, "Milind").map((thread) => thread.threadId)).not.toContain("run-1");
  });

  it("on a Team Cloud calls only a chat private to one person private, never the bot's shared main chat", () => {
    const threads = botThreads(store, me, "Milind", (threadId) => threadId === "t-inv");
    expect(threads.filter((thread) => thread.private).map((thread) => thread.threadId)).toEqual(["t-inv", "dm-them"]);
  });

  it("lists the main chat, tasks, and the rooms the bot belongs to, each named for the bot", () => {
    expect(botThreads(store, me, "Milind")).toEqual([
      { threadId: "main", where: "1:1 with Milind", title: "Getting started", private: true },
      { threadId: "t-inv", where: "1:1 with Milind", title: "Invoice reconciliation", private: true },
      { threadId: "room-ops", where: 'room "Ops"', title: null, private: false },
      { threadId: "room-ops-t1", where: 'room "Ops"', title: "Deploy day", private: false },
      { threadId: "dm-them", where: 'room "DM"', title: null, private: true },
    ]);
  });
});

describe("recentWorkLines + recentWorkPrompt", () => {
  const now = new Date(2026, 8, 16, 10, 30).getTime();
  const threads = botThreads(store, me, "Milind");

  it("joins what was said to where, newest first, and words the brief for a standup", () => {
    const lines = recentWorkLines(threads, [
      { threadId: "t-inv", messageId: "m2", at: new Date(2026, 8, 16, 9, 5).getTime(), head: "Sent the three flagged invoices to finance; two are still missing a PO." },
      { threadId: "room-ops", messageId: "m1", at: new Date(2026, 8, 15, 17, 40).getTime(), head: "I'll take the deploy tomorrow morning." },
      { threadId: "unknown", messageId: "m0", at: now, head: "not one of mine" },
      { threadId: "main", messageId: "m9", at: new Date(2026, 8, 10, 8, 0).getTime(), head: "" },
    ]);
    expect(lines.map((line) => line.threadId)).toEqual(["t-inv", "room-ops"]);
    expect(lines[0]).toMatchObject({ where: "1:1 with Milind", title: "Invoice reconciliation", private: true });
    const text = recentWorkPrompt(lines, now);
    expect(text).toContain("Your recent work");
    expect(text).toContain('- today 09:05 · 1:1 with Milind · "Invoice reconciliation" · you said: "Sent the three flagged invoices to finance; two are still missing a PO."');
    expect(text).toContain('- yesterday 17:40 · room "Ops" · you said: "I\'ll take the deploy tomorrow morning."');
    expect(text).toContain("session_search with since");
    expect(recentWorkPrompt([], now)).toBe("");
  });

  it("folds long lines and stays inside the prompt budget", () => {
    const lines = recentWorkLines(threads, Array.from({ length: 10 }, (_, index) => ({
      threadId: "t-inv",
      messageId: `m${index}`,
      at: now - index,
      head: "word ".repeat(200),
    })));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.said.length).toBeLessThanOrEqual(160);
    expect(lines[0]!.said.endsWith("…")).toBe(true);
    const many = recentWorkLines(
      Array.from({ length: 30 }, (_, index) => ({ threadId: `t${index}`, where: "1:1 with Milind", title: `Task ${index}`, private: true })),
      Array.from({ length: 30 }, (_, index) => ({ threadId: `t${index}`, messageId: `m${index}`, at: now - index, head: "x".repeat(150) })),
    );
    expect(many).toHaveLength(10);
    const text = recentWorkPrompt(many, now);
    expect(text.length).toBeLessThan(RECENT_WORK_MAX_CHARS + 600);
    expect(text.split("\n- ").length - 1).toBeLessThan(10);
  });

  it("says today, yesterday, or the date", () => {
    expect(whenLabel(new Date(2026, 8, 16, 7, 3).getTime(), now)).toBe("today 07:03");
    expect(whenLabel(new Date(2026, 8, 15, 23, 59).getTime(), now)).toBe("yesterday 23:59");
    expect(whenLabel(new Date(2026, 8, 14, 12, 0).getTime(), now)).toBe("2026-09-14 12:00");
    // the person's zone, not the server's: 20:30 UTC on the 15th is already the 16th in India
    expect(whenLabel(Date.UTC(2026, 8, 15, 20, 30), Date.UTC(2026, 8, 16, 4, 0), "Asia/Kolkata")).toBe("today 02:00");
    expect(whenLabel(Date.UTC(2026, 8, 15, 20, 30), Date.UTC(2026, 8, 16, 4, 0), "UTC")).toBe("yesterday 20:30");
  });
});

describe("turnOutcomeLine", () => {
  it("notes what was said and the tools used; a failed turn says so; a silent fine turn leaves nothing", () => {
    expect(turnOutcomeLine({ ok: true, reply: "Done.\n\nSent 3 invoices.", tools: ["Bash", "Bash", "browser_click"] }))
      .toBe("Done. Sent 3 invoices. [tools: Bash, browser_click]");
    expect(turnOutcomeLine({ ok: false, reply: null, stopReason: "provider exited", tools: [] }))
      .toBe("(turn failed: provider exited) no reply");
    expect(turnOutcomeLine({ ok: true, reply: "", tools: [] })).toBeNull();
    expect(turnOutcomeLine({ ok: true, reply: "x".repeat(500), tools: [] })!.length).toBeLessThanOrEqual(240);
  });
});

describe("parseSince", () => {
  const now = new Date(2026, 8, 16, 10, 30).getTime();
  it("reads spans, day words, epochs and dates; refuses the rest", () => {
    expect(parseSince("24h", now)).toBe(now - 86_400_000);
    expect(parseSince(" 3d ", now)).toBe(now - 3 * 86_400_000);
    expect(parseSince("2w", now)).toBe(now - 14 * 86_400_000);
    expect(parseSince("today", now)).toBe(new Date(2026, 8, 16).getTime());
    expect(parseSince("Yesterday", now)).toBe(new Date(2026, 8, 15).getTime());
    expect(parseSince(String(now), now)).toBe(now);
    expect(parseSince("2026-09-01T00:00:00Z", now)).toBe(Date.UTC(2026, 8, 1));
    expect(parseSince("soon", now)).toBeNull();
    expect(parseSince("", now)).toBeNull();
  });

  it("reads a bare date as the start of that local day, like yesterday and other typed dates", () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      const localNow = new Date(2026, 8, 16, 10, 30).getTime();
      expect(parseSince("2026-09-15", localNow)).toBe(new Date(2026, 8, 15).getTime());
      expect(parseSince("2026-09-15", localNow)).toBe(parseSince("yesterday", localNow));
      expect(parseSince("2026-09-15", localNow)).toBe(parseSince("2026-09-15 00:00", localNow));
      expect(parseSince("2026-09-01T00:00:00Z", localNow)).toBe(Date.UTC(2026, 8, 1));
    } finally {
      if (previousTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimezone;
    }
  });
});

describe("parseUntil", () => {
  // Both ends are built in the process's own zone, so the day boundaries agree wherever the suite runs.
  const endOf = (year: number, month: number, day: number) => new Date(year, month, day, 23, 59, 59, 999).getTime();

  it("closes a window on the last instant of a named day, so one day is a whole day", () => {
    const now = new Date(2026, 8, 16, 10, 30).getTime();
    expect(parseUntil("2026-09-15", now)).toBe(endOf(2026, 8, 15));
    expect(parseUntil("today", now)).toBe(endOf(2026, 8, 16));
    expect(parseUntil("Yesterday", now)).toBe(endOf(2026, 8, 15));
    expect(parseUntil("2026-09-15", now)).toBeGreaterThan(parseSince("2026-09-15", now)!);
  });

  it("leaves spans, epochs and explicit clock times as the instant they name", () => {
    const now = new Date(2026, 8, 16, 10, 30).getTime();
    expect(parseUntil("24h", now)).toBe(parseSince("24h", now));
    expect(parseUntil(String(now), now)).toBe(now);
    expect(parseUntil("2026-09-15 09:00", now)).toBe(new Date(2026, 8, 15, 9).getTime());
    expect(parseUntil("2026-09-01T00:00:00Z", now)).toBe(Date.UTC(2026, 8, 1));
    expect(parseUntil("soon", now)).toBeNull();
    expect(parseUntil("", now)).toBeNull();
  });

  it("leaves out a chat title that still states a fact the person corrected there", () => {
    const stale = correctedChatTitles([
      '- 2026-11-20 · from chat "remember my gym days are monday and thursday" · ~~Your gym days are Monday and Thursday.~~ · superseded 2026-11-20',
      "- 2026-11-20 · from chat, corrected · Your gym days are Tuesday and Friday.",
      '- 2026-11-18 · from chat "Trip planning for the long weekend in Goa next mo…" · ~~The hotel is Taj~~ · superseded 2026-11-19',
      '- 2026-11-18 · from chat "Office move" · The office is in Pune',
    ].join("\n") + "\n");
    expect(stale("remember my gym days are monday and thursday")).toBe(true);
    expect(stale("Trip planning for the long weekend in Goa next month")).toBe(false);
    expect(stale("Office move")).toBe(false);
  });
});

describe("teammatesWork + teammatesWorkPrompt", () => {
  const now = new Date(2026, 8, 16, 10, 30).getTime();
  const them = { id: "them", name: "Ledger", threadId: "them-main", tasks: [task("them-cap", "Spending cap")] };
  const said: Record<string, { at: number; head: string }> = {
    "them-cap": { at: now - 3_600_000, head: "Noted: the monthly cap is ₹42,000 and rent does not count." },
    "room-other": { at: now - 7_200_000, head: "Goa it is, ₹6 lakh." },
    "room-ops": { at: now - 60_000, head: "Deploying now." },
    "them-old": { at: now - 5 * 86_400_000, head: "old" },
  };
  const latest = (threadIds: readonly string[], since: number) => threadIds
    .flatMap((threadId) => said[threadId] && said[threadId]!.at >= since ? [{ threadId, messageId: `m-${threadId}`, ...said[threadId]! }] : [])
    .sort((a, b) => b.at - a.at);

  it("lists another bot's chats and the rooms the reader is not in, newest first, never the reader's own rooms", () => {
    const scout = { id: "scout", name: "Scout", threadId: "scout-main", tasks: [] };
    const handedOn = { ...task("them-handoff", "From Planner"), openedBy: { botId: "me", name: "Planner", at: now } } as TaskRecord;
    const withHandoff = { ...them, tasks: [...them.tasks, handedOn] };
    const handoffLatest = (threadIds: readonly string[], since: number) => [
      ...(threadIds.includes("them-handoff") ? [{ threadId: "them-handoff", messageId: "m-h", at: now - 1_000, head: "Planner asked for the totals." }] : []),
      ...latest(threadIds, since),
    ];
    const roomStore = { ...store, taskByThread: (botId: string, threadId: string) => botId === "them" && threadId === "them-handoff" ? handedOn : store.taskByThread(botId, threadId),
      groups: store.groups.map((one) => one.id === "g2" ? { ...one, memberIds: ["them", "scout"] } : one) };
    const lines = teammatesWork(roomStore, me, [me as never, withHandoff, scout], { userName: "Milind", now, latest: handoffLatest });
    expect(lines.map((line) => [line.bot, line.threadId])).toEqual([["Ledger", "them-cap"], ["Ledger", "room-other"]]);
    const prompt = teammatesWorkPrompt(lines, now, "UTC");
    expect(prompt).toContain("session_search and bot set to its name");
    expect(prompt).toContain('@Ledger · 1:1 with Milind · "Spending cap" · they said: "Noted: the monthly cap is ₹42,000 and rent does not count."');
    expect(prompt).toContain('@Ledger · room "Not mine"');
  });

  it("leaves out a room the reader may not read and threads the filter drops, and says nothing with nothing to show", () => {
    const lines = teammatesWork(store, me, [them], { userName: "Milind", now, latest, room: (group) => group.id !== "g2", include: (id) => id !== "them-cap" });
    expect(lines).toEqual([]);
    expect(teammatesWorkPrompt(lines, now, "UTC")).toBe("");
  });
});
