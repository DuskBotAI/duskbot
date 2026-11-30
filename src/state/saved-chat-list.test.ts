// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { backgroundSyncing, initialState, reducer, StoreProvider, useStore, type AppState, type Bot, type Message } from "./store";
import { canMove, dataShown, savedChatListOf, SOURCE_MOVES, type DataSource, type SavedChatList } from "./saved-chat-list";
import { cacheEntry, createTranscriptCache, forgetTranscriptShelf, indexedDbShelf, transcriptShelfName, type SavedStart } from "./transcript-cache";
import { TranscriptShelfScope } from "./transcript-scope";
import { forgetChatsInFront } from "../lib/chat-in-front";
import { LAST_CONVERSATION_KEY } from "../lib/last-conversation";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Rows = Map<IDBValidKey, unknown>;

/** Just enough of IndexedDB for the shelf: databases of key-value stores, every request answered on a later tick, a
 * transaction done after its requests. An open of a name in `blocked` waits on an older tab and never succeeds. */
function memoryIndexedDb(blocked = new Set<string>()) {
  const databases = new Map<string, Map<string, { keyPath?: string; rows: Rows }>>();
  const opened: Array<{ onversionchange: null | (() => void); closed: boolean }> = [];
  const answer = <T,>(run: () => T) => {
    const req = { result: undefined as T | undefined, error: null, onsuccess: null as null | (() => void), onerror: null };
    setTimeout(() => { req.result = run(); req.onsuccess?.(); });
    return req;
  };
  const factory = {
    open(name: string) {
      const req = { result: undefined as unknown, error: null, onsuccess: null as null | (() => void), onerror: null, onupgradeneeded: null as null | (() => void), onblocked: null as null | (() => void) };
      setTimeout(() => {
        if (blocked.has(name)) return req.onblocked?.();
        const stores = databases.get(name) ?? new Map();
        databases.set(name, stores);
        const db = {
          onversionchange: null as null | (() => void),
          closed: false,
          close: () => { db.closed = true; },
          objectStoreNames: { contains: (store: string) => stores.has(store) },
          createObjectStore: (store: string, options?: { keyPath?: string }) => stores.set(store, { keyPath: options?.keyPath, rows: new Map() }),
          transaction: () => {
            const tx = { oncomplete: null as null | (() => void), onerror: null, onabort: null, error: null,
              objectStore: (store: string) => {
                const { keyPath, rows } = stores.get(store)!;
                return {
                  get: (key: IDBValidKey) => answer(() => structuredClone(rows.get(key))),
                  getAll: () => answer(() => [...rows.values()].map((row) => structuredClone(row))),
                  put: (value: Record<string, IDBValidKey>, key?: IDBValidKey) => rows.set(keyPath ? value[keyPath]! : key!, structuredClone(value)),
                  delete: (key: IDBValidKey) => rows.delete(key),
                  clear: () => rows.clear(),
                };
              } };
            setTimeout(() => setTimeout(() => tx.oncomplete?.()));
            return tx;
          },
        };
        opened.push(db);
        req.result = db;
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
    deleteDatabase(name: string) {
      return answer(() => databases.delete(name));
    },
  };
  return Object.assign(factory as unknown as IDBFactory, { opened });
}

const line = (id: string, text = id): Message => ({ id, role: "bot", kind: "text", text, at: 1 });
const bot = (id: string, name = id): Bot => ({
  id, threadId: `${id}-thread`, name, title: "", description: "", color: "green", notifications: true, unread: false,
  modelSelection: { instanceId: "fake", model: "fake" }, messages: [line(`${id}-preview`)], activeLeafId: `${id}-preview`,
});
const savedList = (): SavedChatList => savedChatListOf({ bots: [bot("one"), bot("two")], groups: [], sections: [] }, 1);
const start = (): SavedStart => ({ list: savedList(), selectedId: "one" });

it("moves from nothing to saved to fresh, or straight to fresh, and never back", () => {
  const moves: Array<[DataSource, DataSource]> = [];
  for (const from of Object.keys(SOURCE_MOVES) as DataSource[]) {
    for (const to of Object.keys(SOURCE_MOVES) as DataSource[]) if (canMove(from, to)) moves.push([from, to]);
  }
  expect(moves).toEqual([["none", "saved"], ["none", "fresh"], ["saved", "fresh"], ["fresh", "fresh"]]);

  const saved = reducer(initialState, { type: "savedChatList", start: start() });
  expect(saved).toMatchObject({ source: "saved", selectedId: "one" });
  expect(saved.hydrated).toBeUndefined();
  expect(dataShown(saved) && backgroundSyncing(saved)).toBe(true);
  const fresh = reducer(saved, { type: "hydrate", bots: [bot("one", "One renamed")], groups: [], computerControl: {} });
  expect(fresh).toMatchObject({ source: "fresh", hydrated: true });
  expect(fresh.bots.map((owner) => owner.name)).toEqual(["One renamed"]);
  expect(reducer(fresh, { type: "savedChatList", start: start() }), "a saved list never replaces fresh data").toBe(fresh);
  expect(reducer(initialState, { type: "hydrate", bots: [bot("one")], groups: [], computerControl: {} }).source).toBe("fresh");
});

it("saves each row without its transcript, with the newest lines its preview needs", () => {
  const long = { ...bot("one"), messages: Array.from({ length: 9 }, (_, index) => ({ ...line(`m${index}`), at: index })), transcriptLoaded: true };
  const [row] = savedChatListOf({ bots: [long], groups: [], sections: ["Work"] }, 1).bots;
  expect(row).toMatchObject({ messages: [], transcriptLoaded: false });
  expect(row!.previewMessages!.map((message) => message.id)).toEqual(["m5", "m6", "m7", "m8"]);
});

it("keeps a place's saved list to that place, and forgets it with the place", async () => {
  const factory = memoryIndexedDb();
  await indexedDbShelf(factory, "place-a")!.write([], [], savedList());
  expect(await indexedDbShelf(factory, "place-a")!.readList()).toMatchObject({ bots: [{ id: "one" }, { id: "two" }] });
  expect(await indexedDbShelf(factory, "place-b")!.readList()).toBeUndefined();
  expect(await indexedDbShelf(factory, null, async () => "env-a")!.readList()).toBeUndefined();
  await forgetTranscriptShelf("place-a", factory);
  expect(await indexedDbShelf(factory, "place-a")!.readList()).toBeUndefined();
});

it("keeps the page's own shelf to the server that wrote it, and off while the server does not say who it is", async () => {
  const factory = memoryIndexedDb();
  const server = (id: string | null) => async () => id;
  await indexedDbShelf(factory, null, server("env-a"))!.write([cacheEntry("one-thread", [line("one-old")], false, null, 1)], [], savedList());
  expect(await indexedDbShelf(factory, null, server("env-a"))!.readList()).toMatchObject({ bots: [{ id: "one" }, { id: "two" }] });
  await expect(indexedDbShelf(factory, null, server(null))!.readList()).rejects.toThrow();
  const other = indexedDbShelf(factory, null, server("env-b"))!;
  expect(await other.readList()).toBeUndefined();
  expect(await other.read()).toEqual([]);
  expect(await indexedDbShelf(factory, null, server("env-a"))!.readList()).toBeUndefined();
});

it("turns the shelf off when an older tab holds it open, and closes for a newer tab", async () => {
  const cache = createTranscriptCache(indexedDbShelf(memoryIndexedDb(new Set([transcriptShelfName("place-a")])), "place-a"), { delayMs: 0, opensOn: () => "one" });
  expect(await cache.started).toBeNull();
  await cache.loaded;
  cache.setEnabled(true);
  cache.remember("one-thread", [line("one-old")], false, null);
  await cache.flush();

  const factory = memoryIndexedDb();
  await indexedDbShelf(factory, "place-a")!.readList();
  factory.opened[0]!.onversionchange?.();
  expect(factory.opened[0]!.closed).toBe(true);
});

class FixtureEventSource {
  static opened: FixtureEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string; lastEventId?: string }) => void) | null = null;
  constructor(readonly url: string) { FixtureEventSource.opened.push(this); }
  close() {}
  send(frame: object) { this.onmessage?.({ data: JSON.stringify(frame), lastEventId: "fixture:1" }); }
}

