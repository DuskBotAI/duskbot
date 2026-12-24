import { describe, expect, it } from "vitest";
import type { RuntimeEvent } from "../contracts.ts";
import type { Message } from "../store.ts";
import { createStreamedReply, runsNotice } from "./streamed-reply.ts";

const THREAD = "thread";

function fixture({ room = false, passAllowed = true, messages = [] as Partial<Message>[] } = {}) {
  const rows = messages as Message[];
  const patched: Array<{ id: string; patch: Partial<Message> }> = [];
  const replies = createStreamedReply({
    store: {
      activePath: () => rows,
      messagesFor: () => rows,
      botByThread: () => (room ? undefined : { id: "bot" }) as never,
      groupByThread: () => (room ? { id: "room" } : undefined) as never,
      patchMessage: (_threadId, id, patch) => { patched.push({ id, patch }); return null; },
    },
    directPassAllowed: () => passAllowed,
  });
  return { replies, patched };
}

const delta = (text: string, turnId = "turn") =>
  ({ type: "content.delta", streamKind: "assistant_text", delta: text, threadId: THREAD, turnId }) as RuntimeEvent;
const item = (text: string, turnId = "turn") =>
  ({ type: "item.completed", itemType: "assistant_text", text, threadId: THREAD, turnId }) as RuntimeEvent;
const shownDelta = (event: RuntimeEvent | null) => (event?.type === "content.delta" ? event.delta : event);

