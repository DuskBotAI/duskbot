import { expect, it, vi } from "vitest";
import { shownTranscript } from "./snapshot-navigation";
import { CACHED_THREAD_BYTES, CACHED_THREADS, PREFETCHED_KEPT, SAVED_LIST_BYTES, cacheEntry, createTranscriptCache, dropSavedStart, preloadSavedStart, reconcileTranscript, reuseMessages, settledOrLate, takeSavedStart, type CachedTranscript, type TranscriptShelf } from "./transcript-cache";
import type { SavedChatList } from "./saved-chat-list";
import type { Message } from "./store";

const line = (id: string, text = id): Message => ({ id, role: "bot", kind: "text", text, at: 1 });

it("draws nothing of a conversation held only as its preview", () => {
  const preview = { messages: [line("last")], transcriptLoaded: false };
  expect(shownTranscript(preview).messages).toEqual([]);
  const loaded = { messages: [line("last")], transcriptLoaded: true };
  expect(shownTranscript(loaded)).toBe(loaded);
});

it("keeps every unchanged message object and the array itself when nothing changed", () => {
  const current = [line("a"), line("b")];
  expect(reuseMessages(current, [line("a"), line("b")])).toBe(current);
  const edited = reuseMessages(current, [line("a"), line("b", "edited")]);
  expect(edited[0]).toBe(current[0]);
  expect(edited[1]!.text).toBe("edited");
});

it("confirms a cached transcript with the newest page: older history stays above, the page patches and appends", () => {
  const current = [line("old"), line("a"), line("b", "before")];
  const { messages, hasMore } = reconcileTranscript(current, new Set(current), [line("a"), line("b", "after"), line("c")], true, false);
  expect(messages.map((message) => message.text)).toEqual(["old", "a", "after", "c"]);
  expect(messages[0]).toBe(current[0]);
  expect(messages[1]).toBe(current[1]);
  expect(hasMore).toBe(true);
});

it("takes the page alone when it is the whole conversation or no longer reaches the cached rows", () => {
  const current = [line("old"), line("a")];
  expect(reconcileTranscript(current, new Set(current), [line("a"), line("b")], false, true).messages.map((m) => m.id)).toEqual(["a", "b"]);
  const gap = reconcileTranscript(current, new Set(current), [line("x"), line("y")], true, false);
  expect(gap.messages.map((m) => m.id)).toEqual(["x", "y"]);
  expect(gap.hasMore).toBe(true);
});

function memoryShelf(initial: Array<CachedTranscript & { bytes: number }> = [], savedList?: SavedChatList) {
  const stored = new Map(initial.map((entry) => [entry.threadId, entry]));
  const box: { list: SavedChatList | undefined } = { list: savedList };
  const reads: string[] = [];
  return {
    stored, box, reads,
    shelf: {
      read: async () => { reads.push("all"); return [...stored.values()]; },
      readList: async () => { reads.push("list"); return box.list; },
      readOne: async (threadId: string) => { reads.push(threadId); return stored.get(threadId); },
      write: async (put: ReadonlyArray<CachedTranscript & { bytes: number }>, remove: readonly string[], list?: SavedChatList | null) => {
        for (const entry of put) stored.set(entry.threadId, entry);
        for (const threadId of remove) stored.delete(threadId);
        if (list !== undefined) box.list = list ?? undefined;
      },
    } satisfies TranscriptShelf,
  };
}

it("saves nothing until the workspace is known to be the person's own, then only the newest it keeps", async () => {
  const { stored, shelf } = memoryShelf();
  let clock = 0;
  const cache = createTranscriptCache(shelf, { delayMs: 0, now: () => (clock += 1) });
  for (let index = 0; index < CACHED_THREADS + 5; index += 1) cache.remember(`t${index}`, [line(`m${index}`)], false, null);
  await cache.flush();
  expect(stored.size).toBe(0);
  cache.setEnabled(true);
  await cache.flush();
  expect(stored.size).toBe(CACHED_THREADS);
  expect(stored.has(`t${CACHED_THREADS + 4}`)).toBe(true);
  expect(stored.has("t0")).toBe(false);
  cache.touch("t0");
  await cache.flush();
  expect(stored.has("t0")).toBe(true);
  expect(stored.size).toBe(CACHED_THREADS);
});

it("reads the shelf back on the next launch, and empties it on a shared workspace", async () => {
  const { stored, shelf } = memoryShelf([cacheEntry("kept", [line("a"), line("b")], true, "b", 5)]);
  const cache = createTranscriptCache(shelf, { delayMs: 0 });
  await cache.loaded;
  expect(cache.get("kept")?.messages.map((message) => message.id)).toEqual(["a", "b"]);
  cache.setEnabled(true);
  cache.setEnabled(false);
  await cache.flush();
  expect(stored.size).toBe(0);
});

