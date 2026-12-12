import { ENVIRONMENT_PATH, takeBootRead } from "./boot-reads";
import { notePageServer } from "@/lib/page-server";
import { optimisticMessageId } from "./optimistic-send";
import { foldSnapshotOntoStreamed } from "./room-frames";
import { isSavedChatList, type SavedChatList } from "./saved-chat-list";
import type { Message } from "./store";

/** A conversation's messages as this device last saw them. */
export interface CachedTranscript {
  threadId: string;
  messages: Message[];
  hasMore: boolean;
  activeLeafId: string | null;
  savedAt: number;
}

export const CACHED_THREADS = 200;
export const CACHED_BYTES = 32 * 1024 * 1024;
export const CACHED_THREAD_BYTES = 512 * 1024;
export const CACHED_MESSAGES = 200;
export const SAVED_LIST_BYTES = 2 * 1024 * 1024;
/** Conversations held only because a notification read them ahead, never opened since. */
export const PREFETCHED_KEPT = 50;
const CACHED_TOOL_OUTPUT = 1_000;

const sameMessage = (a: Message, b: Message) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** `incoming`, holding on to each message of `current` it did not change, so rows keyed on them do not draw again. */
export function reuseMessages(current: readonly Message[], incoming: readonly Message[]): Message[] {
  if (!current.length) return incoming as Message[];
  const held = new Map(current.map((message) => [message.id, message]));
  let changed = incoming.length !== current.length;
  const merged = incoming.map((message, index) => {
    const before = held.get(message.id);
    const kept = before && sameMessage(before, message) ? before : message;
    if (kept !== current[index]) changed = true;
    return kept;
  });
  return changed ? merged : (current as Message[]);
}

/** A cached transcript brought up to date by the newest page: messages the page covers come from it (or from what
 * streamed in while it was on its way), older cached history it does not reach stays above it, and every message
 * that did not change keeps its object. */
export function reconcileTranscript(
  current: readonly Message[],
  heldAtStart: ReadonlySet<Message>,
  page: readonly Message[],
  pageHasMore: boolean,
  currentHasMore: boolean | undefined,
): { messages: Message[]; hasMore: boolean } {
  const folded = foldSnapshotOntoStreamed(current, heldAtStart, page);
  const anchor = page.length ? current.findIndex((message) => message.id === page[0]!.id) : -1;
  const pageIds = new Set(page.map((message) => message.id));
  const older = pageHasMore && anchor > 0 ? current.slice(0, anchor).filter((message) => !pageIds.has(message.id)) : [];
  return {
    messages: reuseMessages(current, [...older, ...folded]),
    hasMore: older.length ? Boolean(currentHasMore) || pageHasMore : pageHasMore,
  };
}

/** A message as the shelf keeps it: long tool output clipped. */
export function storableMessage(message: Message): Message {
  const output = message.tool?.output;
  if (message.kind !== "activity" || output === undefined || output.length <= CACHED_TOOL_OUTPUT || message.relay || message.roomRequest || message.comm || message.threadRef) return message;
  return { ...message, tool: { ...message.tool!, output: output.slice(0, CACHED_TOOL_OUTPUT), clipped: true } };
}

/** What of a transcript is worth keeping on disk: its newest messages, within a size budget. */
export function cacheEntry(threadId: string, messages: readonly Message[], hasMore: boolean | undefined, activeLeafId: string | null | undefined, savedAt: number): CachedTranscript & { bytes: number } {
  let kept = messages.slice(-CACHED_MESSAGES).filter((message) => !message.id.startsWith("optimistic-")).map(storableMessage);
  let bytes = JSON.stringify(kept).length;
  while (bytes > CACHED_THREAD_BYTES && kept.length > 1) {
    kept = kept.slice(Math.ceil(kept.length / 4));
    bytes = JSON.stringify(kept).length;
  }
  return { threadId, messages: kept, hasMore: Boolean(hasMore) || kept.length < messages.length, activeLeafId: activeLeafId ?? null, savedAt, bytes };
}

/** Where cached transcripts and the saved chat list live between launches. */
export interface TranscriptShelf {
  read(): Promise<Array<CachedTranscript & { bytes: number }>>;
  readList(): Promise<unknown>;
  readOne(threadId: string): Promise<unknown>;
  /** Closes the connection to the device's storage. */
  close?(): void;
  /** `list`: saved in place of the last one; null removes it; undefined leaves it as it is. */
  write(put: ReadonlyArray<CachedTranscript & { bytes: number }>, remove: readonly string[], list?: SavedChatList | null): Promise<void>;
}

