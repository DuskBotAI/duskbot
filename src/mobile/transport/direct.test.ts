import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DirectRefusedError, resendableSend, withDirect } from "./direct";
import type { DirectConn } from "./direct-rtc";
import { frameGuard, type RelayChannel, type RelayFrame } from "./relay";
import { BearerEventSource, relayFetch, RESUME_MS } from "./transport";

const agentPath = "../../../apps/link-service/agent.mjs";
const agent = await import(agentPath);
const key = randomBytes(32);
const channel = "phoneaaaaa";
const big = randomBytes(1024 * 1024);
const until = async (check: () => boolean, ms = 8000) => {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error("timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

let server: Server | null = null;
const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const clean of cleanups.splice(0)) await clean();
  if (server) { server.closeAllConnections(); await new Promise((resolve) => server!.close(resolve)); server = null; }
});

/** the dusk bot server behind the agent: /slow answers after 2 s */
async function app() {
  const seen: Array<{ method: string; url: string; body: number; lastEventId?: string }> = [];
  server = createServer((req, res) => {
    let body = 0;
    req.on("data", (chunk: Buffer) => { body += chunk.length; });
    req.on("end", () => {
      const lastEventId = req.headers["last-event-id"];
      seen.push({ method: req.method!, url: req.url!, body, ...(typeof lastEventId === "string" ? { lastEventId } : {}) });
      const answer = () => {
        if (req.url === "/big") { res.writeHead(200, { "content-type": "application/octet-stream" }); res.end(big); return; }
        if (req.url === "/events-direct") { res.writeHead(200, { "content-type": "text/event-stream" }); res.write("data: direct\n\n"); return; }
        if (req.url === "/events-numbered") { res.writeHead(200, { "content-type": "text/event-stream" }); res.write("id: s:4\ndata: one\n\nid: s:5\ndata: half"); return; }
        if (req.url === "/partial") { res.writeHead(200, { "content-type": "text/plain" }); res.write("part"); return; }
        res.writeHead(200, { "content-type": "text/plain" });
        res.end(`direct ${req.method} ${req.url} ${body}`);
      };
      if (req.url === "/reset") req.socket.destroy();
      else if (req.url?.startsWith("/slow") || req.url?.endsWith("/messages")) setTimeout(answer, 2000); else answer();
    });
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  return { seen, port: (server!.address() as AddressInfo).port };
}

/** a connection to the real agent's direct server (serveDirect) over an in-memory pipe, which a test can cut */
function pipe(port: number) {
  const toAgent = new PassThrough(), fromAgent = new PassThrough();
  const closes = new Set<(reason: string) => void>();
  let ended = false;
  const cut = () => {
    if (ended) return;
    ended = true;
    toAgent.end();
    fromAgent.destroy();
    for (const listener of closes) listener("cut");
  };
  agent.serveDirect({ input: toAgent, output: fromAgent, id: channel, key: key.toString("base64url"), server: { host: "127.0.0.1", port }, guard: agent.frameGuard(), log: () => {}, serving: { controls: false } });
  let heldUntil = 0;
  const conn: DirectConn = {
    path: "direct",
    send(bytes) { if (!ended) toAgent.write(Buffer.from(bytes)); },
    room: async () => {},
    onData(listener) {
      fromAgent.on("data", (chunk: Buffer) => {
        const wait = heldUntil - Date.now();
        if (wait > 0) setTimeout(() => listener(new Uint8Array(chunk)), wait); else listener(new Uint8Array(chunk));
      });
    },
    onClose(listener) { closes.add(listener); },
    close: cut,
  };
  return { conn, cut, hold: (ms: number) => { heldUntil = Date.now() + ms; } };
}

function fakeRelay(control?: RelayChannel["control"]) {
  const request = vi.fn(async (method: string, path: string, _headers?: HeadersInit, _body?: Uint8Array | null, signal?: AbortSignal) => {
    if (path === "/events") {
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode("data: relay\n\n"));
        signal?.addEventListener("abort", () => controller.error(signal.reason), { once: true });
      } }), { headers: { "content-type": "text/event-stream" } });
    }
    return new Response(`relay ${method} ${path}`);
  });
  return { request, close: vi.fn(), control: control ?? vi.fn(async (): Promise<RelayFrame> => ({ t: "ctl", r: "x", ok: false, error: "unused" })) };
}

