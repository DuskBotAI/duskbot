import { useEffect, useState } from "react";

import { fetchMemoryDoc, fetchMemoryNotes, MEMORY_INDEX, type MemoryCapacity, type MemoryDoc } from "@/lib/memory";
import { useStore, type Bot } from "@/state/store";
import { isArchiveTopic } from "../../../shared/memory-topics";

export interface MemoryNotesState {
  /** MEMORY.md first, then the topic files (never the archive). Null until read. */
  docs: MemoryDoc[] | null;
  /** MEMORY.md size against its load cap, from the overview. Null until read. */
  capacity: MemoryCapacity | null;
  error: boolean;
  /** On a Team Cloud the notes are the signed-in person's own layer. */
  mine: boolean;
  setDoc: (doc: MemoryDoc) => void;
  setCapacity: (capacity: MemoryCapacity) => void;
  reload: () => Promise<void>;
}

async function readDocs(botId: string, mine: boolean): Promise<{ docs: MemoryDoc[]; capacity: MemoryCapacity }> {
  const overview = await fetchMemoryNotes(botId, mine);
  if (overview.notes) return { docs: overview.notes, capacity: overview.index };
  const topics = (overview.topics ?? []).filter((topic) => !isArchiveTopic(topic.path.slice("memory/".length)));
  const docs = await Promise.all([MEMORY_INDEX, ...topics.map((topic) => topic.path)].map((path) => fetchMemoryDoc(botId, path, mine)));
  return { docs, capacity: overview.index };
}

/** The notes the bot panel shows for a bot whose memory is on. They are read again as a turn starts and ends, so a note
 * the bot just saved shows. */
export function useMemoryDoc(bot: Pick<Bot, "id" | "memoryEnabled" | "busy">): MemoryNotesState {
  const mine = Boolean(useStore().state.config?.team);
  const [state, setState] = useState<{ botId: string; docs: MemoryDoc[] | null; capacity: MemoryCapacity | null; error: boolean }>({
    botId: bot.id, docs: null, capacity: null, error: false,
  });
  const memoryOn = bot.memoryEnabled !== false;

  const read = async (botId: string, cancelled?: () => boolean) => {
    try {
      const { docs, capacity } = await readDocs(botId, mine);
      if (!cancelled?.()) setState({ botId, docs, capacity, error: false });
    } catch {
      if (!cancelled?.()) setState((current) => ({
        botId,
        docs: current.botId === botId ? current.docs : null,
        capacity: current.botId === botId ? current.capacity : null,
        error: true,
      }));
    }
  };

  const busy = Boolean(bot.busy);
  useEffect(() => {
    if (!memoryOn) return;
    let cancelled = false;
    void read(bot.id, () => cancelled);
    return () => { cancelled = true; };
  }, [bot.id, memoryOn, busy, mine]);

  const own = state.botId === bot.id;
  return {
    docs: own ? state.docs : null,
    capacity: own ? state.capacity : null,
    error: own && state.error,
    mine,
    setDoc: (doc) => setState((current) => ({
      botId: bot.id,
      docs: (current.botId === bot.id ? current.docs ?? [] : []).map((existing) => existing.path === doc.path ? doc : existing),
      capacity: current.botId === bot.id ? current.capacity : null,
      error: false,
    })),
    setCapacity: (capacity) => setState((current) => ({
      botId: bot.id,
      docs: current.botId === bot.id ? current.docs : null,
      capacity,
      error: false,
    })),
    reload: () => read(bot.id),
  };
}
