import { useEffect, useSyncExternalStore } from "react";
import { engineReady } from "@/components/EngineLibrary";
import type { InstanceInfo } from "@/state/store";

// The AIs this device has seen connected, by instance id: one that signs out or stops answering later keeps its place
// in the lists and says it is disconnected, instead of reading like an AI that was never set up.
export const AI_CONNECTED_BEFORE_KEY = "duskbot.aiConnectedBefore.v1";
const CHANGED = "dusk-ai-connected-before";
const NONE: ReadonlySet<string> = new Set();

export function parseConnectedBefore(raw: string | null | undefined): ReadonlySet<string> {
  if (!raw) return NONE;
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? new Set(list.filter((item): item is string => typeof item === "string")) : NONE;
  } catch { return NONE; }
}

let cache: { raw: string | null; set: ReadonlySet<string> } = { raw: null, set: NONE };

function snapshot(): ReadonlySet<string> {
  let raw: string | null = null;
  try { raw = localStorage.getItem(AI_CONNECTED_BEFORE_KEY); } catch { /* storage blocked */ }
  if (raw !== cache.raw) cache = { raw, set: parseConnectedBefore(raw) };
  return cache.set;
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === AI_CONNECTED_BEFORE_KEY || event.key === null) onChange(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Adds the AIs ready now to the ones seen connected; nothing is written when none is new. */
export function noteConnectedAis(instances: readonly InstanceInfo[]): void {
  const known = snapshot();
  const fresh = instances.filter((instance) => engineReady(instance) && !instance.snapshot.freeFallback && !known.has(instance.instanceId));
  if (fresh.length === 0) return;
  try { localStorage.setItem(AI_CONNECTED_BEFORE_KEY, JSON.stringify([...known, ...fresh.map((instance) => instance.instanceId)].sort())); } catch { return; }
  window.dispatchEvent(new Event(CHANGED));
}

/** An AI seen connected here that isn't now: signed out, or its app stopped answering. */
export function disconnectedAi(instance: InstanceInfo, before: ReadonlySet<string>): boolean {
  return before.has(instance.instanceId) && !engineReady(instance) && !instance.policy && !instance.unknownDriver;
}

export function useConnectedBefore(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, snapshot, () => NONE);
}

/** Keeps the record of AIs seen connected current with the store's list. */
export function useNoteConnectedAis(instances: readonly InstanceInfo[]): void {
  useEffect(() => { noteConnectedAis(instances); }, [instances]);
}