it("empties the shelf the first time the workspace turns out to be shared", async () => {
  const { stored, box, shelf } = memoryShelf([cacheEntry("kept", [line("a")], false, "a", 5)], listOf("kept"));
  const cache = createTranscriptCache(shelf, { delayMs: 0 });
  cache.setEnabled(false);
  await cache.flush();
  expect(stored.size).toBe(0);
  expect(box.list).toBeUndefined();
});

it("keeps a transcript's newest messages within a size budget and clips long tool output", () => {
  const huge = "x".repeat(4_000);
  const rows: Message[] = Array.from({ length: 260 }, (_, index) => index === 259
    ? { id: "tool", role: "bot", kind: "activity", at: 1, tool: { name: "Bash", output: huge } }
    : line(`m${index}`, huge));
  const entry = cacheEntry("t", rows, false, null, 1);
  expect(entry.bytes).toBeLessThanOrEqual(CACHED_THREAD_BYTES);
  expect(entry.messages.at(-1)!.tool!.output!.length).toBe(1_000);
  expect(entry.messages.at(-1)!.tool!.clipped).toBe(true);
  expect(entry.hasMore).toBe(true);
});

it("follows every live frame for a conversation it holds, on screen or not, and knows when it may have missed some", () => {
  const cache = createTranscriptCache(null);
  expect(cache.current("t")).toBeUndefined();
  cache.confirm("t", [line("a")], false, "a");
  cache.follow({ kind: "message", threadId: "t", message: { ...line("b"), parentId: "a" } });
  cache.follow({ kind: "message.patch", threadId: "t", message: line("a", "edited") });
  cache.follow({ kind: "message", threadId: "t", message: { ...line("b"), parentId: "a" } });
  cache.follow({ kind: "message", threadId: "elsewhere", message: line("x") });
  expect(cache.current("t")?.messages.map((message) => message.text)).toEqual(["edited", "b"]);
  expect(cache.current("t")?.activeLeafId).toBe("b");
  expect(cache.get("elsewhere")).toBeUndefined();
  cache.forgetConfirmed();
  expect(cache.current("t"), "the stream restarted without replaying").toBeUndefined();
  expect(cache.get("t")?.messages).toHaveLength(2);
});

it("takes a sent message in place of its optimistic copy, and keeps unchanged objects when the server confirms", () => {
  const cache = createTranscriptCache(null);
  const optimistic = { ...line("optimistic-s1"), role: "user" as const };
  cache.confirm("t", [line("a"), optimistic], false, null);
  cache.follow({ kind: "message", threadId: "t", message: { ...line("u1"), role: "user", sendId: "s1" } });
  expect(cache.get("t")?.messages.map((message) => message.id)).toEqual(["a", "u1"]);
  const held = cache.get("t")!.messages;
  cache.confirm("t", [line("a"), { ...line("u1"), role: "user", sendId: "s1" }], false, null);
  expect(cache.current("t")!.messages[0]).toBe(held[0]);
  expect(cache.current("t")!.messages[1]).toBe(held[1]);
});

const listOf = (...threads: string[]): SavedChatList => ({
  bots: threads.map((threadId) => ({ id: threadId, threadId, name: threadId, title: "", description: "", color: "green", notifications: true, unread: false,
    modelSelection: { instanceId: "fake", model: "fake" }, messages: [], transcriptLoaded: false })),
  groups: [], sections: [], savedAt: 1,
});

it("reads the saved list and only the open chat's transcript first, the rest of the shelf after them", async () => {
  const { shelf, reads } = memoryShelf([cacheEntry("a", [line("a1")], false, "a1", 1), cacheEntry("b", [line("b1")], false, "b1", 2)], listOf("a", "b"));
  const cache = createTranscriptCache(shelf, { opensOn: () => "b" });
  const start = await cache.started;
  expect(start?.selectedId).toBe("b");
  expect(start?.list.bots.map((bot) => bot.id)).toEqual(["a", "b"]);
  expect(start?.transcript?.messages.map((message) => message.id)).toEqual(["b1"]);
  await cache.loaded;
  expect(reads).toEqual(["list", "b", "all"]);
  expect(await createTranscriptCache(memoryShelf().shelf, { opensOn: () => "b" }).started).toBeNull();
});

