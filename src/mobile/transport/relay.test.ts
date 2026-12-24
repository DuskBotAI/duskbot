import { createPrivateKey, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRelaySecrets, deviceChannelKey, unbase64 } from "./link-crypto";
import { answerWaitMs, frameGuard, HEAD_MAX_MS, HEAD_MS, LOST_REPLY, noteRelayDate, open, openFrame, readFrameBatches, RelayGoneError, sealFrame, StreamMovedError, type RelayFrame } from "./relay";

const protocolPath = "../../../electron/vps-link-protocol.mjs";
const protocol = await import(protocolPath);
const key = randomBytes(32);
const channel = "abcdefghij";
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("relay crypto compatibility", () => {
  it("opens node control and binary vectors and lets node open browser frames", async () => {
    const frame = { t: "req", r: "abcdefghijkl", method: "POST", path: "/api/files", end: false };
    const nodeFrame = protocol.sealFrame(key, channel, "to-vps", frame);
    expect(await openFrame(key, channel, "to-vps", nodeFrame, frameGuard())).toMatchObject(frame);
    const browserFrame = await sealFrame(key, channel, "to-vps", frame);
    expect(protocol.openFrame(key, channel, "to-vps", browserFrame, protocol.frameGuard())).toMatchObject(frame);
    const bytes = randomBytes(150_000);
    const nodeBytes = protocol.sealBytes(key, channel, "to-app", frame.r, bytes);
    const opened = await openFrame(key, channel, "to-app", nodeBytes, frameGuard());
    expect(opened?.t).toBe("bytes");
    expect(Buffer.from(opened!.b!)).toEqual(bytes);
    await expect(openFrame(key, "abcdefghik", "to-app", nodeBytes, frameGuard())).rejects.toThrow();
    await expect(openFrame(key, channel, "to-vps", nodeBytes, frameGuard())).rejects.toThrow();
  });

  it("matches the agent's X25519 and HKDF channel key", async () => {
    const phone = await createRelaySecrets();
    const agent = protocol.x25519Pair();
    const jwk = createPrivateKey({ key: Buffer.from(unbase64(phone.priv)), format: "der", type: "pkcs8" }).export({ format: "jwk" });
    expect(Buffer.from(await deviceChannelKey(phone.priv, agent.pub, channel))).toEqual(protocol.sealKeyOf(jwk.d, phone.pub, agent.pub, channel));
    expect(Buffer.from(await deviceChannelKey(phone.priv, agent.pub, channel))).toEqual(protocol.sealKeyOf(agent.priv, agent.pub, phone.pub, channel));
  });

  it("rejects replay, stale and future frames", async () => {
    const sealed = protocol.sealFrame(key, channel, "to-app", { t: "end", r: "abcdefghijkl" });
    const guard = frameGuard();
    expect(await openFrame(key, channel, "to-app", sealed, guard)).not.toBeNull();
    expect(await openFrame(key, channel, "to-app", sealed, guard)).toBeNull();
    expect(await openFrame(key, channel, "to-app", sealed, frameGuard(() => Date.now() + 310_000))).toBeNull();
    expect(await openFrame(key, channel, "to-app", sealed, frameGuard(() => Date.now() - 310_000))).toBeNull();
    expect(frameGuard()("iv", Number.NaN)).toBe(false);
  });

  it("a phone clock ten minutes slow still takes the server's frames once it has heard the relay's time", async () => {
    const sealed = protocol.sealFrame(key, channel, "to-app", { t: "end", r: "abcdefghijkl" });
    const truth = Date.now();
    try {
      vi.spyOn(Date, "now").mockReturnValue(truth - 10 * 60_000);
      expect(await openFrame(key, channel, "to-app", sealed, frameGuard())).toBeNull();
      noteRelayDate(new Date(truth).toUTCString());
      expect(await openFrame(key, channel, "to-app", sealed, frameGuard())).not.toBeNull();
      const back = await sealFrame(key, channel, "to-vps", { t: "end", r: "abcdefghijkl" });
      vi.restoreAllMocks();
      expect(protocol.openFrame(key, channel, "to-vps", back, protocol.frameGuard())).not.toBeNull();
    } finally {
      vi.restoreAllMocks();
      noteRelayDate(new Date().toUTCString());
    }
  });
});

