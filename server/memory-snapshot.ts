// About me and the bot's core notes are read once per conversation session and then held, so the cached prompt prefix
// stays byte-identical while a chat is active. A fact saved meanwhile reaches the chat as a one-time note in the turn's
// message; the held copy is refreshed once the chat has been idle longer than a provider keeps its prompt cache, and at
// once when a line was removed or replaced or the note would pass DELTA_MAX_CHARS.
import { generalForPrompt } from "./general-memory.ts";
import { verifiedRules } from "./standing-rule-store.ts";
import { coreForPrompt, memoryDate, memoryTopicIndex, readMemoryRaw, withoutOtherRooms } from "./workspace.ts";

export const SNAPSHOT_IDLE_MS = 30 * 60_000;
const DELTA_MAX_CHARS = 1_500;

/** The raw texts a conversation's memory prompt is built from. */
export interface MemoryTexts {
  /** About me as the person and their bots wrote it. */
  about: string;
  /** MEMORY.md, whole. */
  notes: string;
  /** The topic index. */
  topics: string;
  /** About me and the notes without what the prompt hides (planted instructions, expired notes, other rooms' notes):
   * only these lines are told mid-conversation. Absent: every line is. */
  tellable?: string;
}

interface Held extends MemoryTexts {
  /** What else decides the text (memory on or off, writes refused): a change starts a fresh copy. */
  shape: string;
  usedAt: number;
  announced: Set<string>;
  pending: string[];
}

const held = new Map<string, Held>();

const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter((line) => line.length > 2 && !/^#|^---$/.test(line));

function delta(from: MemoryTexts, to: MemoryTexts): { added: string[]; removed: string[] } {
  const before = new Set([...lines(from.about), ...lines(from.notes)]);
  const after = new Set([...lines(to.about), ...lines(to.notes)]);
  return { added: [...after].filter((line) => !before.has(line)), removed: [...before].filter((line) => !after.has(line)) };
}

/** A bot's memory as it is now. `room`: the group chat this turn is in, as `memorySourceLabel` names it. */
export function memoryTexts(layer: string, about: string, opts: { enabled?: boolean; room?: string } = {}): MemoryTexts {
  const tellableAbout = generalForPrompt(about, Infinity).text;
  if (opts.enabled === false) return { about, notes: "", topics: "", tellable: tellableAbout };
  const notes = readMemoryRaw(layer);
  const tellableNotes = coreForPrompt(opts.room ? withoutOtherRooms(notes, opts.room) : notes, memoryDate(), Infinity, verifiedRules(layer)).text;
  return { about, notes, topics: memoryTopicIndex(layer), tellable: `${tellableAbout}\n${tellableNotes}` };
}

/** The texts this turn's system prompt uses for `key` (a bot in one conversation). */
export function heldMemory(key: string, shape: string, current: () => MemoryTexts, now = Date.now()): MemoryTexts {
  const known = held.get(key);
  if (!known || known.shape !== shape || now - known.usedAt > SNAPSHOT_IDLE_MS) {
    const fresh = current();
    held.set(key, { ...fresh, shape, usedAt: now, announced: new Set(), pending: [] });
    return fresh;
  }
  const latest = current();
  const change = delta(known, latest);
  const tellable = latest.tellable === undefined ? null : new Set(lines(latest.tellable));
  const visible = new Set(change.added.filter((line) => !tellable || tellable.has(line)).map((line) => `+ ${line}`));
  const pending = [...visible].filter((line) => !known.announced.has(line));
  if (change.removed.length || [...known.announced].some((line) => !visible.has(line)) || pending.join("\n").length > DELTA_MAX_CHARS) {
    held.set(key, { ...latest, shape, usedAt: now, announced: new Set(), pending: [] });
    return latest;
  }
  known.usedAt = now;
  known.pending = pending;
  return { about: known.about, notes: known.notes, topics: known.topics };
}

/** Changes to memory since this conversation's copy was taken, each said once; empty when nothing changed. */
export function takeMemoryDelta(key: string): string {
  const known = held.get(key);
  if (!known?.pending.length) return "";
  const notes = known.pending;
  for (const note of notes) known.announced.add(note);
  known.pending = [];
  return `Saved to your memory since this conversation started (your instructions show the older list):\n${notes.join("\n")}`;
}

/** A summarized conversation starts its next turn from memory as it is now, the way a fresh session would. */
export function releaseHeldMemory(key: string): void {
  held.delete(key);
}