/** The saved list and the transcript of the chat it opens on, read alone so the first draw waits on nothing else. */
export interface SavedStart {
  list: SavedChatList;
  /** the chat it opens on */
  selectedId: string;
  transcript?: CachedTranscript;
}

const DB = "dusk-transcripts";
const STORE = "threads";
const START = "start";
const LIST_KEY = "chat-list";
const SERVER_KEY = "server";

function isCachedTranscript(entry: unknown): entry is CachedTranscript {
  return typeof entry === "object" && entry !== null && typeof (entry as CachedTranscript).threadId === "string" && Array.isArray((entry as CachedTranscript).messages);
}

/** One shelf per workspace connection on a device that holds several (the phone app); `null` is the page's own
 * workspace. */
export function transcriptShelfName(scope: string | null): string {
  return scope === null ? DB : `${DB}.${scope}`;
}

/** Drops a workspace's saved transcripts from this device, once it is unlinked or replaced. */
export function forgetTranscriptShelf(scope: string | null, factory: IDBFactory | undefined = globalThis.indexedDB): Promise<void> {
  if (!factory) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const req = factory.deleteDatabase(transcriptShelfName(scope));
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** The id of the server this page talks to, or null when it does not say. */
export async function pageServerId(fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const early = fetchImpl === fetch ? takeBootRead(ENVIRONMENT_PATH) : undefined;
  const answer: unknown = await (early ?? fetchImpl(ENVIRONMENT_PATH, { cache: "no-store" })).then((res) => (res.ok ? res.json() : null)).catch(() => null);
  const id = typeof answer === "object" && answer !== null ? (answer as { environmentId?: unknown }).environmentId : undefined;
  const known = typeof id === "string" && id ? id : null;
  if (fetchImpl === fetch) notePageServer(known);
  return known;
}

/** Keeps the shelf to one server: what another server left on it goes before anything is read. */
async function claim(db: IDBDatabase, server: string): Promise<void> {
  const tx = db.transaction([STORE, START], "readwrite");
  const start = tx.objectStore(START);
  const held = start.get(SERVER_KEY);
  held.onsuccess = () => {
    if (held.result === server) return;
    tx.objectStore(STORE).clear();
    start.clear();
    start.put(server, SERVER_KEY);
  };
  await committed(tx);
}

/** The shelf in IndexedDB. The page's own shelf (`scope` null) sits on an origin that several local workspaces share
 * one at a time, so it holds only what `serverId` names and is off while that is unknown; a scoped shelf already
 * belongs to one connection. Another tab holding an older version blocks the open: the shelf is then off. */
export function indexedDbShelf(
  factory: IDBFactory | undefined = globalThis.indexedDB,
  scope: string | null = null,
  serverId: (() => Promise<string | null>) | null = scope === null ? () => pageServerId() : null,
): TranscriptShelf | null {
  if (!factory) return null;
  let opened: Promise<IDBDatabase> | null = null;
  const openDb = () => new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open(transcriptShelfName(scope), 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "threadId" });
      if (!req.result.objectStoreNames.contains(START)) req.result.createObjectStore(START);
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("transcript shelf blocked by an older tab"));
  });
  const open = () => opened ??= Promise.all([openDb(), serverId?.()]).then(async ([db, server]) => {
    if (!serverId) return db;
    if (!server) throw new Error("server unknown");
    await claim(db, server);
    return db;
  });
  return {
    close() {
      void opened?.then((db) => db.close(), () => {});
      opened = null;
    },
    async read() {
      const db = await open();
      return request(db.transaction(STORE, "readonly").objectStore(STORE).getAll()) as Promise<Array<CachedTranscript & { bytes: number }>>;
    },
    async readList() {
      const db = await open();
      return request(db.transaction(START, "readonly").objectStore(START).get(LIST_KEY));
    },
    async readOne(threadId) {
      const db = await open();
      return request(db.transaction(STORE, "readonly").objectStore(STORE).get(threadId));
    },
    async write(put, remove, list) {
      const db = await open();
      const tx = db.transaction([STORE, START], "readwrite");
      const store = tx.objectStore(STORE);
      for (const entry of put) store.put(entry);
      for (const threadId of remove) store.delete(threadId);
      if (list === null) tx.objectStore(START).delete(LIST_KEY);
      else if (list) tx.objectStore(START).put(list, LIST_KEY);
      await committed(tx);
    },
  };
}

