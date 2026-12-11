// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { backgroundSyncing, StoreProvider, useStore, type AppState, type BotAnnouncement } from "./store";
import { startBootReads } from "./boot-reads";
import { cacheEntry, preloadSavedStart } from "./transcript-cache";
import { TranscriptShelfScope } from "./transcript-scope";
import type { SavedChatList } from "./saved-chat-list";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FixtureEventSource {
  static opened: FixtureEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string; lastEventId?: string }) => void) | null = null;
  constructor(readonly url: string) { FixtureEventSource.opened.push(this); }
  close() {}
  send(frame: object, id = "fixture:1") { this.onmessage?.({ data: JSON.stringify(frame), lastEventId: id }); }
}

const bot: BotAnnouncement = {
  id: "fixture", threadId: "fixture-thread", name: "Fixture", title: "", description: "",
  notifications: true, unread: false, color: "green", modelSelection: { instanceId: "fake", model: "fake" },
  messages: [], tasks: [{ threadId: "fixture-thread", title: "Fixture", createdAt: 1 }],
};
const json = (body: unknown) => new Response(JSON.stringify(body));
let root: Root | undefined;

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = undefined;
  FixtureEventSource.opened = [];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shows live replies while startup settings and routines are still pending, and keeps newer settings", async () => {
  let finishConfig!: (response: Response) => void;
  let finishRoutines!: (response: Response) => void;
  const config = new Promise<Response>((resolve) => { finishConfig = resolve; });
  const routines = new Promise<Response>((resolve) => { finishRoutines = resolve; });
  const request = vi.fn(async (path: string) => {
    if (path === "/api/config") return config;
    if (path.startsWith("/api/routines?")) return routines;
    if (path.startsWith("/api/bots?")) return json({ bots: [bot], groups: [] });
    if (path === "/api/instances") return json({ instances: [] });
    if (path === "/api/webhooks") return json({ webhooks: [] });
    return json({});
  });
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", request);
  let state!: AppState;
  function Probe() { state = useStore().state; return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  const stream = FixtureEventSource.opened[0]!;
  await act(async () => {
    stream.send({ kind: "hello", resumed: false, cursor: "fixture:0" });
  });
  expect(state.hydrated).toBe(true);
  await act(async () => {
    stream.send({ kind: "message", threadId: bot.threadId, message: { id: "reply", at: 1, role: "bot", kind: "text", text: "Already here" } });
    stream.send({ kind: "config", profile: { name: "New profile", email: "fixture@example.test" } });
  });
  expect(state.bots[0]!.messages.map((message) => message.text)).toEqual(["Already here"]);
  expect(state.config?.profile?.name).toBe("New profile");
  expect(FixtureEventSource.opened).toHaveLength(1);

  await act(async () => {
    finishConfig(json({ profile: { name: "Stale profile", email: "fixture@example.test" } }));
    finishRoutines(json({ routines: [], runs: [] }));
  });
  expect(state.config?.profile?.name).toBe("New profile");
  expect(state.routinesLoadState).toBe("ready");
});

it("bounds startup reads and cancels pending snapshots when the workspace page leaves", async () => {
  const controller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
  const signals: AbortSignal[] = [];
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", vi.fn(async (path: string, init?: RequestInit) => {
    if (path === "/api/live/call" || path.startsWith("/api/boot?")) return json({});
    signals.push(init!.signal!);
    return new Promise<Response>((_resolve, reject) => {
      init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason), { once: true });
    });
  }));
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider)));
  await vi.waitFor(() => expect(FixtureEventSource.opened).toHaveLength(1));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  expect(signals).toHaveLength(6);
  expect(timeout.mock.calls.every(([milliseconds]) => milliseconds === 30_000)).toBe(true);
  await act(async () => root!.unmount());
  root = undefined;
  expect(signals.every((signal) => signal.aborted)).toBe(true);
});