describe("relay reader", () => {
  it("reads split ndjson including CRLF, empty batches and the final line", async () => {
    const bytes = new TextEncoder().encode('\n{"frames":["one"]}\r\n{"frames":[]}\n{"frames":["two","three"]}');
    const stream = new ReadableStream<Uint8Array>({ start(controller) { for (const byte of bytes) controller.enqueue(Uint8Array.of(byte)); controller.close(); } });
    const received: string[][] = [];
    await readFrameBatches(new Response(stream), async (frames) => { received.push(frames); });
    expect(received).toEqual([["one"], [], ["two", "three"]]);
  });

  it("rejects malformed batches", async () => {
    await expect(readFrameBatches(new Response('{"frames":[3]}\n'), async () => {})).rejects.toThrow("invalid relay batch");
  });
});

function relayFixture() {
  let incoming: ReadableStreamDefaultController<Uint8Array> | null = null;
  const taken = new Set<string>();
  // like the relay's queue: frames wait while no read is open, and go to the next one
  const backlog: Uint8Array[] = [];
  const write = (bytes: Uint8Array) => { if (incoming) incoming.enqueue(bytes); else backlog.push(bytes); };
  const controls: RelayFrame[] = [];
  const posts: Array<{ epoch: string; seq: number }> = [];
  const bodies = new Map<string, Uint8Array[]>();
  const streams = new Set<string>();
  const guard = protocol.frameGuard();
  const emit = (frames: RelayFrame[]) => write(new TextEncoder().encode(`${JSON.stringify({ frames: frames.map((frame) => protocol.sealFrame(key, channel, "to-app", frame)) })}\n`));
  const finish = (r: string) => {
    const body = Buffer.concat((bodies.get(r) ?? []).map((chunk) => Buffer.from(chunk)));
    emit([{ t: "head", r, status: 200, headers: { "content-type": "application/octet-stream" } }]);
    write(new TextEncoder().encode(`${JSON.stringify({ frames: [protocol.sealBytes(key, channel, "to-app", r, body)] })}\n`));
    emit([{ t: "end", r }]);
  };
  const streamFetch = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      // like the relay: a newer read takes over and the older one ends
      try { incoming?.close(); } catch { /* already ended */ }
      incoming = controller;
      for (const bytes of backlog.splice(0)) controller.enqueue(bytes);
      init?.signal?.addEventListener("abort", () => { if (incoming === controller) incoming = null; try { controller.error(new Error("aborted")); } catch { /* ended */ } }, { once: true });
    },
  })));
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
    const batch = JSON.parse(String(init?.body));
    posts.push({ epoch: batch.epoch, seq: batch.seq });
    // the relay keeps the first copy of a post and answers a retry of it without queueing it again
    if (taken.has(`${batch.epoch}:${batch.seq}`)) return new Response('{"ordered":true}');
    taken.add(`${batch.epoch}:${batch.seq}`);
    for (const sealed of batch.frames) {
      const frame = protocol.openFrame(key, channel, "to-vps", sealed, guard) as RelayFrame;
      controls.push(frame);
      if (frame.t === "req") {
        bodies.set(frame.r, []);
        if (frame.path === "/api/events") {
          streams.add(frame.r);
          emit([{ t: "head", r: frame.r, status: 200, headers: { "content-type": "text/event-stream" } }, { t: "data", r: frame.r, d: Buffer.from("data: hello\n\n").toString("base64") }]);
        } else if (frame.end) finish(frame.r);
      } else if (frame.t === "body") {
        if (frame.d) bodies.get(frame.r)!.push(unbase64(frame.d));
        if (frame.end) finish(frame.r);
      }
    }
    return new Response('{"ordered":true}');
  });
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("window", { fetch: fetcher, CapacitorWebFetch: streamFetch });
  return { fetcher, streamFetch, controls, posts, streams, emit, sealed: (frames: string[]) => write(new TextEncoder().encode(`${JSON.stringify({ frames })}\n`)),
    // what the broken read had taken but not yet delivered is gone; what comes after waits for the next read
    dropPoll: () => { const dead = incoming!; incoming = null; dead.error(new TypeError("network changed")); },
    /** what a read took from the queue before its connection failed: gone */
    swallow: () => backlog.splice(0).length,
    /** a read the phone gave up on reaches the relay late: it takes over (the phone's read ends cleanly) and what is
     * queued until the phone's next read goes to it, and is lost */
    stale: () => {
      const was = incoming;
      let sink!: ReadableStreamDefaultController<Uint8Array>;
      void new ReadableStream<Uint8Array>({ start(controller) { sink = controller; } });
      incoming = sink;
      try { was?.close(); } catch { /* ended */ }
    } };
}

