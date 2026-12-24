import { afterEach, describe, expect, it, vi } from "vitest";

import type { ShimLoad } from "../../../shared/artifacts-bridge.ts";
import { kit } from "./protocol.ts";
import { shimConfig } from "./shim-page.ts";
import { shimMain } from "./shim.ts";

const PARENT = "https://artifacts.dusk.bot";
const NONCE = "abcdefghijklmnopqrstuv";
const LOAD: ShimLoad = { t: "load", v: 1, kind: "app", format: "html", source: "<p>hi</p>", title: "Hi", theme: "light", caps: ["links", "user"], user: null };

type Listener = (event: { source: unknown; origin: string; data: unknown; ports: MessagePort[] }) => void;

function fakeShim(input: { search?: string; hash?: string; ancestors?: string[] | null } = {}) {
  let clock = 0;
  const listeners: Listener[] = [];
  const parentPosts: Array<{ message: unknown; target: string }> = [];
  const frames: Array<{ attrs: Record<string, string>; srcdoc: string; contentWindow: { postMessage: ReturnType<typeof vi.fn> }; removed: boolean }> = [];
  const timers: Array<() => void> = [];
  const parent = { postMessage: (message: unknown, target: string) => parentPosts.push({ message, target }) };
  const win = {
    parent,
    location: {
      search: input.search ?? `?parent=${encodeURIComponent(PARENT)}`,
      hash: input.hash ?? `#n=${NONCE}`,
      pathname: "/shim/v1",
      ...(input.ancestors === null ? {} : { ancestorOrigins: input.ancestors ?? [PARENT] }),
    },
    history: { replaceState: vi.fn() },
    URLSearchParams,
    ArrayBuffer,
    performance: { now: () => clock },
    setTimeout: (run: () => void) => { timers.push(run); return timers.length; },
    addEventListener: (_type: string, listener: Listener) => listeners.push(listener),
    document: {
      createElement: () => {
        const frame = {
          attrs: {} as Record<string, string>,
          srcdoc: "",
          removed: false,
          contentWindow: { postMessage: vi.fn() },
          setAttribute(name: string, value: string) { this.attrs[name] = value; },
          remove() { this.removed = true; },
        };
        frames.push(frame);
        return frame;
      },
      body: { append: () => {} },
    },
  };
  const fill = vi.fn((_parts: unknown, load: ShimLoad) => `srcdoc for ${load.title}`);
  shimMain(shimConfig({ parents: [PARENT], mode: "opaque" }), win as never, kit, fill);
  const dispatch = (event: { source: unknown; origin?: string; data: unknown; ports?: MessagePort[] }) => {
    for (const listener of listeners) listener({ origin: "null", ports: [], ...event });
  };
  const channel = new MessageChannel();
  const fromParent: unknown[] = [];
  channel.port2.onmessage = (event) => fromParent.push(event.data);
  const connect = () => dispatch({ source: parent, origin: PARENT, data: { t: "dusk.shim.port", v: 1, n: NONCE }, ports: [channel.port1] });
  const flushPort = () => new Promise((resolve) => setTimeout(resolve, 20));
  return {
    win, parent, parentPosts, frames, fill, dispatch, connect, channel, fromParent, flushPort,
    tick: (ms: number) => { clock += ms; },
    runTimers: () => { const due = timers.splice(0); for (const run of due) run(); },
    toInner: () => frames.at(-1)!.contentWindow.postMessage.mock.calls.map((call) => call[0]),
    fromInner: (data: unknown) => dispatch({ source: frames.at(-1)!.contentWindow, data }),
  };
}

const opened: MessageChannel[] = [];
afterEach(() => { for (const channel of opened.splice(0)) { channel.port1.close(); channel.port2.close(); } });

async function loaded(load: ShimLoad = LOAD) {
  const shim = fakeShim();
  opened.push(shim.channel);
  shim.connect();
  shim.channel.port2.postMessage(load);
  await shim.flushPort();
  return shim;
}