const PERIPHERAL_READS = /^\/api\/(bots\?|instances|config|routines|notifications|webhooks)/;
const bootReply = (parts: object = {}) => json({
  chat: { bots: [bot], groups: [], loadedThreads: [bot.threadId], cursor: "boot-7" },
  instances: { instances: [{ instanceId: "fake", driverKind: "fake", displayName: "Fake" }] },
  config: { profile: { name: "Boot profile", email: "fixture@example.test" } },
  routines: { routines: [], runs: [] },
  notifications: { notifications: [] },
  webhooks: { webhooks: [] },
  ...parts,
});

async function mount(request: (path: string) => Promise<Response>) {
  const fetchMock = vi.fn(async (path: string, _init?: RequestInit) => request(path));
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", fetchMock);
  const app = { state: undefined as unknown as AppState, paths: () => fetchMock.mock.calls.map(([path]) => path) };
  function Probe() { app.state = useStore().state; return null; }
  return { app, render: () => act(async () => {
    root = createRoot(document.createElement("div"));
    root.render(createElement(StoreProvider, null, createElement(Probe)));
  }) };
}

it("desktop: the page's one boot read draws the chat and side data, and the stream resumes from its cursor", async () => {
  const { app, render } = await mount(async (path) => path.startsWith("/api/boot?") ? bootReply() : json({}));
  startBootReads();
  await render();
  await vi.waitFor(() => expect(app.state.hydrated).toBe(true));
  expect(app.paths().filter((path) => path.startsWith("/api/boot?"))).toEqual([expect.stringMatching(/^\/api\/boot\?messages=200&selected=[^&]*&since=\d+$/)]);
  expect(app.paths().filter((path) => PERIPHERAL_READS.test(path))).toEqual([]);
  expect(app.state.config?.profile?.name).toBe("Boot profile");
  expect(app.state.instances.map((instance) => instance.instanceId)).toEqual(["fake"]);
  expect(FixtureEventSource.opened.map((stream) => stream.url)).toEqual([expect.stringContaining("since=boot-7")]);
  await vi.waitFor(() => expect(backgroundSyncing(app.state)).toBe(false));
});

it("phone: the store asks for the boot read at mount, before the stream, and makes no separate reads", async () => {
  let answer!: (response: Response) => void;
  const { app, render } = await mount(async (path) => path.startsWith("/api/boot?") ? new Promise<Response>((done) => { answer = done; }) : json({}));
  await render();
  expect(app.paths()).toEqual([expect.stringMatching(/^\/api\/boot\?/)]);
  expect(FixtureEventSource.opened).toHaveLength(0);
  await act(async () => answer(bootReply()));
  await vi.waitFor(() => expect(app.state.hydrated).toBe(true));
  expect(app.paths().filter((path) => PERIPHERAL_READS.test(path))).toEqual([]);
  expect(FixtureEventSource.opened.map((stream) => stream.url)).toEqual([expect.stringContaining("since=boot-7")]);
});

it("an older server without the boot read: the chat snapshot, then each side read alone, syncing until they land", async () => {
  let finishConfig!: (response: Response) => void;
  const { app, render } = await mount(async (path) => {
    if (path.startsWith("/api/boot?")) return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    if (path.startsWith("/api/bots?")) return json({ bots: [bot], groups: [], loadedThreads: [bot.threadId], cursor: "snapshot-3" });
    if (path === "/api/config") return new Promise<Response>((done) => { finishConfig = done; });
    if (path === "/api/instances") return json({ instances: [] });
    if (path.startsWith("/api/routines?")) return json({ routines: [], runs: [] });
    if (path === "/api/webhooks") return json({ webhooks: [] });
    return json({});
  });
  await render();
  await vi.waitFor(() => expect(app.state.hydrated).toBe(true));
  expect(app.paths().filter((path) => PERIPHERAL_READS.test(path)).map((path) => path.split("?")[0]))
    .toEqual(["/api/bots", "/api/instances", "/api/config", "/api/routines", "/api/notifications", "/api/webhooks"]);
  expect(FixtureEventSource.opened.map((stream) => stream.url)).toEqual([expect.stringContaining("since=snapshot-3")]);
  expect(backgroundSyncing(app.state)).toBe(true);
  await act(async () => finishConfig(json({ profile: { name: "Late profile", email: "fixture@example.test" } })));
  await vi.waitFor(() => expect(backgroundSyncing(app.state)).toBe(false));
  expect(app.state.config?.profile?.name).toBe("Late profile");
});

