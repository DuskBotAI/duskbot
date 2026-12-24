// The stale/archive clock for agent-written skills comes from Hermes Agent's curator (MIT, Copyright (c) 2025 Nous Research);
// the code here is dusk bot's own.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { writeFileAtomic } from "./atomic.ts";
import { DATA_DIR } from "./config.ts";
import { LEARN_SOURCE_PREFIX } from "./skill-learn.ts";

const DAY_MS = 24 * 60 * 60_000;
export const STALE_AFTER_MS = 14 * DAY_MS;
/** A skill a bot made and never once read since. */
export const NEVER_USED_ARCHIVE_MS = 21 * DAY_MS;
/** A skill read only now and then (fewer than RARELY_USED_UNDER times), idle this long since its last use. */
export const RARELY_USED_ARCHIVE_MS = 45 * DAY_MS;
export const RARELY_USED_UNDER = 5;
/** Any bot-made skill idle this long, however often it was read before. */
export const IDLE_ARCHIVE_MS = 90 * DAY_MS;

interface Clock {
  /** When the curator first saw the skill, or a bot last wrote it. */
  seenAt: number;
  usedAt?: number;
  /** Turns that read the skill. */
  uses?: number;
  /** Set when the curator switched the skill off; switching it back on restores it. */
  archivedAt?: number;
  /** The person asked for this skill or brought it back: never archived. */
  pinned?: true;
}

export interface CuratedSkill {
  name: string;
  enabled: boolean;
  source: string;
}

export interface CuratePlan {
  archive: string[];
  restored: string[];
}

export interface SkillUsage {
  uses: number;
  usedAt?: number;
  archivedAt?: number;
  pinned?: true;
}

/** What a skill listing says about its use. */
export interface ListedUsage {
  /** Turns that read the skill, and the last one. */
  uses?: number;
  lastUsedAt?: number;
  /** Switched off by the curator for going unused or for restating an automation; switching it on restores it. */
  archived?: true;
  /** Never archived: the person asked for it or brought it back. */
  pinned?: true;
}

export function withUsage<T extends { enabled: boolean }>(listing: T, used: SkillUsage | undefined): T & ListedUsage {
  if (!used) return listing;
  return {
    ...listing,
    ...(used.uses ? { uses: used.uses } : {}),
    ...(used.usedAt ? { lastUsedAt: used.usedAt } : {}),
    ...(used.archivedAt && !listing.enabled ? { archived: true as const } : {}),
    ...(used.pinned ? { pinned: true as const } : {}),
  };
}

export interface SkillCurator {
  written(botId: string, name: string, options?: { pinned?: boolean }): void;
  used(botId: string, names: readonly string[]): void;
  /** Bot-made skills idle long enough to sit at the end of the index. */
  stale(botId: string): Set<string>;
  usage(botId: string): Map<string, SkillUsage>;
  /** Marks a skill archived now, unless it is pinned or already archived; the caller switches it off. */
  archive(botId: string, name: string): boolean;
  /** The person switched an archived skill back on: it comes back pinned. */
  restore(botId: string, name: string): void;
  /** Moves the clocks forward and says which skills to switch off; the caller switches them off. */
  curate(botId: string, skills: readonly CuratedSkill[]): CuratePlan;
  dropBot(botId: string): void;
}

/** Only skills a bot wrote itself age out: never what the person wrote, imported or pinned. */
export const botMade = (skill: CuratedSkill) => skill.source.startsWith(LEARN_SOURCE_PREFIX);

const usesOf = (clock: Clock) => clock.uses ?? (clock.usedAt ? 1 : 0);

export function archiveDue(clock: Clock, now: number): boolean {
  if (clock.pinned || clock.archivedAt) return false;
  const idle = now - Math.max(clock.seenAt, clock.usedAt ?? 0);
  const uses = usesOf(clock);
  return (uses === 0 && idle >= NEVER_USED_ARCHIVE_MS) || (uses < RARELY_USED_UNDER && idle >= RARELY_USED_ARCHIVE_MS) || idle >= IDLE_ARCHIVE_MS;
}