describe("relay channel", () => {
  it("streams SSE while uploading binary chunks with ordered posts", async () => {
    const fixture = relayFixture();
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      const events = await client.request("GET", "/api/events", { Authorization: "Bearer session-secret" });
      expect(events.headers.get("content-type")).toBe("text/event-stream");
      const reader = events.body!.getReader();
      expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: hello\n\n");
      const bytes = randomBytes(300_000);
      const response = await client.request("POST", "/api/files", { "Content-Type": "application/octet-stream" }, bytes);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
      expect(fixture.controls.filter((frame) => frame.t === "body")).toHaveLength(3);
      expect(fixture.posts.map((batch) => batch.seq)).toEqual([0, 1, 2, 3, 4]);
      expect(new Set(fixture.posts.map((batch) => batch.epoch)).size).toBe(1);
      expect(fixture.posts[0].epoch).toMatch(/^[a-z2-7]{12}$/);
      expect(fixture.streamFetch.mock.calls[0]).toEqual(["https://relay.test/v1/channels/abcdefghij/to-app?wait=25&stream=1", expect.objectContaining({ headers: { Authorization: "Bearer channel-secret" } })]);
      expect(fixture.fetcher.mock.calls.every(([url]) => String(url).endsWith("/to-vps") || String(url).endsWith("/node"))).toBe(true);
      await reader.cancel();
      await vi.waitFor(() => expect(fixture.controls.some((frame) => frame.t === "cancel")).toBe(true));
    } finally { client.close(); }
  });

  it("counts an upload's body as its chunks are posted", async () => {
    relayFixture();
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      const sent: Array<[number, number]> = [];
      const bytes = randomBytes(300_000);
      const response = await client.request("POST", "/api/files", { "Content-Type": "application/pdf" }, bytes, undefined, (loaded, total) => sent.push([loaded, total]));
      expect(response.status).toBe(200);
      expect(sent).toEqual([[0, 300_000], [131_072, 300_000], [262_144, 300_000], [300_000, 300_000]]);
    } finally { client.close(); }
  });

  it("aborts an open response and closes pending channel reads", async () => {
    const fixture = relayFixture();
    const client = open("https://relay.test", channel, "channel-secret", key);
    const abort = new AbortController();
    const response = await client.request("GET", "/api/events", {}, null, abort.signal);
    abort.abort();
    await expect(response.text()).rejects.toThrow();
    await vi.waitFor(() => expect(fixture.controls.some((frame) => frame.t === "cancel")).toBe(true));
    client.close();
    expect(fixture.streamFetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await expect(client.request("GET", "/api/bots")).rejects.toThrow("relay closed");
  });

  it("a read that breaks mid-stream ends an open event stream as moved, so its reader resumes it, and keeps the link", async () => {
    const fixture = relayFixture();
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      const first = fixture.posts[0].epoch;
      const stream = await client.request("GET", "/api/events");
      fixture.dropPoll();
      await expect(stream.text()).rejects.toBeInstanceOf(StreamMovedError);
      const again = await client.request("GET", "/api/bots");
      expect(again.status).toBe(200);
      expect(new Set(fixture.posts.map((one) => one.epoch))).toEqual(new Set([first]));
      expect(fixture.streamFetch).toHaveBeenCalledTimes(2);
    } finally { client.close(); }
  });

  it("a POST not answered yet when a read breaks mid-stream fails at once, so its sender can ask again", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/to-vps")) return base(input, init);
      // the relay takes it, and the answer goes into a read that breaks
      fixture.sealed([]);
      fixture.dropPoll();
      return new Response('{"ordered":true}');
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      const started = Date.now();
      await expect(client.request("POST", "/api/send", {}, new Uint8Array([1]))).rejects.toThrow("relay closed");
      expect(Date.now() - started).toBeLessThan(2000);
    } finally { client.close(); }
  });

  it("a GET not answered yet when a read breaks mid-stream is asked again under a new id", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    let held = true;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (held && String(input).endsWith("/to-vps") && JSON.parse(String(init?.body)).seq === 0) {
        held = false;
        // the answer goes into the read that is about to break: the reader is busy with an earlier line meanwhile
        fixture.sealed([]);
        const response = await base(input, init);
        fixture.dropPoll();
        return response;
      }
      return base(input, init);
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      const answer = await client.request("GET", "/api/bots");
      expect(answer.status).toBe(200);
      const asked = fixture.controls.filter((frame) => frame.t === "req");
      expect(asked).toHaveLength(2);
      expect(asked[0].r).not.toBe(asked[1].r);
      expect(fixture.controls.some((frame) => frame.t === "cancel" && frame.r === asked[0].r)).toBe(true);
    } finally { client.close(); }
  });

  it("a read the relay refused or whose connection failed is dialled again, and a GET waiting on it is answered", async () => {
    const fixture = relayFixture();
    const origin = fixture.streamFetch.getMockImplementation()!;
    let calls = 0;
    fixture.streamFetch.mockImplementation(async (input, init) => {
      calls += 1;
      if (calls === 1) throw new TypeError("network lost");
      if (calls === 2) return new Response("bad gateway", { status: 502 });
      return origin(input, init);
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(calls).toBeGreaterThanOrEqual(3);
      expect(new Set(fixture.posts.map((one) => one.epoch)).size).toBe(1);
    } finally { client.close(); }
  });

  it("a read that took the answer and then failed before any of it arrived has its GET asked again", async () => {
    const fixture = relayFixture();
    const origin = fixture.streamFetch.getMockImplementation()!;
    let calls = 0;
    fixture.streamFetch.mockImplementation(async (input, init) => {
      if ((calls += 1) > 1) return origin(input, init);
      for (let i = 0; i < 200 && !fixture.swallow(); i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
      throw new TypeError("connection reset");
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(fixture.controls.filter((frame) => frame.t === "req")).toHaveLength(2);
    } finally { client.close(); }
  });

  it("a stale read that takes over the queue and swallows an answer has its GET asked again, not left to time out", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    let once = true;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (once && String(input).endsWith("/to-vps")) { once = false; fixture.stale(); }
      return base(input, init);
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      const started = Date.now();
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(Date.now() - started).toBeLessThan(3000);
      expect(fixture.controls.filter((frame) => frame.t === "req")).toHaveLength(2);
    } finally { client.close(); }
  }, 20_000);

  it("one cut that breaks the read and its read-ahead together counts once: a GET is asked again once", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    const origin = fixture.streamFetch.getMockImplementation()!;
    let reads = 0;
    // the read-ahead went out into the cut and fails without an answer
    fixture.streamFetch.mockImplementation(async (input, init) => ((reads += 1) === 2 ? Promise.reject(new TypeError("network lost")) : origin(input, init)));
    let once = true;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (once && String(input).endsWith("/to-vps")) {
        once = false;
        fixture.sealed([]);
        const answer = await base(input, init);
        fixture.dropPoll();
        return answer;
      }
      return base(input, init);
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(fixture.controls.filter((frame) => frame.t === "req")).toHaveLength(2);
    } finally { client.close(); }
  });

  it("the answer wait is eight read round trips, never under the floor nor over the ceiling", () => {
    expect(answerWaitMs(null)).toBe(HEAD_MS);
    expect(answerWaitMs(500)).toBe(HEAD_MS);
    expect(answerWaitMs(2500)).toBe(20_000);
    expect(answerWaitMs(10_000)).toBe(HEAD_MAX_MS);
  });

  it("a slow post (an upload, or the relay holding it for its share) does not stretch the answer wait", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/to-vps")) return base(input, init);
      await new Promise((resolve) => setTimeout(resolve, 400));
      // taken, but the server never answers
      return new Response('{"ordered":true}');
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { headMs: 100 });
    try {
      const started = Date.now();
      await expect(client.request("GET", "/api/never")).rejects.toThrow("relay request timed out");
      // the post's 400 ms counts once; eight of them would have made the wait 3.2 s
      expect(Date.now() - started).toBeLessThan(1500);
    } finally { client.close(); }
  });

  it("the next read goes out before the current one ends, and frames keep their order across the two", async () => {
    const fixture = relayFixture();
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { aheadMs: 30 });
    try {
      const stream = await client.request("GET", "/api/events");
      const r = [...fixture.streams][0];
      const reader = stream.body!.getReader();
      await reader.read();
      await vi.waitFor(() => expect(fixture.streamFetch.mock.calls.length).toBeGreaterThanOrEqual(2));
      fixture.emit([{ t: "data", r, d: Buffer.from("data: a\n\n").toString("base64") }]);
      fixture.emit([{ t: "data", r, d: Buffer.from("data: b\n\n").toString("base64") }]);
      const seen = [new TextDecoder().decode((await reader.read()).value), new TextDecoder().decode((await reader.read()).value)];
      expect(seen).toEqual(["data: a\n\n", "data: b\n\n"]);
    } finally { client.close(); }
  });

  it("a reply whose end counts more bytes than arrived fails instead of ending short", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/to-vps")) return base(input, init);
      const batch = JSON.parse(String(init?.body));
      const frame = protocol.openFrame(key, channel, "to-vps", batch.frames[0], protocol.frameGuard()) as RelayFrame;
      queueMicrotask(() => fixture.emit([{ t: "head", r: frame.r, status: 200, headers: {} }, { t: "data", r: frame.r, d: Buffer.from("half").toString("base64") }, { t: "end", r: frame.r, n: 8 }]));
      return new Response('{"ordered":true}');
    });
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      const answer = await client.request("GET", "/api/file");
      await expect(answer.text()).rejects.toThrow(LOST_REPLY);
    } finally { client.close(); }
  });

  function holdFirstPost(fixture: ReturnType<typeof relayFixture>, failFrom = Infinity) {
    const base = fixture.fetcher.getMockImplementation()!;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let posted = 0;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/to-vps")) return base(input, init);
      const nth = ++posted;
      if (nth === 1) await gate;
      if (nth >= failFrom) throw new TypeError("offline");
      return base(input, init);
    });
    return { release, posted: () => posted };
  }

  it("sends requests made while a post is in flight together in the next post, in seq order", async () => {
    const fixture = relayFixture();
    const hold = holdFirstPost(fixture);
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      const requests = [client.request("GET", "/api/bots/0")];
      await vi.waitFor(() => expect(hold.posted()).toBe(1));
      for (let at = 1; at < 10; at += 1) requests.push(client.request("GET", `/api/bots/${at}`));
      hold.release();
      const responses = await Promise.all(requests);
      expect(responses.map((response) => response.status)).toEqual(Array(10).fill(200));
      expect(fixture.controls.filter((frame) => frame.t === "req")).toHaveLength(10);
      expect(fixture.posts.map((batch) => batch.seq)).toEqual([0, 1]);
      expect(new Set(fixture.posts.map((batch) => batch.epoch)).size).toBe(1);
    } finally { client.close(); }
  });

  it("fails every request in a post the relay never took, once its retries run out", async () => {
    const fixture = relayFixture();
    const hold = holdFirstPost(fixture, 2);
    // each failed post takes 60 ms of the 200 ms budget on this clock, however fast the machine runs: attempts at 0, 60,
    // 120 and 180 ms, and the next would pass the budget
    let clock = 0;
    const failing = fixture.fetcher.getMockImplementation()!;
    fixture.fetcher.mockImplementation(async (input, init) => {
      try { return await failing(input, init); } catch (error) { clock += 60; throw error; }
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 20], giveUpMs: 200, now: () => clock, random: () => 0 });
    try {
      const first = client.request("GET", "/api/bots/0");
      await vi.waitFor(() => expect(hold.posted()).toBe(1));
      const batched = Array.from({ length: 9 }, (_, at) => client.request("GET", `/api/bots/${at + 1}`));
      hold.release();
      const settled = await Promise.allSettled(batched);
      expect(settled.map((one) => one.status)).toEqual(Array(9).fill("rejected"));
      // the first post, then the batched one tried four times
      expect(hold.posted()).toBe(5);
      await first.catch(() => {});
    } finally { client.close(); }
  });

  it("a post that fails goes again with the same epoch and seq, and its request is answered", async () => {
    const fixture = relayFixture();
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      fixture.fetcher.mockRejectedValueOnce(new TypeError("offline"));
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(fixture.posts.map((one) => one.seq)).toEqual([0]);
      expect(fixture.fetcher.mock.calls.filter(([url]) => String(url).endsWith("/to-vps"))).toHaveLength(2);
    } finally { client.close(); }
  });

  it("on a flaky network (posts lost before and after the relay took them, 502s) every request is answered once, in order", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    let n = 0;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/to-vps")) return base(input, init);
      n += 1;
      if (n % 3 === 1) throw new TypeError("network lost");
      if (n % 5 === 0) return new Response("bad gateway", { status: 502 });
      const answer = await base(input, init);
      // taken by the relay, but the answer never came back
      if (n % 4 === 0) throw new TypeError("connection reset");
      return answer;
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 5, 10] });
    try {
      const answers = await Promise.all(Array.from({ length: 20 }, async (_, at) => {
        if (at) await new Promise((resolve) => setTimeout(resolve, at * 3));
        return client.request("GET", `/api/bots/${at}`);
      }));
      expect(answers.map((one) => one.status)).toEqual(Array(20).fill(200));
      const asked = fixture.controls.filter((frame) => frame.t === "req").map((frame) => frame.path);
      expect(asked).toEqual(Array.from({ length: 20 }, (_, at) => `/api/bots/${at}`));
      expect(new Set(fixture.posts.map((one) => one.epoch)).size).toBe(1);
    } finally { client.close(); }
  });

  for (const [code, headers] of [["server_away", {}], ["relay_busy", { "retry-after": "60" }]] as const) {
    it(`a post answered 503 ${code} fails at once with one post, so the phone shows the place is away`, async () => {
      const fixture = relayFixture();
      const base = fixture.fetcher.getMockImplementation()!;
      let posted = 0;
      fixture.fetcher.mockImplementation(async (input, init) => {
        if (!String(input).endsWith("/to-vps")) return base(input, init);
        posted += 1;
        return new Response(JSON.stringify({ error: "away", code }), { status: 503, headers });
      });
      const client = open("https://relay.test", channel, "channel-secret", key);
      try {
        const started = Date.now();
        await expect(client.request("GET", "/api/bots")).rejects.toThrow("relay 503");
        expect(Date.now() - started).toBeLessThan(500);
        expect(posted).toBe(1);
      } finally { client.close(); }
    });
  }

  it("a post answered 429 with retry-after goes again after that wait, and one answered 502 on the usual steps", async () => {
    const fixture = relayFixture();
    const base = fixture.fetcher.getMockImplementation()!;
    let posted = 0;
    fixture.fetcher.mockImplementation(async (input, init) => {
      if (!String(input).endsWith("/to-vps")) return base(input, init);
      posted += 1;
      if (posted === 1) return new Response(JSON.stringify({ code: "rate_limited" }), { status: 429, headers: { "retry-after": "0.1" } });
      if (posted === 2) return new Response("bad gateway", { status: 502 });
      return base(input, init);
    });
    const client = open("https://relay.test", channel, "channel-secret", key, undefined, { retryMs: [0, 10] });
    try {
      const started = Date.now();
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(Date.now() - started).toBeGreaterThanOrEqual(100);
      expect(posted).toBe(3);
    } finally { client.close(); }
  });

  it("a read answered 503 busy with retry-after dials again after it, with nothing failed", async () => {
    const fixture = relayFixture();
    const origin = fixture.streamFetch.getMockImplementation()!;
    let calls = 0;
    fixture.streamFetch.mockImplementation(async (input, init) => ((calls += 1) === 1 ? new Response(JSON.stringify({ code: "busy" }), { status: 503, headers: { "retry-after": "0.05" } }) : origin(input, init)));
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      expect(calls).toBe(2);
    } finally { client.close(); }
  });

  it("a channel the relay no longer has is gone for good, not a lost connection", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify({ error: "not found", code: "not_found" }), { status: 404 })));
    const client = open("https://relay.test", channel, "channel-secret", key);
    await expect(client.request("GET", "/api/bots")).rejects.toBeInstanceOf(RelayGoneError);
    await expect(client.request("GET", "/api/bots")).rejects.toBeInstanceOf(RelayGoneError);
    client.close();
  });

  it("fails requests when the relay refuses a poll", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 })));
    const client = open("https://relay.test", channel, "channel-secret", key);
    await expect(client.request("GET", "/api/bots")).rejects.toThrow();
    client.close();
  });
});

