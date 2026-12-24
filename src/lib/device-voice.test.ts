import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Speaker } from "./tts";
import { bestSystemVoice, deviceSpeaker, deviceVoiceAvailable, onDeviceVoiceChange, primeDeviceVoice, speakableChunks, webSpeaker, type DeviceSpeaker, type DeviceSpeakOptions, type DeviceSpeakResult } from "./device-voice";
import { systemSpeak } from "./voice-call/fallback";
import { registerPhoneVoice } from "./voice-input/device";

class FakeUtterance {
  text: string;
  voice: SpeechSynthesisVoice | null = null;
  lang = "";
  rate = 1;
  volume = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

const voice = (name: string, lang: string, extra: Partial<SpeechSynthesisVoice> = {}) =>
  ({ name, lang, voiceURI: name, localService: true, default: false, ...extra }) as SpeechSynthesisVoice;

function browser(voices: SpeechSynthesisVoice[] = [voice("Samantha", "en-US", { default: true })]) {
  const queue: FakeUtterance[] = [];
  const listeners: Array<() => void> = [];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    voices,
    getVoices: () => synth.voices,
    speak: vi.fn((utterance: FakeUtterance) => { queue.push(utterance); }),
    cancel: vi.fn(() => {
      for (const one of queue.splice(0)) one.onerror?.({ error: "interrupted" });
    }),
    resume: vi.fn(),
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
  };
  vi.stubGlobal("window", { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance });
  /** the browser starts and finishes the oldest queued utterance */
  const play = () => {
    const utterance = queue.shift()!;
    utterance.onstart?.();
    utterance.onend?.();
    return utterance;
  };
  return { synth, queue, play, voicesArrive: (next: SpeechSynthesisVoice[]) => { synth.voices = next; listeners.forEach((fn) => fn()); } };
}

const secrets = { get: async () => null, set: async () => {}, remove: async () => {} };

beforeEach(() => {
  vi.useRealTimers();
});
afterEach(() => {
  registerPhoneVoice(null);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("splitting text for a device voice", () => {
  it("speaks sentence by sentence, and splits a long one before a browser would cut it off", () => {
    expect(speakableChunks("Hello there. How are you?  Fine!", "en")).toEqual(["Hello there.", "How are you?", "Fine!"]);
    const long = `${"word ".repeat(30)}and then, ${"more ".repeat(40)}end.`;
    const chunks = speakableChunks(long, "en");
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 180)).toBe(true);
    expect(chunks.join(" ").replace(/\s+/g, " ")).toBe(long.replace(/\s+/g, " ").trim());
    expect(speakableChunks("   ")).toEqual([]);
  });
});

describe("the most natural voice", () => {
  it("prefers Edge's Natural voices and Google's over a plain one, and never a novelty voice", () => {
    const voices = [
      voice("Microsoft David - English (United States)", "en-US", { default: true }),
      voice("Microsoft Aria Online (Natural) - English (United States)", "en-US", { localService: false }),
    ];
    expect(bestSystemVoice(voices, "en-US")?.name).toContain("Natural");
    expect(bestSystemVoice([voice("Google US English", "en-US", { localService: false }), voice("Fred", "en-US")], "en-US")?.name).toBe("Google US English");
    expect(bestSystemVoice([voice("Zarvox", "en-US", { default: true }), voice("Samantha", "en-US")], "en-US")?.name).toBe("Samantha");
    expect(bestSystemVoice([voice("Anna", "de_DE"), voice("Samantha", "en-US")], "de-DE")?.name).toBe("Anna");
  });

  it("hears the region in a lower-case language tag", () => {
    const voices = [voice("Joana", "pt-PT"), voice("Luciana", "pt_BR")];
    expect(bestSystemVoice(voices, "pt-br")?.name).toBe("Luciana");
    expect(bestSystemVoice(voices, "pt-PT")?.name).toBe("Joana");
  });

  it("speaks Brazilian Portuguese with a Brazilian voice even when a Portuguese one is Enhanced or Premium", () => {
    const voices = [voice("Joana (Enhanced)", "pt-PT"), voice("Catarina (Premium)", "pt-PT"), voice("Luciana", "pt-BR")];
    expect(bestSystemVoice(voices, "pt-BR")?.name).toBe("Luciana");
    expect(bestSystemVoice(voices, "pt-PT")?.name).toBe("Catarina (Premium)");
    expect(bestSystemVoice([voice("Google portugues do Brasil", "pt-BR", { localService: false }), voice("Joana (Enhanced)", "pt-PT")], "pt-BR")?.name).toBe("Google portugues do Brasil");
  });

  it("takes the region from the device when the language comes without one", () => {
    const language = vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    try {
      expect(bestSystemVoice([voice("Joana (Enhanced)", "pt-PT"), voice("Luciana", "pt-BR")], "pt")?.name).toBe("Luciana");
    } finally {
      language.mockRestore();
    }
  });
});

