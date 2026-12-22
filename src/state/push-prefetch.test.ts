// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { StoreProvider, useStore, type Action, type AppState, type Bot, type Message } from "./store";
import { openThread } from "./thread-navigation";
import { forgetChatsInFront } from "../lib/chat-in-front";
import { LAST_CONVERSATION_KEY } from "../lib/last-conversation";
import { pushedChat } from "../mobile/notification-taps";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FixtureEventSource {
  static opened: FixtureEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string; lastEventId?: string }) => void) | null = null;
  constructor(readonly url: string) { FixtureEventSource.opened.push(this); }
  close() {}
  send(frame: object) { this.onmessage?.({ data: JSON.stringify(frame), lastEventId: "fixture:1" }); }
}

const line = (id: string): Message => ({ id, role: "bot", kind: "text", text: id, at: 1 });
const bot = (id: string, tasks: Bot["tasks"] = [{ threadId: `${id}-thread`, title: id, createdAt: 1 }]): Bot => ({
  id, threadId: `${id}-thread`, name: id, title: "", description: "", color: "green", notifications: true, unread: false,
  modelSelection: { instanceId: "fake", model: "fake" }, messages: [line(`${id}-preview`)], activeLeafId: `${id}-preview`, tasks,
});
// "two" has a second conversation, unread, that a routine just answered in
const twoTasks = (extra: Bot["tasks"] = []) => [{ threadId: "two-thread", title: "two", createdAt: 1 }, { threadId: "two-task", title: "Report", createdAt: 2, updatedAt: 5, unread: true }, ...(extra ?? [])];
const two = (extra: Bot["tasks"] = []) => ({ ...bot("two", twoTasks(extra)), unread: true });
const notify = (threadId: string, botId = "two") => ({ kind: "notify", notification: { id: `n-${threadId}`, at: 5, read: false, kind: "done", botId, botName: botId, threadId, title: botId, body: "New message" } });
const json = (body: unknown) => new Response(JSON.stringify(body));
let root: Root | undefined;

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = undefined;
  FixtureEventSource.opened = [];
  vi.unstubAllGlobals();
  forgetChatsInFront();
});

