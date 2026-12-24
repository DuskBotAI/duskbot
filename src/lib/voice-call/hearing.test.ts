// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createVoiceEvents, type VoiceBridge } from "../voice-input/bridge";
import { DEFAULT_VOICE_PREFS, setVoicePrefs } from "../voice-input/prefs";
import { SystemListener } from "./fallback";
import { callListener, SPEECH_LEVEL, withEndpoint } from "./hearing";

function service() {
  const events = createVoiceEvents();
  const inner = {
    speechStart: vi.fn(async () => {}),
    speechStop: vi.fn(async () => {}),
    speechFinish: vi.fn(async () => {}),
    onSpeechTranscript: events.onSpeechTranscript,
    onSpeechEnd: events.onSpeechEnd,
    onSpeechLevel: events.onSpeechLevel,
  } satisfies VoiceBridge;
  return { inner, events };
}

describe("withEndpoint", () => {
  it("ends a service's turn only after words were heard and the voice has been quiet for the endpoint", async () => {
    let clock = 0;
    const { inner, events } = service();
    const bridge = withEndpoint(inner, () => clock);
    await bridge.speechStart({ endpointMs: 800, locale: "en-IN" });
    expect(inner.speechStart).toHaveBeenCalledWith({ locale: "en-IN" });
    const frames = (level: number, ms: number) => {
      for (let t = 0; t < ms; t += 32) {
        clock += 32;
        events.level(level);
      }
    };
    frames(0.05, 3_000);
    expect(inner.speechFinish).not.toHaveBeenCalled();
    frames(0.6, 1_000);
    events.transcript({ partial: true, text: "what is on" });
    frames(0.6, 1_500);
    frames(0.05, 400);
    expect(inner.speechFinish).not.toHaveBeenCalled();
    frames(0.6, 600);
    frames(0.05, 700);
    expect(inner.speechFinish).not.toHaveBeenCalled();
    frames(0.05, 200);
    expect(inner.speechFinish).toHaveBeenCalledTimes(1);
    frames(0.05, 2_000);
    expect(inner.speechFinish).toHaveBeenCalledTimes(1);
  });

  it("never ends dictation, which the person stops", async () => {
    let clock = 0;
    const { inner, events } = service();
    const bridge = withEndpoint(inner, () => clock);
    await bridge.speechStart();
    events.transcript({ partial: true, text: "hello" });
    for (let t = 0; t < 5_000; t += 32) {
      clock += 32;
      events.level(SPEECH_LEVEL / 4);
    }
    expect(inner.speechFinish).not.toHaveBeenCalled();
  });
});

describe("callListener", () => {
  afterEach(() => {
    setVoicePrefs(DEFAULT_VOICE_PREFS);
    delete (window as { duskDesktop?: unknown }).duskDesktop;
  });

  function windowsDesktop() {
    const voiceInput = {
      start: vi.fn(async () => ({ id: "s1" })),
      audio: vi.fn(),
      finish: vi.fn(async () => {}),
      stop: vi.fn(async () => {}),
      onTranscript: () => () => {},
      onEnd: () => () => {},
      keys: { status: async () => ({}), set: async () => {}, clear: async () => {} },
    };
    const speechStart = vi.fn(async () => {});
    (window as { duskDesktop?: unknown }).duskDesktop = {
      platform: "win32",
      voiceInput,
      speechStart,
      speechStop: vi.fn(async () => {}),
      onSpeechTranscript: () => () => {},
      onSpeechEnd: () => () => {},
    };
    return { voiceInput, speechStart };
  }

  it("a call hears through the whisper.cpp dictation uses, not the computer's own recognizer", async () => {
    const { voiceInput, speechStart } = windowsDesktop();
    setVoicePrefs({ engine: "whisper-cpp", whisperCpp: { binary: "C:\\whisper\\whisper-cli.exe", model: "C:\\whisper\\ggml-tiny.en.bin" } });
    new SystemListener(() => {}, "en-IN").start();
    await vi.waitFor(() => expect(voiceInput.start).toHaveBeenCalled());
    expect(voiceInput.start.mock.calls[0]).toEqual([expect.objectContaining({ provider: "whisper-cpp", language: "en-IN" })]);
    expect(speechStart).not.toHaveBeenCalled();
    expect(callListener()).toBe(callListener());
  });

  it("with no speech service picked, a call keeps the computer's own recognizer", () => {
    const { voiceInput, speechStart } = windowsDesktop();
    new SystemListener(() => {}, "en-IN").start();
    expect(speechStart).toHaveBeenCalledWith({ endpointMs: 800, locale: "en-IN" });
    expect(voiceInput.start).not.toHaveBeenCalled();
  });
});