it("saves the first chat list of a run at once and later ones after the usual pause", async () => {
  const { shelf, box } = memoryShelf();
  const cache = createTranscriptCache(shelf, { delayMs: 60_000 });
  cache.setEnabled(true);
  cache.keepChatList(() => listOf("a"));
  await new Promise((done) => setTimeout(done, 5));
  await cache.flush();
  expect(box.list?.bots.map((bot) => bot.id)).toEqual(["a"]);
  cache.keepChatList(() => listOf("b"));
  await new Promise((done) => setTimeout(done, 5));
  expect(box.list?.bots.map((bot) => bot.id)).toEqual(["a"]);
  cache.setEnabled(false);
});

it("saves the chat list only on the person's own workspace, within the shelf's budget, and drops it on a shared one", async () => {
  const { shelf, box } = memoryShelf();
  const cache = createTranscriptCache(shelf, { delayMs: 0 });
  cache.keepChatList(() => listOf("a"));
  await cache.flush();
  expect(box.list).toBeUndefined();
  cache.setEnabled(true);
  cache.keepChatList(() => listOf("a"));
  await cache.flush();
  expect(box.list?.bots.map((bot) => bot.id)).toEqual(["a"]);
  const huge = listOf("a");
  huge.bots[0]!.soul = "x".repeat(SAVED_LIST_BYTES);
  cache.keepChatList(() => huge);
  await cache.flush();
  expect(box.list, "a list over its budget is not kept, old or new").toBeUndefined();
  cache.keepChatList(() => listOf("a"));
  await cache.flush();
  cache.setEnabled(false);
  await cache.flush();
  expect(box.list).toBeUndefined();
});

it("keeps saving before the workspace is known when the shelf held this person's chats last time", async () => {
  const { stored, shelf } = memoryShelf([cacheEntry("a", [line("a1")], false, "a1", 1)], listOf("a"));
  const cache = createTranscriptCache(shelf, { delayMs: 0, opensOn: () => "a" });
  await cache.started;
  cache.follow({ kind: "message", threadId: "a", message: line("a2") });
  await cache.flush();
  expect(stored.get("a")?.messages.map((message) => message.id), "a reply that lands before the settings read is kept").toEqual(["a1", "a2"]);
  cache.setEnabled(false);
  await cache.flush();
  expect(stored.size, "a workspace that turned out shared still empties it").toBe(0);
});

it("saves a new message within a moment, while a streaming patch waits for the usual pause", async () => {
  const { stored, shelf } = memoryShelf();
  const cache = createTranscriptCache(shelf, { delayMs: 60_000, frameDelayMs: 1 });
  cache.setEnabled(true);
  cache.remember("t", [line("m1")], false, "m1");
  await cache.flush();
  cache.follow({ kind: "message.patch", threadId: "t", message: line("m1", "edited") });
  await new Promise((done) => setTimeout(done, 20));
  expect(stored.get("t")?.messages[0]?.text).toBe("m1");
  cache.follow({ kind: "message", threadId: "t", message: line("m2") });
  await new Promise((done) => setTimeout(done, 20));
  expect(stored.get("t")?.messages.map((message) => message.id)).toEqual(["m1", "m2"]);
  cache.setEnabled(false);
});

it("reads one chat from the shelf on its own while the rest of the shelf waits for a quiet moment", async () => {
  const { shelf, reads } = memoryShelf([cacheEntry("a", [line("a1")], false, "a1", 1), cacheEntry("b", [line("b1")], false, "b1", 2)], listOf("a", "b"));
  let quiet = () => {};
  const cache = createTranscriptCache(shelf, { opensOn: () => "a", idle: () => new Promise<void>((done) => { quiet = done; }) });
  await cache.started;
  expect((await cache.read("b"))?.messages.map((message) => message.id)).toEqual(["b1"]);
  expect(reads).toEqual(["list", "a", "b"]);
  quiet();
  await cache.loaded;
  expect(reads).toEqual(["list", "a", "b", "all"]);
  expect(await cache.read("missing")).toBeUndefined();
});

it("takes a saved start read before the store mounted, once, and reads nothing again for it", async () => {
  const { shelf, reads } = memoryShelf([cacheEntry("a", [line("a1")], false, "a1", 1)], listOf("a"));
  const early = preloadSavedStart("place-1", () => "a", shelf)!;
  expect(preloadSavedStart("place-1", () => "a", shelf)).toBe(early);
  await early.started;
  expect(early.value?.transcript?.messages.map((message) => message.id)).toEqual(["a1"]);
  const taken = takeSavedStart("place-1")!;
  expect(takeSavedStart("place-1")).toBeUndefined();
  expect(takeSavedStart(null)).toBeUndefined();
  const cache = createTranscriptCache(taken.shelf, { started: taken.started, opensOn: () => "a" });
  expect(await cache.started).toBe(early.value);
  expect(reads).toEqual(["list", "a"]);
});