let root: Root | undefined;
afterEach(() => {
  if (root) act(() => root!.unmount());
  root = undefined;
  FixtureEventSource.opened = [];
  vi.unstubAllGlobals();
  forgetChatsInFront();
});

/** A store over a device that saved `place`'s list and the open chat, with a server whose boot read answers only when
 * told and whose other reads fail. */
async function savedDevice(place: string | null, { scope = place, server = "env-a" }: { scope?: string | null; server?: string } = {}) {
  const factory = memoryIndexedDb();
  const saved = new Map<string, string>([[LAST_CONVERSATION_KEY, "one"]]);
  vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value), removeItem: () => {} });
  await indexedDbShelf(factory, place, place === null ? async () => "env-a" : null)!.write([cacheEntry("one-thread", [line("one-old"), line("one-preview")], false, "one-preview", 1)], [], savedList());
  vi.stubGlobal("indexedDB", factory);
  let boot!: (answer: Response) => void;
  const request = vi.fn((path: string) => path === "/.well-known/duskbot/environment"
    ? Promise.resolve(new Response(JSON.stringify({ environmentId: server })))
    : path.startsWith("/api/boot?")
    ? new Promise<Response>((resolve) => { boot = resolve; })
    : Promise.resolve(new Response(JSON.stringify({ error: "down" }), { status: 500 })));
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("EventSource", FixtureEventSource);
  let state!: AppState;
  function Probe() { ({ state } = useStore()); return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(TranscriptShelfScope, { value: scope }, createElement(StoreProvider, null, createElement(Probe)))));
  await vi.waitFor(() => expect(request.mock.calls.map(([path]) => path).some((path) => path.startsWith("/api/boot?"))).toBe(true));
  return { state: () => state, boot: (answer: Response) => act(async () => boot(answer)) };
}

