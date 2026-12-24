import { useEffect, useRef, useState } from "react";

import { fetchMemoryJournal, revertMemoryJournal, type MemoryJournalRow } from "@/lib/memory";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";

const SHOWN_ROWS = 10;
const READ_ROWS = 50;

function changesWithoutTurnLogs(entries: readonly MemoryJournalRow[]): MemoryJournalRow[] {
  return entries.filter((row) => !row.path.startsWith("memory/log/")).slice(0, SHOWN_ROWS);
}

export interface MemoryJournalState {
  entries: MemoryJournalRow[] | null;
  error: string | null;
  reverting: string | null;
  revert: (entryId: string) => Promise<boolean>;
}

/** Recent changes to the bot's memory files, read again as a turn starts and ends and whenever `revision` changes. */
export function useMemoryJournal(bot: Pick<Bot, "id" | "memoryEnabled" | "busy">, { revision = 0, enabled = true } = {}): MemoryJournalState {
  const on = enabled && bot.memoryEnabled !== false;
  const [state, setState] = useState<{ botId: string; entries: MemoryJournalRow[] | null; error: string | null }>({
    botId: bot.id, entries: null, error: null,
  });
  const [reverting, setReverting] = useState<string | null>(null);
  const inFlight = useRef(false);

  const read = async (botId: string, cancelled?: () => boolean) => {
    try {
      const { entries } = await fetchMemoryJournal(botId, READ_ROWS);
      if (!cancelled?.()) setState({ botId, entries: changesWithoutTurnLogs(Array.isArray(entries) ? entries : []), error: null });
    } catch (cause) {
      console.warn("memory journal read failed", cause);
      if (!cancelled?.()) setState((current) => ({ botId, entries: current.botId === botId ? current.entries : null, error: null }));
    }
  };

  const busy = Boolean(bot.busy);
  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    void read(bot.id, () => cancelled);
    return () => { cancelled = true; };
  }, [bot.id, on, busy, revision]);

  const revert = async (entryId: string): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setReverting(entryId);
    const botId = bot.id;
    try {
      await revertMemoryJournal(botId, entryId);
      await read(botId);
      return true;
    } catch (cause) {
      console.warn("memory undo failed", cause);
      setState((current) => current.botId === botId ? { ...current, error: t("botPanel.memory.revertFailed") } : current);
      return false;
    } finally {
      inFlight.current = false;
      setReverting(null);
    }
  };

  const own = on && state.botId === bot.id;
  return { entries: own ? state.entries : null, error: own ? state.error : null, reverting, revert };
}
