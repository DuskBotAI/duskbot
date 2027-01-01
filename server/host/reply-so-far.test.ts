import { describe, expect, it } from "vitest";

import type { RuntimeEvent } from "../../shared/runtime-events.ts";
import { createReplySoFar } from "./reply-so-far.ts";
import { ReplayBuffer } from "./sse-replay.ts";

const event = (fields: Record<string, unknown>) =>
  ({ eventId: "e", provider: "fake", threadId: "t", createdAt: "now", turnId: "turn-1", ...fields }) as RuntimeEvent;
const delta = (text: string) => event({ type: "content.delta", streamKind: "assistant_text", delta: text });

function stream() {
  const sofar = createReplySoFar({ maxThreads: 2, maxChars: 20 });
  const replay = new ReplayBuffer();
  let seq = 0;
  const send = (payload: Record<string, unknown>) => {
    seq += 1;
    replay.push({ seq, kind: String(payload.kind), frame: "", clientFrame: "", payload });
    sofar.note(payload, seq);
    return seq;
  };
  return { sofar, replay, send, runtime: (e: RuntimeEvent) => send({ kind: "runtime", event: e }), seq: () => seq };
}

describe("the reply streamed so far", () => {
  it("tells a stream with no cursor all of it, and a resuming one only what came before its cursor", () => {
    const { sofar, replay, runtime } = stream();
    runtime(event({ type: "turn.started" }));
    runtime(delta("Once "));
    const cursor = runtime(delta("upon "));
    runtime(delta("a time"));
    expect(sofar.frames(null, replay)).toEqual([{ kind: "reply.sofar", threadId: "t", turnId: "turn-1", text: "Once upon a time", status: [expect.objectContaining({ type: "content.delta", delta: "" })] }]);
    expect(sofar.frames(cursor, replay)[0].text).toBe("Once upon ");
  });

  it("starts over when the reply's message lands or a new turn starts, and forgets a turn that ended", () => {
    const { sofar, replay, runtime, send } = stream();
    runtime(event({ type: "turn.started" }));
    runtime(delta("First"));
    const before = send({ kind: "message", threadId: "t", message: { role: "bot", kind: "text", text: "First" } });
    runtime(delta("Second"));
    expect(sofar.frames(null, replay)[0].text).toBe("Second");
    expect(sofar.frames(before - 1, replay)[0].text, "a cursor before the message: the replay draws the rest").toBe("");
    runtime(event({ type: "turn.started", turnId: "turn-2" }));
    expect(sofar.frames(null, replay)).toEqual([]);
    runtime(delta("Third"));
    runtime(event({ type: "turn.completed", turnId: "turn-2", ok: true }));
    expect(sofar.frames(null, replay)).toEqual([]);
  });

  it("keeps the bot's status label and its newest step, without the text, output or input behind them", () => {
    const { sofar, replay, runtime } = stream();
    runtime(event({ type: "turn.started" }));
    runtime(event({ type: "turn.progress", activity: "search", tool: "set_status", label: "Comparing reviews" }));
    runtime(event({ type: "item.started", itemType: "tool", input: "secret input", raw: { source: "x", payload: "native" } }));
    const [frame] = sofar.frames(null, replay);
    expect(frame.text).toBe("");
    expect(frame.status.map((e) => e.type)).toEqual(["turn.progress", "item.started"]);
    expect(frame.status[0]).toMatchObject({ label: "Comparing reviews" });
    expect(JSON.stringify(frame.status)).not.toMatch(/secret input|native/);
  });

  it("holds a bounded number of turns and drops a reply past its size rather than tell part of it", () => {
    const { sofar, replay, runtime } = stream();
    for (const threadId of ["a", "b", "c"]) runtime(event({ type: "content.delta", streamKind: "assistant_text", delta: threadId, threadId }));
    expect(sofar.frames(null, replay).map((frame) => frame.threadId)).toEqual(["b", "c"]);
    runtime(event({ type: "content.delta", streamKind: "assistant_text", delta: "x".repeat(25), threadId: "c" }));
    runtime(event({ type: "content.delta", streamKind: "assistant_text", delta: "more", threadId: "c" }));
    expect(sofar.frames(null, replay).find((frame) => frame.threadId === "c")?.text).toBe("");
  });
});
