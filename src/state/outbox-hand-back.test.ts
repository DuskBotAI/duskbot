import { createElement, type Dispatch } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failedComposerSends } from "@/lib/drafts";
import { initialState, StoreProvider, useStore, type Action } from "./store";
import { installSendOutbox } from "./send-outbox";
import { createOutbox, handBackSend, OUTBOX_MAX_AGE_MS, OUTBOX_MAX_TRIES } from "./outbox-queue";

const SEND = "/api/bots/bot/messages";

function memoryPrefs() {
  const values = new Map<string, string>();
  return { get: async (key: string) => values.get(key) ?? null, set: async (key: string, value: string) => { values.set(key, value); }, remove: async (key: string) => { values.delete(key); } };
}

function memoryStorage() {
  const map = new Map<string, string>();
  return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value), removeItem: (key: string) => void map.delete(key), clear: () => map.clear(), key: () => null, length: 0 };
}

/** a server that keeps one copy per sendId */
function fakeServer() {
  const stored = new Map<string, string>();
  const refuse = new Map<string, string>();
  const flags = { reachable: false, storeButLoseAnswer: false };
  const request = vi.fn<typeof fetch>(async (path, init) => {
    if (path !== SEND) return new Response("{}");
    const { text, sendId, threadId } = JSON.parse(String(init?.body)) as { text: string; sendId: string; threadId: string };
    if (flags.storeButLoseAnswer) { if (!stored.has(sendId)) stored.set(sendId, text); throw new TypeError("Failed to fetch"); }
    if (!flags.reachable) throw new TypeError("Failed to fetch");
    if (refuse.has(sendId)) return new Response(JSON.stringify({ error: refuse.get(sendId) }), { status: 409 });
    if (!stored.has(sendId)) stored.set(sendId, text);
    return new Response(JSON.stringify({ ok: true, threadId, message: { id: `m-${sendId}`, role: "user", kind: "text", text: stored.get(sendId), at: 1, sendId } }), { status: 202 });
  });
  return { stored, refuse, request, flags };
}

function mount(request: typeof fetch) {
  vi.stubGlobal("fetch", request);
  let dispatch!: Dispatch<Action>;
  function Capture() { dispatch = useStore().dispatch; return null; }
  renderToStaticMarkup(createElement(StoreProvider, null, createElement(Capture)));
  return dispatch;
}

let threads = 0;
/** each test its own chat, so the Not sent lists never mix */
function chat() {
  const threadId = `thread-${++threads}`;
  return { threadId, draftId: `bot:bot:${threadId}` };
}
const sendIdFor = (name: string) => `send-${name}-${threads}-0123456789`;

