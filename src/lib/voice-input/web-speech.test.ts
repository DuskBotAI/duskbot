import { afterEach, expect, it, vi } from "vitest";

vi.mock("./mic-capture", () => ({ openMic: () => new Promise(() => {}) }));
const { createWebSpeech } = await import("./web-speech");

type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };
class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: { resultIndex: number; results: ArrayLike<Result> }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
  hear(text: string) {
    const result = Object.assign([{ transcript: text }], { isFinal: false });
    this.onresult?.({ resultIndex: 0, results: [result] });
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("ends a call turn after the quiet it was asked for, and hands over the words", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { webkitSpeechRecognition: FakeRecognition });
  vi.stubGlobal("navigator", { language: "en-US" });
  const speech = createWebSpeech();
  const lines: Array<{ partial?: boolean; text?: string }> = [];
  const ends: Array<number | null> = [];
  speech.onSpeechTranscript((line) => lines.push(line));
  speech.onSpeechEnd(({ code }) => ends.push(code));
  await speech.speechStart({ endpointMs: 850, locale: "en-GB" });
  const recognition = FakeRecognition.last!;
  expect(recognition.lang).toBe("en-GB");
  recognition.hear("what's the");
  await vi.advanceTimersByTimeAsync(500);
  recognition.hear("what's the weather");
  await vi.advanceTimersByTimeAsync(500);
  expect(recognition.stop).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(400);
  expect(recognition.stop).toHaveBeenCalledTimes(1);
  expect(lines.at(-1)).toEqual({ partial: false, text: "what's the weather" });
  expect(ends).toEqual([0]);
});

it("dictation without an endpoint keeps listening until the person stops it", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { webkitSpeechRecognition: FakeRecognition });
  vi.stubGlobal("navigator", { language: "en-US" });
  const speech = createWebSpeech();
  await speech.speechStart();
  FakeRecognition.last!.hear("a long note");
  await vi.advanceTimersByTimeAsync(10_000);
  expect(FakeRecognition.last!.stop).not.toHaveBeenCalled();
});