function linked(relay: ReturnType<typeof fakeRelay>, connect: () => Promise<DirectConn>, extra: Partial<Parameters<typeof withDirect>[1]> = {}) {
  const linkedChannel = withDirect(relay, { channel, key, guard: frameGuard(), connect, linkOptions: { backoff: [50] }, ...extra });
  cleanups.push(() => linkedChannel.close());
  return linkedChannel;
}

describe("the phone's direct link", () => {
  it("takes requests once the agent says hello: small, a 1 MB download (acked) and an upload, none over the relay", async () => {
    const { seen, port } = await app();
    const relay = fakeRelay();
    const phone = linked(relay, async () => pipe(port).conn);
    await until(() => phone.direct!.ready());
    expect(await (await phone.request("GET", "/fast")).text()).toBe("direct GET /fast 0");
    const download = new Uint8Array(await (await phone.request("GET", "/big")).arrayBuffer());
    expect(Buffer.from(download).equals(big)).toBe(true);
    const upload = randomBytes(300_000);
    const progress: number[] = [];
    expect(await (await phone.request("POST", "/up", { "content-type": "application/octet-stream" }, upload, undefined, (sent) => progress.push(sent))).text()).toBe("direct POST /up 300000");
    expect(progress.at(-1)).toBe(300_000);
    expect(relay.request).not.toHaveBeenCalled();
    expect(phone.stats).toMatchObject({ direct: 3, relay: 0 });
    expect(seen.map((entry) => entry.url)).toEqual(["/fast", "/big", "/up"]);
  });

  it("waits before its first dial, so the app's first requests have the relay to themselves", async () => {
    const { port } = await app();
    const relay = fakeRelay();
    const connect = vi.fn(async () => pipe(port).conn);
    const started = Date.now();
    const phone = linked(relay, connect, { dialAfterMs: 300 });
    expect(await (await phone.request("GET", "/first")).text()).toBe("relay GET /first");
    expect(connect).not.toHaveBeenCalled();
    await until(() => phone.direct!.ready());
    expect(Date.now() - started).toBeGreaterThanOrEqual(300);
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it("sends an unanswered GET again over the relay when the link is cut, and never a POST", async () => {
    const { seen, port } = await app();
    const relay = fakeRelay();
    let current: ReturnType<typeof pipe> | null = null;
    const phone = linked(relay, async () => (current = pipe(port)).conn);
    await until(() => phone.direct!.ready());
    const get = phone.request("GET", "/slow-get");
    const post = phone.request("POST", "/slow-post", { "content-type": "text/plain" }, new TextEncoder().encode("once"));
    await until(() => seen.length === 2);
    current!.cut();
    expect(await (await get).text()).toBe("relay GET /slow-get");
    await expect(post).rejects.toThrow("The connection to your server changed. Try again.");
    expect(relay.request).toHaveBeenCalledTimes(1);
    expect(phone.stats).toMatchObject({ replayed: 1 });
    // the link comes back by itself and new requests go direct again
    await until(() => phone.direct!.ready());
    expect(await (await phone.request("GET", "/fast")).text()).toBe("direct GET /fast 0");
  });

  it("a jittery link silent for 6 s, then catching up, stays up: only longer silence means it is gone", { timeout: 20_000 }, async () => {
    const { port } = await app();
    const relay = fakeRelay();
    let current: ReturnType<typeof pipe> | null = null;
    const connect = vi.fn(async () => (current = pipe(port)).conn);
    const phone = linked(relay, connect, { linkOptions: { backoff: [50], pingMs: 500 } });
    await until(() => phone.direct!.ready());
    current!.hold(6000);
    await new Promise((resolve) => setTimeout(resolve, 7000));
    expect(connect).toHaveBeenCalledTimes(1);
    expect(phone.direct!.ready()).toBe(true);
  });

  it("a link silent past PING_WARY_MS takes no new requests and its event stream moves to the relay, without being dropped", { timeout: 20_000 }, async () => {
    const { port } = await app();
    const relay = fakeRelay();
    let current: ReturnType<typeof pipe> | null = null;
    const connect = vi.fn(async () => (current = pipe(port)).conn);
    const phone = linked(relay, connect, { linkOptions: { backoff: [50], pingMs: 500 } });
    await until(() => phone.direct!.ready());
    const events = await phone.request("GET", "/events-direct", { accept: "text/event-stream" });
    const reader = events.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: direct\n\n");
    current!.hold(7000);
    const quietAt = Date.now();
    await expect(reader.read()).rejects.toMatchObject({ name: "StreamMovedError" });
    expect(Date.now() - quietAt).toBeLessThan(6500);
    expect(await (await phone.request("GET", "/during")).text()).toBe("relay GET /during");
    await new Promise((resolve) => setTimeout(resolve, 3000));
    expect(connect).toHaveBeenCalledTimes(1);
  });

  describe("cut after the answer began", () => {
    const text = (value: string) => new TextEncoder().encode(value);
    async function cuttable(relay = fakeRelay()) {
      const { seen, port } = await app();
      let current: ReturnType<typeof pipe> | null = null;
      const connect = vi.fn(async () => {
        if (current) throw new Error("no direct path");
        return (current = pipe(port)).conn;
      });
      const phone = linked(relay, connect);
      await until(() => phone.direct!.ready());
      return { seen, relay, phone, cut: () => current!.cut() };
    }
    function listen(phone: RelayChannel) {
      const source = new BearerEventSource("/events-numbered", undefined, { url: "https://mobile-relay.invalid/events-numbered", token: "t", fetch: relayFetch(phone, "t") });
      cleanups.push(() => source.close());
      const open = vi.fn(), error = vi.fn(), heard: string[] = [];
      source.onopen = open;
      source.onerror = error;
      source.onmessage = (event) => heard.push(event.data);
      return { source, open, error, heard };
    }
    const resumedFrom = (relay: ReturnType<typeof fakeRelay>) => relay.request.mock.calls.map(([, , headers]) => new Headers(headers).get("last-event-id"));

    it("an event stream opens again over the relay from its last whole event, with no error or second open", async () => {
      const { seen, relay, phone, cut } = await cuttable();
      relay.request.mockImplementation(async () => new Response(new ReadableStream({ start(controller) { controller.enqueue(text("id: s:5\ndata: two\n\n")); } }), { headers: { "content-type": "text/event-stream" } }));
      const { source, open, error, heard } = listen(phone);
      await until(() => heard.length === 1);
      cut();
      await until(() => heard.length === 2 || error.mock.calls.length > 0);
      expect(error).not.toHaveBeenCalled();
      expect(heard).toEqual(["one", "two"]);
      expect(open).toHaveBeenCalledOnce();
      expect(source.readyState).toBe(source.OPEN);
      expect(resumedFrom(relay)).toEqual(["s:4"]);
      expect(seen).toHaveLength(1);
    });

    it("an event stream with no way left shows as lost after one try", async () => {
      const { relay, phone, cut } = await cuttable();
      relay.request.mockRejectedValue(new Error("offline"));
      const { source, error, heard } = listen(phone);
      await until(() => heard.length === 1);
      cut();
      await until(() => error.mock.calls.length > 0);
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(error).toHaveBeenCalledOnce();
      expect(source.readyState).toBe(source.CLOSED);
      expect(resumedFrom(relay)).toEqual(["s:4"]);
    });

    it("an event stream whose relay never answers shows as lost once RESUME_MS is over", async () => {
      const { relay, phone, cut } = await cuttable();
      relay.request.mockImplementation((_method, _path, _headers, _body, signal) => new Promise((_resolve, reject) => signal?.addEventListener("abort", () => reject(signal.reason), { once: true })));
      const { error, heard } = listen(phone);
      await until(() => heard.length === 1);
      cut();
      await until(() => error.mock.calls.length > 0, RESUME_MS + 2000);
      expect(error).toHaveBeenCalledOnce();
      expect(relay.request).toHaveBeenCalledOnce();
    });

    it("an event stream cut again and again with nothing new stops trying", async () => {
      const { port } = await app();
      const relay = fakeRelay();
      const pipes: Array<ReturnType<typeof pipe>> = [];
      const phone = linked(relay, async () => { const next = pipe(port); pipes.push(next); return next.conn; });
      await until(() => phone.direct!.ready());
      let opens = 0;
      const source = new BearerEventSource("/events-direct", undefined, { url: "https://mobile-relay.invalid/events-direct", token: "t", fetch: async (input, init) => {
        await until(() => phone.direct!.ready());
        opens += 1;
        const response = await relayFetch(phone, "t")(input, init);
        setTimeout(() => pipes.at(-1)!.cut(), 20);
        return response;
      } });
      cleanups.push(() => source.close());
      const error = vi.fn();
      source.onerror = error;
      await until(() => error.mock.calls.length > 0);
      expect(error).toHaveBeenCalledOnce();
      expect(opens).toBe(4);
    });

    it.each([
      ["GET", "text/plain", null],
      // asking for a stream is not getting one
      ["GET", "text/event-stream", null],
      ["POST", "text/plain", "once"],
    ])("an ordinary %s answer (accept %s) fails, and is not asked for again", async (method, accept, body) => {
      const { seen, relay, phone, cut } = await cuttable();
      const reader = (await phone.request(method, "/partial", { accept }, body ? text(body) : null)).body!.getReader();
      expect(new TextDecoder().decode((await reader.read()).value)).toBe("part");
      cut();
      await expect(reader.read()).rejects.toMatchObject({ name: "Error", message: "The connection to your server changed. Try again." });
      expect(seen).toHaveLength(1);
      expect(relay.request).not.toHaveBeenCalled();
    });

    it("a POST answered with an event stream is never marked safe to open again", async () => {
      const { seen, relay, phone, cut } = await cuttable();
      const reader = (await phone.request("POST", "/events-direct", { accept: "text/event-stream" }, text("once"))).body!.getReader();
      await reader.read();
      cut();
      await expect(reader.read()).rejects.toMatchObject({ name: "Error" });
      expect(seen).toHaveLength(1);
      expect(relay.request).not.toHaveBeenCalled();
    });

    it("an event stream ended by closing the phone's own channel is not a moved one", async () => {
      const { phone } = await cuttable();
      const reader = (await phone.request("GET", "/events-direct", { accept: "text/event-stream" })).body!.getReader();
      await reader.read();
      phone.close();
      await expect(reader.read()).rejects.toMatchObject({ name: "Error" });
    });
  });

  it("sends a chat send that carries its sendId again over the relay when the link is cut", async () => {
    const { seen, port } = await app();
    const relay = fakeRelay();
    let current: ReturnType<typeof pipe> | null = null;
    const phone = linked(relay, async () => (current = pipe(port)).conn);
    await until(() => phone.direct!.ready());
    const body = new TextEncoder().encode(JSON.stringify({ text: "hi", sendId: "send_0123456789abcdef" }));
    const send = phone.request("POST", "/api/bots/b1/messages", { "content-type": "application/json" }, body);
    await until(() => seen.length === 1);
    current!.cut();
    expect(await (await send).text()).toBe("relay POST /api/bots/b1/messages");
    expect(relay.request).toHaveBeenCalledTimes(1);
  });

  it("sends again only a chat or room send with its sendId, never an edit, a slash command or another route", () => {
    const json = { "content-type": "application/json" };
    const body = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
    const send = body({ text: "hi", sendId: "send_0123456789abcdef" });
    expect(resendableSend("POST", "/api/bots/b1/messages", json, send)).toBe("send_0123456789abcdef");
    expect(resendableSend("POST", "/api/groups/g1/messages?x=1", json, send)).toBe("send_0123456789abcdef");
    expect(resendableSend("POST", "/api/bots/b1/messages/m1/edit", json, send)).toBeNull();
    expect(resendableSend("POST", "/api/bots/b1/compact", json, send)).toBeNull();
    expect(resendableSend("POST", "/api/bots/b1/messages", json, body({ text: "/compact focus", sendId: "send_0123456789abcdef" }))).toBeNull();
    expect(resendableSend("PUT", "/api/bots/b1/messages", json, send)).toBeNull();
    expect(resendableSend("POST", "/api/bots/b1/messages", { "content-type": "text/plain" }, send)).toBeNull();
    expect(resendableSend("POST", "/api/bots/b1/messages", json, body({ sendId: "short" }))).toBeNull();
    expect(resendableSend("POST", "/api/bots/b1/messages", json, body({ inner: { sendId: "send_0123456789abcdef" } }))).toBeNull();
    expect(resendableSend("POST", "/api/bots/b1/messages", json, new TextEncoder().encode("{not json"))).toBeNull();
  });

  it("uses the relay while the link is not up, and a GET answered by an agent error is not sent twice", async () => {
    const { port } = await app();
    const relay = fakeRelay();
    let open!: () => void;
    const gate = new Promise<void>((resolve) => { open = resolve; });
    const phone = linked(relay, async () => { await gate; return pipe(port).conn; });
    expect(await (await phone.request("POST", "/early", {}, new Uint8Array([1]))).text()).toBe("relay POST /early");
    open();
    await until(() => phone.direct!.ready());
    // the agent says the server did not answer: that is an answer, not a lost request
    await expect(phone.request("GET", "/reset")).rejects.toThrow("relay request failed");
    expect(relay.request).toHaveBeenCalledTimes(1);
  });

  it("moves a relay event stream over once the link is up", async () => {
    const { port } = await app();
    const relay = fakeRelay();
    let open!: () => void;
    const gate = new Promise<void>((resolve) => { open = resolve; });
    const phone = linked(relay, async () => { await gate; return pipe(port).conn; });
    const events = await phone.request("GET", "/events", { accept: "text/event-stream" });
    const reader = events.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: relay\n\n");
    open();
    await until(() => phone.direct!.ready());
    const started = Date.now();
    // ended as moved, not as a server closing it: the event source opens it again from its last event with nothing shown
    await expect(reader.read()).rejects.toMatchObject({ name: "StreamMovedError" });
    expect(Date.now() - started).toBeGreaterThan(2000);
  });

  it("stays on the relay without webrtc, and asks a server that refused the offer again only much later", async () => {
    const relay = fakeRelay();
    expect(withDirect(relay, { channel, key, guard: frameGuard(), Peer: null }).direct).toBeNull();
    const { RTCPeerConnection } = await import("node-datachannel/polyfill");
    const control = vi.fn(async (): Promise<RelayFrame> => ({ t: "ctl", r: "x", ok: false, error: "not allowed" }));
    const old = fakeRelay(control);
    const phone = withDirect(old, { channel, key, guard: frameGuard(), Peer: RTCPeerConnection as unknown as typeof globalThis.RTCPeerConnection, rtc: { stun: [], turn: async () => [], gatherMs: 200 }, linkOptions: { backoff: [50] } });
    cleanups.push(() => phone.close());
    await until(() => control.mock.calls.length === 1 && phone.direct!.state() === "waiting");
    const [op, data] = control.mock.calls[0] as unknown[];
    expect(op).toBe("direct-rtc");
    expect(data).toMatchObject({ offer: { type: "offer", sdp: expect.stringMatching(/^v=0/) } });
    phone.direct!.nudge();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(control).toHaveBeenCalledTimes(1);
    expect(await (await phone.request("GET", "/x")).text()).toBe("relay GET /x");
    expect(new DirectRefusedError("x").name).toBe("DirectRefusedError");
  });
});