async function sendOffline(dispatch: Dispatch<Action>, threadId: string, text: string, onError = vi.fn()) {
  dispatch({ type: "send", botId: "bot", threadId, text, sendId: sendIdFor(text), onError });
  await vi.advanceTimersByTimeAsync(120_000);
  return onError;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", memoryStorage());
});
afterEach(() => { initialState.bots = []; vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("a message the outbox gives up on", () => {
  it("goes back to the person when the server refuses it after a reconnect", async () => {
    const { threadId, draftId } = chat();
    const outbox = createOutbox(memoryPrefs(), "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const server = fakeServer();
    const dispatch = mount(server.request);
    const onError = await sendOffline(dispatch, threadId, "hello");
    expect(onError).not.toHaveBeenCalled();
    expect(outbox.pending().map((one) => one.sendId)).toEqual([sendIdFor("hello")]);

    server.flags.reachable = true;
    server.refuse.set(sendIdFor("hello"), "conflict");
    await outbox.flush(dispatch);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(outbox.pending()).toEqual([]);
    expect(failedComposerSends(draftId)).toEqual([expect.objectContaining({ sendId: sendIdFor("hello"), text: "hello", requestText: "hello", threadId })]);
    stop();
  });

  it.each([
    ["the person cancelled its queued send", "this queued sendId was cancelled; send a new message to try again"],
    ["its sendId already belongs to a message", "sendId already belongs to another message"],
  ])("is let go, never handed back, when the server already knows it: %s", async (_why, answer) => {
    const { threadId, draftId } = chat();
    const outbox = createOutbox(memoryPrefs(), "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const server = fakeServer();
    const dispatch = mount(server.request);
    await sendOffline(dispatch, threadId, "known");
    server.flags.reachable = true;
    server.refuse.set(sendIdFor("known"), answer);
    await outbox.flush(dispatch);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(outbox.pending()).toEqual([]);
    expect(failedComposerSends(draftId)).toEqual([]);
    stop();
  });

  it("goes back to the person after going unanswered too many times, not before", async () => {
    const { threadId, draftId } = chat();
    const outbox = createOutbox(memoryPrefs(), "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const server = fakeServer();
    const dispatch = mount(server.request);
    await sendOffline(dispatch, threadId, "offline");
    for (let flushes = 1; flushes < OUTBOX_MAX_TRIES - 1; flushes++) {
      await outbox.flush(dispatch);
      await vi.advanceTimersByTimeAsync(120_000);
      expect(outbox.pending(), "a failure while offline keeps it waiting").toHaveLength(1);
      expect(failedComposerSends(draftId), "and never shows it as not sent yet").toEqual([]);
    }
    await outbox.flush(dispatch);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(outbox.pending()).toEqual([]);
    expect(failedComposerSends(draftId).map((one) => one.sendId)).toEqual([sendIdFor("offline")]);
    stop();
  });

  it("goes back to the person when it is a day old at the next flush, and leaves the chat", async () => {
    const { threadId, draftId } = chat();
    const outbox = createOutbox(memoryPrefs(), "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const server = fakeServer();
    const dispatch = mount(server.request);
    await sendOffline(dispatch, threadId, "old");
    vi.setSystemTime(Date.now() + OUTBOX_MAX_AGE_MS);
    server.flags.reachable = true;
    const seen: Action[] = [];
    await outbox.flush((action) => { seen.push(action); dispatch(action); });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(server.stored.size, "a day-old message is not delivered into a conversation that moved on").toBe(0);
    expect(seen).toContainEqual({ type: "optimisticMessageRemoved", threadId, sendId: sendIdFor("old") });
    expect(outbox.pending()).toEqual([]);
    expect(failedComposerSends(draftId).map((one) => one.sendId)).toEqual([sendIdFor("old")]);
    stop();
  });

  it("survives the app closing while it waits: the reopened app hands it back when the server refuses it", async () => {
    const { threadId, draftId } = chat();
    const prefs = memoryPrefs();
    const before = createOutbox(prefs, "k", () => Date.now());
    await before.ready;
    const stopBefore = installSendOutbox(before);
    const server = fakeServer();
    await sendOffline(mount(server.request), threadId, "closed");
    stopBefore();

    const reopened = createOutbox(prefs, "k", () => Date.now());
    await reopened.ready;
    const stop = installSendOutbox(reopened);
    expect(reopened.pending().map((one) => one.sendId)).toEqual([sendIdFor("closed")]);
    server.flags.reachable = true;
    server.refuse.set(sendIdFor("closed"), "conflict");
    const dispatch = mount(server.request);
    await reopened.flush(dispatch);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(reopened.pending()).toEqual([]);
    expect(failedComposerSends(draftId).map((one) => one.sendId)).toEqual([sendIdFor("closed")]);
    stop();
  });

  it("survives the app staying closed for a day: the reopened app hands it back as it loads", async () => {
    const { threadId, draftId } = chat();
    const prefs = memoryPrefs();
    const before = createOutbox(prefs, "k", () => Date.now());
    await before.ready;
    const stopBefore = installSendOutbox(before);
    await sendOffline(mount(fakeServer().request), threadId, "closed-a-day");
    stopBefore();
    await vi.advanceTimersByTimeAsync(0);

    vi.setSystemTime(Date.now() + OUTBOX_MAX_AGE_MS);
    const reopened = createOutbox(prefs, "k", () => Date.now());
    await reopened.ready;
    expect(reopened.pending()).toEqual([]);
    expect(failedComposerSends(draftId).map((one) => one.sendId)).toEqual([sendIdFor("closed-a-day")]);
  });

  it("goes back alone when the first of two waiting messages is refused, and the second still goes", async () => {
    const { threadId, draftId } = chat();
    const outbox = createOutbox(memoryPrefs(), "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const server = fakeServer();
    const dispatch = mount(server.request);
    await sendOffline(dispatch, threadId, "first");
    await sendOffline(dispatch, threadId, "second");
    expect(outbox.pending().map((one) => one.sendId)).toEqual([sendIdFor("first"), sendIdFor("second")]);

    server.flags.reachable = true;
    server.refuse.set(sendIdFor("first"), "conflict");
    await outbox.flush(dispatch);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(outbox.pending()).toEqual([]);
    expect([...server.stored.values()]).toEqual(["second"]);
    expect(failedComposerSends(draftId).map((one) => one.text)).toEqual(["first"]);
    stop();
  });

  it("is delivered once when Retry sends it after the server already stored the first attempt", async () => {
    const { threadId, draftId } = chat();
    const outbox = createOutbox(memoryPrefs(), "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const server = fakeServer();
    server.flags.storeButLoseAnswer = true;
    const dispatch = mount(server.request);
    await sendOffline(dispatch, threadId, "stored");
    for (let flushes = 0; flushes < OUTBOX_MAX_TRIES && outbox.pending().length; flushes++) {
      await outbox.flush(dispatch);
      await vi.advanceTimersByTimeAsync(120_000);
    }
    const [failed] = failedComposerSends(draftId);
    expect(failed?.sendId).toBe(sendIdFor("stored"));

    server.flags.storeButLoseAnswer = false;
    server.flags.reachable = true;
    const onError = vi.fn();
    dispatch({ type: "send", botId: "bot", threadId: failed!.threadId, text: failed!.requestText, sendId: failed!.sendId, onError });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(onError).not.toHaveBeenCalled();
    expect(server.stored.size, "one copy on the server").toBe(1);
    const sendIds = server.request.mock.calls.filter((call) => call[0] === SEND).map((call) => (JSON.parse(String(call[1]?.body)) as { sendId: string }).sendId);
    expect(new Set(sendIds), "every attempt and the Retry carry the one sendId").toEqual(new Set([failed!.sendId]));
    expect(outbox.pending()).toEqual([]);
    stop();
  });

  it("goes back to a room's own Not sent list, as words without the attachment markup, and only once", () => {
    const room = { kind: "group" as const, ownerId: "room", threadId: "room-thread", sendId: "send-room-0123456789", text: "look at this\n\n<attached-image path=\"uploads/a.png\" name=\"a.png\" />", mode: "goal" as const, at: 1 };
    handBackSend(room);
    handBackSend(room);
    expect(failedComposerSends("group:room:room-thread")).toEqual([expect.objectContaining({ sendId: room.sendId, text: "look at this", requestText: room.text, channelMode: "goal" })]);
  });
});
