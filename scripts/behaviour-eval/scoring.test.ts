import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startProxy, type Proxy, type Recorded } from "../memory-eval/proxy.ts";
import type { Case } from "./cases.ts";
import { judge } from "./judge.ts";
import { brief, callCounts, rate, savedTurn, settle, stopUnscorable, unscorable } from "./scoring.ts";

const AUTH = { error: { message: "acct someone@example.invalid (last upstream error: unauthorized)", code: "upstream_authentication_required" } };
const answer = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
const item: Case = { id: "x", cluster: "c", check: "deliver", say: "hi", pass: "says hi" };

describe("judge", () => {
  const replies = (...queue: Array<[number, unknown]>) => {
    let at = 0;
    const fetched = vi.fn(async () => { const [status, body] = queue[Math.min(at++, queue.length - 1)]!; return new Response(JSON.stringify(body), { status }); });
    vi.stubGlobal("fetch", fetched);
    return fetched;
  };
  const ruled = async () => { const verdict = judge("m", item, "hi", []); await vi.runAllTimersAsync(); return verdict; };
  beforeEach(() => { vi.useFakeTimers(); vi.stubEnv("DUSK_EVAL_KEY", "synthetic"); vi.stubEnv("DUSK_EVAL_URL", "http://127.0.0.1:1"); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("gives no verdict, after one call, when its sign-in is refused", async () => {
    const fetched = replies([503, AUTH]);
    const verdict = await ruled();
    expect(verdict).toMatchObject({ pass: null, calls: 1 });
    expect(verdict.why).not.toMatch(/someone|unauthorized/);
    expect(fetched).toHaveBeenCalledTimes(1);
  });
  it("gives no verdict when an overload never clears", async () => {
    const fetched = replies([503, { error: { message: "overloaded" } }]);
    expect((await ruled()).pass).toBeNull();
    expect(fetched).toHaveBeenCalledTimes(5);
  });
  it("rules once an overload clears", async () => {
    replies([503, { error: { message: "overloaded" } }], [200, answer('{"pass": true, "why": "ok"}')]);
    expect(await ruled()).toEqual({ pass: true, why: "ok", calls: 2 });
  });
  it("takes only a boolean ruling: anything else is no verdict, a plain false is a fail", async () => {
    replies([200, answer('{"pass": "true", "why": "ok"}')]);
    expect((await ruled()).pass).toBeNull();
    replies([200, answer('{"pass": false, "why": "no result"}')]);
    expect(await ruled()).toEqual({ pass: false, why: "no result", calls: 1 });
  });
});

describe("proxy", () => {
  let gateway: Server, proxy: Proxy, hits = 0, queue: Array<[number, unknown]> = [];
  const listen = (server: Server) => new Promise<number>((done) => server.listen(0, "127.0.0.1", () => done((server.address() as AddressInfo).port)));
  beforeEach(async () => {
    hits = 0;
    gateway = createServer((req, res) => {
      req.resume();
      const [status, body] = queue[Math.min(hits++, queue.length - 1)]!;
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    });
    const port = await listen(gateway);
    const spare = createServer(), free = await listen(spare);
    await new Promise((done) => spare.close(done));
    proxy = await startProxy({ mode: "forward", port: free, gateway: { url: `http://127.0.0.1:${port}/v1`, key: "synthetic", model: "m" } });
  });
  afterEach(async () => { await proxy.close(); gateway.closeAllConnections(); await new Promise((done) => gateway.close(done)); });
  const ask = () => fetch(`${proxy.url}/chat/completions`, { method: "POST", body: JSON.stringify({ messages: [{ role: "system", content: "s" }, { role: "user", content: "hi" }] }) });

  it.each([
    ["the explicit code", AUTH],
    ["the last upstream error in the message", { error: { message: "no account for someone@example.invalid (last upstream error: unauthorized)" } }],
    ["the last upstream error as a field", { error: { message: "someone@example.invalid", last_upstream_error: { code: "unauthorized" } } }],
  ])("asks once on a refused sign-in, by %s, and hands on none of its details", async (_name, body) => {
    queue = [[503, body]];
    const res = await ask();
    expect(hits).toBe(1);
    expect(res.status).toBe(401);
    expect(await res.text()).not.toMatch(/someone|unauthorized/);
    expect(proxy.records[0]).toMatchObject({ settled: true, attempts: [{ status: 503, answered: false }] });
  });
  it("still retries an overload, and records both attempts", async () => {
    queue = [[503, { error: { message: "overloaded (last upstream error: rate limited)" } }], [200, answer("hello")]];
    expect((await ask()).status).toBe(200);
    expect(hits).toBe(2);
    expect(proxy.records[0]).toMatchObject({ reply: "hello", settled: true, attempts: [{ status: 503, answered: false }, { status: 200, answered: true }] });
  }, 10_000);
});

const OK = { status: 200, answered: true }, DOWN = { status: 503, answered: false };
const call = (at: number, over: Partial<Recorded> & { tries?: Array<typeof OK> } = {}): Recorded => {
  const { tries = [OK], ...rest } = over;
  const answered = tries.at(-1)?.answered ?? false;
  return { at, kind: "chat", model: "m", system: "s", user: "ask", chars: 1, tools: ["t"], toolResults: [], reply: answered ? "words" : "", toolCalls: [], settled: true,
    attempts: tries.map((one, i) => ({ at: at + i * 1_000, ms: 500, ...one })), ...rest };
};
const failed = (at: number, over: Partial<Recorded> = {}) => call(at, { tries: [DOWN], ...over });
const pending = (at: number, tries: Array<typeof OK> = []) => call(at, { tries, settled: false, reply: undefined });
const turns = (records: Recorded[][], over: Partial<Parameters<typeof unscorable>[0]> = {}) => unscorable({ setup: [], turns: records, states: records.map(() => "completed"), tools: [], now: 10_000, ...over });

describe("unscorable", () => {
  it("leaves an answered turn to be scored, whatever the answer was", () => {
    expect(turns([[call(0)]])).toBe("");
    expect(turns([[call(0, { reply: "", toolCalls: ["trigger"] }), call(1, { reply: "" })]])).toBe("");
  });
  it("names a turn no model answered", () => {
    expect(turns([[]])).toMatch(/turn 1.*no model call/);
    expect(turns([[failed(0), failed(1)]])).toMatch(/turn 1.*HTTP 503/);
    expect(turns([[call(0, { reply: "" })]])).toMatch(/turn 1.*empty/);
    expect(turns([[call(0)], [failed(1, { user: "next" })]])).toMatch(/turn 2/);
    // a helper call is not the bot's own
    expect(turns([[failed(0), call(1, { tools: [] })]])).toMatch(/turn 1/);
  });
  it("lets a retry recover a failed call, and only a later answer to the same ask", () => {
    expect(turns([[failed(0), call(1)]], { tools: ["Trying again in 3s (attempt 2 of 3). The AI is busy right now."] })).toBe("");
    expect(turns([[call(0, { tries: [DOWN, OK] })]])).toBe("");
    expect(turns([[call(0), failed(1)]])).toMatch(/HTTP 503/);
    expect(turns([[failed(0), call(1, { user: "another bot's ask" })]])).toMatch(/HTTP 503/);
  });
  it("does not score a turn whose setup failed or whose last row is the gateway's error", () => {
    expect(turns([[call(1)]], { setup: [failed(0, { user: "seed" })] })).toMatch(/setup/);
    expect(turns([[call(0)]], { tools: ["error: upstream HTTP 503: private detail"] })).toMatch(/gateway/);
    expect(turns([[call(0)]], { tools: ["This MCP server had a problem on its side (HTTP 500). Try again later."] })).toBe("");
  });
  it("scores a slow turn as it stands but not one a hung call held up", () => {
    const states = ["timeout(running)"];
    expect(turns([[call(0), pending(9_000)]], { states })).toBe("");
    expect(turns([[call(0), pending(1_000)]], { states, now: 200_000 })).toMatch(/still waiting/);
    expect(turns([[call(0), pending(9_000, [DOWN])]], { states })).toMatch(/still waiting/);
  });
});

describe("stopUnscorable", () => {
  it("scores a stop that interrupted a model at work", () => {
    expect(stopUnscorable([call(0)], 2_500)).toBe("");
    expect(stopUnscorable([failed(0), call(1_000)], 2_500)).toBe("");
  });
  it("does not score a stop that came before the model was working", () => {
    expect(stopUnscorable([], 2_500)).toMatch(/before any model call/);
    expect(stopUnscorable([call(3_000)], 2_500)).toMatch(/before any model call/);
    expect(stopUnscorable([failed(0)], 2_500)).toMatch(/no model was answering/);
    expect(stopUnscorable([call(0), failed(1_000)], 2_500)).toMatch(/no model was answering/);
    expect(stopUnscorable([call(2_000, { tries: [DOWN, OK] })], 2_500)).toMatch(/no model was answering/);
    expect(stopUnscorable([pending(0)], 2_500)).toMatch(/no model was answering/);
  });
  it("waits for the interrupted call only so long", async () => {
    const rec = pending(0);
    setTimeout(() => { rec.settled = true; }, 20);
    expect(await settle([rec], 1_000, 5)).toBe(true);
    expect(await settle([pending(0)], 20, 5)).toBe(false);
  });
});

it("counts calls apart from their attempts, failures and helpers", () => {
  expect(callCounts([failed(0), call(1, { tries: [DOWN, OK] }), pending(2), call(3, { tools: [], kind: "oneshot" })]))
    .toEqual({ turn: 3, answered: 1, failed: 1, pending: 1, attempts: 3, failedAttempts: 2, helpers: 1, modelMs: 1_500 });
});

it("rates only what was scored", () => {
  const row = (pass: boolean | null) => ({ pass });
  expect(rate([row(true), row(null), row(false)], 1)).toBe("1/2");
  expect(rate([row(null), row(null)], 1)).toBe("-");
  expect(rate([row(true), row(true), row(false), row(null)], 2)).toBe("1/1.5");
});

describe("savedTurn", () => {
  const rows = (...messages: unknown[]) => JSON.stringify(messages);
  const tool = (name: string) => ({ id: "a", role: "bot", kind: "activity", tool: { name } });
  it("keeps the run's own reason", () => {
    expect(savedTurn(JSON.stringify({ messages: [{ id: "a", role: "bot", text: "hi" }], unscorable: "outage" })).unscorable).toBe("outage");
    expect(savedTurn(JSON.stringify({ messages: [], unscorable: "" })).unscorable).toBe("");
  });
  it("reads an older transcript, with an outage it can still see", () => {
    expect(savedTurn(rows({ id: "a", role: "bot", text: "hi" })).unscorable).toBe("");
    expect(savedTurn(rows(tool("trigger"))).unscorable).toBe("");
    expect(savedTurn(rows(tool("error: upstream HTTP 503: x"))).unscorable).toMatch(/gateway/);
    expect(savedTurn(rows(tool("notice: Sage didn't hear back from Eval gateway."))).unscorable).toMatch(/no model reply/);
  });
  it("does not score a file that is no transcript", () => {
    for (const raw of ["{", "null", "{}", "[null]"]) expect(savedTurn(raw)).toEqual({ messages: [], unscorable: "unreadable transcript" });
  });
});

it("keeps gateway text and keys out of what is printed", () => {
  expect(brief("error: upstream HTTP 503: acct someone@example.invalid")).toBe("error: upstream HTTP 503");
  expect(brief("failed with Bearer abc.def and sk-live-123")).toBe("failed with [key] and [key]");
  expect(brief("x".repeat(500), 50)).toHaveLength(50);
});