it("waits at most its cap for the device's saved chats: a shelf that hangs or fails never holds the first frame", async () => {
  vi.useFakeTimers();
  try {
    const hung = { read: () => new Promise<never>(() => {}), readList: () => new Promise<never>(() => {}), readOne: () => new Promise<never>(() => {}), write: async () => {} };
    let waited = false;
    void settledOrLate(preloadSavedStart("hung", () => "a", hung), 200).then(() => { waited = true; });
    await vi.advanceTimersByTimeAsync(199);
    expect(waited).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(waited).toBe(true);
    const failing = { read: async () => [], readList: async () => { throw new Error("blocked"); }, readOne: async () => undefined, write: async () => {} };
    let failed = false;
    void settledOrLate(preloadSavedStart("failing", () => "a", failing), 200).then(() => { failed = true; });
    await vi.advanceTimersByTimeAsync(0);
    expect(failed, "a read that fails lets go at once").toBe(true);
    expect(takeSavedStart("failing")?.value).toBeNull();
    dropSavedStart("hung");
  } finally { vi.useRealTimers(); }
});

it("lets go of an early read nobody took, closing its connection, so the next launch of that place reads again", async () => {
  const { shelf, reads } = memoryShelf([cacheEntry("a", [line("a1")], false, "a1", 1)], listOf("a"));
  let closed = 0;
  const early = preloadSavedStart("refused", () => "a", { ...shelf, close: () => { closed += 1; } })!;
  await early.started;
  dropSavedStart("refused");
  expect(closed).toBe(1);
  expect(takeSavedStart("refused")).toBeUndefined();
  await preloadSavedStart("refused", () => "a", shelf)!.started;
  expect(reads).toEqual(["list", "a", "list", "a"]);
  dropSavedStart("refused");
});

it("chats kept before the settings said shared, with the app closed before they came, leave on the next start once they do", async () => {
  const { stored, box, shelf } = memoryShelf([cacheEntry("a", [line("a1")], false, "a1", 1)], listOf("a"));
  const first = createTranscriptCache(shelf, { delayMs: 0, opensOn: () => "a" });
  await first.started;
  first.follow({ kind: "message", threadId: "a", message: line("a2") });
  await first.flush();
  expect(stored.get("a")?.messages).toHaveLength(2);
  const next = createTranscriptCache(shelf, { delayMs: 0, opensOn: () => "a" });
  await next.started;
  next.setEnabled(false);
  await next.flush();
  expect(stored.size).toBe(0);
  expect(box.list).toBeUndefined();
});

it("holds only the newest chats a notification read ahead and nobody opened, never the open one or one mid-turn", () => {
  const cache = createTranscriptCache(null);
  const text = (id: string): Message => ({ id, role: "bot", kind: "text", text: id, at: 1 });
  const page = (id: string) => ({ messages: [text(`${id}-m`)], hasMore: false, activeLeafId: `${id}-m` });
  cache.remember("opened", [text("opened-m")], false, "opened-m");
  cache.prefetched("opened", page("opened"), [], () => false);
  const kept = (id: string) => id === "p-0";
  for (let index = 0; index < PREFETCHED_KEPT + 10; index += 1) cache.prefetched(`p-${index}`, page(`p-${index}`), [], kept);
  const held = (id: string) => cache.get(id) !== undefined;
  expect(held("p-0"), "the open chat or one mid-turn stays").toBe(true);
  expect(Array.from({ length: 10 }, (_, index) => held(`p-${index + 1}`))).toEqual(Array(10).fill(false));
  expect(cache.current("p-5")).toBeUndefined();
  expect(Array.from({ length: PREFETCHED_KEPT - 1 }, (_, index) => held(`p-${index + 11}`))).toEqual(Array(PREFETCHED_KEPT - 1).fill(true));
  expect(held("opened"), "a chat that was opened is never one of them").toBe(true);

  // opening one takes it out of the read-ahead set (freeing its place); past the cap again the oldest left goes
  cache.touch("p-11");
  cache.prefetched("p-new", page("p-new"), [], kept);
  expect(held("p-12")).toBe(true);
  cache.prefetched("p-newer", page("p-newer"), [], kept);
  expect(held("p-11")).toBe(true);
  expect(held("p-12")).toBe(false);
  expect(held("p-new") && held("p-newer")).toBe(true);
});
