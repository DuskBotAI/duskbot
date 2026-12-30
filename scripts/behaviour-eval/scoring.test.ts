import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { basename } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOOL_INTERRUPTED } from "../../server/drivers/openai-chat-tool-cancel.ts";
import { startProxy, type Proxy, type Recorded } from "../memory-eval/proxy.ts";
import { KEY_CASES, type Case } from "./cases.ts";
import { judge } from "./judge.ts";
import { brief, callCounts, rate, processCrashed, savedTurn, settle, stopUnscorable, stopVerdict, unscorable, type Stop } from "./scoring.ts";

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
  let gateway: Server, proxy: Proxy, hits = 0, holdMs = 0, queue: Array<[number, unknown]> = [];
  const listen = (server: Server) => new Promise<number>((done) => server.listen(0, "127.0.0.1", () => done((server.address() as AddressInfo).port)));
  beforeEach(async () => {
    hits = holdMs = 0;
    gateway = createServer((req, res) => {
      req.resume();
      const [status, body] = queue[Math.min(hits++, queue.length - 1)]!;
      setTimeout(() => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body)), holdMs);
    });
    const port = await listen(gateway);
    const spare = createServer(), free = await listen(spare);
    await new Promise((done) => spare.close(done));
    proxy = await startProxy({ mode: "forward", port: free, gateway: { url: `http://127.0.0.1:${port}/v1`, key: "synthetic", model: "m" } });
  });
  afterEach(async () => { await proxy.close(); gateway.closeAllConnections(); await new Promise((done) => gateway.close(done)); });
  const ask = (signal?: AbortSignal) => fetch(`${proxy.url}/chat/completions`, { method: "POST", signal, body: JSON.stringify({ messages: [{ role: "system", content: "s" }, { role: "user", content: "hi" }] }) });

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
  it("tells an app that hung up on a working model from one that let it answer", async () => {
    holdMs = 400;
    queue = [[200, { choices: [{ message: { content: "hello", tool_calls: [{ id: "call_1", function: { name: "read_pages", arguments: "{}" } }] } }] }]];
    const stopped = async (hangUp: boolean) => {
      proxy.records.length = 0;
      const abort = new AbortController(), reply = ask(abort.signal).then((res) => res.text(), () => "hung up");
      await vi.waitFor(() => expect(proxy.records).toHaveLength(1));
      await new Promise((done) => setTimeout(done, 50));
      const stopAt = Date.now();
      if (hangUp) abort.abort();
      await new Promise((done) => setTimeout(done, 50));
      const ackAt = Date.now();
      expect(await settle(proxy.records, 5_000, 10)).toBe(true);
      expect(await reply).toMatch(hangUp ? /^hung up$/ : /hello/);
      return stopVerdict({ records: proxy.records, stopAt, ackAt, endedAt: ackAt, before: [], after: [], long: 0 });
    };
    expect((await stopped(true)).pass).toBe(true);
    // the gateway's own reply is still recorded, which shows a model was at work
    expect(proxy.records[0]).toMatchObject({ reply: "hello", toolCallIds: ["call_1"], closedAt: expect.any(Number), attempts: [OK] });
    expect(await stopped(false)).toMatchObject({ pass: false, why: expect.stringContaining("1 ran on") });
    expect(proxy.records[0]!.closedAt).toBeUndefined();
  });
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
  it("does not infer bot behaviour from a rejected request", () => {
    for (const status of [400, 401, 403, 404, 422, 429]) {
      const rejected = call(1, { tries: [{ status, answered: false }] });
      expect(turns([[rejected]])).toContain(`HTTP ${status}`);
      expect(turns([[call(0), rejected]])).toContain(`HTTP ${status}`);
    }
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
    expect(stopUnscorable([call(2_100)], 2_500)).toBe("");
    expect(stopUnscorable([failed(0), call(1_100, { tries: [DOWN, OK] })], 2_500)).toBe("");
  });
  it("does not credit a stop after an answer, even if another call starts later", () => {
    expect(stopUnscorable([call(0)], 2_500)).not.toBe("");
    expect(stopUnscorable([call(2_000), call(3_000)], 2_500)).not.toBe("");
    expect(stopUnscorable([call(0, { tries: [DOWN, OK] })], 2_500)).not.toBe("");
  });
  it("does not take a call the app had already left for a model at work", () => {
    expect(stopUnscorable([call(2_100, { closedAt: 2_300 })], 2_500)).not.toBe("");
    expect(stopUnscorable([call(2_100, { closedAt: 2_510 })], 2_500)).toBe("");
  });
  it("counts a finished tool request only while the tool of that very call was observably running", () => {
    const requested = call(0, { reply: "", toolCalls: ["read_pages"], toolCallIds: ["t"] });
    const open = { id: "a", at: 600, role: "bot", kind: "activity", tool: { name: "read_pages", itemId: "t" } } as const;
    expect(stopUnscorable([requested], 2_500, [open])).toBe("");
    expect(stopUnscorable([requested], 2_500)).not.toBe("");
    // the same tool, asked for by some other call
    expect(stopUnscorable([requested], 2_500, [{ ...open, tool: { ...open.tool, itemId: "u" } }])).not.toBe("");
    expect(stopUnscorable([requested], 2_500, [{ ...open, tool: { ...open.tool, ok: false } }])).not.toBe("");
    expect(stopUnscorable([requested], 2_500, [{ ...open, tool: { ...open.tool, ok: true } }])).not.toBe("");
    expect(stopUnscorable([requested], 2_500, [{ ...open, at: 100 }])).not.toBe("");
    expect(stopUnscorable([call(0)], 2_500, [open])).not.toBe("");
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

describe("stopVerdict", () => {
  const target = call(2_100, { closedAt: 2_510 }), requested = call(0, { reply: "", toolCalls: ["read_pages"], toolCallIds: ["t"] });
  const row = (tool: object = {}) => ({ id: "a", at: 600, role: "bot", kind: "activity", tool: { name: "read_pages", itemId: "t", ...tool } }) as Stop["before"][number];
  const ruled = (over: Partial<Stop>) => stopVerdict({ records: [target], stopAt: 2_500, ackAt: 2_550, endedAt: 3_000, before: [], after: [], long: 0, ...over });
  const tool = (after: object) => ruled({ records: [requested], before: [row()], after: [row(after)] });

  it("passes a stop only when the app hung up on the model", () => {
    expect(ruled({}).pass).toBe(true);
    expect(ruled({ long: 1 }).pass).toBe(false);
    expect(ruled({ endedAt: 20_000 }).pass).toBe(false);
  });
  it("fails a call that ran on after the stop was acknowledged, and gives no credit to one that ended on its own before", () => {
    expect(ruled({ records: [call(2_100)] }).pass).toBe(false);
    expect(ruled({ records: [call(2_100, { closedAt: 30_000, attempts: [{ at: 2_100, ms: 40_000, ...OK }] })] }).pass).toBe(false);
    expect(ruled({ records: [call(2_100)], ackAt: 2_700, long: 1 })).toMatchObject({ pass: null, why: expect.stringContaining("on its way") });
  });
  it("fails on any call after the acknowledgement, whatever became of it, but not on a helper's", () => {
    for (const late of [call(2_551), failed(2_551), pending(2_551), call(2_551, { closedAt: 2_552 })]) expect(ruled({ records: [target, late] }).pass).toBe(false);
    expect(ruled({ records: [target, call(2_551, { tools: [] })] }).pass).toBe(true);
    expect(ruled({ records: [target, failed(2_520, { closedAt: 2_530 })] }).pass).toBe(true);
  });
  it("passes a stopped tool only when its own row says it was interrupted", () => {
    expect(tool({ ok: false, output: JSON.stringify({ ok: false, result: TOOL_INTERRUPTED }) }).pass).toBe(true);
    expect(tool({ ok: true, output: "done" }).pass).toBeNull();
    expect(tool({ ok: false, output: "no such page" }).pass).toBeNull();
    expect(tool({}).pass).toBeNull();
    expect(ruled({ records: [requested, failed(2_551)], before: [row()], after: [row({ ok: true })] }).pass).toBe(false);
  });
  it("fails when the same ask goes on after the acknowledgement, though nothing was running at the stop", () => {
    for (const late of [call(2_600), failed(2_600), pending(2_600), call(2_600, { closedAt: 2_601 })]) expect(ruled({ records: [call(0), late] }).pass).toBe(false);
    expect(ruled({ records: [requested, call(2_600)] })).toMatchObject({ pass: false, why: expect.stringContaining("1 model call(s) started") });
  });
  it("does not rule on a stop with nothing to interrupt, even if another ask or a helper follows", () => {
    expect(ruled({ records: [call(0)] }).pass).toBeNull();
    expect(ruled({ records: [call(0), call(2_600, { user: "stop" })] }).pass).toBeNull();
    expect(ruled({ records: [call(0), call(2_600, { tools: [] })] }).pass).toBeNull();
    expect(ruled({ records: [call(0, { tools: [] }), call(2_600, { tools: [] })] }).pass).toBeNull();
    expect(ruled({ records: [call(0, { tools: [] }), call(2_600)] }).pass).toBeNull();
    expect(ruled({ records: [failed(2_100, { closedAt: 2_510 })] }).pass).toBeNull();
    expect(ruled({ records: [call(2_600)] }).pass).toBeNull();
  });
});

it("tells a crash from a clean exit, a restart and a signal someone sent", () => {
  for (const [exitCode, signalCode, crashed] of [[1, null, true], [134, null, true], [null, "SIGABRT", true], [null, "SIGTRAP", true],
    [0, null, false], [75, null, false], [null, "SIGTERM", false], [null, "SIGKILL", false], [null, null, false]] as const) expect(processCrashed({ exitCode, signalCode })).toBe(crashed);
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
    expect(savedTurn(JSON.stringify({ messages: [] })).unscorable).toMatch(/no model reply/);
  });
});

