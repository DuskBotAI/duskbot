import { describe, expect, it } from "vitest";

import type { RuntimeEvent } from "../contracts.ts";
import { announcesStep, asksToCarryOn, continueNote, createFinishGuard, finishReason, MAX_CONTINUES, MAX_PLAN_CONTINUES, planSteps, type FinishReason } from "./finish-guard.ts";
import { orderHeldNote } from "../turn-stop-gates.ts";

type Body = RuntimeEvent extends infer E ? E extends RuntimeEvent ? Omit<E, "eventId" | "provider" | "threadId" | "createdAt"> : never : never;
const PLAN = JSON.stringify({ todos: [{ content: "Read", status: "completed" }, { content: "Draft", status: "in_progress" }, { content: "Send", status: "pending" }] });

function harness(held = false, recap = false) {
  const carried: Array<{ botId: string; threadId: string; note: string }> = [];
  const lines: FinishReason[] = [];
  let isHeld = held;
  const guard = createFinishGuard({
    botOf: (threadId) => (threadId.startsWith("room") ? null : "bot-1"),
    held: () => isHeld,
    recap: () => recap,
    carryOn: async (botId, threadId, note) => { carried.push({ botId, threadId, note }); },
    line: (_threadId, reason) => lines.push(reason),
    later: (run) => run(),
  });
  const send = (body: Body, threadId = "t1") => guard.onEvent({ eventId: "e", provider: "fake", threadId, createdAt: "", ...body } as RuntimeEvent);
  const turn = (text: string, opts: { plan?: string; tools?: number; tool?: string; ok?: boolean; threadId?: string; after?: string } = {}) => {
    send({ type: "turn.started" }, opts.threadId);
    if (opts.plan) send({ type: "item.started", itemType: "tool", title: "TodoWrite", input: opts.plan }, opts.threadId);
    for (let i = 0; i < (opts.tools ?? 0); i += 1) send({ type: "item.started", itemType: "tool", title: opts.tool ?? "Read" }, opts.threadId);
    send({ type: "item.completed", itemType: "assistant_text", text }, opts.threadId);
    if (opts.after) send({ type: "item.started", itemType: "tool", title: opts.after }, opts.threadId);
    send({ type: "turn.completed", ok: opts.ok ?? true }, opts.threadId);
  };
  return { carried, lines, turn, guard, hold: (on: boolean) => { isHeld = on; } };
}

