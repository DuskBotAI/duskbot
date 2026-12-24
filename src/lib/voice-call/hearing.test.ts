// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createVoiceEvents, type VoiceBridge } from "../voice-input/bridge";
import { refreshVoiceKeys } from "../voice-input/keys";
import { DEFAULT_VOICE_PREFS, setVoicePrefs } from "../voice-input/prefs";
import { SystemListener } from "./fallback";
import { callListener, SPEECH_LEVEL, withEndpoint } from "./hearing";

vi.mock("../voice-input/mic-capture", async (original) => ({
  ...(await original<typeof import("../voice-input/mic-capture")>()),
  openMic: async () => ({ close: () => {} }),
}));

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
  afterEach(async () => {
    await withKeys({});
    setVoicePrefs(DEFAULT_VOICE_PREFS);
    delete (window as { duskDesktop?: unknown }).duskDesktop;
  });

  // one service hub for every test: the page keeps a service's bridge for as long as its settings stay the same
  const serviceEnds = new Set<(event: { id: string; code: number; reason?: string }) => void>();
  let keys: Record<string, boolean> = {};
  const voiceInput = {
    start: vi.fn(async () => ({ id: "s1" })),
    audio: vi.fn(),
    finish: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    onTranscript: () => () => {},
    onEnd: (cb: (event: { id: string; code: number; reason?: string }) => void) => {
      serviceEnds.add(cb);
      return () => serviceEnds.delete(cb);
    },
    keys: { status: async () => keys, set: async () => {}, clear: async () => {} },
  };

  function windowsDesktop({ system = true }: { system?: boolean } = {}) {
    voiceInput.start.mockClear();
    const speechStart = vi.fn(async () => {});
    (window as { duskDesktop?: unknown }).duskDesktop = {
      platform: "win32",
      voiceInput,
      ...(system ? { speechStart, speechStop: vi.fn(async () => {}), onSpeechTranscript: () => () => {}, onSpeechEnd: () => () => {} } : {}),
    };
    const serviceFails = (reason: string) => [...serviceEnds].forEach((cb) => cb({ id: "s1", code: 1, reason }));
    return { voiceInput, speechStart, serviceFails };
  }

  async function withKeys(next: Record<string, boolean>) {
    keys = next;
    await refreshVoiceKeys();
  }

  const whisperCpp = { engine: "whisper-cpp", whisperCpp: { binary: "C:\\whisper\\whisper-cli.exe", model: "C:\\whisper\\ggml-tiny.en.bin" } } as const;

  it("when the speech service fails mid-call, the next turn is heard by the computer's own recognizer", async () => {
    const { voiceInput, speechStart, serviceFails } = windowsDesktop();
    setVoicePrefs(whisperCpp);
    const onFailed = vi.fn();
    new SystemListener(() => {}, "en-IN", [], onFailed).start();
    await vi.waitFor(() => expect(voiceInput.start).toHaveBeenCalled());
    await new Promise((settled) => setTimeout(settled, 0));
    serviceFails("service-failed");
    await vi.waitFor(() => expect(speechStart).toHaveBeenCalledWith({ endpointMs: 800, locale: "en-IN" }));
    expect(onFailed).not.toHaveBeenCalled();
    expect(voiceInput.start).toHaveBeenCalledTimes(1);
  });

  it("with no recognizer of its own to fall back on, a failed speech service is named", async () => {
    const { voiceInput, serviceFails } = windowsDesktop({ system: false });
    setVoicePrefs(whisperCpp);
    const onFailed = vi.fn();
    new SystemListener(() => {}, "en-IN", [], onFailed).start();
    await vi.waitFor(() => expect(voiceInput.start).toHaveBeenCalled());
    await new Promise((settled) => setTimeout(settled, 0));
    serviceFails("service-failed");
    expect(onFailed).toHaveBeenCalledWith("service-failed", "whisper.cpp");
  });

  it("never hears a call through a realtime stream, which would bill every second of it", async () => {
    const { voiceInput, speechStart } = windowsDesktop();
    await withKeys({ elevenlabs: true });
    setVoicePrefs({ engine: "elevenlabs", realtime: true });
    new SystemListener(() => {}, "en-IN").start();
    expect(speechStart).toHaveBeenCalledWith({ endpointMs: 800, locale: "en-IN" });
    expect(voiceInput.start).not.toHaveBeenCalled();
  });

  it("hears a call through ElevenLabs when it transcribes per utterance", async () => {
    const { voiceInput, speechStart } = windowsDesktop();
    await withKeys({ elevenlabs: true });
    setVoicePrefs({ engine: "elevenlabs", realtime: false });
    new SystemListener(() => {}, "en-IN").start();
    await vi.waitFor(() => expect(voiceInput.start).toHaveBeenCalled());
    expect(voiceInput.start.mock.calls[0]).toEqual([expect.objectContaining({ provider: "elevenlabs", realtime: false })]);
    expect(speechStart).not.toHaveBeenCalled();
  });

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