it("draws the saved list and the open chat before the server answers, then takes the fresh snapshot in place", async () => {
  const app = await savedDevice("place-a");
  await vi.waitFor(() => expect(app.state().source).toBe("saved"));
  const shown = app.state();
  expect(shown.hydrated).toBeUndefined();
  expect(shown.bots.map((owner) => owner.name)).toEqual(["one", "two"]);
  const open = shown.bots.find((owner) => owner.id === "one")!;
  expect(open.messages.map((message) => message.id)).toEqual(["one-old", "one-preview"]);
  expect(backgroundSyncing(shown)).toBe(true);

  await app.boot(new Response(JSON.stringify({
    chat: { bots: [{ ...bot("one", "One renamed"), messages: [line("one-preview"), line("one-new")], activeLeafId: "one-new" }, bot("two")], groups: [], loadedThreads: ["one-thread"], cursor: "boot-1" },
  })));
  await vi.waitFor(() => expect(app.state().source).toBe("fresh"));
  const fresh = app.state().bots.find((owner) => owner.id === "one")!;
  expect(app.state().hydrated).toBe(true);
  expect(fresh.name).toBe("One renamed");
  expect(fresh.messages.map((message) => message.id)).toEqual(["one-preview", "one-new"]);
  expect(fresh.messages[0], "an unchanged message keeps its object, so its row does not draw again").toBe(open.messages[1]);
});

it("keeps the saved list on screen with the load error when the fresh read fails", async () => {
  const app = await savedDevice("place-a");
  await vi.waitFor(() => expect(app.state().source).toBe("saved"));
  await app.boot(new Response(JSON.stringify({ error: "down" }), { status: 500 }));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  await vi.waitFor(() => expect(app.state().loadFailed).toBe(true));
  expect(app.state()).toMatchObject({ source: "saved" });
  expect(app.state().bots.map((owner) => owner.id)).toEqual(["one", "two"]);
});

it("never shows another place's saved list", async () => {
  const app = await savedDevice("place-a", { scope: "place-b" });
  await act(async () => { await new Promise((done) => setTimeout(done, 20)); });
  expect(app.state().source).toBe("none");
  expect(app.state().bots).toEqual([]);
});

it("on the page's own shelf, shows a saved list only to the local workspace that saved it", async () => {
  const same = await savedDevice(null);
  await vi.waitFor(() => expect(same.state().source).toBe("saved"));
  act(() => root!.unmount());
  root = undefined;

  const other = await savedDevice(null, { server: "env-b" });
  await act(async () => { await new Promise((done) => setTimeout(done, 20)); });
  expect(other.state().source).toBe("none");
  expect(other.state().bots).toEqual([]);
});
