// Settings > Voice, kept on this device: voice input runs where the person is, so a phone and a Mac can each hear
// differently. Keys are never here (keys.ts keeps them in the device's secret storage). The page's storage is only a
// copy: the desktop app keeps the choices whichever port or place its window shows, and the phone in its own
// preferences, which iOS never clears the way it can a web view's storage.
import { useSyncExternalStore } from "react";
import { isVoiceProvider, type VoiceProvider } from "../../../electron/voice-catalog.mjs";
import type { SyncedVoiceInput } from "../../../shared/voice-input-sync";
import { onPhoneVoice, phoneVoice } from "./device";

export interface VoicePrefs {
  /** "system": the device's own recognizer. */
  engine: "system" | VoiceProvider;
  /** A BCP 47 tag such as "en-US"; "" follows the device's language. */
  language: string;
  /** A model per service; unset uses the service's default. */
  models: Partial<Record<VoiceProvider, string>>;
  /** ElevenLabs: stream words while talking (true) or send each piece when it ends. */
  realtime: boolean;
  /** An OpenAI-compatible service's address, such as https://example.com/v1. */
  compatBaseUrl: string;
  whisperCpp: { binary: string; model: string };
  /** Off by default: a quick model tidies punctuation and filler words after the words land. */
  cleanup: { on: boolean; instanceId: string; model: string };
  /** The first tap's sheet was seen. */
  firstRunSeen: boolean;
  /** When the choices that follow the person last changed (ms); 0 when never changed here. */
  at: number;
}

export const DEFAULT_VOICE_PREFS: VoicePrefs = {
  engine: "system",
  language: "",
  models: {},
  realtime: true,
  compatBaseUrl: "",
  whisperCpp: { binary: "", model: "" },
  cleanup: { on: false, instanceId: "", model: "" },
  firstRunSeen: false,
  at: 0,
};

export const VOICE_PREFS_KEY = "duskbot.voice-input.v1";
const LANGUAGE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

const text = (value: unknown, max = 500) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** A stored document read defensively: anything mistyped falls back to its default rather than breaking voice. */
export function parseVoicePrefs(raw: unknown): VoicePrefs {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const models: Partial<Record<VoiceProvider, string>> = {};
  if (value.models && typeof value.models === "object") {
    for (const [provider, model] of Object.entries(value.models as Record<string, unknown>)) {
      if (isVoiceProvider(provider) && text(model, 200)) models[provider] = text(model, 200);
    }
  }
  const whisper = (value.whisperCpp ?? {}) as Record<string, unknown>;
  const cleanup = (value.cleanup ?? {}) as Record<string, unknown>;
  const language = text(value.language, 35);
  return {
    engine: value.engine === "system" || isVoiceProvider(value.engine) ? value.engine : "system",
    language: LANGUAGE.test(language) ? language : "",
    models,
    realtime: value.realtime !== false,
    compatBaseUrl: text(value.compatBaseUrl, 2_000),
    whisperCpp: { binary: text(whisper.binary, 2_000), model: text(whisper.model, 2_000) },
    cleanup: { on: cleanup.on === true, instanceId: text(cleanup.instanceId, 200), model: text(cleanup.model, 500) },
    firstRunSeen: value.firstRunSeen === true,
    at: typeof value.at === "number" && Number.isSafeInteger(value.at) && value.at > 0 ? value.at : 0,
  };
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

let cached: { raw: string | null; prefs: VoicePrefs } | null = null;
// where storage is missing or refuses writes, the choices still hold for this session
let memory: string | null = null;
const listeners = new Set<() => void>();

export function voicePrefs(): VoicePrefs {
  attachDeviceStore();
  let raw = memory;
  try {
    raw = storage()?.getItem(VOICE_PREFS_KEY) ?? memory;
  } catch {
  }
  if (cached && cached.raw === raw) return cached.prefs;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
  }
  cached = { raw, prefs: parseVoicePrefs(parsed) };
  return cached.prefs;
}

/** Where this device keeps the choices beyond the page's own storage. */
export interface VoicePrefsStore {
  read(): Promise<string | null>;
  write(raw: string): Promise<void>;
}

