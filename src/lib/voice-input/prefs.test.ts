import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// a page's storage: one per origin, so a new port, a place's page or a wiped web view starts empty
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

function keptRecord(seed: string | null = null) {
  const record = { raw: seed, writes: [] as string[] };
  return Object.assign(record, {
    get: vi.fn(async () => record.raw),
    set: vi.fn(async (_key: string, value: string) => { record.raw = value; record.writes.push(value); }),
  });
}

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };

async function freshPage(storage: Storage) {
  vi.resetModules();
  vi.stubGlobal("localStorage", storage);
  const prefs = await import("./prefs");
  const device = await import("./device");
  return { ...prefs, ...device };
}

const OPENAI = JSON.stringify({ engine: "openai", language: "en-US" });

describe("Settings > Voice's choices outlast the page's storage", () => {
  beforeEach(() => vi.spyOn(console, "warn").mockImplementation(() => {}));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("on the phone, a web view whose storage iOS cleared still hears with the service the person picked", async () => {
    const kept = keptRecord(OPENAI);
    const page = await freshPage(pageStorage());
    expect(page.voicePrefs().engine).toBe("system");
    page.registerPhoneVoice({ os: "ios", secrets: { get: async () => "sk-x", set: async () => {}, remove: async () => {} }, prefs: kept });
    await settle();
    expect(kept.get).toHaveBeenCalledWith(page.VOICE_PREFS_KEY);
    expect(page.voicePrefs().engine).toBe("openai");
    expect(page.voicePrefs().language).toBe("en-US");
  });

  it("on the desktop, the window showing another port or a place keeps the computer's one record", async () => {
    let raw: string | null = OPENAI;
    const bridge = { read: vi.fn(async () => raw), write: vi.fn(async (next: string) => { raw = next; }) };
    vi.stubGlobal("window", { duskDesktop: { voiceInput: { prefs: bridge } }, addEventListener() {}, removeEventListener() {} });
    const page = await freshPage(pageStorage());
    page.voicePrefs();
    await settle();
    expect(page.voicePrefs().engine).toBe("openai");
    page.setVoicePrefs({ language: "pt-BR" });
    await settle();
    expect(JSON.parse(raw!)).toMatchObject({ engine: "openai", language: "pt-BR" });
  });

  it("a choice only an older app's page kept is handed to the device's record, not lost", async () => {
    const kept = keptRecord(null);
    const page = await freshPage(pageStorage({ "duskbot.voice-input.v1": OPENAI }));
    page.registerPhoneVoice({ os: "ios", secrets: { get: async () => null, set: async () => {}, remove: async () => {} }, prefs: kept });
    expect(page.voicePrefs().engine).toBe("openai");
    await settle();
    expect(JSON.parse(kept.raw!)).toMatchObject({ engine: "openai" });
  });

  it("a change made while the record is read wins over the older record", async () => {
    let release: (value: string) => void = () => {};
    const read = new Promise<string>((resolve) => { release = resolve; });
    const writes: string[] = [];
    const page = await freshPage(pageStorage());
    const done = page.keepVoicePrefsIn({ read: () => read, write: async (raw) => { writes.push(raw); } });
    page.setVoicePrefs({ engine: "groq" });
    release(OPENAI);
    await done;
    expect(page.voicePrefs().engine).toBe("groq");
    expect(JSON.parse(writes.at(-1)!)).toMatchObject({ engine: "groq" });
  });

  it("a record that cannot be read leaves the page's own choices and replaces it", async () => {
    const writes: string[] = [];
    const page = await freshPage(pageStorage({ "duskbot.voice-input.v1": OPENAI }));
    await page.keepVoicePrefsIn({ read: async () => "{not json", write: async (raw) => { writes.push(raw); } });
    expect(page.voicePrefs().engine).toBe("openai");
    expect(JSON.parse(writes.at(-1)!)).toMatchObject({ engine: "openai" });
  });
});