// last in this file: the admin-scope refusal is remembered for the rest of the page's life
it("a refused boot part is handled as its own read's refusal: engines stop asking, settings are asked for again", async () => {
  const { app, render } = await mount(async (path) => {
    if (path.startsWith("/api/boot?")) return bootReply({
      instances: { refused: 403, error: "forbidden: this session lacks the admin scope" },
      config: { refused: 500, error: "config offline" },
    });
    if (path === "/api/config") return json({ profile: { name: "Retried profile", email: "fixture@example.test" } });
    return json({});
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await render();
  await vi.waitFor(() => expect(app.state.hydrated).toBe(true));
  expect(app.state.config).toBeNull();
  await vi.waitFor(() => expect(app.state.config?.profile?.name).toBe("Retried profile"), { timeout: 3_000 });
  expect(app.paths()).not.toContain("/api/instances");
  expect(app.state.instances).toEqual([]);
});

it("phone: with the place's saved chats read before the store mounts, its first frame draws them, before any answer", async () => {
  const savedBot = { ...bot, messages: [], transcriptLoaded: false, previewMessages: [{ id: "m2", role: "bot", kind: "text", text: "saved reply", at: 2 }] } as unknown as AppState["bots"][number];
  const transcript = cacheEntry(bot.threadId, [{ id: "m1", role: "user", kind: "text", text: "hi", at: 1 }, { id: "m2", role: "bot", kind: "text", text: "saved reply", at: 2 }], false, "m2", 2);
  const list: SavedChatList = { bots: [savedBot], groups: [], sections: [], savedAt: 2 };
  const shelf = { read: async () => [transcript], readList: async () => list, readOne: async () => transcript, write: async () => {} };
  const early = preloadSavedStart("place-1", () => bot.id, shelf)!;
  await early.started;
  let answer!: (response: Response) => void;
  const fetchMock = vi.fn(async (path: string) => path.startsWith("/api/boot?") ? new Promise<Response>((done) => { answer = done; }) : new Promise<Response>(() => {}));
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", fetchMock);
  const frames: AppState[] = [];
  function Probe() { frames.push(useStore().state); return null; }
  await act(async () => {
    root = createRoot(document.createElement("div"));
    root.render(createElement(TranscriptShelfScope, { value: "place-1" }, createElement(StoreProvider, null, createElement(Probe))));
  });
  const first = frames[0]!;
  expect(first.source).toBe("saved");
  expect(first.selectedId).toBe(bot.id);
  expect(first.bots[0]?.messages.map((message) => message.text)).toEqual(["hi", "saved reply"]);
  const drawn = first.bots[0]!.messages;

  const sent = { ...bot, messages: [{ id: "m1", role: "user", kind: "text", text: "hi", at: 1 }, { id: "m2", role: "bot", kind: "text", text: "saved reply", at: 2 }, { id: "m3", role: "bot", kind: "text", text: "newer", at: 3 }] };
  await act(async () => answer(bootReply({ chat: { bots: [sent], groups: [], loadedThreads: [bot.threadId], cursor: "boot-7" } })));
  await vi.waitFor(() => expect(frames.at(-1)!.hydrated).toBe(true));
  const fresh = frames.at(-1)!.bots[0]!.messages;
  expect(fresh.map((message) => message.text)).toEqual(["hi", "saved reply", "newer"]);
  expect(fresh[0], "rows the server did not change keep their objects, so they never draw again").toBe(drawn[0]);
  expect(fresh[1]).toBe(drawn[1]);
});

it("phone: a chat opened from the saved copy is marked read, with its New line, once the server says it is unread", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const task = { threadId: bot.threadId, title: "Fixture", createdAt: 1 };
  const savedBot = { ...bot, unread: false, tasks: [task], messages: [], transcriptLoaded: false } as unknown as AppState["bots"][number];
  const seen = [{ id: "m1", role: "user", kind: "text", text: "hi", at: 1 }, { id: "m2", role: "bot", kind: "text", text: "old reply", at: 2 }];
  const transcript = cacheEntry(bot.threadId, seen as never, false, "m2", 2);
  const shelf = { read: async () => [transcript], readList: async () => ({ bots: [savedBot], groups: [], sections: [], savedAt: 2 }), readOne: async () => transcript, write: async () => {} };
  await preloadSavedStart("place-unread", () => bot.id, shelf)!.started;
  let answer!: (response: Response) => void;
  const fetchMock = vi.fn(async (path: string, _init?: RequestInit) => path.startsWith("/api/boot?") ? new Promise<Response>((done) => { answer = done; }) : json({}));
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", fetchMock);
  const app = { state: undefined as unknown as AppState };
  function Probe() { app.state = useStore().state; return null; }
  await act(async () => {
    root = createRoot(document.createElement("div"));
    root.render(createElement(TranscriptShelfScope, { value: "place-unread" }, createElement(StoreProvider, null, createElement(Probe))));
  });
  expect(app.state.source).toBe("saved");
  expect(fetchMock.mock.calls.some(([path]) => path.endsWith("/read")), "the saved copy said read: nothing to mark").toBe(false);

  // a push arrived while the app was closed: the server has a newer reply and the chat unread
  const sent = { ...bot, unread: true, tasks: [{ ...task, unread: true, lastReadMessageId: "m2" }],
    messages: [...seen, { id: "m3", role: "bot", kind: "text", text: "the pushed reply", at: 3 }] };
  await act(async () => answer(bootReply({ chat: { bots: [sent], groups: [], loadedThreads: [bot.threadId], cursor: "boot-7" } })));
  await vi.waitFor(() => expect(app.state.hydrated).toBe(true));
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([path]) => path === `/api/bots/${bot.id}/read`)).toBe(true));
  expect(app.state.bots[0]!.unread).toBe(false);
  expect(app.state.unreadDivider).toEqual({ threadId: bot.threadId, messageId: "m3" });
  expect(app.state.mascotMotion, "the chat already on screen does not hop").toBeNull();
});