export function createSkillCurator(options: { statePath: string; now?: () => number }): SkillCurator {
  const now = () => options.now?.() ?? Date.now();
  let bots: Record<string, Record<string, Clock>> | null = null;

  const state = () => {
    if (bots) return bots;
    try {
      const parsed = JSON.parse(readFileSync(options.statePath, "utf8")) as { bots?: unknown };
      bots = parsed.bots && typeof parsed.bots === "object" ? (parsed.bots as Record<string, Record<string, Clock>>) : {};
    } catch {
      bots = {};
    }
    return bots;
  };
  const save = () => {
    try {
      mkdirSync(dirname(options.statePath), { recursive: true, mode: 0o700 });
      writeFileAtomic(options.statePath, `${JSON.stringify({ version: 2, bots: state() })}\n`, { mode: 0o600 });
    } catch (error) {
      console.warn(`skill curator: could not save its clocks: ${(error as Error).message}`);
    }
  };
  const clocks = (botId: string) => (state()[botId] ??= {});
  const idleSince = (clock: Clock) => Math.max(clock.seenAt, clock.usedAt ?? 0);
  const fresh = (before: Clock | undefined, pinned: boolean): Clock => ({
    seenAt: now(),
    ...(before?.usedAt ? { usedAt: before.usedAt } : {}),
    ...(before && usesOf(before) ? { uses: usesOf(before) } : {}),
    ...(pinned || before?.pinned ? { pinned: true as const } : {}),
  });

  return {
    written(botId, name, written) {
      const own = clocks(botId);
      own[name] = fresh(own[name], written?.pinned === true);
      save();
    },
    used(botId, names) {
      if (!names.length) return;
      const own = clocks(botId);
      let changed = false;
      for (const name of names) {
        const clock = (own[name] ??= { seenAt: now() });
        if (clock.archivedAt) continue;
        clock.uses = usesOf(clock) + 1;
        clock.usedAt = now();
        changed = true;
      }
      if (changed) save();
    },
    stale(botId) {
      const own = state()[botId] ?? {};
      return new Set(Object.entries(own)
        .filter(([, clock]) => !clock.archivedAt && !clock.pinned && now() - idleSince(clock) >= STALE_AFTER_MS)
        .map(([name]) => name));
    },
    usage(botId) {
      return new Map(Object.entries(state()[botId] ?? {}).map(([name, clock]) => [name, {
        uses: usesOf(clock),
        ...(clock.usedAt ? { usedAt: clock.usedAt } : {}),
        ...(clock.archivedAt ? { archivedAt: clock.archivedAt } : {}),
        ...(clock.pinned ? { pinned: true as const } : {}),
      }]));
    },
    archive(botId, name) {
      const own = clocks(botId);
      const clock = (own[name] ??= { seenAt: now() });
      if (clock.pinned || clock.archivedAt) return false;
      clock.archivedAt = now();
      save();
      return true;
    },
    restore(botId, name) {
      const own = state()[botId];
      if (!own?.[name]?.archivedAt) return;
      own[name] = fresh(own[name], true);
      save();
    },
    curate(botId, skills) {
      const own = clocks(botId);
      const plan: CuratePlan = { archive: [], restored: [] };
      const present = new Map(skills.map((skill) => [skill.name, skill]));
      let changed = false;
      for (const name of Object.keys(own)) {
        if (present.has(name)) continue;
        delete own[name];
        changed = true;
      }
      for (const skill of present.values()) {
        const clock = own[skill.name];
        if (!clock) {
          own[skill.name] = { seenAt: now() };
          changed = true;
          continue;
        }
        if (clock.archivedAt) {
          if (!skill.enabled) continue;
          own[skill.name] = fresh(clock, false);
          plan.restored.push(skill.name);
          changed = true;
          continue;
        }
        if (skill.enabled && botMade(skill) && archiveDue(clock, now())) {
          clock.archivedAt = now();
          plan.archive.push(skill.name);
          changed = true;
        }
      }
      if (!Object.keys(own).length) delete state()[botId];
      if (changed) save();
      return plan;
    },
    dropBot(botId) {
      if (!state()[botId]) return;
      delete state()[botId];
      save();
    },
  };
}

export const skillCurator = createSkillCurator({ statePath: join(DATA_DIR, "skill-curator.json") });

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Skills a turn read: a tool call that opened `<name>/SKILL.md`, read_skill, or a `/name` the person typed. */
export function skillsReadInTurn(
  messages: ReadonlyArray<{ role?: string; kind?: string; turnId?: string; text?: string; tool?: { name?: string; input?: string; summary?: string } }>,
  turnId: string,
  names: readonly string[],
): string[] {
  if (!names.length) return [];
  const tools = messages.filter((message) => message.kind === "activity" && message.turnId === turnId && message.tool)
    .map((message) => `${message.tool!.input ?? ""}\n${message.tool!.summary ?? ""}`).join("\n");
  const firstReply = messages.findIndex((message) => message.turnId === turnId && message.role !== "user");
  const asked = (firstReply >= 0 ? messages.slice(0, firstReply) : messages)
    .findLast((message) => message.role === "user" && message.kind === "text")?.text ?? "";
  const loaded = messages.filter((message) => message.kind === "activity" && message.turnId === turnId && message.tool?.name?.endsWith("read_skill"))
    .map((message) => message.tool!.input ?? "").join("\n");
  return names.filter((name) => tools.includes(`${name}/SKILL.md`) || loaded.includes(JSON.stringify(name)) || new RegExp(`(^|\\s)/${escape(name)}(?![\\w-])`).test(asked));
}
