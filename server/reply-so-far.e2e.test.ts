import { expect, it } from "vitest";

import { launchVerificationServer } from "../scripts/control-dusk.ts";
import { openSse, type SseRecorder } from "./testing/sse.ts";

const REPLY = Array.from({ length: 60 }, (_, i) => `word${String(i).padStart(2, "0")}`).join(" ");

/** The live bubble as src/state/live-reply.ts draws it from one stream, up to the bot message that replaces it. */
function bubble(frames: any[], threadId: string): string | null {
  let text = "";
  for (const frame of frames) {
    if (frame.kind === "reply.sofar" && frame.threadId === threadId && frame.text) text = frame.text;
    if (frame.kind === "runtime" && frame.event?.threadId === threadId) {
      if (frame.event.type === "turn.started") text = "";
      if (frame.event.type === "content.delta" && frame.event.streamKind === "assistant_text") text += frame.event.delta;
    }
    if (frame.kind === "message" && frame.threadId === threadId && frame.message?.role === "bot" && frame.message.kind === "text") return text;
  }
  return null;
}

const streamed = (stream: SseRecorder, threadId: string) =>
  stream.frames.filter((frame) => frame.kind === "runtime" && frame.event?.threadId === threadId && frame.event.type === "content.delta")
    .map((frame) => frame.event.delta as string).join("");

it("draws the whole reply on a stream that opens or resumes mid-turn, and every word exactly once", async () => {
  const fixture = await launchVerificationServer({
    FAKE_CLAUDE_REPLIES: JSON.stringify([REPLY]),
    FAKE_CLAUDE_TOOL_CALLS: "[]",
    FAKE_CLAUDE_STREAM_CADENCE: "8:60",
  });
  const headers = { origin: fixture.info.url };
  const streams: SseRecorder[] = [];
  const open = async (query = "") => { const stream = await openSse(`${fixture.info.url}/api/events${query}`, headers); streams.push(stream); return stream; };
  try {
    const created = await fetch(`${fixture.info.url}/api/bots`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ name: "Scout" }) });
    const { bot } = await created.json() as { bot: { id: string; threadId: string } };
    const threadId = bot.threadId;
    const first = await open();
    const hello = await first.until((frame) => frame.kind === "hello");
    const streamId = String(hello.cursor).split(":")[0];
    const cursorNow = () => `${streamId}:${Math.max(0, ...first.frames.map((frame) => typeof frame.seq === "number" ? frame.seq : 0))}`;

    const sent = await fetch(`${fixture.info.url}/api/bots/${bot.id}/messages`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ threadId, text: "tell me a story" }) });
    expect(sent.status).toBe(202);
    await expect.poll(() => streamed(first, threadId).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(40);
    const olderCursor = cursorNow();
    await expect.poll(() => streamed(first, threadId).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(160);
    expect(streamed(first, threadId).length).toBeLessThan(REPLY.length);

    const fresh = await open();
    const resumed = await open(`?since=${encodeURIComponent(cursorNow())}`);
    const resumedOlder = await open(`?since=${encodeURIComponent(olderCursor)}`);
    const landed = (stream: SseRecorder) => stream.until((frame) => frame.kind === "message" && frame.threadId === threadId && frame.message?.role === "bot", 30_000);
    await Promise.all([first, fresh, resumed, resumedOlder].map(landed));

    expect((await resumed.until((frame) => frame.kind === "hello")).resumed).toBe(true);
    expect((await resumedOlder.until((frame) => frame.kind === "hello")).resumed).toBe(true);
    for (const stream of [first, fresh, resumed, resumedOlder]) expect(bubble(stream.frames, threadId)).toBe(REPLY);
    expect(first.frames.some((frame) => frame.kind === "reply.sofar")).toBe(false);
    expect(fresh.frames.find((frame) => frame.kind === "reply.sofar")).toMatchObject({ threadId, status: [{ type: "content.delta", delta: "" }] });
  } finally {
    for (const stream of streams) stream.close();
    await fixture.close();
  }
}, 90_000);