/** A running app on "one", whose other chats are all current but for "two"'s report. */
async function fixture({ failThreads = false, holdBulk = false, extraTasks = [] as NonNullable<Bot["tasks"]> } = {}) {
  const saved = new Map<string, string>([[LAST_CONVERSATION_KEY, "one"]]);
  vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
  const pending = new Map<string, (body: unknown) => void>();
  const request = vi.fn(async (path: string, init?: RequestInit) => {
    if (path.startsWith("/api/bots?")) return json({ bots: [bot("one"), two(extraTasks), bot("three")], groups: [], loadedThreads: holdBulk ? ["one-thread", "two-thread"] : ["one-thread", "two-thread", "three-thread"] });
    if (path.startsWith("/api/threads/") && failThreads) throw new TypeError("Failed to fetch");
    if (path.startsWith("/api/threads/") || (path.startsWith("/api/bots/") && init?.method === "POST") || path.startsWith("/api/transcripts?")) {
      return new Promise<Response>((resolve, reject) => {
        pending.set(path, (body) => resolve(json(body)));
        init?.signal?.addEventListener("abort", () => reject(init.signal!.reason), { once: true });
      });
    }
    if (path === "/api/instances") return json({ instances: [] });
    if (path.startsWith("/api/routines?")) return json({ routines: [], runs: [] });
    if (path === "/api/webhooks") return json({ webhooks: [] });
    return json({});
  });
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("EventSource", FixtureEventSource);
  let state!: AppState;
  let dispatch!: (action: Action) => void;
  function Probe() { ({ state, dispatch } = useStore()); return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  const stream = FixtureEventSource.opened[0]!;
  await act(async () => { stream.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  await vi.waitFor(() => expect(state.hydrated).toBe(true));
  const calls = (match: (path: string, init?: RequestInit) => boolean) => request.mock.calls.filter(([path, init]) => match(String(path), init));
  return {
    state: () => state, calls,
    send: (frame: object) => act(async () => { stream.send(frame); }),
    answer: (path: string, body: unknown) => act(async () => { pending.get(path)?.(body); }),
    open: (threadId: string) => act(async () => { openThread(dispatch, { botId: "two", threadId }, state); }),
    marksRead: () => calls((path, init) => init?.method === "POST" && path.endsWith("/read")),
  };
}

const REPORT = "/api/threads/two-task/messages?limit=200";
const reportTask = (state: AppState) => state.bots.find((owner) => owner.id === "two")!.tasks!.find((task) => task.threadId === "two-task")!;

it("reads a notified chat into the cache, so opening it from the notification shows the reply with no loading", async () => {
  const app = await fixture();
  await app.send(notify("two-task"));
  expect(app.calls((path) => path === REPORT)).toHaveLength(1);
  await app.answer(REPORT, { messages: [line("report-ask"), line("report-reply")], hasMore: false, activeLeafId: "report-reply" });
  expect(reportTask(app.state()).unread, "a read ahead marks nothing read").toBe(true);
  expect(app.state().bots.find((owner) => owner.id === "two")!.unread).toBe(true);
  expect(app.marksRead()).toHaveLength(0);

  await app.open("two-task");
  // the switch's own answer has not come back: what shows is the cache
  expect(app.calls((path, init) => init?.method === "POST" && path.startsWith("/api/bots/two/tasks/two-task"))).toHaveLength(1);
  const shown = app.state().bots.find((owner) => owner.id === "two")!;
  expect(shown.threadId).toBe("two-task");
  expect(shown.messages.map((message) => message.id)).toEqual(["report-ask", "report-reply"]);
  expect(shown.transcriptLoaded).toBe(true);
  expect(app.calls((path) => path === REPORT), "opening reads nothing again").toHaveLength(1);
});

it("reads a chat once however many notifications and pushes name it while the read is on its way", async () => {
  const app = await fixture();
  await app.send(notify("two-task"));
  await app.send(notify("two-task"));
  await app.send({ ...notify("two-task"), notification: { ...notify("two-task").notification, id: "n-again" } });
  expect(app.calls((path) => path === REPORT)).toHaveLength(1);
  await app.answer(REPORT, { messages: [line("report-reply")], hasMore: false, activeLeafId: "report-reply" });
  await app.send({ ...notify("two-task"), notification: { ...notify("two-task").notification, id: "n-after" } });
  expect(app.calls((path) => path === REPORT), "a chat the cache holds current is not read again").toHaveLength(1);
});

it("never reads a chat the start-up bulk read is already bringing, so start-up stays one bulk read", async () => {
  const app = await fixture({ holdBulk: true });
  await vi.waitFor(() => expect(app.calls((path) => path.startsWith("/api/transcripts?"))).toHaveLength(1));
  await app.send(notify("three-thread", "three"));
  expect(app.calls((path) => path.startsWith("/api/threads/three-thread"))).toHaveLength(0);
  expect(app.calls((path) => path.startsWith("/api/transcripts?"))).toHaveLength(1);
});

it("leaves the chat on screen alone", async () => {
  const app = await fixture();
  await app.send(notify("one-thread", "one"));
  expect(app.calls((path) => path.startsWith("/api/threads/"))).toHaveLength(0);
});

it("drops a read that lands after the person opened the chat, and stays quiet when it fails", async () => {
  const app = await fixture();
  await app.send(notify("two-task"));
  await app.open("two-task");
  await app.answer(REPORT, { messages: [line("late")], hasMore: false, activeLeafId: "late" });
  expect(app.state().bots.find((owner) => owner.id === "two")!.messages.map((message) => message.id)).not.toContain("late");

  root!.unmount();
  root = undefined;
  FixtureEventSource.opened = [];
  const offline = await fixture({ failThreads: true });
  await offline.send(notify("two-task"));
  await act(async () => { await new Promise((done) => setTimeout(done, 10)); });
  expect(offline.state().error).toBeFalsy();
  await offline.open("two-task");
  // opened the usual way: the switch reads it, nothing was shown from a cache
  expect(offline.calls((path, init) => init?.method === "POST" && path.startsWith("/api/bots/two/tasks/two-task"))).toHaveLength(1);
  expect(offline.state().bots.find((owner) => owner.id === "two")!.switchingTo).toBe("two-task");
  expect(reportTask(offline.state()).unread).toBe(true);
});

it("takes the chat from a push the running phone app hears, and nothing from a read or badge push", () => {
  expect(pushedChat({ aps: {}, dusk: { kind: "done", botId: "two", threadId: "two-task", id: "n-1" } })).toEqual({ threadId: "two-task", botId: "two" });
  expect(pushedChat({ dusk: "1", kind: "mention", groupId: "room", botId: "two", threadId: "room-thread", environmentId: "env-1" }))
    .toEqual({ threadId: "room-thread", botId: "two", groupId: "room", environmentId: "env-1" });
  expect(pushedChat({ aps: { "content-available": 1 }, dusk: { kind: "read", botId: "two", threadId: "two-task", ids: "n-1" } })).toBeNull();
  expect(pushedChat({ dusk: "1", kind: "badge", botId: "x", threadId: "x", badge: "2" })).toBeNull();
  expect(pushedChat({ bot: "two", thread: "two-task" })).toBeNull();
});

const SWITCH = (threadId: string) => `/api/bots/two/tasks/${threadId}?messages=200`;
const on = (threadId: string, messages: Message[]) => ({ bot: { ...two(), threadId, messages, activeLeafId: messages.at(-1)?.id ?? null } });
const shownTwo = (state: AppState) => state.bots.find((owner) => owner.id === "two")!;

it("never lets a slow read land over a chat that was opened and moved on while it was out", async () => {
  const app = await fixture();
  await app.send(notify("two-task"));
  await app.open("two-task");
  await app.answer(SWITCH("two-task"), on("two-task", [line("report-ask"), line("report-reply"), line("report-newer")]));
  await app.send({ kind: "message", threadId: "two-task", message: { ...line("report-newest"), parentId: "report-newer" } });
  await app.open("two-thread");
  await app.answer(SWITCH("two-thread"), on("two-thread", [line("two-preview")]));
  // the read the notification started finally answers, with the chat as it was before any of that
  await app.answer(REPORT, { messages: [line("report-ask"), line("report-reply")], hasMore: false, activeLeafId: "report-reply" });
  await app.open("two-task");
  const reopened = shownTwo(app.state());
  expect(reopened.threadId).toBe("two-task");
  expect(reopened.activeLeafId).toBe("report-newest");
  expect(reopened.messages.map((message) => message.id)).toEqual(["report-ask", "report-reply", "report-newer", "report-newest"]);
});

it("does not hold a chat current while its turn is still running, so its open reads it the usual way", async () => {
  const busy = { threadId: "busy-task", title: "Asks", createdAt: 3, updatedAt: 6, unread: true, busy: true };
  const app = await fixture({ extraTasks: [busy] });
  await app.send({ ...notify("busy-task"), notification: { ...notify("busy-task").notification, kind: "approval" } });
  expect(app.calls((path) => path.startsWith("/api/threads/busy-task")), "a turn mid-way is not read ahead").toHaveLength(0);

  // a turn that starts while the read is out
  await app.send(notify("two-task"));
  await app.send({ kind: "bot", bot: { ...two([busy]), tasks: twoTasks([busy]).map((task) => task.threadId === "two-task" ? { ...task, busy: true } : task) } });
  await app.answer(REPORT, { messages: [line("report-ask"), line("report-half")], hasMore: false, activeLeafId: "report-half" });
  await app.open("two-task");
  const opening = shownTwo(app.state());
  expect(opening.switchingTo).toBe("two-task");
  expect(opening.messages.map((message) => message.id)).not.toContain("report-half");
});

it("reads at most four notified chats at once and each one once, however many notifications arrive", async () => {
  const many = Array.from({ length: 50 }, (_, index) => ({ threadId: `t-${index}`, title: `T${index}`, createdAt: 10 + index, unread: true }));
  const app = await fixture({ extraTasks: many });
  for (let round = 0; round < 2; round += 1) {
    for (const task of many) await app.send({ ...notify(task.threadId), notification: { ...notify(task.threadId).notification, id: `n-${task.threadId}-${round}` } });
  }
  const reads = app.calls((path) => path.startsWith("/api/threads/t-"));
  expect(reads).toHaveLength(4);
  expect(new Set(reads.map(([path]) => path)).size).toBe(4);
});
