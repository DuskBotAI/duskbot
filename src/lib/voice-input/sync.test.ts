import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SyncedVoiceInput } from "../../../shared/voice-input-sync";

const sent = vi.hoisted(() => [] as Array<{ path: string; body: unknown }>);
vi.mock("@/state/api", () => ({
  api: vi.fn(async (path: string, init: { body: string }) => {
    sent.push({ path, body: JSON.parse(init.body) });
    return {};
  }),
}));

function pageStorage(seed: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(seed));
  return {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => { items.delete(key); },
    setItem: (key, value) => { items.set(key, String(value)); },
  };
}

async function device(seed: Record<string, unknown> | null = null) {
  vi.resetModules();
  vi.stubGlobal("localStorage", pageStorage(seed ? { "duskbot.voice-input.v1": JSON.stringify(seed) } : {}));
  const prefs = await import("./prefs");
  const sync = await import("./sync");
  return { ...prefs, ...sync };
}

const shared = (over: Partial<SyncedVoiceInput> = {}): SyncedVoiceInput => ({
  engine: "openai", language: "de-DE", models: { openai: "gpt-4o-transcribe" }, realtime: false, compatBaseUrl: "",
  cleanup: { on: true, instanceId: "claude", model: "haiku" }, at: 2_000, ...over,
});

const OWN = { whisperCpp: { binary: "/opt/whisper", model: "/opt/base.bin" }, firstRunSeen: true };

describe("voice input choices follow the person through the bots' server", () => {
  beforeEach(() => {
    sent.length = 0;
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("wears a newer choice from another device and keeps this device's own", async () => {
    const here = await device({ engine: "system", language: "en-US", at: 1_000, ...OWN });
    here.noteServerVoiceInput(shared());
    expect(here.voicePrefs()).toMatchObject({ ...shared(), ...OWN });
    await vi.runAllTimersAsync();
    expect(sent).toEqual([]);
  });

  it("a device that never chose takes the person's choice, even one shared before changes were timed", async () => {
    const here = await device();
    here.noteServerVoiceInput(shared({ at: 0 }));
    expect(here.voicePrefs().engine).toBe("openai");
  });

  it("ignores an older choice and sends this device's newer one up", async () => {
    const here = await device({ engine: "deepgram", language: "fr-FR", at: 5_000, ...OWN });
    here.noteServerVoiceInput(shared());
    expect(here.voicePrefs()).toMatchObject({ engine: "deepgram", language: "fr-FR", at: 5_000 });
    await vi.runAllTimersAsync();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.body).toEqual({ voiceInput: expect.objectContaining({ engine: "deepgram", language: "fr-FR", at: 5_000 }) });
  });

  it("sends a change made here with a fresh time, and never this device's own paths or first-run sheet", async () => {
    vi.setSystemTime(9_000);
    const here = await device({ ...OWN });
    here.noteServerVoiceInput(null);
    await vi.runAllTimersAsync();
    expect(sent, "nothing chosen yet, nothing to share").toEqual([]);
    here.setVoicePrefs({ engine: "openai", language: "en-GB" });
    here.setVoicePrefs({ realtime: false });
    await vi.runAllTimersAsync();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toEqual({
      path: "/api/config",
      body: { voiceInput: { engine: "openai", language: "en-GB", models: {}, realtime: false, compatBaseUrl: "", cleanup: { on: false, instanceId: "", model: "" }, at: 9_000 } },
    });
  });

  it("a change to this device's own setting is not shared", async () => {
    const here = await device({ engine: "openai", at: 3_000 });
    here.noteServerVoiceInput(shared({ engine: "openai", language: "", models: {}, realtime: true, cleanup: { on: false, instanceId: "", model: "" }, at: 3_000 }));
    here.setVoicePrefs({ firstRunSeen: true, whisperCpp: { binary: "/x", model: "/y" } });
    await vi.runAllTimersAsync();
    expect(here.voicePrefs().at).toBe(3_000);
    expect(sent).toEqual([]);
  });

  it("shares a device's choices from before they were shared without outranking a later one", async () => {
    const here = await device({ engine: "groq" });
    here.noteServerVoiceInput(null);
    await vi.runAllTimersAsync();
    expect(sent).toEqual([{ path: "/api/config", body: { voiceInput: expect.objectContaining({ engine: "groq", at: 0 }) } }]);
  });

  it("leaves an older server alone", async () => {
    const here = await device({ engine: "groq", at: 4_000 });
    here.noteServerVoiceInput(undefined);
    here.setVoicePrefs({ language: "es-ES" });
    await vi.runAllTimersAsync();
    expect(sent).toEqual([]);
  });
});