describe("the handshake", () => {
  it("says hello only to an allowlisted parent, with that exact target origin", () => {
    const shim = fakeShim();
    expect(shim.parentPosts).toEqual([{ message: { t: "dusk.shim.hello", v: 1, n: NONCE }, target: PARENT }]);
    expect(shim.win.history.replaceState).toHaveBeenCalledWith(null, "", "/shim/v1?parent=https%3A%2F%2Fartifacts.dusk.bot");
  });

  it("renders nothing for a parent off the list, a missing or short nonce, or a framer that is not the parent", () => {
    for (const input of [
      { search: "?parent=https%3A%2F%2Fevil.example" },
      { search: "?parent=*" },
      { search: "" },
      { hash: "" },
      { hash: "#n=short" },
      { hash: `#n=${NONCE}&x=1` },
      { ancestors: ["https://evil.example"] },
      { ancestors: [] },
    ]) {
      const shim = fakeShim(input);
      expect(shim.parentPosts, JSON.stringify(input)).toEqual([]);
    }
    // a browser without ancestorOrigins still gets the frame-ancestors header
    expect(fakeShim({ ancestors: null }).parentPosts).toHaveLength(1);
  });

  it("takes the port only from the parent window, from the parent origin, with its nonce, once", async () => {
    const shim = fakeShim();
    opened.push(shim.channel);
    const stranger = new MessageChannel();
    opened.push(stranger);
    const strangerHeard: unknown[] = [];
    stranger.port2.onmessage = (event) => strangerHeard.push(event.data);
    const forged = [
      { source: {}, origin: PARENT, data: { t: "dusk.shim.port", v: 1, n: NONCE }, ports: [stranger.port1] },
      { source: shim.parent, origin: "https://evil.example", data: { t: "dusk.shim.port", v: 1, n: NONCE }, ports: [stranger.port1] },
      { source: shim.parent, origin: "null", data: { t: "dusk.shim.port", v: 1, n: NONCE }, ports: [stranger.port1] },
      { source: shim.parent, origin: PARENT, data: { t: "dusk.shim.port", v: 1, n: "wrongwrongwrongwrongwr" }, ports: [stranger.port1] },
      { source: shim.parent, origin: PARENT, data: { t: "dusk.shim.port", n: NONCE }, ports: [stranger.port1] },
      { source: shim.parent, origin: PARENT, data: { t: "dusk.shim.port", v: 1, n: NONCE }, ports: [] },
    ];
    for (const event of forged) shim.dispatch(event);
    await shim.flushPort();
    expect(strangerHeard).toEqual([]);
    shim.connect();
    await shim.flushPort();
    expect(shim.fromParent).toEqual([{ t: "ready" }]);
    shim.dispatch({ source: shim.parent, origin: PARENT, data: { t: "dusk.shim.port", v: 1, n: NONCE }, ports: [stranger.port1] });
    await shim.flushPort();
    expect(strangerHeard).toEqual([]);
  });

  it("ignores a load that does not come over the port", async () => {
    const shim = fakeShim();
    shim.dispatch({ source: shim.parent, origin: PARENT, data: LOAD });
    shim.dispatch({ source: {}, origin: "null", data: LOAD });
    expect(shim.frames).toEqual([]);
  });
});

describe("the artifact frame", () => {
  it("is an opaque srcdoc frame with the exact sandbox and permissions", async () => {
    const shim = await loaded();
    expect(shim.frames).toHaveLength(1);
    expect(shim.frames[0]!.attrs).toEqual({ sandbox: "allow-scripts allow-forms", allow: "fullscreen 'none'; clipboard-write 'none'", referrerpolicy: "no-referrer", title: "Hi" });
    expect(shim.frames[0]!.srcdoc).toBe("srcdoc for Hi");
  });

  it("refuses a malformed load and reports it", async () => {
    const shim = fakeShim();
    opened.push(shim.channel);
    shim.connect();
    shim.channel.port2.postMessage({ ...LOAD, caps: ["fs"] });
    await shim.flushPort();
    expect(shim.frames).toEqual([]);
    expect(shim.fromParent).toEqual([{ t: "ready" }, { t: "error", message: "The artifact could not be loaded." }]);
  });

  it("starts a fresh frame on a new load and drops replies meant for the old one", async () => {
    const shim = await loaded();
    shim.fromInner({ v: 1, id: "r1", cap: "user", op: "get" });
    await shim.flushPort();
    shim.channel.port2.postMessage({ ...LOAD, title: "Second" });
    await shim.flushPort();
    expect(shim.frames[0]!.removed).toBe(true);
    shim.channel.port2.postMessage({ v: 1, id: "s1", ok: true, result: "late" });
    await shim.flushPort();
    expect(shim.toInner()).toEqual([]);
  });
});

