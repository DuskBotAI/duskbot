// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { retryLoad, StoreProvider, useStore, type AppState, type BotAnnouncement } from "./store";
import { WAKING_LOAD_MS } from "./waking-load";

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
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let root: Root | undefined;

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = undefined;
  FixtureEventSource.opened = [];
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("says the first chat load failed instead of loading for ever, and loads when asked again", async () => {
  let failing = true;
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    if (path.startsWith("/api/bots?")) return failing ? json({ error: "internal" }, 500) : json({ bots: [bot], groups: [] });
    if (path === "/api/instances") return json({ instances: [] });
    return json({});
  }));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let state!: AppState;
  function Probe() { state = useStore().state; return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.hydrated).toBeUndefined();
  expect(state.loadFailed).toBe(true);

  failing = false;
  await act(async () => { retryLoad(); await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.hydrated).toBe(true);
  expect(state.loadFailed).toBeUndefined();
  expect(state.bots.map((one) => one.name)).toEqual(["Fixture"]);
});

it("keeps asking every moment while the person's cloud wakes, without saying the load failed", async () => {
  let waking = true;
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    if (path.startsWith("/api/bots?")) return waking ? json({ error: "waking" }, 503) : json({ bots: [bot], groups: [] });
    if (path === "/api/instances") return json({ instances: [] });
    return json({});
  }));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let state!: AppState;
  function Probe() { state = useStore().state; return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.loadWaking).toBe(true);
  expect(state.loadFailed).toBeUndefined();

  waking = false;
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 1_600)); });
  expect(state.hydrated).toBe(true);
  expect(state.loadWaking).toBeUndefined();
  expect(state.bots.map((one) => one.name)).toEqual(["Fixture"]);
});

async function mountWaking(answer: (path: string) => Response) {
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    if (path.startsWith("/api/bots?")) return answer(path);
    if (path === "/api/instances") return json({ instances: [] });
    return json({});
  }));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const seen = { failed: false, waking: false };
  let state!: AppState;
  function Probe() { state = useStore().state; if (state.loadFailed) seen.failed = true; if (state.loadWaking) seen.waking = true; return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  return { seen, state: () => state };
}
const waited = async (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

it("waits out a cloud that takes 3 minutes to wake without ever saying the load failed, then shows the chats", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  const awakeAt = Date.now() + 180_000;
  const app = await mountWaking(() => Date.now() < awakeAt ? json({ error: "waking" }, 503) : json({ bots: [bot], groups: [] }));
  for (let at = 0; at < 178_000; at += 2_000) { await waited(2_000); expect(app.state().loadWaking).toBe(true); }
  await waited(6_000);
  expect(app.state().hydrated).toBe(true);
  expect(app.state().loadWaking).toBeUndefined();
  expect(app.seen.failed).toBe(false);
  expect(app.state().bots.map((one) => one.name)).toEqual(["Fixture"]);
});

it("stays waking when an answer times out in the middle of a wake", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  let calls = 0;
  const app = await mountWaking(() => {
    calls++;
    if (calls === 2) throw new DOMException("timed out", "TimeoutError");
    return calls < 4 ? json({ error: "waking" }, 503) : json({ bots: [bot], groups: [] });
  });
  await waited(10_000);
  expect(app.seen.failed).toBe(false);
  expect(app.state().hydrated).toBe(true);
});

it("says the load failed once a cloud has been waking for WAKING_LOAD_MS", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  const app = await mountWaking(() => json({ error: "waking" }, 503));
  for (let at = 0; at < WAKING_LOAD_MS - 5_000; at += 5_000) await waited(5_000);
  expect(app.seen.failed).toBe(false);
  expect(app.state().loadWaking).toBe(true);
  for (let at = 0; at < 30_000; at += 2_000) await waited(2_000);
  expect(app.state().loadFailed).toBe(true);
  // the failure stays while the reads go on behind it; asking again waits on the wake again
  for (let at = 0; at < 60_000; at += 2_000) { await waited(2_000); expect(app.state().loadFailed).toBe(true); }
  await act(async () => { retryLoad(); await vi.advanceTimersByTimeAsync(100); });
  expect(app.state().loadWaking).toBe(true);
  expect(app.state().loadFailed).toBeUndefined();
});

it("says the load failed at once for a cloud the edge will not wake", async () => {
  const app = await mountWaking(() => new Response("Unavailable", { status: 503 }));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(app.state().loadFailed).toBe(true);
  expect(app.seen.waking).toBe(false);
});

it.each([
  ["comes back online", () => window.dispatchEvent(new Event("online"))],
  ["is brought back to the front", () => document.dispatchEvent(new Event("visibilitychange"))],
])("loads the chats at once when the device %s after a failed first load, without waiting out the retry timer", async (_, wake) => {
  let failing = true;
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", vi.fn(async (path: string) => {
    if (path.startsWith("/api/bots?")) return failing ? json({ error: "internal" }, 500) : json({ bots: [bot], groups: [] });
    if (path === "/api/instances") return json({ instances: [] });
    return json({});
  }));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let state!: AppState;
  function Probe() { state = useStore().state; return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.loadFailed).toBe(true);

  failing = false;
  await act(async () => { wake(); await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.hydrated).toBe(true);
  expect(state.loadFailed).toBeUndefined();
});

it("leaves a first load that has not failed alone when the device comes back, so the fast first-chat start is never cut", async () => {
  const fetcher = vi.fn(async (path: string) => {
    if (path.startsWith("/api/bots?")) return json({ bots: [bot], groups: [] });
    if (path === "/api/instances") return json({ instances: [] });
    return json({});
  });
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", fetcher);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null)));
  const snapshotReads = () => fetcher.mock.calls.filter(([path]) => String(path).startsWith("/api/bots?")).length;
  const before = snapshotReads();
  await act(async () => { window.dispatchEvent(new Event("online")); document.dispatchEvent(new Event("visibilitychange")); await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(snapshotReads()).toBe(before);
});

it("reads the snapshot once on a start that did not fail, however often the device comes back while it loads and after", async () => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const fetcher = vi.fn(async (path: string) => {
    if (path.startsWith("/api/bots?")) { await held; return json({ bots: [bot], groups: [] }); }
    if (path === "/api/instances") return json({ instances: [] });
    return json({});
  });
  vi.stubGlobal("EventSource", FixtureEventSource);
  vi.stubGlobal("fetch", fetcher);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let state!: AppState;
  function Probe() { state = useStore().state; return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(StoreProvider, null, createElement(Probe))));
  await act(async () => { FixtureEventSource.opened[0]!.send({ kind: "hello", resumed: false, cursor: "fixture:0" }); });
  const snapshotReads = () => fetcher.mock.calls.filter(([path]) => String(path).startsWith("/api/bots?")).length;
  expect(snapshotReads()).toBe(1);
  const back = () => act(async () => { window.dispatchEvent(new Event("online")); document.dispatchEvent(new Event("visibilitychange")); await new Promise((resolve) => setTimeout(resolve, 10)); });
  await back();
  expect(snapshotReads()).toBe(1);
  release();
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(state.hydrated).toBe(true);
  await back();
  expect(snapshotReads()).toBe(1);
});