it("phone: a room opened from the saved copy is marked read, with its New line, once the server says it is unread", async () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const seen = [{ id: "r1", role: "user", kind: "text", text: "hi all", at: 1 }];
  const room = { id: "room-1", threadId: "room-thread", name: "Shop standup", memberIds: [bot.id], unread: false, lastReadMessageId: "r1" };
  const savedRoom = { ...room, messages: [], transcriptLoaded: false };
  const transcript = cacheEntry(room.threadId, seen as never, false, null, 2);
  const shelf = { read: async () => [transcript], readList: async () => ({ bots: [{ ...bot, messages: [], transcriptLoaded: false }], groups: [savedRoom], sections: [], savedAt: 2 }), readOne: async () => transcript, write: async () => {} };
  await preloadSavedStart("place-room", () => room.id, shelf)!.started;
  let answer!: (response: Response) => void;
  const fetchMock = vi.fn(async (path: string, _init?: RequestInit) => path.startsWith("/api/boot?") ? new Promise<Response>((done) => { answer = done; }) : json({}));
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", fetchMock);
  const app = { state: undefined as unknown as AppState };
  function Probe() { app.state = useStore().state; return null; }
  await act(async () => {
    root = createRoot(document.createElement("div"));
    root.render(createElement(TranscriptShelfScope, { value: "place-room" }, createElement(StoreProvider, null, createElement(Probe))));
  });
  expect(app.state.selectedId).toBe(room.id);
  const sent = { ...room, unread: true, messages: [...seen, { id: "r2", role: "bot", kind: "text", text: "the pushed reply", at: 3 }] };
  await act(async () => answer(bootReply({ chat: { bots: [bot], groups: [sent], loadedThreads: [bot.threadId, room.threadId], cursor: "boot-7" } })));
  await vi.waitFor(() => expect(fetchMock.mock.calls.some(([path]) => path === `/api/groups/${room.id}/read`)).toBe(true));
  expect(app.state.groups[0]!.unread).toBe(false);
  expect(app.state.unreadDivider).toEqual({ threadId: room.threadId, messageId: "r2" });
});
