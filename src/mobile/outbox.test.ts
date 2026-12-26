import { createElement, type Dispatch } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { failedComposerSends } from "@/lib/drafts";
import { initialState, StoreProvider, useStore, type Action } from "@/state/store";
import { installSendOutbox, type OutboxSend } from "@/state/send-outbox";
import { createOutbox, onBackOnline, OUTBOX_MAX_AGE_MS, OUTBOX_MAX_TRIES, replayAction } from "./outbox";

function memoryPrefs() {
  const values = new Map<string, string>();
  return { values, prefs: { get: async (key: string) => values.get(key) ?? null, set: async (key: string, value: string) => { values.set(key, value); }, remove: async (key: string) => { values.delete(key); } } };
}
const send = (sendId: string, at = 1_000): OutboxSend => ({ kind: "bot", ownerId: "bot", threadId: "thread", sendId, text: `text ${sendId}`, at });
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

afterEach(() => { initialState.bots = []; vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("outbox", () => {
  // the phone chat draws the shared composer, whose Not sent cards read this list for `bot:<bot>:<thread>`
  it("hands a message it gives up on to the chat's Not sent list, which the phone chat shows", async () => {
    const { prefs, values } = memoryPrefs();
    values.set("k", JSON.stringify([{ ...send("old", 1_000), tries: 1 }]));
    const outbox = createOutbox(prefs, "k", () => 1_000 + OUTBOX_MAX_AGE_MS);
    await outbox.ready;
    await outbox.flush(() => {});
    expect(outbox.pending()).toEqual([]);
    expect(failedComposerSends("bot:bot:thread")).toEqual([expect.objectContaining({ sendId: "old", text: "text old", threadId: "thread" })]);
  });

  it("keeps an unsent message across a restart and sends it again with the same sendId, oldest first, one at a time", async () => {
    const { prefs } = memoryPrefs();
    const first = createOutbox(prefs, "k", () => 2_000);
    await first.ready;
    first.hold(send("a"));
    first.hold(send("b"));
    expect(first.keep("a")).toBe(true);
    expect(first.keep("b")).toBe(true);
    await settle();

    const second = createOutbox(prefs, "k", () => 3_000);
    const dispatched: Action[] = [];
    await second.flush((action) => { dispatched.push(action); if ("sendId" in action && action.sendId) second.hold(send(action.sendId)); });
    expect(dispatched).toEqual([{ ...replayAction(send("a")), onError: expect.any(Function) }]);
    second.release("a");
    expect(dispatched.map((action) => "sendId" in action && action.sendId)).toEqual(["a", "b"]);
    second.release("b");
    expect(second.pending()).toEqual([]);
    await settle();
    expect(await prefs.get("k")).toBeNull();
  });

  it.each([
    { releaseBeforeLoad: false, expected: ["a", "b"] },
    { releaseBeforeLoad: true, expected: ["a"] },
  ])("keeps saved sends when a new send arrives during load (released before load: $releaseBeforeLoad)", async ({ releaseBeforeLoad, expected }) => {
    const { prefs, values } = memoryPrefs();
    values.set("k", JSON.stringify([{ ...send("a"), tries: 1 }]));
    let finishRead!: () => void;
    const reading = new Promise<void>((resolve) => { finishRead = resolve; });
    const delayedPrefs = { ...prefs, get: async (key: string) => {
      const saved = await prefs.get(key);
      await reading;
      return saved;
    } };

    const outbox = createOutbox(delayedPrefs, "k", () => 2_000);
    outbox.hold(send("b"));
    if (releaseBeforeLoad) outbox.release("b");
    finishRead();
    await outbox.ready;
    await settle();

    expect(outbox.pending().map(({ sendId }) => sendId)).toEqual(expected);
    expect(JSON.parse(values.get("k") ?? "[]").map((one: OutboxSend) => one.sendId)).toEqual(expected);
    const restarted = createOutbox(prefs, "k", () => 3_000);
    await restarted.ready;
    expect(restarted.pending().map(({ sendId }) => sendId)).toEqual(expected);
  });

  it("stops at a send that is lost again and picks up on the next flush", async () => {
    const { prefs } = memoryPrefs();
    const outbox = createOutbox(prefs, "k", () => 2_000);
    await outbox.ready;
    outbox.hold(send("a")); outbox.keep("a");
    outbox.hold(send("b")); outbox.keep("b");
    const dispatched: string[] = [];
    const dispatch = (action: Action) => { if ("sendId" in action && action.sendId) { dispatched.push(action.sendId); outbox.hold(send(action.sendId)); } };
    await outbox.flush(dispatch);
    expect(outbox.keep("a")).toBe(true);
    expect(dispatched).toEqual(["a"]);
    await outbox.flush(dispatch);
    expect(dispatched).toEqual(["a", "a"]);
  });

  it("hands a send back after too many tries or a day", async () => {
    const { prefs } = memoryPrefs();
    let now = 2_000;
    const outbox = createOutbox(prefs, "k", () => now);
    await outbox.ready;
    outbox.hold(send("a"));
    for (let i = 1; i < OUTBOX_MAX_TRIES; i++) expect(outbox.keep("a")).toBe(true);
    expect(outbox.keep("a")).toBe(false);
    outbox.hold(send("b", now));
    now += OUTBOX_MAX_AGE_MS;
    expect(outbox.keep("b")).toBe(false);
    expect(outbox.pending()).toEqual([]);
  });

  it("hands back the oldest waiting send at capacity and keeps an active delivery", async () => {
    const { prefs } = memoryPrefs();
    const handBack = vi.fn();
    const outbox = createOutbox(prefs, "k", () => 2_000, handBack);
    const dispatch = vi.fn();
    await outbox.flush(dispatch);
    outbox.hold(send("active"));
    for (let i = 0; i < 50; i++) {
      outbox.hold(send(String(i)));
      outbox.keep(String(i));
    }
    expect(handBack.mock.calls).toEqual([[send("0")]]);
    expect(dispatch.mock.calls).toEqual([[{ type: "optimisticMessageRemoved", threadId: "thread", sendId: "0" }]]);
    expect(outbox.pending()).toHaveLength(50);
    expect(outbox.pending()[0]).toEqual(send("active"));
    outbox.release("active");
    await new Promise((resolve) => setTimeout(resolve, 0));
    const reopened = createOutbox(prefs, "k", () => 2_000, handBack);
    await reopened.ready;
    expect(reopened.pending()).toEqual(Array.from({ length: 49 }, (_, i) => send(String(i + 1))));
    expect(handBack).toHaveBeenCalledOnce();
  });

  it("waits for a delivery result when every send is in flight", async () => {
    const { prefs } = memoryPrefs();
    const handBack = vi.fn();
    const outbox = createOutbox(prefs, "k", () => 2_000, handBack);
    await outbox.ready;
    for (let i = 0; i < 51; i++) outbox.hold(send(String(i)));
    expect(handBack).not.toHaveBeenCalled();
    outbox.keep("12");
    expect(handBack.mock.calls).toEqual([[send("12")]]);
    expect(outbox.pending()).toHaveLength(50);
  });

  it("applies the queue limit when saved sends arrive after a new send", async () => {
    const { prefs, values } = memoryPrefs();
    values.set("k", JSON.stringify(Array.from({ length: 50 }, (_, i) => ({ ...send(String(i)), threadId: "reopened", tries: 1 }))));
    const outbox = createOutbox(prefs, "k", () => 2_000);
    outbox.hold(send("new"));
    await outbox.ready;
    expect(failedComposerSends("bot:bot:reopened")).toEqual([expect.objectContaining({ sendId: "0", requestText: "text 0" })]);
    expect(outbox.pending()).toHaveLength(50);
    expect(outbox.pending().at(-1)).toEqual(send("new"));
  });

  it("ignores a saved list it cannot read", async () => {
    const { prefs, values } = memoryPrefs();
    values.set("k", "{not json");
    const outbox = createOutbox(prefs, "k");
    await outbox.ready;
    expect(outbox.pending()).toEqual([]);
    values.set("k", JSON.stringify([{ kind: "bot", ownerId: "bot" }]));
    const other = createOutbox(prefs, "k");
    await other.ready;
    expect(other.pending()).toEqual([]);
  });

  it("puts a new send behind one already waiting in its chat, and sends them in the order written", async () => {
    const { prefs } = memoryPrefs();
    const outbox = createOutbox(prefs, "k", () => 2_000);
    await outbox.ready;
    outbox.hold(send("a")); expect(outbox.keep("a")).toBe(true);
    const dispatched: string[] = [];
    const dispatch = (action: Action) => { if ("sendId" in action && action.sendId) { dispatched.push(action.sendId); outbox.hold(send(action.sendId)); } };
    outbox.hold(send("b"));
    expect(outbox.waitBehind("b")).toBe(true);
    outbox.hold({ ...send("other"), threadId: "elsewhere" });
    expect(outbox.waitBehind("other"), "another chat never waits").toBe(false);
    outbox.release("other");
    await outbox.flush(dispatch);
    expect(dispatched).toEqual(["a"]);
    outbox.release("a");
    expect(dispatched).toEqual(["a", "b"]);
    outbox.release("b");
    expect(outbox.pending()).toEqual([]);
  });

  it("tries again when the network returns, not only on resume, until stopped", () => {
    const network = new EventTarget();
    let resume: (() => void) | null = null;
    const run = vi.fn();
    const stop = onBackOnline({ onResume: (listener) => { resume = listener; return () => { resume = null; }; } }, run, network);
    network.dispatchEvent(new Event("online"));
    resume!();
    expect(run).toHaveBeenCalledTimes(2);
    stop();
    network.dispatchEvent(new Event("online"));
    expect(run).toHaveBeenCalledTimes(2);
    expect(resume).toBeNull();
  });
});

describe("the store with an outbox", () => {
  const SEND = "/api/bots/bot/messages";
  function mount(request: typeof fetch) {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", request);
    vi.stubGlobal("window", new EventTarget());
    let dispatch!: Dispatch<Action>;
    function Capture() { dispatch = useStore().dispatch; return null; }
    renderToStaticMarkup(createElement(StoreProvider, null, createElement(Capture)));
    return dispatch;
  }

  it("keeps a send whose answer never came, without giving the draft back, and releases one the server took", async () => {
    const { prefs } = memoryPrefs();
    const outbox = createOutbox(prefs, "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    let online = false;
    const dispatch = mount(vi.fn<typeof fetch>(async (path) => {
      if (path !== SEND) return new Response("{}");
      if (!online) throw new TypeError("Failed to fetch");
      return new Response(JSON.stringify({ ok: true, threadId: "thread", message: { id: "m1", role: "user", kind: "text", text: "hello", at: 1, sendId: "send-0123456789abcdef" } }), { status: 202 });
    }));
    const onError = vi.fn();
    dispatch({ type: "send", botId: "bot", threadId: "thread", text: "hello", sendId: "send-0123456789abcdef", onError });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(onError).not.toHaveBeenCalled();
    expect(outbox.pending().map((one) => one.sendId)).toEqual(["send-0123456789abcdef"]);
    online = true;
    await outbox.flush(dispatch);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(outbox.pending()).toEqual([]);
    stop();
  });

  it("holds a later send behind one already waiting in the outbox, and delivers both in the order written", async () => {
    const { prefs } = memoryPrefs();
    const outbox = createOutbox(prefs, "k", () => Date.now());
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    let online = false;
    const posted: string[] = [];
    const dispatch = mount(vi.fn<typeof fetch>(async (path, init) => {
      if (path !== SEND) return new Response("{}");
      if (!online) throw new TypeError("Failed to fetch");
      const { text, sendId } = JSON.parse(String(init?.body)) as { text: string; sendId: string };
      posted.push(text);
      return new Response(JSON.stringify({ ok: true, threadId: "thread", message: { id: `m-${sendId}`, role: "user", kind: "text", text, at: 1, sendId } }), { status: 202 });
    }));
    const onError = vi.fn();
    dispatch({ type: "send", botId: "bot", threadId: "thread", text: "first", sendId: "send-first-0123456789", onError });
    await vi.advanceTimersByTimeAsync(120_000);
    online = true;
    dispatch({ type: "send", botId: "bot", threadId: "thread", text: "second", sendId: "send-second-012345678", onError });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(posted, "the later send never overtakes the waiting one").toEqual([]);
    await outbox.flush(dispatch);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(posted).toEqual(["first", "second"]);
    expect(onError).not.toHaveBeenCalled();
    stop();
  });

  it("gives the draft back when the server refuses, and forgets the send", async () => {
    const { prefs } = memoryPrefs();
    const outbox = createOutbox(prefs, "k");
    await outbox.ready;
    const stop = installSendOutbox(outbox);
    const dispatch = mount(vi.fn<typeof fetch>(async (path) => path === SEND ? new Response(JSON.stringify({ error: "no" }), { status: 409 }) : new Response("{}")));
    const onError = vi.fn();
    dispatch({ type: "send", botId: "bot", threadId: "thread", text: "hello", sendId: "send-0123456789abcdee", onError });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(onError).toHaveBeenCalledOnce();
    expect(outbox.pending()).toEqual([]);
    stop();
  });
});