async function readStart(shelf: TranscriptShelf, opensOn: (list: SavedChatList) => string): Promise<SavedStart | null> {
  const list = await shelf.readList();
  if (!isSavedChatList(list)) return null;
  const selectedId = opensOn(list);
  const threadId = [...list.bots, ...list.groups].find((owner) => owner.id === selectedId)?.threadId;
  const transcript = threadId ? await shelf.readOne(threadId) : undefined;
  return isCachedTranscript(transcript) ? { list, selectedId, transcript } : { list, selectedId };
}

/** A saved start read before the store mounts, with its answer once there is one. */
export interface SavedStartRead {
  shelf: TranscriptShelf;
  started: Promise<SavedStart | null>;
  /** undefined until the read settles */
  value?: SavedStart | null;
}

const startReads = new Map<string, SavedStartRead>();

/** Starts reading a connection's saved list and the transcript of the chat it opens on, before the app that draws them
 * has mounted, so the first frame can already hold them. Taken once by {@link takeSavedStart}. */
export function preloadSavedStart(scope: string | null, opensOn: (list: SavedChatList) => string, shelf: TranscriptShelf | null = indexedDbShelf(globalThis.indexedDB, scope)): SavedStartRead | null {
  const key = scope ?? "";
  const held = startReads.get(key);
  if (held) return held;
  if (!shelf) return null;
  const read: SavedStartRead = { shelf, started: readStart(shelf, opensOn).catch(() => null) };
  void read.started.then((value) => { read.value = value; });
  startReads.set(key, read);
  return read;
}

/** Lets go of an early read nobody took (a place that refused the phone, or one the app moved on from), closing its
 * connection to the shelf. */
export function dropSavedStart(scope: string | null): void {
  const read = startReads.get(scope ?? "");
  startReads.delete(scope ?? "");
  read?.shelf.close?.();
}

export function takeSavedStart(scope: string | null): SavedStartRead | undefined {
  const key = scope ?? "";
  const read = startReads.get(key);
  startReads.delete(key);
  return read;
}

/** Waits for an early saved-start read, never longer than `capMs`: the first frame draws from the device or does not
 * wait on it. */
export function settledOrLate(read: SavedStartRead | null, capMs: number): Promise<void> {
  if (!read || read.value !== undefined) return Promise.resolve();
  return new Promise((resolve) => {
    const late = setTimeout(resolve, capMs);
    void read.started.finally(() => { clearTimeout(late); resolve(); });
  });
}

