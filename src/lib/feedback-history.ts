import { useSyncExternalStore } from "react";

export const FEEDBACK_HISTORY_KEY = "dusk-feedback-history";
export const FEEDBACK_HISTORY_MAX = 50;

export interface SentFeedback { id: string; text: string; at: number; images: number }

const listeners = new Set<() => void>();
let cached: { raw: string | null; list: SentFeedback[] } = { raw: null, list: [] };

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

const isSent = (value: unknown): value is SentFeedback => {
  const entry = value as Partial<SentFeedback> | null;
  return typeof entry?.id === "string" && typeof entry.text === "string" && typeof entry.at === "number" && Number.isFinite(entry.at) && typeof entry.images === "number";
};

/** What this device sent through Give feedback, newest first. */
export function readFeedbackHistory(): SentFeedback[] {
  let raw: string | null = null;
  try { raw = storage()?.getItem(FEEDBACK_HISTORY_KEY) ?? null; } catch { raw = null; }
  if (raw === cached.raw) return cached.list;
  let list: SentFeedback[] = [];
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) list = parsed.filter(isSent).sort((a, b) => b.at - a.at);
  } catch {
    list = [];
  }
  cached = { raw, list };
  return list;
}

export function rememberSentFeedback(entry: SentFeedback): void {
  const list = [entry, ...readFeedbackHistory().filter((sent) => sent.id !== entry.id)].slice(0, FEEDBACK_HISTORY_MAX);
  try { storage()?.setItem(FEEDBACK_HISTORY_KEY, JSON.stringify(list)); } catch { cached = { raw: cached.raw, list }; }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === FEEDBACK_HISTORY_KEY || event.key === null) listener(); };
  globalThis.addEventListener?.("storage", onStorage);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener?.("storage", onStorage);
  };
}

const NONE: SentFeedback[] = [];

export function useFeedbackHistory(): SentFeedback[] {
  return useSyncExternalStore(subscribe, readFeedbackHistory, () => NONE);
}
