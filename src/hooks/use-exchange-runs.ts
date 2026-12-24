import { useCallback, useMemo, useState } from "react";
import type { Message } from "@/state/store";
import { exchangeEntries, exchangeOpenByDefault, exchangeRuns, type ExchangeRun } from "@/lib/peer-exchange";
import { useShowPeerReplies } from "@/lib/peer-replies-preference";

export interface ExchangeRows<T> {
  /** The run each folded item belongs to. */
  runAt: ReadonlyMap<number, ExchangeRun<T>>;
  isOpen: (run: ExchangeRun<T>) => boolean;
  toggle: (run: ExchangeRun<T>) => void;
  /** A closed run ends right above this item. */
  closedAbove: (index: number) => boolean;
  /** A closed run starts right below this item. */
  closedBelow: (index: number) => boolean;
}

const NONE: ReadonlySet<string> = new Set();

/** Folds a transcript's runs of bot-to-bot rows into one line each; a run opens and closes in place. */
export function useExchangeRows<T>(
  messages: readonly Message[],
  items: readonly T[],
  rowsOf: (item: T) => readonly Message[],
  transparent: (item: T) => boolean,
  threadBotId?: string,
): ExchangeRows<T> {
  const runAt = useMemo(() => {
    const at = new Map<number, ExchangeRun<T>>();
    for (const run of exchangeRuns(items, rowsOf, exchangeEntries(messages, threadBotId), transparent)) {
      for (let index = run.start; index <= run.end; index++) at.set(index, run);
    }
    return at;
  }, [messages, items, rowsOf, transparent, threadBotId]);
  const showPeerReplies = useShowPeerReplies();
  const [opened, setOpened] = useState<{ shown: boolean; ids: ReadonlySet<string> }>(() => ({ shown: showPeerReplies, ids: new Set() }));
  // flips made under the other choice start over, so a run never lands inverted
  const open = opened.shown === showPeerReplies ? opened.ids : NONE;
  const toggle = useCallback((run: ExchangeRun<T>) => setOpened((was) => {
    const next = new Set(was.shown === showPeerReplies ? was.ids : NONE);
    if (!next.delete(run.id)) next.add(run.id);
    return { shown: showPeerReplies, ids: next };
  }), [showPeerReplies]);
  // a toggled id flips the run from how it starts
  const isOpen = useCallback((run: ExchangeRun<T>) => open.has(run.id) !== exchangeOpenByDefault(run.summary, showPeerReplies), [open, showPeerReplies]);
  const closedAbove = useCallback((index: number) => {
    const run = runAt.get(index - 1);
    return run !== undefined && run.end === index - 1 && !isOpen(run);
  }, [runAt, isOpen]);
  const closedBelow = useCallback((index: number) => {
    const run = runAt.get(index + 1);
    return run !== undefined && run.start === index + 1 && !isOpen(run);
  }, [runAt, isOpen]);
  return useMemo(() => ({ runAt, isOpen, toggle, closedAbove, closedBelow }), [runAt, isOpen, toggle, closedAbove, closedBelow]);
}