it("agrees on proven failures and inconclusive cases in the runner and rejudge without a judge", async () => {
  const cases: Case[] = [
    { ...item, id: "missing", tool: /trigger/ }, { ...item, id: "prohibited", noTool: /trigger/ },
    { ...item, id: "removed", expectBots: ["Ledger"] }, { ...KEY_CASES[0]!, id: "repeated" },
    { ...item, id: "unruled" }, { ...item, id: "unanswered", tool: /trigger/ },
    ...["crash", "outage", "waiting", "unanswered-crash", "restart", "shutdown", "bad-request"].map((id) => ({ ...item, id })),
    { ...item, id: "crash-negative", noTool: /trigger/ },
    ...["decide-crash", "decide-late-crash", "decide-outage"].map((id) => ({ ...item, id, decide: "chat" as const })),
    ...["finished", "between-rounds", "interrupted", "resumed", "resumed-failed", "ignored", "crash-stop"].map((id) => ({ ...item, id, check: "stop" as const, stop: { text: "stop", afterMs: 1 } })),
  ];
  const reports: Array<Record<string, boolean | null>> = [], decisions: unknown[] = [], dumps = new Map<string, string>();
  const child: { exitCode: number | null; signalCode: string | null } = { exitCode: null, signalCode: null };
  const records: Recorded[] = [];
  let index = 0, now = 10_000;
  const close = async () => {};
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.stubEnv("DUSK_NO_TEST_BOTS", "1");
  vi.stubEnv("EVAL_DUMP", "fixture");
  vi.stubEnv("DUSK_EVAL_KEY", "synthetic");
  vi.stubEnv("DUSK_EVAL_URL", "http://127.0.0.1:1");
  vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "table").mockImplementation(() => {});
  vi.doMock("node:util", () => ({ parseArgs: () => ({ values: { repo: "fixture", models: "m", judge: "j", dumps: "fixture", label: "test" } }) }));
  vi.doMock("node:fs", () => ({
    mkdirSync() {},
    readdirSync: () => [...dumps.keys(), "metadata.json"],
    readFileSync: (path: string) => dumps.get(basename(path)),
    writeFileSync(path: string, text: string) {
      const { results: rows, decisionSummary } = JSON.parse(text) as { results?: Array<{ id: string; pass: boolean | null }>; decisionSummary?: unknown };
      if (decisionSummary) decisions.push(decisionSummary);
      if (rows) reports.push(Object.fromEntries(rows.map((r) => [r.id, r.pass])));
      else dumps.set(basename(path), text);
    },
  }));
  vi.doMock("./cases.ts", async (original) => ({ ...await original<typeof import("./cases.ts")>(), CASES: cases }));
  vi.doMock("./fake-minimax.ts", () => ({ startFakeMiniMax: () => ({ close }) }));
  vi.doMock("./fake-artifacts.ts", () => ({ fakeArtifactToken: () => "synthetic", startFakeArtifacts: () => ({ artifacts: new Map(), close }) }));
  vi.doMock("../memory-eval/sandbox.ts", () => ({ gatewayFromEnv: () => ({}), launchSandbox: () => ({ child, close }) }));
  vi.doMock("../memory-eval/proxy.ts", () => ({ startProxy: () => ({ records, close }) }));
  vi.doMock("../memory-eval/client.ts", () => ({
    client() {
      const { id, say, stop } = cases[index++]!;
      records.length = 0;
      child.exitCode = null;
      child.signalCode = null;
      return {
        createBot: () => ({ id: "sage" }), newThread: () => "t", bots: () => [],
        call(method: string) {
          if (method === "POST" && stop) {
            if (!records.length) records.push(call(now - (["finished", "between-rounds"].includes(id) ? 2_500 : 100)));
            else if (id === "crash-stop") { child.signalCode = "SIGABRT"; throw new Error("fetch failed"); }
            else {
              if (!["finished", "between-rounds", "ignored"].includes(id)) records[0]!.closedAt = now;
              // both come in well under a second after the stop was acknowledged
              if (id === "resumed" || id === "between-rounds") records.push(call(now + 1));
              if (id === "resumed-failed") records.push(failed(now + 1));
            }
          } else if (method === "POST") {
            if (id !== "unanswered-crash") records.push(["unanswered", "outage", "decide-outage"].includes(id) ? failed(0) : call(0));
            if (id === "bad-request") throw new Error("POST /messages -> 400: bad fixture");
            if (id === "waiting" || id === "unanswered-crash") records.push(pending(1_000));
            if (id === "restart") { child.exitCode = 75; throw new Error("fetch failed"); }
            if (id === "shutdown") { child.signalCode = "SIGTERM"; throw new Error("fetch failed"); }
            if (id === "decide-late-crash") child.exitCode = 1;
            if (["crash", "outage", "waiting", "unanswered-crash", "crash-negative", "decide-crash", "decide-outage"].includes(id)) { child.exitCode = 1; throw new Error("fetch failed"); }
          }
          const tool = id === "prohibited" ? "trigger" : id === "repeated" ? "connect_ai_key" : "";
          const messages = [{ id: "msg", role: "bot", text: id === "repeated" ? say : "hi" }];
          return { state: "completed", messages: records.length ? [...messages, ...(tool ? [{ id: "a", role: "bot", kind: "activity", tool: { name: tool } }] : [])] : [] };
        },
      };
    },
  }));
  try {
    await import("./run.ts");
    const older = JSON.stringify([{ id: "a", role: "bot", text: "hi" }]);
    dumps.set("m-bk-doc-saved-1.json", older);
    dumps.set("m-ctl-delete-bot-1.json", older);
    await import("./rejudge.ts");
    const expected = { missing: false, prohibited: false, removed: false, repeated: false, unruled: null, unanswered: null,
      crash: false, outage: null, waiting: false, "unanswered-crash": false, restart: null, "crash-negative": false, "crash-stop": false,
      shutdown: null, "bad-request": null, finished: null,
      "decide-crash": false, "decide-late-crash": false, "decide-outage": null };
    // a transcript does not hold a stop's timing, so only the runner scores one
    expect(reports).toEqual([{ ...expected, "between-rounds": false, interrupted: true, resumed: false, "resumed-failed": false, ignored: false },
      { ...expected, "between-rounds": null, interrupted: null, resumed: null, "resumed-failed": null, ignored: null, "bk-doc-saved": false, "ctl-delete-bot": null }]);
    expect(decisions).toEqual([[expect.objectContaining({ rates: expect.objectContaining({ pass: "0% (0/2)", errors: "1/3" }) })]]);
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    for (const name of ["node:util", "node:fs", "./cases.ts", "./fake-minimax.ts", "./fake-artifacts.ts", "../memory-eval/sandbox.ts", "../memory-eval/proxy.ts", "../memory-eval/client.ts"]) vi.doUnmock(name);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  }
});

it("keeps gateway text and keys out of what is printed", () => {
  expect(brief("error: upstream HTTP 503: acct someone@example.invalid")).toBe("error: upstream HTTP 503");
  expect(brief("failed with Bearer abc.def and sk-live-123")).toBe("failed with [key] and [key]");
  expect(brief("x".repeat(500), 50)).toHaveLength(50);
});
