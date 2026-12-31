// What the person did to a card (a slider moved, a step ticked) stays with that message on this device, so a card that
// scrolls away, re-renders or is opened tomorrow is as they left it.
import { codeHash } from "../CodeBlock";

export interface CardMemory { moved: Record<string, number>; ticked: Record<string, boolean> }

const KEY = "dusk.cards";
const MAX = 200;
const EMPTY: CardMemory = { moved: {}, ticked: {} };
const held = new Map<string, CardMemory>();
const met = new Set<string>();
let loaded = false;
let saving: ReturnType<typeof setTimeout> | undefined;

function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    for (const [key, one] of Object.entries(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Partial<CardMemory>>)) held.set(key, { moved: one.moved ?? {}, ticked: one.ticked ?? {} });
  } catch {
    // no storage, or not ours: the cards start as written
  }
}

export const cardKey = (messageId: string | undefined, source: string): string => `${messageId ?? ""}:${codeHash(source)}`;

export function recallCard(key: string): CardMemory {
  load();
  return held.get(key) ?? EMPTY;
}

export function rememberCard(key: string, memory: CardMemory): void {
  load();
  held.delete(key);
  held.set(key, memory);
  if (held.size > MAX) held.delete(held.keys().next().value!);
  clearTimeout(saving);
  saving = setTimeout(() => {
    try {
      // a card outside a message is kept only while the app is open
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...held].filter(([name]) => !name.startsWith(":")))));
    } catch {
      // full or blocked storage: the open app still remembers
    }
  }, 400);
}

/** True the first time a card is drawn since the app opened, so only a new one makes an entrance. */
export function firstMeeting(key: string): boolean {
  if (met.has(key)) return false;
  met.add(key);
  if (met.size > 2_000) met.delete(met.values().next().value!);
  return true;
}