describe("relay channel on a node that is not the server's home", () => {
  it("follows a 409 moved to the node the server lives on and sends the first request there, not only the next one", async () => {
    const fixture = relayFixture();
    const home = "https://home.relay.test";
    const moved = () => new Response(JSON.stringify({ code: "moved", node: "home", url: home, nodes: [{ url: "https://relay.test" }, { url: home }] }), { status: 409 });
    const through = fixture.fetcher.getMockImplementation()!;
    fixture.fetcher.mockImplementation(async (input, init) => String(input).startsWith("https://relay.test/v1/channels/abcdefghij/to-vps") ? moved() : String(input).endsWith("/node") ? new Response("{}", { status: 404 }) : through(input, init));
    const origin = fixture.streamFetch.getMockImplementation()!;
    fixture.streamFetch.mockImplementation(async (input, init) => String(input).startsWith("https://relay.test/") ? moved() : origin(input, init));
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      expect((await client.request("GET", "/api/bots")).status).toBe(200);
      const posted = fixture.fetcher.mock.calls.map(([url]) => String(url)).filter((url) => url.endsWith("/to-vps"));
      expect(posted.at(-1)).toBe(`${home}/v1/channels/${channel}/to-vps`);
      expect(fixture.posts.map((one) => one.seq)).toEqual([0]);
      expect(String(fixture.streamFetch.mock.calls.at(-1)![0])).toBe(`${home}/v1/channels/${channel}/to-app?wait=25&stream=1`);
    } finally { client.close(); }
  });

  it("a first request made as the channel opens is answered when the server's home is not the node it was paired through", async () => {
    const fixture = relayFixture();
    const home = "https://home.relay.test";
    const moved = () => new Response(JSON.stringify({ code: "moved", node: "home", url: home, nodes: [{ url: "https://relay.test" }, { url: home }] }), { status: 409 });
    const through = fixture.fetcher.getMockImplementation()!;
    fixture.fetcher.mockImplementation(async (input, init) => {
      const url = String(input);
      // the node it was paired through says where the channel lives while the first request is still on its way
      if (url.endsWith("/node")) return new Response(JSON.stringify({ url: home, nodes: [{ url: "https://relay.test" }, { url: home }] }));
      if (url.startsWith("https://relay.test/v1/channels/abcdefghij/to-vps")) { await new Promise((resolve) => setTimeout(resolve, 30)); return moved(); }
      return through(input, init);
    });
    const origin = fixture.streamFetch.getMockImplementation()!;
    fixture.streamFetch.mockImplementation(async (input, init) => String(input).startsWith("https://relay.test/") ? moved() : origin(input, init));
    const client = open("https://relay.test", channel, "channel-secret", key);
    try {
      const answers = await Promise.all([client.request("GET", "/api/one"), new Promise((resolve) => setTimeout(resolve, 10)).then(() => client.request("GET", "/api/two"))]);
      expect(answers.map((one) => one.status)).toEqual([200, 200]);
    } finally { client.close(); }
  });

  it("never follows a 409 to a node the relay did not list", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify({ code: "moved", url: "https://elsewhere.test", nodes: [{ url: "https://relay.test" }] }), { status: 409 })));
    const client = open("https://relay.test", channel, "channel-secret", key);
    await expect(client.request("GET", "/api/bots")).rejects.toThrow();
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).startsWith("https://elsewhere.test/v1/channels/abcdefghij/to-vps"))).toBe(false);
    client.close();
  });
});
