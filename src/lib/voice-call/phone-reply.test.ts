import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { claimCallReplies } from "../spoken-reply-stream";
import type { SpeechStream } from "../tts";
import { CallPlayer } from "./player";
import { VoiceCallSession } from "./session";

vi.mock("../spoken-reply-stream", () => ({ claimCallReplies: vi.fn(() => () => {}) }));

class Quiet {
  currentTime = 0;
  destination = {};
  resume = async () => {};
  close = async () => {};
  private node = () => ({ connect: () => {}, gain: { value: 1, cancelScheduledValues: () => {}, setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, setTargetAtTime: () => {} }, threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, fftSize: 512 });
  createGain = this.node;
  createAnalyser = this.node;
  createDynamicsCompressor = this.node;
}

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal("AudioContext", Quiet); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** A phone whose page hears and whose own voice speaks, 1 s a sentence, with a microphone that takes 200 ms to open. */
async function call() {
  const events: string[] = [];
  const session = new VoiceCallSession({ id: "b", threadId: "t" }, { send: () => {}, decide: () => {}, answer: () => {}, ended: () => {} }, {
    voice: "af_heart", speed: 1, io: {
      oneMic: () => true,
      pollMs: 60_000,
      chime: async () => {},
      fetch: (async () => Response.json({ available: true, model: { phase: "downloading", hear: true, speak: false } })) as unknown as typeof fetch,
      openMic: async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        events.push("mic on");
        return { setMuted: () => {}, close: () => { events.push("mic off"); } };
      },
      player: (render, prepare, on, system) => new CallPlayer(render, prepare, on, system),
      systemListener: () => null,
      systemVoice: () => ({ use: () => true, speak: (text, signal) => new Promise((resolve) => {
        events.push(text);
        const timer = setTimeout(resolve, 1_000);
        signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); });
      }) }),
    },
  });
  const started = session.start();
  await vi.advanceTimersByTimeAsync(250);
  await started;
  const reply = (): SpeechStream => vi.mocked(claimCallReplies).mock.lastCall![0].sink.begin({ botId: "b", threadId: "t" } as never) as SpeechStream;
  return { session, events, reply };
}

it("keeps the microphone closed from the first sentence of a reply to its last, then opens it again", async () => {
  const { session, events, reply } = await call();
  const stream = reply();
  for (const line of ["one", "two", "three"]) stream.push(line);
  void stream.end();
  await vi.advanceTimersByTimeAsync(5_000);
  expect(events).toEqual(["mic on", "mic off", "one", "two", "three", "mic on"]);
  session.close();
});

it.each([10, 500, 1_000, 1_010, 1_100, 1_300])("hears again after the bot is tapped quiet %i ms into a reply", async (at) => {
  const { session, events, reply } = await call();
  const stream = reply();
  for (const line of ["one", "two", "three"]) stream.push(line);
  void stream.end();
  await vi.advanceTimersByTimeAsync(at);
  session.interrupt();
  await vi.advanceTimersByTimeAsync(5_000);
  expect(events.at(-1)).toBe("mic on");
  expect(events.filter((event) => event === "mic on").length - events.filter((event) => event === "mic off").length).toBe(1);
  expect(session.state.phase).toBe("listening");
  session.close();
});
