import type { Bot } from "./types";

export const PORTRAITS = 9;

export type BotMotion = "still" | "idle" | "thinking" | "working" | "talking" | "waiting" | "done";

export const AURAS = ["#a9bddf", "#60b9ff", "#b48eff", "#fbbf6c", "#f886a8", "#4ce0d2"];

/**
 * Bots keep creation order. Probing within each sheet of nine keeps every existing
 * portrait in place when a bot is renamed or another one is added.
 */
export function assignAvatars(bots: Bot[]): Map<string, number> {
  const out = new Map<string, number>();
  for (let sheet = 0; sheet * PORTRAITS < bots.length; sheet++) {
    const used = Array.from({ length: PORTRAITS }, () => false);
    for (const bot of bots.slice(sheet * PORTRAITS, (sheet + 1) * PORTRAITS)) {
      let slot = fnv1a(bot.id) % PORTRAITS;
      while (used[slot]) slot = (slot + 1) % PORTRAITS;
      used[slot] = true;
      out.set(bot.id, sheet * PORTRAITS + slot);
    }
  }
  return out;
}

function fnv1a(text: string): number {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function auraFor(index: number): string {
  return AURAS[index % AURAS.length];
}