describe("requests from the artifact", () => {
  it("forwards a valid request under the shim's own id and maps the reply back", async () => {
    const shim = await loaded();
    shim.fromInner({ v: 1, id: "r7", cap: "links", op: "open", args: { url: "https://example.com" } });
    await shim.flushPort();
    expect(shim.fromParent.at(-1)).toEqual({ v: 1, id: "s1", cap: "links", op: "open", args: { url: "https://example.com" } });
    shim.channel.port2.postMessage({ v: 1, id: "s1", ok: false, error: { code: "consent_denied", message: "no" } });
    await shim.flushPort();
    expect(shim.toInner()).toEqual([{ v: 1, id: "r7", ok: false, error: { code: "consent_denied", message: "no" } }]);
    // a second reply to the same id goes nowhere
    shim.channel.port2.postMessage({ v: 1, id: "s1", ok: true });
    await shim.flushPort();
    expect(shim.toInner()).toHaveLength(1);
  });

  it("answers a capability the artifact was not given, without asking the parent", async () => {
    const shim = await loaded();
    shim.fromInner({ v: 1, id: "r1", cap: "db", op: "use" });
    await shim.flushPort();
    expect(shim.toInner()).toEqual([{ v: 1, id: "r1", ok: false, error: { code: "forbidden", message: "This artifact cannot use db here." } }]);
    expect(shim.fromParent).toEqual([{ t: "ready" }]);
  });

  it("answers a malformed request as invalid and an oversized one too", async () => {
    const shim = await loaded();
    shim.fromInner({ v: 1, id: "r1", cap: "links" });
    shim.fromInner({ v: 1, id: "r2", cap: "user", op: "get", args: { text: "x".repeat(1_100_000) } });
    shim.fromInner({ v: 2, cap: "user", op: "get" });
    await shim.flushPort();
    expect(shim.toInner().map((reply: { id: string; error: { code: string } }) => [reply.id, reply.error.code])).toEqual([["r1", "invalid"], ["r2", "invalid"]]);
    expect(shim.fromParent).toEqual([{ t: "ready" }]);
  });

  it("rate limits each capability, but not the use() that opens it", async () => {
    const shim = await loaded();
    shim.fromInner({ v: 1, id: "a", cap: "links", op: "use" });
    shim.fromInner({ v: 1, id: "b", cap: "links", op: "open", args: { url: "https://example.com" } });
    shim.fromInner({ v: 1, id: "c", cap: "links", op: "open", args: { url: "https://example.com" } });
    await shim.flushPort();
    expect(shim.toInner()).toEqual([{ v: 1, id: "c", ok: false, error: { code: "rate_limited", message: "Too many requests. Wait a moment." } }]);
    expect(shim.fromParent.filter((message) => (message as { cap?: string }).cap === "links")).toHaveLength(2);
    shim.tick(2_000);
    shim.fromInner({ v: 1, id: "d", cap: "links", op: "open", args: { url: "https://example.com" } });
    await shim.flushPort();
    expect(shim.fromParent.filter((message) => (message as { cap?: string }).cap === "links")).toHaveLength(3);
  });

  it("caps requests waiting on the parent", async () => {
    const shim = await loaded();
    for (let index = 0; index < 70; index++) { shim.tick(100); shim.fromInner({ v: 1, id: `u${index}`, cap: "user", op: "get" }); }
    await shim.flushPort();
    expect(shim.fromParent.filter((message) => (message as { cap?: string }).cap === "user")).toHaveLength(64);
    expect(shim.toInner().filter((reply: { error?: { code: string } }) => reply.error?.code === "rate_limited")).toHaveLength(6);
  });

  it("drops what other windows send, and floods past 200 a second", async () => {
    const shim = await loaded();
    shim.dispatch({ source: {}, data: { v: 1, id: "x", cap: "user", op: "get" } });
    shim.dispatch({ source: shim.parent, origin: PARENT, data: { v: 1, id: "x", cap: "user", op: "get" } });
    await shim.flushPort();
    expect(shim.fromParent).toEqual([{ t: "ready" }]);
    for (let index = 0; index < 250; index++) shim.fromInner({ v: 1, note: { t: "size", height: index } });
    shim.fromInner({ v: 1, id: "late", cap: "user", op: "get" });
    await shim.flushPort();
    expect(shim.fromParent.some((message) => (message as { id?: string }).id !== undefined)).toBe(false);
  });
});

describe("notes and events", () => {
  it("sends the latest size and background, and errors at the error rate, holding the rest", async () => {
    const shim = await loaded();
    shim.fromInner({ v: 1, note: { t: "size", height: 10 } });
    shim.fromInner({ v: 1, note: { t: "size", height: 30 } });
    shim.fromInner({ v: 1, note: { t: "bg", color: "url(x)" } });
    shim.fromInner({ v: 1, note: { t: "bg", color: "#111" } });
    shim.fromInner({ v: 1, note: { t: "rendered", ms: 40 } });
    for (let index = 0; index < 60; index++) shim.fromInner({ v: 1, note: { t: "error", message: `e${index}`, line: index + 1 } });
    shim.runTimers();
    await shim.flushPort();
    const notes = shim.fromParent.slice(1) as Array<{ t: string }>;
    expect(notes.filter((note) => note.t === "size")).toEqual([{ t: "size", height: 30 }]);
    expect(notes.filter((note) => note.t === "bg")).toEqual([{ t: "bg", color: "#111" }]);
    expect(notes.filter((note) => note.t === "rendered")).toEqual([{ t: "rendered", ms: 40 }]);
    expect(notes.filter((note) => note.t === "error")).toHaveLength(50);
    shim.tick(60_000);
    shim.runTimers();
    await shim.flushPort();
    expect((shim.fromParent.slice(1) as Array<{ t: string }>).filter((note) => note.t === "error")).toHaveLength(60);
  });

  it("passes the theme on, and an event only for a capability the artifact has", async () => {
    const shim = await loaded();
    shim.channel.port2.postMessage({ v: 1, ev: "theme", data: "dark" });
    shim.channel.port2.postMessage({ v: 1, ev: "room.peers", data: [] });
    shim.channel.port2.postMessage({ v: 1, ev: "theme", data: "javascript:" });
    await shim.flushPort();
    expect(shim.toInner()).toEqual([{ v: 1, ev: "theme", data: "dark" }]);
  });
});
