import { useCallback, useSyncExternalStore } from "react";

import type { BotWaitView } from "../../shared/waits";
import { listenLiveFrames } from "./live-events";
import type { RoutineRun } from "./routines";
import { api, ApiError } from "@/state/store";

/** Something a bot set to happen later on its own, beside its routines: a wait it set (wait_until), or one more run of a
 * routine it asked for (trigger action=again). */
export type FollowUp =
  | { kind: "wait"; id: string; name: string; at?: number; until: number }
  | { kind: "again"; id: string; name: string; at: number };

let waits: readonly BotWaitView[] = [];
let loading: Promise<void> | null = null;
let again = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function load(): Promise<void> {
  if (loading) { again = true; return loading; }
  loading = api<{ waits?: unknown }>("/api/waits")
    .then(({ waits: listed }) => { waits = Array.isArray(listed) ? listed as BotWaitView[] : []; })
    .catch(() => {})
    .finally(() => {
      loading = null;
      notify();
      if (again) { again = false; void load(); }
    });
  return loading;
}

let unlisten: (() => void) | null = null;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (listeners.size === 1) {
    unlisten = listenLiveFrames({ onFrame: (frame) => { if ((frame as { kind: string }).kind === "waits") void load(); }, onMissedFrames: () => void load() });
    void load();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { unlisten?.(); unlisten = null; }
  };
};
const current = () => waits;

/** A bot's follow-ups still to come, soonest first. */
export function followUpsFor(botId: string, open: readonly BotWaitView[], runs: readonly RoutineRun[]): FollowUp[] {
  const items: FollowUp[] = [
    ...open.filter((wait) => wait.botId === botId)
      .map((wait): FollowUp => ({ kind: "wait", id: wait.id, name: wait.label, ...(wait.at !== undefined ? { at: wait.at } : {}), until: wait.until })),
    ...runs.filter((run) => run.botId === botId && run.status === "queued" && run.againOf)
      .map((run): FollowUp => ({ kind: "again", id: run.id, name: run.routineName, at: run.scheduledFor })),
  ];
  const when = (item: FollowUp) => item.at ?? (item.kind === "wait" ? item.until : 0);
  return items.sort((a, b) => when(a) - when(b));
}

export function useBotFollowUps(botId: string, runs: readonly RoutineRun[]): { followUps: FollowUp[]; cancel: (item: FollowUp) => Promise<void> } {
  const open = useSyncExternalStore(subscribe, current, current);
  const cancel = useCallback(async (item: FollowUp) => {
    try {
      await api(item.kind === "wait" ? `/api/waits/${item.id}/cancel` : `/api/routine-runs/${item.id}/cancel`, { method: "POST" });
    } catch (cause) {
      if (item.kind === "wait" && cause instanceof ApiError && cause.status === 404) {
        waits = waits.filter((wait) => wait.id !== item.id);
        notify();
        await load();
        return;
      }
      throw cause;
    }
    if (item.kind === "wait") await load();
  }, []);
  return { followUps: followUpsFor(botId, open, runs), cancel };
}