let durable: VoicePrefsStore | null = null;
let changes = 0;

function keepDurably(raw: string | null): void {
  const store = durable;
  if (!store || raw === null) return;
  store.write(raw).catch((error: unknown) => console.warn("voice input: settings not kept", error));
}

function adopt(raw: string): void {
  memory = JSON.stringify(parseVoicePrefs(JSON.parse(raw)));
  try {
    storage()?.setItem(VOICE_PREFS_KEY, memory);
  } catch {
  }
  cached = null;
  for (const listener of listeners) listener();
}

/** Reads the device's kept choices into this page; a page that has choices the device never kept (an older app's)
 * hands them over instead, as does a change made here while the read was under way. */
export async function keepVoicePrefsIn(store: VoicePrefsStore | null): Promise<void> {
  durable = store;
  if (!store) return;
  const before = changes;
  let kept: string | null = null;
  try {
    kept = await store.read();
  } catch (error) {
    console.warn("voice input: kept settings unreadable", error);
  }
  if (durable !== store) return;
  if (kept !== null && changes === before) {
    try {
      return adopt(kept);
    } catch {
    }
  }
  let raw = memory;
  try {
    raw = storage()?.getItem(VOICE_PREFS_KEY) ?? memory;
  } catch {
  }
  keepDurably(raw);
}

let attached = false;
function attachDeviceStore(): void {
  if (attached) return;
  attached = true;
  const desktop = typeof window === "undefined" ? undefined : window.duskDesktop?.voiceInput?.prefs;
  if (desktop) {
    void keepVoicePrefsIn({ read: () => desktop.read(), write: (raw) => desktop.write(raw) });
    return;
  }
  const phone = () => {
    const prefs = phoneVoice()?.prefs;
    if (!prefs || durable) return;
    void keepVoicePrefsIn({ read: () => prefs.get(VOICE_PREFS_KEY), write: (raw) => prefs.set(VOICE_PREFS_KEY, raw) });
  };
  phone();
  onPhoneVoice(phone);
}

/** The part of the choices that follows the person to their other devices. */
export function syncedVoicePrefs(prefs: VoicePrefs): SyncedVoiceInput {
  const { engine, language, models, realtime, compatBaseUrl, cleanup, at } = prefs;
  return { engine, language, models, realtime, compatBaseUrl, cleanup, at };
}

export function sameVoiceChoices(a: SyncedVoiceInput, b: SyncedVoiceInput): boolean {
  return JSON.stringify({ ...a, at: 0 }) === JSON.stringify({ ...b, at: 0 });
}

export function setVoicePrefs(change: Partial<VoicePrefs> | ((current: VoicePrefs) => Partial<VoicePrefs>)): VoicePrefs {
  const current = voicePrefs();
  const next = parseVoicePrefs({ ...current, ...(typeof change === "function" ? change(current) : change), at: current.at });
  if (!sameVoiceChoices(syncedVoicePrefs(current), syncedVoicePrefs(next))) next.at = Date.now();
  changes += 1;
  return keep(next);
}

/** Wears another device's newer choices; this device's own (whisper.cpp, the first-run sheet) stay. It is no change made
 * here, so the device's kept copy, read later, still lands and gets them on top again. */
export function adoptSyncedVoicePrefs(synced: SyncedVoiceInput): VoicePrefs {
  return keep(parseVoicePrefs({ ...voicePrefs(), ...synced }));
}

function keep(next: VoicePrefs): VoicePrefs {
  memory = JSON.stringify(next);
  try {
    storage()?.setItem(VOICE_PREFS_KEY, memory);
  } catch {
  }
  keepDurably(memory);
  cached = null;
  for (const listener of listeners) listener();
  return next;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === VOICE_PREFS_KEY) listener();
  };
  globalThis.addEventListener?.("storage", onStorage);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener?.("storage", onStorage);
  };
}

export function useVoicePrefs(): VoicePrefs {
  return useSyncExternalStore(subscribe, voicePrefs, () => DEFAULT_VOICE_PREFS);
}