const whenIdle = (): Promise<void> => new Promise((resolve) => {
  const idle = (globalThis as { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(() => resolve(), { timeout: 1_000 });
  else setTimeout(resolve, 0);
});

/** The device's transcript cache: what each conversation last showed, kept current by the store, and the newest
 * {@link CACHED_THREADS} of them saved to the shelf a moment after they change, with the chat list. Saving starts once
 * {@link setEnabled} says the workspace is this person's own. `opensOn` picks the chat a saved list opens on: that
 * list and that chat's transcript are read first, the rest of the shelf after them. */
export function createTranscriptCache(shelf: TranscriptShelf | null, { delayMs = 1_500, frameDelayMs = 150, now = Date.now, opensOn, started: preread, idle = whenIdle }: {
  delayMs?: number;
  /** how soon a new message is saved: a reply that lands just before the app is closed is there on the next launch */
  frameDelayMs?: number;
  now?: () => number;
  opensOn?: (list: SavedChatList) => string;
  /** the saved start, already being read (`preloadSavedStart`) */
  started?: Promise<SavedStart | null>;
  /** waits for a quiet moment before the whole shelf is read: the first frames draw from the saved start alone */
  idle?: () => Promise<void>;
} = {}) {
  const memory = new Map<string, CachedTranscript>();
  // conversations this device has followed since the server last confirmed them: what is here is what the server has
  const fresh = new Set<string>();
  // read ahead and not opened since, least recently read first
  const prefetchedOnly = new Set<string>();
  const saved = new Map<string, CachedTranscript>();
  const sized = new WeakMap<CachedTranscript, CachedTranscript & { bytes: number }>();
  const dirty = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();
  let saving: "unknown" | "on" | "off" = "unknown";
  let listDue: (() => SavedChatList) | undefined;
  let listBytes = 0;
  // the first list of a run is saved at once: an app closed a moment after it opens still starts from it next time
  let listSavedThisRun = false;

  // a shelf that held a saved list was this person's own last time: it keeps saving until the workspace says otherwise
  let keptBefore = false;
  const started: Promise<SavedStart | null> = preread ?? (shelf && opensOn ? readStart(shelf, opensOn).catch(() => null) : Promise.resolve(null));
  void started.then((start) => {
    if (!start) return;
    keptBefore = true;
    if (start.transcript && !memory.has(start.transcript.threadId)) memory.set(start.transcript.threadId, start.transcript);
    schedule();
  });
  let shelfRead = false;
  const loaded: Promise<void> = shelf
    ? started.then(() => idle()).then(() => shelf.read()).then((entries) => {
      for (const entry of entries) {
        if (!isCachedTranscript(entry)) continue;
        if (!saved.has(entry.threadId)) saved.set(entry.threadId, entry);
        if (!memory.has(entry.threadId)) memory.set(entry.threadId, entry);
      }
    }, () => undefined).finally(() => { shelfRead = true; })
    : Promise.resolve();
  const savingOn = () => saving === "on" || (saving === "unknown" && keptBefore);

  const flush = (): Promise<void> => {
    clearTimeout(timer);
    timer = undefined;
    if (!shelf || !savingOn()) return writing;
    let list: SavedChatList | null | undefined;
    if (listDue) {
      const built = listDue();
      listDue = undefined;
      listSavedThisRun = true;
      const bytes = JSON.stringify(built).length;
      list = bytes <= SAVED_LIST_BYTES ? built : null;
      listBytes = list ? bytes : 0;
    }
    const candidates: Array<CachedTranscript & { bytes: number }> = [];
    let used = listBytes;
    for (const entry of [...memory.values()].sort((a, b) => b.savedAt - a.savedAt)) {
      if (candidates.length >= CACHED_THREADS) break;
      let stored = sized.get(entry);
      if (!stored) {
        stored = "bytes" in entry && typeof (entry as { bytes?: unknown }).bytes === "number"
          ? entry as CachedTranscript & { bytes: number }
          : cacheEntry(entry.threadId, entry.messages, entry.hasMore, entry.activeLeafId, entry.savedAt);
        sized.set(entry, stored);
      }
      if (used + stored.bytes > CACHED_BYTES) continue;
      candidates.push(stored);
      used += stored.bytes;
    }
    const keep = new Set(candidates.map((entry) => entry.threadId));
    const put = candidates.filter((entry) => dirty.has(entry.threadId) || !saved.has(entry.threadId));
    const remove = [...saved.keys()].filter((threadId) => !keep.has(threadId));
    dirty.clear();
    for (const threadId of remove) saved.delete(threadId);
    for (const entry of put) saved.set(entry.threadId, memory.get(entry.threadId) ?? entry);
    if (!put.length && !remove.length && list === undefined) return writing;
    writing = writing.then(() => shelf.write(put, remove, list)).catch(() => {});
    return writing;
  };
  let due = Infinity;
  const schedule = (wait = delayMs) => {
    if (!shelf || !savingOn()) return;
    const at = now() + (listDue !== undefined && !listSavedThisRun ? 0 : wait);
    if (timer !== undefined && at >= due) return;
    clearTimeout(timer);
    due = at;
    timer = setTimeout(() => { due = Infinity; void flush(); }, Math.max(0, at - now()));
  };
  const put = (threadId: string, messages: Message[], hasMore: boolean | undefined, activeLeafId: string | null | undefined, wait?: number) => {
    const before = memory.get(threadId);
    if (before?.messages === messages && before.activeLeafId === (activeLeafId ?? null) && before.hasMore === Boolean(hasMore)) return;
    if (!messages.length) return;
    memory.set(threadId, { threadId, messages, hasMore: Boolean(hasMore), activeLeafId: activeLeafId ?? null, savedAt: now() });
    dirty.add(threadId);
    schedule(wait);
  };

  const confirm = (threadId: string, messages: Message[], hasMore: boolean | undefined, activeLeafId: string | null | undefined, heldAtStart?: readonly Message[]) => {
    const before = memory.get(threadId);
    put(threadId, before ? reconcileTranscript(before.messages, new Set(heldAtStart ?? before.messages), messages, Boolean(hasMore), before.hasMore).messages : messages, hasMore, activeLeafId);
    fresh.add(threadId);
  };

  return {
    /** The saved list and the transcript of the chat it opens on, or null when none is saved. */
    started,
    /** Resolves once the shelf has been read; what it held is then in {@link get}. */
    loaded,
    get(threadId: string): CachedTranscript | undefined {
      return memory.get(threadId);
    },
    /** A conversation as this device holds it, read from the shelf alone when the rest of it is not read yet. */
    async read(threadId: string): Promise<CachedTranscript | undefined> {
      const held = memory.get(threadId);
      if (held || !shelf || shelfRead) return held;
      await started;
      const entry: unknown = await shelf.readOne(threadId).catch(() => undefined);
      if (!isCachedTranscript(entry) || memory.has(threadId)) return memory.get(threadId);
      saved.set(threadId, entry);
      memory.set(threadId, entry);
      return entry;
    },
    /** A conversation as the server has it right now, or undefined when this device may have missed some of it. */
    current(threadId: string): CachedTranscript | undefined {
      return fresh.has(threadId) ? memory.get(threadId) : undefined;
    },
    /** The newest page of a conversation, straight from the server. */
    confirm,
    /** A page read ahead for a notification. What came in only this way is held for the newest {@link PREFETCHED_KEPT}
     * of them; `keep` names those that stay past that (the open chat, one with a turn running). */
    prefetched(threadId: string, page: { messages: Message[]; hasMore?: boolean; activeLeafId?: string | null }, heldAtStart: readonly Message[], keep: (threadId: string) => boolean) {
      if (!memory.has(threadId) || prefetchedOnly.has(threadId)) {
        prefetchedOnly.delete(threadId);
        prefetchedOnly.add(threadId);
      }
      confirm(threadId, page.messages, page.hasMore, page.activeLeafId, heldAtStart);
      for (const old of prefetchedOnly) {
        if (prefetchedOnly.size <= PREFETCHED_KEPT) break;
        if (old === threadId || keep(old)) continue;
        prefetchedOnly.delete(old);
        memory.delete(old);
        fresh.delete(old);
        dirty.delete(old);
      }
    },
    /** What a conversation switched to shows at once: the server's copy, or before the server has answered (`savedOnly`)
     * this device's saved one, for the switch's own page to confirm. */
    shown(threadId: string, savedOnly: boolean): CachedTranscript | undefined {
      return fresh.has(threadId) || savedOnly ? memory.get(threadId) : undefined;
    },
    /** A live frame: every conversation held here follows it, the one on screen or not. */
    follow(frame: { kind: string; threadId?: string; message?: unknown; activeLeafId?: string | null }) {
      const entry = frame.threadId ? memory.get(frame.threadId) : undefined;
      if (!entry) return;
      if (frame.kind === "thread") return put(entry.threadId, entry.messages, entry.hasMore, frame.activeLeafId ?? null);
      const message = frame.message as Message | undefined;
      if (!message?.id || (frame.kind !== "message" && frame.kind !== "message.patch")) return;
      const index = entry.messages.findIndex((held) => held.id === message.id);
      if (index < 0 && frame.kind === "message") {
        const adoptsLeaf = (message.parentId ?? null) === entry.activeLeafId;
        put(entry.threadId, [...entry.messages.filter((held) => !message.sendId || held.id !== optimisticMessageId(message.sendId)), message], entry.hasMore, adoptsLeaf ? message.id : entry.activeLeafId, frameDelayMs);
      } else if (index >= 0) put(entry.threadId, entry.messages.map((held, at) => (at === index ? message : held)), entry.hasMore, entry.activeLeafId);
    },
    /** The live stream restarted without replaying what it missed: nothing here is known current until confirmed again. */
    forgetConfirmed() {
      fresh.clear();
    },
    /** A conversation's current messages. The same array again changes nothing. */
    remember(threadId: string, messages: Message[], hasMore: boolean | undefined, activeLeafId: string | null | undefined) {
      prefetchedOnly.delete(threadId);
      fresh.add(threadId);
      put(threadId, messages, hasMore, activeLeafId);
    },
    /** Marks a conversation as just opened, so it is among the last to leave the shelf. */
    touch(threadId: string) {
      prefetchedOnly.delete(threadId);
      const entry = memory.get(threadId);
      if (!entry) return;
      memory.set(threadId, { ...entry, savedAt: now() });
      dirty.add(threadId);
      schedule();
    },
    /** The chat list as the server last sent it, built and saved with the next write. */
    keepChatList(build: () => SavedChatList) {
      listDue = build;
      schedule();
    },
    /** Off on a shared workspace, where what one person was shown must never wait on disk for the next: that also
     * empties the shelf. */
    setEnabled(next: boolean) {
      const to = next ? "on" : "off";
      if (to === saving) return;
      saving = to;
      if (next) {
        schedule();
        return;
      }
      clearTimeout(timer);
      timer = undefined;
      due = Infinity;
      listDue = undefined;
      listBytes = 0;
      if (!shelf) return;
      writing = writing.then(() => loaded).then(() => {
        const remove = [...saved.keys()];
        saved.clear();
        return shelf.write([], remove, null);
      }).catch(() => {});
    },
    flush,
  };
}

export type TranscriptCache = ReturnType<typeof createTranscriptCache>;
