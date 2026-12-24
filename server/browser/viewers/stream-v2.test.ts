import { createServer, type Server } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import type { BrowserService } from "../service.ts";
import type { Viewer, ViewerOutput } from "./core.ts";
import { StreamV2 } from "./stream-v2.ts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0).reverse()) await cleanup(); });

/** StreamV2 over a real socket, its viewer a stand-in the test pushes screencast frames through. */
async function setup() {
  let push: ((output: ViewerOutput) => void) | null = null;
  const service = {
    attachViewer: async (_target: unknown, _options: unknown, receive: (output: ViewerOutput) => void) => {
      push = receive;
      return { options: { person: "local-owner" }, input: async () => {}, close: async () => {} } as unknown as Viewer;
    },
  } as unknown as BrowserService;
  const stream = new StreamV2({ service });
  const server: Server = createServer();
  server.on("upgrade", (req, socket: Socket, head) => {
    stream.open({ target: { session: "s", key: "bot:s" }, botId: "b", owner: "local-owner", canOperate: true, params: new URL(req.url ?? "/", "http://x").searchParams, req, socket, head, isCurrent: () => true });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  cleanups.push(() => new Promise<void>((resolve) => { stream.closeAll(); server.closeAllConnections(); server.close(() => resolve()); }));
  const received: number[] = [];
  let ackDelayMs = 0;
  let acking = true;
  const socket = new WebSocket(`ws://127.0.0.1:${(server.address() as AddressInfo).port}/stream`);
  socket.binaryType = "arraybuffer";
  const unsent: Array<() => void> = [];
  socket.addEventListener("message", (event) => {
    if (typeof event.data === "string") return;
    received.push(new Uint8Array(event.data as ArrayBuffer)[0]!);
    const ack = () => socket.send("{\"type\":\"ack\"}");
    if (!acking) unsent.push(ack);
    else setTimeout(ack, ackDelayMs);
  });
  await new Promise((resolve) => socket.addEventListener("open", resolve));
  cleanups.push(() => socket.close());
  while (!push) await sleep(5);
  const screencast = { acked: new Set<number>() };
  const frame = (id: number) => push!({ type: "frame", data: Buffer.from([id]), metadata: { deviceWidth: 1, deviceHeight: 1, offsetTop: 0, pageScaleFactor: 1, scrollOffsetX: 0, scrollOffsetY: 0 }, still: false, ack: () => screencast.acked.add(id) });
  return {
    received, screencast, frame,
    ackAfter: (ms: number) => { ackDelayMs = ms; },
    holdAcks: () => { acking = false; },
    releaseAcks: () => { acking = true; for (const ack of unsent.splice(0)) ack(); },
  };
}

describe("the v2 stream's pacing", () => {
  it("keeps a far viewer at the screencast's rate rather than one pair of frames per round trip", async () => {
    const { received, screencast, frame, ackAfter } = await setup();
    ackAfter(150);
    // learn the round trip first
    frame(0);
    await sleep(200);
    // Chromium paints every 33 ms and sends a frame only while fewer than two of its frames are unacknowledged
    let id = 0;
    const started = Date.now();
    while (Date.now() - started < 1_000) {
      if (id - (screencast.acked.size - 1) < 2) frame(++id);
      await sleep(33);
    }
    await sleep(400);
    // ~30 frames in a second; releasing Chromium only on the viewer's acknowledgement allowed ~2 per 150 ms round trip
    expect(received.length).toBeGreaterThanOrEqual(24);
    expect(received.at(-1)).toBe(id);
  });

  it("sends only the newest frame to a viewer that stopped acknowledging, and that one once it catches up", async () => {
    const { received, screencast, frame, holdAcks, releaseAcks } = await setup();
    holdAcks();
    for (let id = 1; id <= 20; id++) {
      frame(id);
      await sleep(5);
    }
    await sleep(50);
    expect(received).toEqual([1, 2]);
    // every frame it skipped went back to Chromium; the newest still waits for room
    expect(screencast.acked.size).toBe(19);
    expect(screencast.acked.has(20)).toBe(false);
    releaseAcks();
    await sleep(100);
    expect(received).toEqual([1, 2, 20]);
    expect(screencast.acked.has(20)).toBe(true);
  });
});
