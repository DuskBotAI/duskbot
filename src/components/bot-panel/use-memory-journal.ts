import { useEffect, useState } from "react";

import { fetchMemoryJournal, revertMemoryJournal, type MemoryJournalRow, type MemoryOverview } from "@/lib/memory";
import { friendlyError } from "@/lib/plain-error";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";

export interface MemoryJournalState {
  entries: MemoryJournalRow[] | null;
  error: string | null;
  reverting: string | null;
  reload: () => Promise<void>;
  revert: (entryId: string) => Promise<MemoryOverview | null>;
}

/** Recent memory-file changes for the bot panel journal, newest first. Reloads as a turn starts and ends, and whenever
 * `revision` bumps (a note the person just forgot or added). */
export function useMemoryJournal(bot: Pick<Bot, "id" | "memoryEnabled" | "busy">, revision = 0): MemoryJournalState {
  const memoryOn = bot.memoryEnabled !== false;
  const [state, setState] = useState<{ botId: string; entries: MemoryJournalRow[] | null; error: string | null }>({
    botId: bot.id, entries: null, error: null,
  });
  const [reverting, setReverting] = useState<string | null>(null);

  const read = async (botId: string, cancelled?: () => boolean) => {
    try {
      const { entries } = await fetchMemoryJournal(botId);
      if (!cancelled?.()) setState({ botId, entries: Array.isArray(entries) ? entries : [], error: null });
    } catch (cause) {
      if (!cancelled?.()) setState((current) => ({
        botId,
        entries: current.botId === botId ? current.entries : null,
        error: friendlyError(cause, t("botPanel.memory.journalError")),
      }));
    }
  };

  const busy = Boolean(bot.busy);
  useEffect(() => {
    if (!memoryOn) return;
    let cancelled = false;
    void read(bot.id, () => cancelled);
    return () => { cancelled = true; };
  }, [bot.id, memoryOn, busy, revision]);

  const own = state.botId === bot.id;
  const revert = async (entryId: string): Promise<MemoryOverview | null> => {
    if (reverting) return null;
    setReverting(entryId);
    try {
      const result = await revertMemoryJournal(bot.id, entryId);
      await read(bot.id);
      return result.overview ?? null;
    } catch (cause) {
      setState((current) => ({ ...current, error: friendlyError(cause, t("botPanel.memory.revertFailed")) }));
      return null;
    } finally {
      setReverting(null);
    }
  };

  return {
    entries: own ? state.entries : null,
    error: own ? state.error : null,
    reverting,
    reload: () => read(bot.id),
    revert,
  };
}
