import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { afterFirstPaint, whenFirstSnapshotServed } from "./after-first-paint.ts";

const servers: Array<ReturnType<typeof createServer>> = [];
afterEach(() => { for (const server of servers.splice(0)) server.close(); });

async function listen() {
  const server = createServer((_req, res) => res.end("ok"));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

describe("afterFirstPaint", () => {
  it("runs every step after the first snapshot is served, before the delay", async () => {
    const { server, url } = await listen();
    const ran: number[] = [];
    const done = afterFirstPaint([() => ran.push(1), () => ran.push(2)], { served: whenFirstSnapshotServed(server), delayMs: 60_000 });
    await fetch(`${url}/api/health`).then((r) => r.text());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(ran).toEqual([]);
    await fetch(`${url}/api/boot`).then((r) => r.text());
    await done;
    expect(ran).toEqual([1, 2]);
  });

  it("runs the steps after the delay when no snapshot is read, one per turn of the event loop", async () => {
    const order: string[] = [];
    await afterFirstPaint([() => { order.push("a"); setImmediate(() => order.push("tick")); }, () => order.push("b")], { served: new Promise(() => {}), delayMs: 10 });
    expect(order).toEqual(["a", "tick", "b"]);
  });

  it("keeps running after a step throws, and stops when stopped", async () => {
    const ran: string[] = [];
    await afterFirstPaint([() => { throw new Error("boom"); }, () => ran.push("after")], { served: Promise.resolve() });
    expect(ran).toEqual(["after"]);
    let stopped = false;
    await afterFirstPaint([() => { ran.push("first"); stopped = true; }, () => ran.push("never")], { served: Promise.resolve(), stopped: () => stopped });
    expect(ran).toEqual(["after", "first"]);
  });
});
