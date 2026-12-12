import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import { api } from "./api";
import type { Action, AppState, Bot, Group, Message } from "./store";
import type { TranscriptCache } from "./transcript-cache";
import { friendlyError } from "@/lib/plain-error";
import { servePrefetch } from "./push-prefetch";
import { visibleNotificationThread } from "./thread-navigation";

/** How many of each conversation's newest messages the background reads bring. */
export const BULK_PAGE = 50;
/** How many conversations one background read asks for. */
export const BULK_CHUNK = 20;
const BULK_RETRY_MS = 3_000;
/** After this many failures the person is told, once; the reads keep trying, further apart, so a late server still lands. */
const BULK_REPORT_AFTER = 3;
/** Notification reads at once; a burst past this opens those chats the usual way. */
export const PREFETCH_LIMIT = 4;

/** The wait before the next bulk read: 3 s, doubling, capped so a long outage costs one request every 30 s. */
export function bulkRetryDelay(attempts: number): number {
  return Math.min(30_000, BULK_RETRY_MS * 2 ** Math.max(0, Math.min(attempts - 1, 4)));
}

type Owner = Bot | Group;
const needsPage = (owner: Owner | undefined) => Boolean(owner && (owner.transcriptLoaded === false || owner.transcriptStale));
type Page = { messages: Message[]; hasMore?: boolean; activeLeafId?: string | null };

const shownOrOpening = (state: Pick<AppState, "bots" | "groups" | "activeView" | "selectedId">, threadId: string) =>
  visibleNotificationThread(state) === threadId || state.bots.some((bot) => bot.threadId === threadId || bot.switchingTo === threadId);
const turnRunning = (state: Pick<AppState, "bots">, threadId: string) =>
  state.bots.some((bot) => bot.tasks?.some((task) => task.threadId === threadId && task.busy));

/** The conversations without a current transcript (none yet, or one held from before the last snapshot). */
export function threadsNeedingPages(state: Pick<AppState, "bots" | "groups">): string[] {
  return [...state.bots, ...state.groups].filter(needsPage).map((owner) => owner.threadId).sort();
}

/** `threadIds` with the unread ones first (the chats a person opens next), then the most recently active, by their
 * newest task stamp or message. */
export function recentFirst(state: Pick<AppState, "bots" | "groups">, threadIds: readonly string[]): string[] {
  const at = new Map<string, number>();
  const unread = new Set<string>();
  const note = (threadId: string, stamp = 0) => at.set(threadId, Math.max(at.get(threadId) ?? 0, stamp));
  for (const owner of [...state.bots, ...state.groups]) {
    note(owner.threadId, owner.messages.at(-1)?.at ?? owner.previewMessages?.at(-1)?.at);
    if (owner.unread && !owner.tasks?.some((task) => "unread" in task && task.unread)) unread.add(owner.threadId);
    for (const task of owner.tasks ?? []) {
      note(task.threadId, task.updatedAt);
      if ("unread" in task && task.unread) unread.add(task.threadId);
    }
  }
  return [...threadIds].sort((a, b) => Number(unread.has(b)) - Number(unread.has(a)) || (at.get(b) ?? 0) - (at.get(a) ?? 0) || a.localeCompare(b));
}

/** The main threads a bot's chat opens to while another of its threads is current, that the cache does not hold current. */
export function mainThreadsNeedingPages(bots: readonly Bot[], cache: Pick<TranscriptCache, "current"> | undefined): string[] {
  if (!cache) return [];
  return bots.flatMap((bot) => bot.mainThreadId && bot.mainThreadId !== bot.threadId && bot.tasks?.some((task) => task.threadId === bot.mainThreadId) &&
    !cache.current(bot.mainThreadId) ? [bot.mainThreadId] : []).sort();
}

/** Loads every conversation without a current transcript in the background once the open chat shows, so any chat opens
 * with its messages already there: BULK_CHUNK of them per read, most recent first, one read at a time. The open one
 * reads its own page at once if the snapshot has not brought it, never waiting on a background read. */