describe("what of a streaming reply reaches the chat", () => {
  it("passes other events and ordinary reply text through untouched", () => {
    const { replies } = fixture();
    const tool = { type: "item.completed", itemType: "tool", ok: true, threadId: THREAD } as RuntimeEvent;
    expect(replies.shown(tool, false)).toBe(tool);
    const words = delta("On it");
    expect(replies.shown(words, false)).toBe(words);
    const done = item("On it, checking.");
    expect(replies.shown(done, false)).toBe(done);
  });

  it("holds words that could still spell (pass), then shows them whole once they cannot", () => {
    const { replies } = fixture();
    expect(replies.shown(delta("("), false)).toBeNull();
    expect(shownDelta(replies.shown(delta("fyi"), false))).toBe("(fyi");
    expect(shownDelta(replies.shown(delta(") done"), false))).toBe(") done");
  });

  it("shows nothing of a one-on-one reply that is only (pass), and counts the turn as quiet", () => {
    const { replies } = fixture();
    replies.turnStarted(THREAD);
    for (const chunk of ["(", "pa", "ss)"]) expect(replies.shown(delta(chunk), false)).toBeNull();
    expect(replies.shown(item("(pass)"), false)).toBeNull();
    expect(replies.passes(THREAD, "(pass)")).toBe(true);
    expect(replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" })).toBe(true);
    expect(replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" })).toBe(false);

    expect(replies.shown(item("(pass)\n\n(pass)"), false)).toBeNull();
    expect(replies.passes(THREAD, "(pass)\n\n(pass)")).toBe(true);
    expect(replies.shown(item("Done.\n\n(pass)"), false)).toEqual(item("Done."));
  });

  it("shows (pass) where a quiet reply is not allowed, and never counts a turn that also spoke", () => {
    const refused = fixture({ passAllowed: false });
    const done = item("(pass)");
    expect(refused.replies.shown(done, false)).toBe(done);
    expect(refused.replies.passes(THREAD, "(pass)")).toBe(false);

    const spoke = fixture({ messages: [{ id: "m1", role: "bot", kind: "text", turnId: "turn", at: 5, text: "One more thing." }] });
    expect(spoke.replies.passes(THREAD, "(pass)")).toBe(true);
    expect(spoke.replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" })).toBe(false);

    const replied = fixture();
    expect(replied.replies.passes(THREAD, "(pass)")).toBe(true);
    replied.replies.spoke(THREAD);
    expect(replied.replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" })).toBe(false);
  });

  it("owes one more try when a quiet pass leaves a real ask unanswered, and none after a closing thanks", () => {
    const asked = fixture({ messages: [{ id: "u1", role: "user", kind: "text", at: 1, text: "thanks! now give me three names for a bakery" }] });
    expect(asked.replies.passes(THREAD, "(pass)")).toBe(true);
    expect(asked.replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" })).toBe(true);
    expect(asked.replies.owesReply(THREAD)).toBe(true);
    expect(asked.replies.passes(THREAD, "(pass)")).toBe(true);
    expect(asked.replies.passedQuietly(THREAD, { turnId: "turn2", startedAt: 0, reply: "" })).toBe(true);
    expect(asked.replies.owesReply(THREAD)).toBe(false);

    for (const text of ["thanks!", "ok", "👍", "got it, thank you", "Perfect 🙏", "lol", "danke"]) {
      const ack = fixture({ messages: [{ id: "u1", role: "user", kind: "text", at: 1, text }] });
      expect(ack.replies.passes(THREAD, "(pass)"), text).toBe(true);
      ack.replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" });
      expect(ack.replies.owesReply(THREAD), text).toBe(false);
    }

    const answered = fixture({ messages: [
      { id: "u1", role: "user", kind: "text", at: 1, text: "what's the capital of Peru?" },
      { id: "b1", role: "bot", kind: "text", at: 2, text: "Lima." },
    ] });
    expect(answered.replies.passes(THREAD, "(pass)")).toBe(true);
    answered.replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 3, reply: "" });
    expect(answered.replies.owesReply(THREAD)).toBe(false);

    const fromBot = fixture({ messages: [{ id: "u1", role: "user", kind: "text", at: 1, text: "FYI the deploy finished", peerAsk: {} as never }] });
    expect(fromBot.replies.passes(THREAD, "(pass)")).toBe(true);
    fromBot.replies.passedQuietly(THREAD, { turnId: "turn", startedAt: 0, reply: "" });
    expect(fromBot.replies.owesReply(THREAD)).toBe(false);
  });

  it("hides a room member's pass, bare or in parentheses", () => {
    const { replies } = fixture({ room: true });
    expect(replies.shown(item("pass"), false)).toBeNull();
    expect(replies.shown(item("(pass)"), false)).toBeNull();
    const line = item("I pass the file along.");
    expect(replies.shown(line, false)).toBe(line);
  });

  it("keeps what streamed before the person's Stop, hands it over once, and shows nothing after", () => {
    const { replies } = fixture();
    replies.turnStarted(THREAD);
    replies.shown(delta("Half an "), false);
    replies.shown(delta("answer"), false);
    expect(replies.shown(delta(" that never lands"), true)).toBeNull();
    expect(replies.shown(item("Half an answer that never lands"), true)).toBeNull();
    expect(replies.takeKept(THREAD)).toBe("Half an answer");
    expect(replies.takeKept(THREAD)).toBe("");
    expect(replies.keptAtTurnEnd(THREAD, "turn")).toBe("");
    replies.replyEnded(THREAD);
    expect(replies.keptAtTurnEnd(THREAD, "turn")).toBe("");
  });

  it("ends the kept words where the person's app had shown them", () => {
    const streaming = fixture();
    streaming.replies.shown(delta("One two three"), false);
    streaming.replies.saidAtStop(THREAD, "One two");
    expect(streaming.replies.keptAtTurnEnd(THREAD, "turn")).toBe("One two");

    const landed = fixture({ messages: [{ id: "bubble", role: "bot", kind: "text", turnId: "turn", text: "One two three" }] });
    landed.replies.saidAtStop(THREAD, "One two");
    expect(landed.replies.keptAtTurnEnd(THREAD, "turn")).toBe("");
    expect(landed.patched).toEqual([{ id: "bubble", patch: { text: "One two" } }]);
  });
});

describe("runsNotice", () => {
  it("is true only while a notice runs in that thread", () => {
    const nodes = [{ threadId: "th_1", status: "running", mode: "notify" }, { threadId: "th_2", status: "running", mode: "work" }, { threadId: "th_3", status: "completed", mode: "notify" }];
    expect(runsNotice(nodes, "th_1")).toBe(true);
    expect(runsNotice(nodes, "th_2")).toBe(false);
    expect(runsNotice(nodes, "th_3")).toBe(false);
    expect(runsNotice(nodes, "th_9")).toBe(false);
  });
});
