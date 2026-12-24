import type { ModelSelection } from "../shared/wire.ts";

export type Backup = Pick<ModelSelection, "instanceId" | "model">;

/** As many backups as one bot, conversation or routine keeps. */
export const MAX_BACKUPS = 5;

const LIST_ERROR = "fallback must be a list of up to five { instanceId, model } entries";

/** One AI as asked for: an engine id and a model, trimmed; null when it is not one. */
export function cleanPick(value: unknown): Backup | null {
  const row = value && typeof value === "object" ? (value as { instanceId?: unknown; model?: unknown }) : null;
  if (!row || typeof row.instanceId !== "string" || !/^[\w.-]+$/.test(row.instanceId) || typeof row.model !== "string"
    || !row.model.trim() || row.model.length > 500) return null;
  return { instanceId: row.instanceId, model: row.model.trim() };
}

/** A backup list as asked for, in order and without repeats; `available` refuses an engine that is not here. */
export function parseBackups(value: unknown, available: (instanceId: string) => boolean = () => true):
  { ok: true; backups: Backup[] } | { ok: false; error: string } {
  if (!Array.isArray(value) || value.length > MAX_BACKUPS) return { ok: false, error: LIST_ERROR };
  const backups: Backup[] = [];
  for (const entry of value) {
    const pick = cleanPick(entry);
    if (!pick) return { ok: false, error: LIST_ERROR };
    if (!available(pick.instanceId)) return { ok: false, error: `fallback engine "${pick.instanceId}" is not available` };
    if (!backups.some((seen) => seen.instanceId === pick.instanceId && seen.model === pick.model)) backups.push(pick);
  }
  return { ok: true, backups };
}

/** What a conversation or a routine set for itself; absent fields follow whoever it belongs to. */
export interface OwnModels {
  /** Its own AI; absent: its bot's, or the conversation's own when a routine run continues one. */
  modelSelection?: Backup;
  /** Its own backups, in order; absent: its bot's, empty: No backup. */
  fallback?: Backup[];
}

/** OwnModels as a request changes it: null goes back to following. */
export interface OwnModelsInput {
  modelSelection?: Backup | null;
  fallback?: Backup[] | null;
}

/** A routine update's own AI and backups: what the patch names, else what the routine had. */
export function ownModelsPatch(patch: OwnModelsInput, kept: OwnModels): OwnModelsInput {
  return {
    modelSelection: Object.hasOwn(patch, "modelSelection") ? patch.modelSelection : kept.modelSelection,
    fallback: Object.hasOwn(patch, "fallback") ? patch.fallback : kept.fallback,
  };
}

/** Clears from `saved` what the cleaned update no longer has. */
export function dropOwnModels(saved: OwnModels, clean: OwnModels): void {
  if (!clean.modelSelection) delete saved.modelSelection;
  if (!clean.fallback) delete saved.fallback;
}

type ModelHolder = { modelSelection: ModelSelection; fallback?: Backup[] };

/** A bot's conversation as its turns see it, a routine run working in a conversation, and the routine it runs. */
export interface TurnModelsDeps<T extends ModelHolder> {
  thread(botId: string, threadId: string): T | null;
  bot(botId: string): T | null | undefined;
  routineRun(threadId: string): { botId: string; routineId: string } | null;
  routine(id: string): OwnModels | undefined;
  here(instanceId: string): boolean;
}

export function createTurnModels<T extends ModelHolder>(deps: TurnModelsDeps<T>) {
  /** The bot as a turn in this conversation runs it: the conversation's own AI and backups, and while a routine run works
   * here, the routine's. routineModel false keeps the conversation's AI, once a backup carries the run on. */
  const turnBot = (botId: string, threadId: string, routineModel = true): T | null => {
    const thread = deps.thread(botId, threadId);
    const run = thread ? deps.routineRun(threadId) : null;
    const own = run?.botId === botId ? ownModelsOf(deps.routine(run.routineId)) : null;
    if (!thread || !own) return thread;
    return withOwnModels(thread, routineModel ? own : { fallback: own.fallback }, deps.here);
  };
  /** Whose backups a turn of this bot uses: its conversation's when one is named and still here, else the bot's. */
  const backupsHolder = (botId: string, threadId?: string): T | null => (threadId ? turnBot(botId, threadId) : null) ?? deps.bot(botId) ?? null;
  return { turnBot, backupsHolder };
}

/** The conversations whose own backups name a retired engine, each with the list it keeps (none: follow the bot). */
export function backupsWithout(tasks: ReadonlyArray<{ threadId: string; fallback?: Backup[] }>, retired: (backup: Backup) => boolean): Array<[string, Backup[] | undefined]> {
  return tasks.flatMap((task): Array<[string, Backup[] | undefined]> => {
    const had = task.fallback ?? [];
    const kept = had.filter((candidate) => !retired(candidate));
    return kept.length < had.length ? [[task.threadId, kept.length ? kept : undefined]] : [];
  });
}

/** The AI and backups `routine` chose for its runs, or null when it chose neither. */
export function ownModelsOf(routine: OwnModels | undefined): OwnModels | null {
  if (!routine || (!routine.modelSelection && !routine.fallback)) return null;
  return structuredClone({ modelSelection: routine.modelSelection, fallback: routine.fallback });
}

/** `bot` as one conversation or routine run sees it: its own model while that engine is here (`available`), and its own
 * backups, an empty list included. */
export function withOwnModels<T extends { modelSelection: ModelSelection; fallback?: Backup[] }>(
  bot: T, own: OwnModels | null | undefined, available: (instanceId: string) => boolean,
): T {
  if (!own) return bot;
  const model = own.modelSelection && available(own.modelSelection.instanceId)
    && !(own.modelSelection.instanceId === bot.modelSelection.instanceId && own.modelSelection.model === bot.modelSelection.model)
    ? own.modelSelection : undefined;
  return {
    ...bot,
    ...(model ? { modelSelection: { instanceId: model.instanceId, model: model.model } } : {}),
    ...(own.fallback !== undefined ? { fallback: own.fallback.map((entry) => ({ ...entry })) } : {}),
  };
}