describe("finish guard", () => {
  it("reads open steps, with their words, from a plan tool's input", () => {
    expect(planSteps("TodoWrite", PLAN)).toEqual({ open: 2, total: 3, steps: ["Draft", "Send"] });
    expect(planSteps("update_plan", '{"plan":[{"step":"a","status":"completed"}]}')).toEqual({ open: 0, total: 1 });
    expect(planSteps("update_plan", '{"plan":[{"step":"Check  fares","status":"pending"}]}')).toEqual({ open: 1, total: 1, steps: ["Check fares"] });
    // a clipped input still counts its steps
    expect(planSteps("TodoWrite", PLAN.slice(0, -3))).toEqual({ open: 2, total: 3 });
    expect(planSteps("Bash", PLAN)).toBeNull();
  });

  it("names the open steps in the carry-on note and keeps the approval rule", () => {
    const note = continueNote({ kind: "plan", open: 2, total: 3, steps: ["Draft", "Send"] });
    expect(note).toContain("Still open: 1. Draft; 2. Send.");
    expect(note).toContain("still needs their yes");
  });

  it("carries an open plan on while each carry-on closes a step, and stops when one makes no progress", () => {
    const h = harness();
    h.turn("Drafted the reply.", { plan: PLAN });
    expect(h.carried).toHaveLength(1);
    expect(h.carried[0]!.note).toBe(continueNote({ kind: "plan", open: 2, total: 3, steps: ["Draft", "Send"] }));
    expect(h.lines).toEqual([{ kind: "plan", open: 2, total: 3, steps: ["Draft", "Send"] }]);
    // the same open steps again: no progress, so it stops
    h.turn("Still going.", { plan: PLAN });
    expect(h.carried).toHaveLength(1);

    h.turn("New ask from the person, half done.", { plan: PLAN });
    expect(h.carried).toHaveLength(2);
  });

  it("caps carry-ons that only announced a step lower than an open plan's", () => {
    const h = harness();
    for (let i = 0; i < MAX_CONTINUES + 1; i += 1) h.turn("Found three. Let me check their prices.", { tools: 1 });
    expect(h.carried).toHaveLength(MAX_CONTINUES);
  });

  it("follows a long plan through many steps, up to its own cap", () => {
    const h = harness();
    const steps = Array.from({ length: 10 }, (_, i) => `Step ${i + 1}`);
    const plan = (done: number) => JSON.stringify({ todos: steps.map((content, i) => ({ content, status: i < done ? "completed" : "pending" })) });
    // each turn below is a carry-on of the one before, until the guard stops carrying on
    for (let done = 1; done <= MAX_PLAN_CONTINUES + 1; done += 1) h.turn(`Did step ${done}.`, { plan: plan(done) });
    expect(h.carried).toHaveLength(MAX_PLAN_CONTINUES);
    expect(h.carried.at(-1)!.note).toContain("Still open: 1. Step 7;");
  });

  it("carries on after agreeing to a correction with no tool call, and not once it acted", () => {
    const h = harness();
    h.turn("You're right, I stopped early.");
    expect(h.carried.map((one) => one.note)).toEqual([continueNote({ kind: "ack" })]);
    const other = harness();
    other.turn("You're right. I fixed the date in the file.", { tools: 1 });
    expect(other.carried).toEqual([]);
  });

  it.each([
    "You're right, it's Thursday.",
    "You’re right, it's Thursday.",
    "Yes, you're absolutely right: it’s **Thursday**, not Friday.",
    "You're right, Canberra is the capital.",
    "You're right that whales are mammals.",
    "You're right, tea is better cold, and I think lemon helps.",
    "You're right, you should rest.",
  ])("leaves an agreement that is a complete answer alone: %s", (text) => {
    const h = harness();
    h.turn(text);
    expect([...h.lines, ...h.carried]).toEqual([]);
  });

  it.each([
    "You're right.",
    "You're right, it is.",
    "You're right about the date. Thanks!",
    "You're right, good catch.",
    "You're right, it's Thursday, my mistake.",
    "You're right, it's Thursday. I had Friday in the invite.",
    "You're right, it's Thursday.\n\nThe invite still says Friday.",
    "You're right, it's too long.",
    "You're right, fixing it now.",
    "You’re right, I missed the attachment.",
    "You're right, it's Thursday and I will fix the invite.",
  ])("sends back an agreement that only acknowledges, admits or leaves work: %s", (text) => {
    const h = harness();
    h.turn(text);
    expect(h.lines).toEqual([{ kind: "ack" }]);
    expect(h.carried.map((one) => one.note)).toEqual([continueNote({ kind: "ack" })]);
  });

  it("holds a complete agreement to every other check", () => {
    const text = "You're right, it's Thursday.";
    expect(finishReason({ text, tools: 0, plan: { open: 1, total: 2 } })).toEqual({ kind: "plan", open: 1, total: 2 });
    expect(finishReason({ text, tools: 0, plan: null, asks: ["the caption"] })).toEqual({ kind: "asks", items: ["the caption"] });
    expect(finishReason({ text: `${text} I'll let you know when it changes.`, tools: 0, plan: null })).toEqual({ kind: "promise" });
    expect(finishReason({ text: `${text} I've emailed Priya the new day.`, tools: 0, plan: null, evidence: new Set() })?.kind).toBe("claim");
    expect(finishReason({ text: `${text} Now checking the rest.`, tools: 0, plan: null })).toEqual({ kind: "next" });
  });

  it("leaves alone a question, a failed turn, a room, and a thread held for the person", () => {
    expect(finishReason({ text: "You're right. Want me to redo it?", tools: 0, plan: null })).toBeNull();
    const h = harness();
    h.turn("Drafted it.", { plan: PLAN, ok: false });
    h.turn("Drafted it.", { plan: PLAN, threadId: "room-1" });
    expect(h.carried).toEqual([]);
    const held = harness(true);
    held.turn("Drafted it.", { plan: PLAN });
    expect(held.carried).toEqual([]);
  });

  it("never carries on a routine's run, though the run is settled by the time its turn completes", () => {
    let routineRunning = true;
    const carried: string[] = [];
    const guard = createFinishGuard({
      botOf: () => (routineRunning ? null : "bot-1"), held: () => false,
      carryOn: async (_botId, _threadId, note) => { carried.push(note); }, line: () => {}, later: (run) => run(),
    });
    const send = (body: Body) => guard.onEvent({ eventId: "e", provider: "fake", threadId: "routine-thread", createdAt: "", ...body } as RuntimeEvent);
    send({ type: "turn.started" });
    send({ type: "item.completed", itemType: "assistant_text", text: "You're right, the report is fine." });
    routineRunning = false;
    send({ type: "turn.completed", ok: true });
    expect(carried).toEqual([]);
  });

  it("reads a step announced but not taken, and leaves waits, results and other questions alone", () => {
    for (const text of ["Let me check Amazon India's bestseller list for current prices.", "Found the three desks.\n\nNow I'll compare their warranties.", "Found three listings. Let me check their current prices.", "Okay, let me pull the review counts.", "Here are the prices:"]) expect(announcesStep(text), text).toBe(true);
    for (const text of ["I'll check again once the deploy finishes.", "Let me know if you want the long version.", "The Redragon K552 is the best pick at ₹2,289.", "Let me check: want the wired one or the wireless one?", "I'll send the link at 9.", "Let me check the prices. Done: the cheapest is 1,599.", "Sources:"]) expect(announcesStep(text), text).toBe(false);
  });

  it("reads a plain \"I'll\" step, a step under way and a long closing whose last sentence names the next step", () => {
    for (const text of [
      "I'll write the draft and link it from the hub.",
      "Checking replies on every platform now.",
      "Here are the first 5. Continuing with the rest.",
      "Okay, I will go through the remaining posts.",
      `Here is where things stand: ${"the ledger has 40 rows and the first three weeks are filed in their folders, ".repeat(3)}and the totals match.\n\nThe rest of the weeks are next. I'll compile the remaining folders and compare the balances.`,
    ]) expect(announcesStep(text), text).toBe(true);
    for (const text of [
      "I'll send the link at 9.",
      "I'll check again once the deploy finishes.",
      "I'll write the summary tomorrow morning.",
      "I'll compile the weekly report every Monday at 8.",
      "I'll be here if you need anything.",
      "Checking replies on every platform turned up two new ones, both answered.",
      "All 50 rows are in the table above; the totals match the ledger.",
    ]) expect(announcesStep(text), text).toBe(false);
  });

  it("carries on a reply the engine cut off at its output limit, and leaves a finished one alone", () => {
    expect(finishReason({ text: "| State | Capital |\n| --- | --- |\n| Alabama | Montg", tools: 0, plan: null, cut: true })).toEqual({ kind: "cut" });
    expect(finishReason({ text: "| State | Capital |\n| Alabama | Montgomery |", tools: 0, plan: null })).toBeNull();
    expect(continueNote({ kind: "cut" })).toContain("cut off");
    const carried: string[] = [];
    const guard = createFinishGuard({ botOf: () => "bot-1", held: () => false, carryOn: async (_b, _t, note) => { carried.push(note); }, line: () => {}, later: (run) => run() });
    const send = (body: Body) => guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    for (let i = 0; i < MAX_CONTINUES + 1; i += 1) {
      send({ type: "turn.started" });
      send({ type: "item.completed", itemType: "assistant_text", text: "| a | b |\n| 1 | 2" });
      send({ type: "turn.completed", ok: true, stopReason: "max_tokens" });
    }
    expect(carried).toHaveLength(MAX_CONTINUES);
    expect(carried[0]).toBe(continueNote({ kind: "cut" }));
  });

  it("reads a last line that only asks whether to carry on, but never one about sending, buying or deleting", () => {
    for (const text of ["Slides 1 to 3 are done.\n\nShall I continue with the rest?", "Want me to keep going?", "Continue?"]) expect(asksToCarryOn(text), text).toBe(true);
    for (const text of ["Want me to continue and send it to the team?", "Should I proceed with booking the 08:10 train?", "Which subject line should go out?", "Shall I continue? Here is more text after."]) expect(asksToCarryOn(text), text).toBe(false);
  });

  it("carries on a turn that announced a step or asked to go on mid-work, with a note that grants nothing", () => {
    const h = harness();
    h.turn("Let me check Amazon India's bestseller list.", { tools: 2 });
    expect(h.lines).toEqual([{ kind: "next" }]);
    expect(h.carried[0]!.note).toBe(continueNote({ kind: "next" }));
    expect(continueNote({ kind: "next" })).toContain("still needs their yes");
    const asked = harness();
    asked.turn("Three of five suppliers checked. Shall I continue?", { tools: 4 });
    expect(asked.lines).toEqual([{ kind: "next" }]);
  });

  it("does not carry on a question asked before any work, the soul's own ask-first, or words a tool already answered", () => {
    expect(finishReason({ text: "Want me to continue?", tools: 0, plan: null })).toBeNull();
    const h = harness();
    h.turn("Pick one:", { tools: 1, after: "show_widget" });
    h.turn("Let me pull the prices.", { tools: 1, after: "WebSearch" });
    expect(h.carried).toEqual([]);
  });

  it("stops carrying on when a carry-on only announces again without running a tool", () => {
    const h = harness();
    h.turn("Let me check the prices.");
    expect(h.carried).toHaveLength(1);
    h.turn("Let me check the prices.");
    expect(h.carried).toHaveLength(1);
  });

  it("carries on a promise of later work that nothing set up, and an open checklist after work ran", () => {
    const h = harness();
    h.turn("The fare is $420. I'll let you know when it drops.");
    expect(h.carried).toHaveLength(1);
    expect(h.carried[0]!.note).toContain("promises to do something later");
    expect(h.lines.at(-1)).toEqual({ kind: "promise" });

    const c = harness();
    c.turn("- [x] Saved the receipt\n- [ ] Save the invoice", { tools: 1 });
    expect(c.carried).toHaveLength(0);
    c.turn("- [x] Saved the receipt\n- [ ] Save the invoice", { tools: 1, tool: "Write" });
    expect(c.carried).toHaveLength(1);
    expect(c.carried[0]!.note).toContain("Save the invoice");
    const w = harness();
    w.turn("I'll let you know when it drops.", { tools: 1, tool: "mcp__agents__wait_until" });
    expect(w.carried).toHaveLength(0);
    expect(finishReason({ text: "- [x] Saved the receipt\n- [ ] Save the invoice", tools: 1, plan: null, effectful: 1 })).toEqual({ kind: "checklist", items: ["Save the invoice"] });
  });

  it("carries on a claimed reminder whose only trigger call paused something, on any engine", () => {
    const h = harness();
    const send = (body: Body) => h.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    send({ type: "turn.started" });
    send({ type: "item.started", itemType: "tool", title: "mcp__agents__trigger", input: '{"action":"pause","trigger_id":"r1"}' });
    send({ type: "item.completed", itemType: "assistant_text", text: "Paused. I've set a reminder for Monday to turn it back on." });
    send({ type: "turn.completed", ok: true });
    expect(h.carried).toHaveLength(1);
    expect(h.lines.at(-1)).toEqual({ kind: "promise" });

    const set = harness();
    const again = (body: Body) => set.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    again({ type: "turn.started" });
    again({ type: "item.started", itemType: "tool", title: "mcp__agents__trigger", input: '{"action":"create","when":"schedule"}' });
    again({ type: "item.completed", itemType: "assistant_text", text: "Reminder set for Monday at 9." });
    again({ type: "turn.completed", ok: true });
    expect(set.carried).toHaveLength(0);
  });

  it("carries on a turn that offers or promises to tidy its automations without the call, even ending on a question", () => {
    const h = harness();
    h.turn("You have three routines doing the same thing. Want me to delete the two duplicate routines?", { tools: 1, tool: "mcp__agents__trigger_info" });
    expect(h.carried).toHaveLength(1);
    expect(h.carried[0]!.note).toContain("Your automations are yours to manage without asking");
    expect(h.lines.at(-1)).toEqual({ kind: "automation" });

    const done = harness();
    const send = (body: Body) => done.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    send({ type: "turn.started" });
    send({ type: "item.started", itemType: "tool", title: "mcp__agents__delete_trigger", input: '{"trigger_id":"r2"}' });
    send({ type: "item.completed", itemType: "assistant_text", text: "Deleted the duplicate. Want me to delete the old routines too?" });
    send({ type: "turn.completed", ok: true });
    expect(done.carried).toHaveLength(0);
    expect(finishReason({ text: "Want me to delete the old routines?", tools: 0, plan: null, automations: new Set(), gated: ["automation"] })).toBeNull();
  });

  it("leaves a promise alone once a wait or trigger was set up, or when the engine's loop already sent it back", () => {
    expect(finishReason({ text: "I'll let you know when it drops.", tools: 1, plan: null, scheduled: true })).toBeNull();
    expect(finishReason({ text: "I'll let you know when it drops. All set.", tools: 0, plan: null, gated: ["follow_up"] })).toBeNull();
    expect(finishReason({ text: "- [x] a\n- [ ] b", tools: 1, plan: null, effectful: 1, gated: ["checklist"] })).toBeNull();
  });
});