describe("a browser's own voice", () => {
  it("is there while the page's voices are still on their way, and gone once they turn out to be none", async () => {
    vi.useFakeTimers();
    const page = browser([]);
    const changed = vi.fn();
    const off = onDeviceVoiceChange(changed);
    expect(deviceVoiceAvailable()).toBe(true);
    page.voicesArrive([voice("Samantha", "en-US")]);
    expect(deviceVoiceAvailable()).toBe(true);
    expect(changed).toHaveBeenCalled();
    off();

    browser([]);
    expect(deviceVoiceAvailable()).toBe(true);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(deviceVoiceAvailable()).toBe(false);
  });

  it("is never the desktop app's on Linux", () => {
    browser();
    (window as unknown as { duskDesktop: unknown }).duskDesktop = { platform: "linux" };
    expect(deviceSpeaker()).toBeNull();
  });

  it("speaks in the person's language with the best voice, and settles on end", async () => {
    const page = browser([voice("Samantha", "en-US", { default: true }), voice("Anna", "de-DE")]);
    const started = vi.fn();
    const said = webSpeaker.speak("Guten Tag.", { language: "de-DE", rate: 1.2, onStart: started });
    const utterance = page.queue[0]!;
    expect(utterance.voice?.name).toBe("Anna");
    expect(utterance.lang).toBe("de-DE");
    expect(utterance.rate).toBe(1.2);
    page.play();
    await expect(said).resolves.toBe("done");
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("stops at once: the pending line settles as stopped and the browser's queue is cancelled", async () => {
    const page = browser();
    const said = webSpeaker.speak("A long answer.");
    webSpeaker.stop();
    await expect(said).resolves.toBe("stopped");
    expect(page.synth.cancel).toHaveBeenCalled();
  });

  it("does not hold a call forever when the browser never ends a line", async () => {
    vi.useFakeTimers();
    const page = browser();
    const said = webSpeaker.speak("Hi.");
    page.queue[0]!.onstart?.();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(said).resolves.toBe("done");
  });

  it("primes Safari with a silent line inside the tap that starts a call", () => {
    const page = browser();
    primeDeviceVoice();
    expect(page.queue).toHaveLength(1);
    expect(page.queue[0]!.volume).toBe(0);
  });
});

describe("the phone app's own voice", () => {
  function phone() {
    const calls: Array<{ text: string; settle: (result: "done" | "stopped" | "failed") => void; start?: () => void }> = [];
    const native: DeviceSpeaker = {
      speak: vi.fn((text: string, options?: DeviceSpeakOptions) => new Promise<DeviceSpeakResult>((settle) => {
        calls.push({ text, settle, start: options?.onStart });
      })),
      stop: vi.fn(() => {
        for (const call of calls.splice(0)) call.settle("stopped");
      }),
    };
    registerPhoneVoice({ os: "ios", voice: native, secrets });
    return { native, calls };
  }

  it("wins over the web view's speech, and is not primed", () => {
    const page = browser();
    const { native } = phone();
    expect(deviceSpeaker()).toBe(native);
    primeDeviceVoice();
    expect(page.queue).toHaveLength(0);
  });

  it("speaks a reply a sentence at a time, with the caption on the sentence being said", async () => {
    const { calls } = phone();
    const speaker = new Speaker();
    const states: Array<string | undefined> = [];
    speaker.subscribe((state) => states.push(state.status === "speaking" ? state.caption : state.status));
    // a server that can't speak: the device's voice takes the reply
    const { noteHostVoice } = await import("./local-voice");
    noteHostVoice({ configured: false, ready: false });
    const done = speaker.speak("First one. Second one.", { botId: "bot", messageId: "m1" });
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.text).toBe("First one.");
    calls[0]!.start?.();
    expect(speaker.state).toMatchObject({ status: "speaking", caption: "First one.", messageId: "m1" });
    calls.shift()!.settle("done");
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    calls[0]!.start?.();
    expect(speaker.state).toMatchObject({ caption: "Second one." });
    calls.shift()!.settle("done");
    await done;
    expect(speaker.state).toEqual({ status: "idle" });
    expect(states).toEqual(["idle", "preparing", "First one.", "Second one.", "idle"]);
    noteHostVoice(undefined);
  });

  it("an interruption stops the phone's voice at once and nothing more is said", async () => {
    const { native, calls } = phone();
    const { noteHostVoice } = await import("./local-voice");
    noteHostVoice({ configured: false, ready: false });
    const speaker = new Speaker();
    const done = speaker.speak("First one. Second one.", { botId: "bot" });
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    speaker.stop();
    expect(native.stop).toHaveBeenCalled();
    await done;
    expect(native.speak).toHaveBeenCalledTimes(1);
    expect(speaker.state).toEqual({ status: "idle" });
    noteHostVoice(undefined);
  });

  it("speaks a built-in call's lines in the call's language, and stops when the call aborts", async () => {
    const { native, calls } = phone();
    const controller = new AbortController();
    const said = systemSpeak("Hola. Adiós.", { speed: 1.1, signal: controller.signal, language: "es" });
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(native.speak).toHaveBeenCalledWith("Hola.", expect.objectContaining({ language: "es", rate: 1.1 }));
    controller.abort();
    await said;
    expect(native.stop).toHaveBeenCalled();
    expect(native.speak).toHaveBeenCalledTimes(1);
  });
});
