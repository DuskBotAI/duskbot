// a numbered post the relay waits for: posts stuck on a dead connection come back after the writer's 60 s timeout
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createLinkService, frameQueue, GAP_MS, sha256hex } from "../src/app.mjs";

const epoch = "e".repeat(12);
let q, late;

beforeEach(() => {
  vi.useFakeTimers();
  late = [];
  q = frameQueue(() => {}, { bytes: 0 }, Date.now, (at, next, info) => late.push([at, next, info]));
  // the writer's first post, so the queue is past its fresh start
  q.pushInOrder(["p0"], epoch, 0);
  q.take();
});
afterEach(() => { q.close(); vi.useRealTimers(); });

describe("a gap in numbered posts", () => {
  it("waits out the writer's retry: posts that hung 60 s and were sent again still land, in order", () => {
    // posts 1-3 hang on a connection that died; 4 went out on a new one
    q.pushInOrder(["p4"], epoch, 4);
    vi.advanceTimersByTime(60_000 + 2_000);
    expect(q.take()).toEqual([]);
    for (const at of [1, 2, 3]) q.pushInOrder([`p${at}`], epoch, at);
    expect(q.take()).toEqual(["p1", "p2", "p3", "p4"]);
    expect(late).toEqual([]);
  });

  it("still waits for a retry that then waits its share of the relay", () => {
    expect(GAP_MS).toBeGreaterThanOrEqual(60_000 + 5_000 + 20_000);
    q.pushInOrder(["p2"], epoch, 2);
    vi.advanceTimersByTime(60_000 + 5_000 + 20_000);
    q.pushInOrder(["p1"], epoch, 1);
    expect(q.take()).toEqual(["p1", "p2"]);
  });

  it("is skipped once the wait is over, and only a post from the skipped stretch counts as late", () => {
    q.pushInOrder(["p3"], epoch, 3);
    vi.advanceTimersByTime(GAP_MS);
    expect(q.take()).toEqual(["p3"]);
    // a retry of post 0, queued long ago, whose answer was lost: nothing was lost
    q.pushInOrder(["p0"], epoch, 0);
    expect(late).toEqual([]);
    q.pushInOrder(["p2"], epoch, 2);
    expect(late.map(([at, next]) => [at, next])).toEqual([[2, 4]]);
    expect(q.take()).toEqual([]);
  });

  it("ends at once when the writer starts a new epoch", () => {
    q.pushInOrder(["p2"], epoch, 2);
    q.pushInOrder(["n0"], "f".repeat(12), 0);
    expect(q.take()).toEqual(["n0"]);
    q.pushInOrder(["p1"], epoch, 1);
    expect(q.take()).toEqual([]);
    expect(late).toEqual([]);
  });
});

describe("a post that comes after its gap was skipped", () => {
  it("is told apart from a retry, with how late it came and how many frames were dropped", () => {
    q.pushInOrder(["p3"], epoch, 3);
    vi.advanceTimersByTime(GAP_MS);
    q.take();
    expect(q.pushInOrder(["p0"], epoch, 0)).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(q.pushInOrder(["p1a", "p1b"], epoch, 1)).toBe("late");
    expect(late).toEqual([[1, 4, { lateMs: 30_000, frames: 2 }]]);
    expect(q.take()).toEqual([]);
  });
});

describe("the relay's answer to a late post", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const id = "abcdefghij", app = "a".repeat(43), vps = "v".repeat(43);
  let service, server, base, logged;
  beforeEach(async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    logged = [];
    service = createLinkService({ base: "http://link.test", scriptPath: `${root}install.sh`, agentPath: `${root}agent.mjs`, trustProxy: false, log: (line) => logged.push(line) });
    service.store.tunnels.set(id, { id, vpsVerifier: sha256hex(vps), appVerifier: sha256hex(app) });
    server = createServer((req, res) => void service.handler(req, res));
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterEach(async () => {
    service.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const post = (frames, extra) => fetch(`${base}/v1/tunnels/${id}/to-app`, {
    method: "POST", headers: { authorization: `Bearer ${vps}`, "content-type": "application/json" }, body: JSON.stringify({ frames, epoch: "w".repeat(12), ...extra }),
  }).then(async (response) => ({ status: response.status, body: await response.json() }));

  it("refuses it with gap_skipped for a writer that asks, says ok to one that does not, and logs how late it was", async () => {
    expect((await post(["aaaa"], { seq: 0, tellLate: true })).status).toBe(200);
    expect((await post(["dddd"], { seq: 3, tellLate: true })).status).toBe(200);
    await vi.advanceTimersByTimeAsync(GAP_MS + 12_000);
    const refused = await post(["bbbb", "bbbc"], { seq: 1, tellLate: true });
    expect(refused).toEqual({ status: 409, body: { error: expect.any(String), code: "gap_skipped" } });
    expect(logged.filter((line) => line.includes("gap was skipped"))).toEqual([`link: ${id}:to-app post 1 came 12 s after its gap was skipped (next 4); its 2 frames were dropped`]);
    // an installed writer from before retries anything but ok: it must not spin on this post
    expect(await post(["cccc"], { seq: 2 })).toEqual({ status: 200, body: { ok: true, ordered: true } });
    // a retry of a post that was queued is still ok, never refused
    expect(await post(["aaaa"], { seq: 0, tellLate: true })).toEqual({ status: 200, body: { ok: true, ordered: true } });
  });
});