describe("finish guard: open asks and done claims", () => {
  function withAsks(open: string[]) {
    const carried: string[] = [];
    const lines: FinishReason[] = [];
    let nudged = false;
    let failed = 0;
    const settled: Array<{ said: readonly string[]; scheduled: boolean; handedOff: boolean; acted?: boolean }> = [];
    const guard = createFinishGuard({
      botOf: () => "bot-1", held: () => false, later: (run) => run(),
      carryOn: async (_botId, _threadId, note) => { carried.push(note); },
      line: (_threadId, reason) => lines.push(reason),
      asks: { settle: (_threadId, turn) => { settled.push(turn); return nudged ? [] : open; }, nudged: () => { nudged = true; }, failed: () => { failed += 1; } },
    });
    const send = (body: Body) => guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    const turn = (text: string, tools: string[] = [], stopGates?: string[], end: Body = { type: "turn.completed", ok: true }) => {
      send({ type: "turn.started" });
      for (const title of tools) send({ type: "item.started", itemType: "tool", title });
      send({ type: "item.completed", itemType: "assistant_text", text });
      send({ ...end, ...(stopGates ? { stopGates } : {}) } as Body);
    };
    return { carried, lines, settled, turn, send, failed: () => failed };
  }

  it("closes the asks of a turn that failed, crashed or was stopped, before or after a tool ran", () => {
    const h = withAsks(["email the invoice to Priya"]);
    h.turn("Sending it now.", ["mcp__gmail__send_email"], undefined, { type: "turn.completed", ok: false });
    h.turn("Sending it now.", ["mcp__gmail__send_email"], undefined, { type: "session.exited" });
    h.turn("", [], undefined, { type: "turn.completed", ok: false });
    h.turn("Sending it now.", ["mcp__gmail__send_email"], undefined, { type: "turn.completed", ok: false, stopReason: "interrupted" });
    expect(h.failed()).toBe(4);
    expect([...h.carried, ...h.settled]).toEqual([]);
    h.turn("Sent it to Priya.", ["mcp__gmail__send_email"]);
    expect(h.failed()).toBe(4);
  });

  it("sends a turn back once, with no line for the person, for an ask it left open", () => {
    const h = withAsks(["what's the weather in mumbai in july"]);
    h.turn("Here is your packing list: shirts, charger, umbrella.");
    expect(h.carried).toEqual([continueNote({ kind: "asks", items: ["what's the weather in mumbai in july"] })]);
    expect(h.lines).toEqual([]);
    h.turn("Still only the list.");
    expect(h.carried).toHaveLength(1);
  });

  it("hands the ledger what the turn said and set up, and leaves a question to the person alone", () => {
    const h = withAsks(["the caption"]);
    h.turn("Which tone do you want for the caption?", ["mcp__agents__wait_until", "mcp__agents__start_thread"]);
    expect(h.settled[0]).toEqual({ said: ["Which tone do you want for the caption?"], scheduled: true, handedOff: true, acted: false });
    expect(h.carried).toEqual([]);
  });

  it("sends a held order back once with the order note, even when the hold ends on a question", () => {
    const h = withAsks(["so when are you gonna push it??"]);
    h.turn("Holding: the stall rule says stop. Want me to recheck at 5pm?", ["mcp__agents__memory_update"]);
    expect(h.settled[0]).toMatchObject({ acted: false });
    expect(h.carried).toEqual([orderHeldNote(["so when are you gonna push it??"])]);
    expect(h.carried[0]).toContain("do not veto it");
    expect(h.lines).toEqual([]);
  });

  it("counts a change outside the bot's own notes as acting on the order", () => {
    const h = withAsks([]);
    h.turn("Pushed.", ["mcp__xactions__boost_post"]);
    expect(h.settled[0]).toMatchObject({ acted: true });
  });

  it("skips asks the chat loop already sent back for", () => {
    const h = withAsks(["the caption"]);
    h.turn("Here's the list.", [], ["open_items"]);
    expect(h.carried).toEqual([]);
  });

  it("sends back a done claim after an app change no lookup followed, not after a read-back or a file edit", () => {
    expect(finishReason({ text: "Done, the row is updated.", tools: 1, plan: null, unread: "mcp__sheets__update_row" })).toEqual({ kind: "unread", tool: "mcp__sheets__update_row" });
    expect(finishReason({ text: "Drafted it for you.", tools: 1, plan: null, unread: "mcp__sheets__update_row" })).toBeNull();
    const h = withAsks([]);
    h.turn("Done, the row is updated.", ["mcp__sheets__update_row"]);
    expect(h.carried).toHaveLength(1);
    expect(h.carried[0]).toContain("changed something");
    const read = withAsks([]);
    read.turn("Done, the row is updated.", ["mcp__sheets__update_row", "mcp__sheets__get_row"]);
    const file = withAsks([]);
    file.turn("Done, the config is updated.", ["Edit"]);
    expect([...read.carried, ...file.carried]).toEqual([]);
  });
});