export function useSelectedTranscript(state: AppState, dispatch: Dispatch<Action>, pageSize: number, cache?: TranscriptCache): () => void {
  const current = useRef(state);
  current.current = state;
  const epoch = useRef(0);
  const reads = useRef(new Map<string, { controller: AbortController; result: Promise<void> }>());
  const mounted = useRef(true);
  const invalidate = useCallback(() => {
    epoch.current += 1;
    for (const request of reads.current.values()) request.controller.abort();
    reads.current.clear();
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; invalidate(); };
  }, [invalidate]);

  const fence = (threadId: string) => {
    const owner = [...current.current.bots, ...current.current.groups].find((candidate) => candidate.threadId === threadId);
    if (!owner || !needsPage(owner)) return null;
    return { generation: current.current.transcriptGeneration[threadId] ?? 0, heldAtStart: owner.messages,
      leafAtStart: "activeLeafId" in owner ? owner.activeLeafId : undefined };
  };
  const deliver = useCallback((threadId: string, page: Page, start: NonNullable<ReturnType<typeof fence>>) => {
    if (!Array.isArray(page.messages)) throw new Error("Invalid conversation snapshot");
    dispatch({ type: "transcriptSnapshot", threadId, messages: page.messages, hasMore: Boolean(page.hasMore), activeLeafId: page.activeLeafId, ...start });
  }, [dispatch]);

  const read = useCallback((threadId: string): Promise<void> | null => {
    const start = fence(threadId);
    if (!start) return null;
    const startedEpoch = epoch.current;
    const key = `${startedEpoch}:${threadId}`;
    let pending = reads.current.get(key);
    if (!pending) {
      const controller = new AbortController();
      const result = api<Page>(`/api/threads/${threadId}/messages?limit=${pageSize}`, { signal: controller.signal, timeoutMs: 30_000 })
        .then((page) => { if (mounted.current && epoch.current === startedEpoch) deliver(threadId, page, start); })
        .finally(() => { if (reads.current.get(key)?.result === result) reads.current.delete(key); });
      pending = { controller, result };
      reads.current.set(key, pending);
    }
    return pending.result;
  }, [deliver, pageSize]);

  const selected = state.bots.find((bot) => bot.id === state.selectedId) ?? state.groups.find((group) => group.id === state.selectedId);
  const threadId = selected?.threadId;
  const missing = needsPage(selected);
  useEffect(() => {
    if (!state.hydrated || state.activeView !== "chat" || !threadId || !missing) return;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const load = () => {
      const pending = read(threadId);
      if (!pending) return;
      void pending.then(() => {
        if (!stopped) retry = setTimeout(load, 0);
      }, (error) => {
        if (stopped) return;
        attempts += 1;
        if (attempts === 3) dispatch({ type: "error", message: friendlyError(error) });
        retry = setTimeout(load, Math.min(30_000, 1_000 * 2 ** Math.min(attempts - 1, 5)));
      });
    };
    load();
    return () => { stopped = true; clearTimeout(retry); };
  }, [state.hydrated, state.activeView, state.selectedId, state.transcriptGeneration, threadId, missing, read, dispatch]);

  // a conversation already asked for in this snapshot's reads is not asked for again, and a failed read is tried again
  // a moment later
  const asked = useRef({ epoch: -1, threads: new Set<string>() });
  const bulk = useRef<Promise<void> | null>(null);
  const [next, setNext] = useState(0);
  const bulkFailures = useRef(0);
  const missingThreads = state.hydrated ? recentFirst(state, [...threadsNeedingPages(state), ...mainThreadsNeedingPages(state.bots, cache)]).join(",") : "";
  const openChatLoading = state.activeView === "chat" && Boolean(threadId) && missing;
  useEffect(() => {
    if (!state.hydrated || bulk.current) return;
    if (asked.current.epoch !== epoch.current) asked.current = { epoch: epoch.current, threads: new Set() };
    const wanted = missingThreads.split(",").filter((threadId) =>
      threadId && !asked.current.threads.has(threadId) && !reads.current.has(`${epoch.current}:${threadId}`),
    );
    dispatch({ type: "sync", part: "transcripts", sync: wanted.length ? "syncing" : "idle" });
    if (!wanted.length || openChatLoading) return;
    const chunk = wanted.slice(0, BULK_CHUNK);
    for (const threadId of chunk) asked.current.threads.add(threadId);
    const starts = new Map(chunk.flatMap((threadId) => { const start = fence(threadId); return start ? [[threadId, start] as const] : []; }));
    const cachedAtStart = new Map(chunk.map((threadId) => [threadId, cache?.get(threadId)?.messages ?? []]));
    const startedEpoch = epoch.current;
    const controller = new AbortController();
    const key = `${startedEpoch}:bulk:${chunk.join(",")}`;
    const result = api<{ threads: Array<Page & { threadId: string }> }>(`/api/transcripts?limit=${BULK_PAGE}&threads=${chunk.join(",")}`, { signal: controller.signal, timeoutMs: 60_000 })
      .then(({ threads }) => {
        settle();
        if (!mounted.current) return;
        setNext((count) => count + 1);
        if (epoch.current !== startedEpoch || !Array.isArray(threads)) return;
        bulkFailures.current = 0;
        for (const page of threads) {
          const start = starts.get(page.threadId);
          if (start) deliver(page.threadId, page, start);
          else if (cache && Array.isArray(page.messages) && !current.current.bots.some((bot) => bot.threadId === page.threadId)) cache.confirm(page.threadId, page.messages, page.hasMore, page.activeLeafId, cachedAtStart.get(page.threadId));
        }
      })
      .catch((error: unknown) => {
        settle();
        if (!mounted.current) return;
        if (epoch.current !== startedEpoch) return setNext((count) => count + 1);
        for (const threadId of chunk) asked.current.threads.delete(threadId);
        bulkFailures.current += 1;
        if (bulkFailures.current === BULK_REPORT_AFTER) dispatch({ type: "error", message: friendlyError(error) });
        dispatch({ type: "sync", part: "transcripts", sync: "idle" });
        setTimeout(() => setNext((count) => count + 1), bulkRetryDelay(bulkFailures.current));
      });
    const settle = () => {
      bulk.current = null;
      if (reads.current.get(key)?.result === result) reads.current.delete(key);
    };
    bulk.current = result;
    reads.current.set(key, { controller, result });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fence reads the latest state through a ref
  }, [state.hydrated, missingThreads, openChatLoading, next, deliver, cache, dispatch]);
  const prefetching = useRef(0);
  useEffect(() => servePrefetch((threadId) => {
    const now = current.current;
    if (!now.hydrated || !threadId || visibleNotificationThread(now) === threadId || prefetching.current >= PREFETCH_LIMIT) return;
    const startedEpoch = epoch.current;
    const inFlight = [...reads.current.keys()].some((key) => key === `${startedEpoch}:${threadId}` ||
      (key.startsWith(`${startedEpoch}:bulk:`) && key.slice(`${startedEpoch}:bulk:`.length).split(",").includes(threadId)));
    if (inFlight) return;
    const owner = [...now.bots, ...now.groups].find((candidate) => candidate.threadId === threadId);
    const settled = () => { prefetching.current -= 1; };
    if (owner) {
      const pending = needsPage(owner) ? read(threadId) : null;
      if (pending) { prefetching.current += 1; void pending.catch(() => {}).finally(settled); }
      return;
    }
    // only a bot's other conversations open from the cache (switchTask); a room's open through their own read
    if (!cache || cache.current(threadId) || !now.bots.some((bot) => bot.tasks?.some((task) => task.threadId === threadId)) || turnRunning(now, threadId)) return;
    const key = `${startedEpoch}:${threadId}`;
    const entryAtStart = cache.get(threadId);
    const heldAtStart = entryAtStart?.messages ?? [];
    const controller = new AbortController();
    prefetching.current += 1;
    const result: Promise<void> = api<Page>(`/api/threads/${threadId}/messages?limit=${pageSize}`, { signal: controller.signal, timeoutMs: 30_000 })
      .then((page) => {
        const later = current.current;
        if (!mounted.current || epoch.current !== startedEpoch || !Array.isArray(page.messages)) return;
        // a chat opened, changed or still mid-turn since the read began is left to the read its open makes
        if (shownOrOpening(later, threadId) || cache.get(threadId) !== entryAtStart || turnRunning(later, threadId)) return;
        cache.prefetched(threadId, page, heldAtStart, (other) => shownOrOpening(current.current, other) || turnRunning(current.current, other));
      })
      .catch(() => {})
      .finally(() => {
        settled();
        if (reads.current.get(key)?.result === result) reads.current.delete(key);
      });
    reads.current.set(key, { controller, result });
  }), [read, cache, pageSize]);
  return invalidate;
}
