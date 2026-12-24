import { useSyncExternalStore } from "react";
import { mergeSectionOrder } from "./sidebar-layout";

// The order a person put their AIs in, favourite first: a JSON list of instance ids, kept as one text preference
// so it follows the person to their other places.
export const AI_ORDER_KEY = "duskbot.aiOrder.v1";
const CHANGED = "dusk-ai-order";
const NONE: readonly string[] = Object.freeze([]);

export function parseAiOrder(raw: string | null | undefined): readonly string[] {
  if (!raw) return NONE;
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? [...new Set(list.filter((item): item is string => typeof item === "string"))] : NONE;
  } catch { return NONE; }
}

/** The AIs in the person's order; the ones they never placed keep their own order, after the placed ones. */
export function inAiOrder<T extends { instanceId: string }>(instances: readonly T[], order: readonly string[]): T[] {
  if (order.length === 0) return [...instances];
  const rank = new Map(order.map((id, index) => [id, index]));
  return instances
    .map((instance, index) => ({ instance, index, rank: rank.get(instance.instanceId) }))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.index - b.index)
    .map(({ instance }) => instance);
}

/** One AI a step up or down the shown list; the list as it was at either end. */
export function stepAi(ids: readonly string[], id: string, direction: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return [...ids];
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** One AI dropped before or after another of the shown list. */
export function dropAi(ids: readonly string[], id: string, target: string, place: "before" | "after"): string[] {
  if (id === target || !ids.includes(id) || !ids.includes(target)) return [...ids];
  const next = ids.filter((one) => one !== id);
  next.splice(next.indexOf(target) + (place === "after" ? 1 : 0), 0, id);
  return next;
}

/** The saved order once the shown AIs are in their new order: AIs not shown now (signed out, on another computer)
 * keep their place beside the ones they were saved next to. */
export function savedAiOrder(saved: readonly string[], shown: readonly string[]): string[] {
  return mergeSectionOrder([...saved], [...shown]);
}

let cache: { raw: string | null; list: readonly string[] } = { raw: null, list: NONE };

function snapshot(): readonly string[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(AI_ORDER_KEY); } catch { /* storage blocked */ }
  if (raw !== cache.raw) cache = { raw, list: parseAiOrder(raw) };
  return cache.list;
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === AI_ORDER_KEY || event.key === null) onChange(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function setAiOrder(next: readonly string[]): void {
  try { localStorage.setItem(AI_ORDER_KEY, JSON.stringify(next)); } catch { return; }
  window.dispatchEvent(new Event(CHANGED));
}

export function useAiOrder(): { order: readonly string[]; reorder: (shown: readonly string[]) => void } {
  const order = useSyncExternalStore(subscribe, snapshot, () => NONE);
  return { order, reorder: (shown) => setAiOrder(savedAiOrder(snapshot(), shown)) };
}