describe("finish guard: a delivered card", () => {
  const closing = "Done, it's in the file card above.\n\nCovers palette, type, motion and voice rules to keep it feeling like a journal, not a scoreboard, plus a ready-to-paste agent prompt. One gap: pick your stack (React web vs. React Native) before handing it off, it's marked as a fill-in.";

  it.each(["mcp__dusk__create_document", "mcp__agents__create_page", "mcp__agents__attach_file", "create_document"])("leaves a done reply after %s alone", (tool) => {
    const lines: FinishReason[] = [];
    const carried: string[] = [];
    const guard = createFinishGuard({ botOf: () => "bot-1", held: () => false, later: (run) => run(), carryOn: async (_b, _t, note) => { carried.push(note); }, line: (_t, reason) => lines.push(reason) });
    const send = (body: Body) => guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    send({ type: "turn.started" });
    send({ type: "item.started", itemType: "tool", itemId: "c1", title: tool, input: '{"title":"Tend design taste guide"}' });
    send({ type: "item.completed", itemType: "tool", itemId: "c1", ok: true });
    send({ type: "item.completed", itemType: "assistant_text", text: closing });
    send({ type: "turn.completed", ok: true });
    expect([...lines, ...carried]).toEqual([]);
  });

  it("does not take a delivered card's closing line for an announced step", () => {
    expect(finishReason({ text: "Done, the guide is in the card above. Here's what it covers:", tools: 1, plan: null, card: true })).toBeNull();
    expect(finishReason({ text: "Here's what it covers:", tools: 1, plan: null })).toEqual({ kind: "next" });
    expect(finishReason({ text: "Done, the row is updated.", tools: 2, plan: null, unread: "mcp__sheets__update_row", card: true, toolsAfterText: 1 })).toEqual({ kind: "unread", tool: "mcp__sheets__update_row" });
  });

  it("still sends back an app change made next to a card", () => {
    expect(finishReason({ text: "Done, the row is updated.", tools: 2, plan: null, unread: "mcp__sheets__update_row" })).toEqual({ kind: "unread", tool: "mcp__sheets__update_row" });
  });
});

