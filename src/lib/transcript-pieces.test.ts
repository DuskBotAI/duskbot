import { describe, expect, it } from "vitest";
import type { Message } from "@/state/store";
import { chatPieces, pieceStarts, roomPieces } from "./transcript-pieces";

let seq = 0;
const row = (fields: Partial<Message>): Message => ({ id: `r${++seq}`, at: seq, role: "bot", kind: "text", ...fields }) as Message;
const ask = (text = "go") => row({ role: "user", text });
const step = (turnId?: string) => row({ kind: "activity", tool: { name: "Read", ok: true }, turnId });
const answer = (turnId: string) => row({ text: "Done.", turnId, turnTerminal: true });
const steps = (count: number, turnId?: string) => Array.from({ length: count }, () => step(turnId));
const visible = (message: Message) => message.kind !== "activity";
const all = () => true;

describe("a chat in the pieces it draws", () => {
  it("counts a turn's steps, what lands between them and its answer as one", () => {
    const first = [...steps(20, "one"), row({ kind: "activity", tool: { name: "notice: 2 files changed", ok: true } }), ...steps(27, "one"), answer("one")];
    const messages = [ask(), ...first, ask("next"), ...steps(3, "two"), answer("two")];
    const { leads, index } = chatPieces(messages, true, all, "bot");
    expect(leads.map((lead) => lead.id)).toEqual([messages[0]!.id, first[0]!.id, messages[50]!.id, messages[51]!.id]);
    expect(new Set(first.map((message) => index.get(message.id)))).toEqual(new Set([1]));
    expect(index.get("turn:one")).toBe(1);
    expect(index.get("turn:two")).toBe(3);
  });

  it("keeps a turn that is still running whole as it grows", () => {
    const messages = [ask(), ...steps(5, "one")];
    expect(chatPieces(messages, true, all, "bot").leads).toHaveLength(2);
    expect(chatPieces([...messages, ...steps(40, "one")], true, all, "bot").leads).toHaveLength(2);
  });

  it("counts only the messages while steps are hidden, each on its own", () => {
    const said = row({ text: "Looking.", turnId: "one" });
    const messages = [ask(), ...steps(30, "one"), said, ...steps(30, "one"), answer("one"), ...steps(2)];
    const { leads, index } = chatPieces(messages, false, visible, "bot");
    expect(leads.map((lead) => lead.id)).toEqual([messages[0]!.id, said.id, messages[62]!.id]);
    // hidden rows go with the message after them, and the last ones with the last message
    expect(index.get(messages[5]!.id)).toBe(1);
    expect(index.get(messages[40]!.id)).toBe(2);
    expect(index.get(messages.at(-1)!.id)).toBe(2);
  });

  it("counts a run of bot-to-bot rows as one line, also where it starts with a step nobody sees", () => {
    const from = { peerAsk: { botId: "b", name: "B" } };
    const lines = Array.from({ length: 20 }, (_, i) => row({ role: "user", text: `[From @B (bot) · message · x] line ${i}`, ...from }));
    const alone = chatPieces([ask(), ...lines, ask("thanks")], false, visible, "bot").leads.length;
    const behindStep = chatPieces([ask(), step("one"), ...lines, ask("thanks")], false, visible, "bot").leads.length;
    expect(alone).toBe(3);
    expect(behindStep).toBe(alone);
  });

  it("starts each piece once for mounting, a turn's steps with it", () => {
    const messages = [ask(), ...steps(30, "one"), answer("one"), ask("next"), ...steps(3, "two"), answer("two")];
    const { index } = chatPieces(messages, true, all, "bot");
    expect(pieceStarts(messages, index)).toEqual([0, 1, 32, 33]);
    expect(pieceStarts(messages.slice(0, 3))).toEqual([0, 1, 2]);
  });

  it("reads a long chat in one pass", () => {
    const messages: Message[] = [];
    for (let n = 0; n < 3_000; n++) messages.push(ask(), step(`t${n}`), answer(`t${n}`));
    const began = performance.now();
    chatPieces(messages, true, all, "bot");
    // a scan of the list for each of its 3,000 turns takes well over this
    expect(performance.now() - began).toBeLessThan(250);
  });

  it("gives every row a piece, whatever the chat holds", () => {
    for (const messages of [[], steps(4), [ask()], [...steps(2, "one"), ask(), answer("one")]]) {
      for (const shown of [true, false]) {
        const { leads, index } = chatPieces(messages, shown, shown ? all : visible, "bot");
        for (const message of messages) expect(index.get(message.id)).toBeGreaterThanOrEqual(leads.length ? 0 : -1);
        for (const [at, lead] of leads.entries()) expect(index.get(lead.id)).toBe(at);
      }
    }
  });
});

describe("a room in the pieces it draws", () => {
  it("counts a folded run of steps as one", () => {
    const run = steps(12);
    const messages = [ask(), ...run, row({ text: "Here." }), ...steps(4)];
    const { leads, index } = roomPieces(messages, true, all);
    expect(leads).toHaveLength(4);
    expect(index.get(`run:${run[0]!.id}`)).toBe(1);
    expect(index.get(run.at(-1)!.id)).toBe(1);
  });
});