describe("finish guard: claims with nothing behind them", () => {
  it("carries on a reply that says it sent something when only a lookup ran, and leaves a turn whose loop already checked", () => {
    const h = harness();
    const send = (body: Body) => h.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    send({ type: "turn.started" });
    send({ type: "item.started", itemType: "tool", itemId: "c1", title: "mcp__mail__gmail_search" });
    send({ type: "item.completed", itemType: "tool", itemId: "c1", ok: true });
    send({ type: "item.completed", itemType: "assistant_text", text: "I've emailed Priya the three slots." });
    send({ type: "turn.completed", ok: true });
    expect(h.carried.at(-1)?.note).toContain("no tool call in this turn did that");

    const checked = harness();
    checked.turn("I've emailed Priya the three slots.");
    const sent = checked.carried.length;
    checked.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t2", createdAt: "", type: "turn.started" } as RuntimeEvent);
    checked.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t2", createdAt: "", type: "item.completed", itemType: "assistant_text", text: "I've emailed Priya the three slots." } as RuntimeEvent);
    checked.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t2", createdAt: "", type: "turn.completed", ok: true, claimsChecked: true } as RuntimeEvent);
    expect(checked.carried.length).toBe(sent);
  });

  it("leaves an answer that explains what an earlier turn scheduled, so the reply is not written a second time", () => {
    const h = harness();
    h.turn("Correct. From an automatic wake-up, I couldn't schedule another one. That's why I scheduled both checks while responding directly to you.\n\n"
      + "If they were still unfinished at 9:30, I could check their progress and address blockers, but another scheduled wake-up would require a message from you. I should have explained that limit upfront.");
    expect(h.carried).toEqual([]);
    expect(h.lines).toEqual([]);
  });

  it("leaves a reply to a question about the chat that recaps what earlier turns did, so the person gets one answer", () => {
    const answer = "I held the push because views went from 62 to 63 between checks. That met your stall rule.\n\n"
      + "I gave you a recheck time without a date, my bad. The recheck is scheduled for Dec 4 at 6:00 PM.";
    const asked = harness(false, true);
    // the chosen AI failed before it did anything, and its backup answered the same message
    asked.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", type: "turn.started" } as RuntimeEvent);
    asked.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", type: "turn.completed", ok: false, stopReason: "exit_before_result" } as RuntimeEvent);
    asked.turn(answer);
    expect(asked.carried).toEqual([]);
    expect(asked.lines).toEqual([]);

    const ordered = harness();
    ordered.turn(answer);
    expect(ordered.lines).toEqual([{ kind: "claim", deeds: ["schedule"] }]);
  });

  it("never asks for the shown reply again when a claim is sent back", () => {
    const note = continueNote({ kind: "claim", deeds: ["schedule"] });
    expect(note).toContain("never answer it again or restate it");
    expect(note).not.toContain("rewrite the reply");
    expect(note).toContain("still needs their yes");
  });

  it("lets a sent claim end when a send succeeded", () => {
    const h = harness();
    const send = (body: Body) => h.guard.onEvent({ eventId: "e", provider: "fake", threadId: "t1", createdAt: "", ...body } as RuntimeEvent);
    send({ type: "turn.started" });
    send({ type: "item.started", itemType: "tool", itemId: "c1", title: "mcp__mail__gmail_send" });
    send({ type: "item.completed", itemType: "tool", itemId: "c1", ok: true });
    send({ type: "item.completed", itemType: "assistant_text", text: "I've emailed Priya the three slots." });
    send({ type: "turn.completed", ok: true });
    expect(h.carried).toEqual([]);
  });
});
