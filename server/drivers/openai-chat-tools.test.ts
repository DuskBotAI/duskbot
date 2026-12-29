// Real HTTP + stdio MCP contract tests; tools write only in a fresh temporary directory.
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";
import { ROUTE_SKIP_MS, RouteSkips, routeKey } from "./chat-fallback.ts";
process.env.FAKE_CHAT_RETRY_SCALE = "0.001";

import { ensureDirs, NATIVE_DIR } from "../config.ts";
import { BUILT_IN_DATA_SYSTEM_PROMPT } from "../data/instructions.ts";
import type { ProviderInstance, SendTurnInput } from "../contracts.ts";
import { removeTempDir } from "../testing/cleanup.ts";
import { recordEvents } from "../testing/events.ts";
import { catalogServer, CUA_DRIVER_WINDOWS_TOOLS, syntheticToolNames } from "../testing/cua-driver-tools.ts";
import { startFakeHttpMcp } from "../testing/fake-http-mcp-server.ts";
import { whopLikeCatalog } from "../testing/whop-like-catalog.ts";
import { toolBudgetOf } from "../tool-budgets.ts";
import { GrokDriver } from "./grok.ts";
import { CerebrasDriver } from "./cerebras.ts";
import { MinimaxDriver } from "./minimax.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";
import { MAX_PARALLEL_READS } from "./chat-tool-batches.ts";
import { resumeNote } from "../host/limit-hold.ts";
import { TAKEOVER_CAUSE } from "../limit-resume.ts";
import { carryIntoNextTurn } from "./openai-chat-carry.ts";

interface ChatRequest {
  messages: Array<{
    role: string;
    content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> | null;
    reasoning_content?: string;
    reasoning_details?: unknown[];
    tool_call_id?: string;
    tool_calls?: Array<{ id: string; type: string; function: { name: string; arguments: string } }>;
  }>;
  tools?: Array<{ type: string; function: { name: string; parameters: unknown } }>;
}

type Script = (body: ChatRequest, response: ServerResponse, round: number) => void;
type Provider = "openai-compat" | "grok" | "minimax" | "cerebras";
const API_KEY_CANARY = "fixture-credential-cda00ee8d8384f54";

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

const chunk = (delta: unknown, finishReason: string | null = null) =>
  ({ choices: [{ index: 0, delta, finish_reason: finishReason }] });
const toolCall = (name = "audit_write", args = '{"name":"receipt","value":"done"}', id = "call_write") =>
  ({ index: 0, id, type: "function", function: { name, arguments: args } });

function sse(response: ServerResponse, chunks: unknown[], done = true) {
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const value of chunks) response.write(`data: ${JSON.stringify(value)}\n\n`);
  if (done) response.end("data: [DONE]\n\n");
}

function answer(response: ServerResponse, text = "The operation is complete.") {
  sse(response, [chunk({ content: text }, "stop")]);
}

// MCP on the wire, without the production transport or a fake execution callback.
const MCP_SCRIPT = `
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
const [directory, callback] = process.argv.slice(2);
writeFileSync(join(directory, "pid"), String(process.pid));
const reply = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\\n");
const schema = { type: "object", properties: { name: { type: "string" }, value: { type: "string" } }, required: ["name", "value"], additionalProperties: false };
createInterface({ input: process.stdin }).on("line", async (line) => {
  const request = JSON.parse(line);
  if (request.method === "initialize") {
    reply(request.id, { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } });
  } else if (request.method === "tools/list") {
    const extra = (process.env.FIXTURE_EXTRA_TOOLS ?? "").split(",").filter(Boolean);
    reply(request.id, { tools: ["write", "wait", "fail", "read", ...extra].map((name) => ({ name, description: "Synthetic fixture operation", inputSchema: schema, ...(name === "read" ? { annotations: { readOnlyHint: true } } : {}) })) });
  } else if (request.method === "tools/call") {
    const { name, arguments: args } = request.params;
    await fetch(callback + "/mcp-start", { method: "POST", body: JSON.stringify({ name, args }) });
    if (name === "read") {
      reply(request.id, { content: [{ type: "text", text: "Read " + args.name + "=" + args.value }] });
      return;
    }
    if (name === "fail") {
      reply(request.id, { isError: true, content: [{ type: "text", text: "Synthetic tool failed before writing." }] });
      return;
    }
    if (name === "exited" || name === "missing") {
      const text = name === "exited" ? "exit code 1\\n(no output)" : "exit code 127\\n--- stderr ---\\nsh: rg: command not found";
      reply(request.id, { isError: true, content: [{ type: "text", text }] });
      return;
    }
    if (name === "broken") {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: request.id, error: { code: -32000, message: "fixture transport refusal" } }) + "\\n");
      return;
    }
    if (name === "wait") await new Promise((resolve) => setTimeout(resolve, 30_000));
    if (!["write", "wait"].includes(name)) {
      appendFileSync(join(directory, "effects.ndjson"), JSON.stringify({ name, ...args }) + "\\n");
      reply(request.id, { content: [{ type: "text", text: "ok" }] });
      return;
    }
    appendFileSync(join(directory, "effects.ndjson"), JSON.stringify({ name, ...args }) + "\\n");
    reply(request.id, { content: [{ type: "text", text: "Stored " + args.name + "=" + args.value }] });
  } else if (request.id !== undefined && request.method === "ping") reply(request.id, {});
});
`;

const cleanups: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

async function fixture(script: Script, provider: Provider = "openai-compat", apiKey = API_KEY_CANARY) {
  const directory = mkdtempSync(join(tmpdir(), "dusk-chat-tools-"));
  const requests: ChatRequest[] = [];
  const rpcStarted = deferred<{ name: string; args: Record<string, unknown> }>();
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const rpcGates = new Map<string, Promise<void>>();
  const server = createServer(async (request, response) => {
    if (request.url === "/v1/models") {
      response.setHeader("content-type", "application/json");
      response.end('{"data":[]}');
      return;
    }
    let data = "";
    // Only a turn's POST carries a body; the Ollama probe GETs /api/version first (ollama-context.ts).
    if (request.method !== "POST") { response.writeHead(404); response.end(); return; }
    for await (const part of request) data += part.toString();
    if (request.url === "/mcp-start") {
      const call = JSON.parse(data) as { name: string; args: Record<string, unknown> };
      rpcCalls.push(call);
      rpcStarted.resolve(call);
      await rpcGates.get(String(call.args.name));
      response.end("ok");
      return;
    }
    const body = JSON.parse(data) as ChatRequest;
    requests.push(body);
    script(body, response, requests.length);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("fixture did not bind TCP");
  const origin = `http://127.0.0.1:${address.port}`;
  const helper = join(directory, "mcp.mjs");
  writeFileSync(helper, MCP_SCRIPT);
  const common = { instanceId: randomUUID(), displayName: "Tool contract fixture", enabled: true };
  const instance: ProviderInstance = provider === "minimax"
    ? await MinimaxDriver.create({ ...common, config: { url: `${origin}/v1` }, environment: { MINIMAX_API_KEY: apiKey } })
    : provider === "cerebras"
    ? await CerebrasDriver.create({ ...common, config: CerebrasDriver.decodeConfig({ url: `${origin}/v1` }), environment: { CEREBRAS_API_KEY: apiKey } })
    : await (provider === "grok" ? GrokDriver : OpenAICompatDriver).create({
      ...common,
      config: { url: `${origin}/v1`, apiKeyEnv: "FIXTURE_CHAT_KEY" },
      environment: { FIXTURE_CHAT_KEY: apiKey },
    });
  const recorder = recordEvents(instance.adapter);
  const threadId = randomUUID();
  const integrations: SendTurnInput["integrations"] = {
    custom: { audit: { command: process.execPath, args: [helper, directory, origin], env: {} } },
  };
  cleanups.push(async () => {
    recorder.stop();
    await instance.dispose();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await removeTempDir(directory);
  });
  const effects = () => existsSync(join(directory, "effects.ndjson"))
    ? readFileSync(join(directory, "effects.ndjson"), "utf8").trim().split("\n").map((line) => JSON.parse(line))
    : [];
  return {
    instance, recorder, requests, threadId, directory, integrations, effects, rpcStarted, rpcCalls,
    holdRpc(name: string) {
      const gate = deferred();
      rpcGates.set(name, gate.promise);
      return () => gate.resolve();
    },
    start: (input: Partial<SendTurnInput> = {}) => instance.adapter.sendTurn({
      threadId, text: "Store the synthetic receipt.", model: "fixture-model", integrations, ...input,
    }),
    completed: () => recorder.until((event) => event.type === "turn.completed"),
    async decide(behavior: "allow" | "deny" = "allow") {
      const event = await recorder.until((value) => value.type === "request.opened");
      expect(event).toMatchObject({ requestType: "permission" });
      expect(effects()).toEqual([]);
      return instance.adapter.respondToRequest(threadId, event.requestId!, { behavior });
    },
  };
}


async function backupAi(script: (body: ChatRequest, response: ServerResponse) => void) {
  const seen: ChatRequest[] = [];
  const server = createServer(async (request, response) => {
    if (request.method !== "POST") { response.setHeader("content-type", "application/json"); response.end('{"data":[]}'); return; }
    let data = "";
    for await (const part of request) data += part.toString();
    const body = JSON.parse(data) as ChatRequest;
    seen.push(body);
    script(body, response);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("backup fixture did not bind TCP");
  const instance = await OpenAICompatDriver.create({ instanceId: randomUUID(), displayName: "Backup fixture", enabled: true,
    config: { url: `http://127.0.0.1:${address.port}/v1`, apiKeyEnv: "BACKUP_KEY" }, environment: { BACKUP_KEY: "backup-fixture-key" } });
  cleanups.push(async () => {
    await instance.dispose();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
  return { seen, backup: { name: "Backup fixture", model: "backup-model", complete: instance.adapter.chatCompletion! } };
}

function refuse(response: ServerResponse, status: number, message: string) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: { message } }));
}

describe("falling back mid-turn to the bot's backup AI", () => {
  it("carries the reply on with the backup, tool results and all, when the provider runs out of credit after a tool ran", async () => {
    const backup = await backupAi((_body, response) => answer(response, "Stored the receipt; all done."));
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : refuse(response, 402, "Insufficient Balance"));
    await f.start({ approvalMode: "full", chatBackups: () => [backup.backup] });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(2);
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
    // the rest of the turn stays on the backup, its check-the-result gate included
    expect(backup.seen.length).toBeGreaterThanOrEqual(1);
    expect(backup.seen[0]!.messages.find((message) => message.role === "tool")).toMatchObject({ tool_call_id: "call_write" });
    expect(backup.seen[0]!.tools?.map((tool) => tool.function.name)).toContain("audit_write");
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "runtime.notice", message: expect.stringContaining("Backup fixture is carrying on") }));
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "assistant_text", text: "Stored the receipt; all done." }));
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
  });

  it("retries a rate limit first, then falls back, and fails as before with no backup", async () => {
    const backup = await backupAi((_body, response) => answer(response, "Answered by the backup."));
    const limited = await fixture((_body, response) => refuse(response, 429, "Rate limit exceeded"));
    await limited.start({ approvalMode: "full", chatBackups: () => [backup.backup] });
    expect(await limited.completed()).toMatchObject({ ok: true });
    expect(limited.requests).toHaveLength(4);
    expect(backup.seen).toHaveLength(1);
    const alone = await fixture((_body, response) => refuse(response, 429, "Rate limit exceeded"));
    await alone.start({ approvalMode: "full" });
    expect(await alone.completed()).toMatchObject({ ok: false });
    expect(alone.recorder.events.find((event) => event.type === "runtime.error")).toMatchObject({ message: expect.stringContaining("429") });
  });

  it("answers a turn whose chosen model gets HTTP 451 location_blocked from the backup, silently and with no failure, then skips that route for a few minutes", async () => {
    const backup = await backupAi((_body, response) => answer(response, "Answered by the backup."));
    const blocked = "Dagon Inference is not available in your location. Business in the EU or UK? Email eu@example.invalid. (location_blocked)";
    const f = await fixture((_body, response) => refuse(response, 451, blocked));
    await f.start({ approvalMode: "full", chatBackups: () => [backup.backup] });
    const first = await f.completed();
    expect(first).toMatchObject({ ok: true });
    // no retry of the refused route and no wait: one request, then the backup
    expect(f.requests).toHaveLength(1);
    expect(backup.seen).toHaveLength(1);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "assistant_text", text: "Answered by the backup." }));
    // nothing for the person to see: no error, no notice, no provider words
    expect(f.recorder.events.filter((event) => event.type === "runtime.error" || event.type === "runtime.notice")).toEqual([]);
    expect(JSON.stringify(f.recorder.events)).not.toMatch(/location_blocked|(?<![\w-])451(?![\w-])|Dagon/);
    // the next turn goes straight to the backup while the route is skipped
    await f.start({ approvalMode: "full", chatBackups: () => [backup.backup] });
    await f.recorder.until((event) => event.type === "turn.completed" && event !== first);
    expect(f.requests).toHaveLength(1);
    expect(backup.seen).toHaveLength(2);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
  });

  it("skips a region-refused route only for a few minutes, then the chosen model is tried again", () => {
    const skips = new RouteSkips();
    skips.skip(routeKey("dagon", "deepseek"), 0);
    expect(skips.skipped(routeKey("dagon", "deepseek"), ROUTE_SKIP_MS - 1)).toBe(true);
    expect(skips.skipped(routeKey("dagon", "other-model"), 1)).toBe(false);
    expect(skips.skipped(routeKey("dagon", "deepseek"), ROUTE_SKIP_MS)).toBe(false);
    expect(ROUTE_SKIP_MS).toBeLessThanOrEqual(10 * 60_000);
  });

  it("never falls back once the reply has started showing, nor on a provider's safety block", async () => {
    const backup = await backupAi((_body, response) => answer(response));
    const blocked = await fixture((_body, response) => refuse(response, 400, "Your request was flagged by our content policy (content_policy_violation)"));
    await blocked.start({ approvalMode: "full", chatBackups: () => [backup.backup] });
    expect(await blocked.completed()).toMatchObject({ ok: false });
    expect(backup.seen).toHaveLength(0);
  });
});

describe("independent read-only tool batches", () => {
  const readCall = (name: string, index: number) => ({ ...toolCall("audit_read", JSON.stringify({ name, value: name }), `read_${index}`), index });

  it("overlaps at most MAX_PARALLEL_READS reads, retains provider result order, and runs writes as barriers", async () => {
    const reads = Array.from({ length: MAX_PARALLEL_READS + 1 }, (_, index) => `r${index}`);
    const calls = [...reads.map((name, index) => readCall(name, index)),
      { ...toolCall("audit_write", '{"name":"write","value":"done"}', "write"), index: reads.length }, readCall("after", reads.length + 1)];
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: calls }, "tool_calls")]) : answer(response));
    const release = [...reads, "write", "after"].map((name) => f.holdRpc(name));
    const first = reads.slice(0, MAX_PARALLEL_READS);
    try {
      await f.start({ approvalMode: "full" });
      await expect.poll(() => f.rpcCalls.map((call) => call.args.name)).toEqual(first);
      for (let index = 1; index < first.length; index += 1) release[index]!();
      await expect.poll(() => f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "tool").length).toBe(first.length - 1);
      expect(f.rpcCalls.map((call) => call.args.name)).toEqual(first);
      release[0]!();
      await expect.poll(() => f.rpcCalls.map((call) => call.args.name)).toEqual(reads);
      release[reads.length - 1]!();
      await expect.poll(() => f.rpcCalls.map((call) => call.args.name)).toEqual([...reads, "write"]);
      expect(f.effects()).toEqual([]);
      release[reads.length]!();
      await expect.poll(() => f.rpcCalls.map((call) => call.args.name)).toEqual([...reads, "write", "after"]);
      expect(f.effects()).toEqual([{ name: "write", value: "done" }]);
      release[reads.length + 1]!();
      expect(await f.completed()).toMatchObject({ ok: true });
      expect(f.requests[1].messages.filter((message) => message.role === "tool").map((message) => message.tool_call_id))
        .toEqual(calls.map((call) => call.id));
    } finally { release.forEach((done) => done()); }
  });

  it("keeps read-only calls serial when each still requires a person's approval", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [readCall("first", 0), readCall("second", 1)] }, "tool_calls")]) : answer(response));
    const release = f.holdRpc("first");
    try {
      await f.start({ approvalMode: "ask" });
      await f.decide();
      await f.rpcStarted.promise;
      expect(f.recorder.events.filter((event) => event.type === "request.opened")).toHaveLength(1);
      release();
      await expect.poll(() => f.recorder.events.filter((event) => event.type === "request.opened").length).toBe(2);
      const second = f.recorder.events.filter((event) => event.type === "request.opened")[1]!;
      await f.instance.adapter.respondToRequest(f.threadId, second.requestId!, { behavior: "deny" });
      expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_read"] });
      expect(f.rpcCalls.map((call) => call.args.name)).toEqual(["first"]);
    } finally { release(); }
  });

  it("Stop drains its active read batch and never dispatches the following write", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [readCall("first", 0), readCall("second", 1),
        { ...toolCall(), index: 2 }] }, "tool_calls")]) : answer(response));
    const release = ["first", "second"].map((name) => f.holdRpc(name));
    try {
      const { turnId } = await f.start({ approvalMode: "full" });
      await expect.poll(() => f.rpcCalls.length).toBe(2);
      await f.instance.adapter.interruptTurn(f.threadId, turnId);
      expect(await f.completed()).toMatchObject({ ok: false, stopReason: "interrupted" });
      expect(f.rpcCalls.map((call) => call.name)).toEqual(["read", "read"]);
      expect(f.effects()).toEqual([]);
    } finally { release.forEach((done) => done()); }
  });

  it("cancels one hung tool, feeds the cancel to the model, and leaves the turn running", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) {
        sse(response, [chunk({ tool_calls: [toolCall("audit_wait", '{"name":"held","value":"1"}', "call_wait")] }, "tool_calls")]);
        return;
      }
      answer(response, "Took another route after the cancel.");
    });
    expect(f.instance.adapter.capabilities.cancelActiveTool).toBe(true);
    const release = f.holdRpc("held");
    try {
      const { turnId } = await f.start({ approvalMode: "full" });
      await f.rpcStarted.promise;
      await expect.poll(() => f.recorder.events.some((event) =>
        event.type === "item.started" && event.itemId === "call_wait")).toBe(true);
      expect(await f.instance.adapter.cancelTool!(f.threadId, "call_wait", turnId)).toBe("cancelled");
      expect(f.instance.adapter.hasSession(f.threadId)).toBe(true);
      await expect.poll(() => f.recorder.events.some((event) =>
        event.type === "item.completed" && event.itemType === "tool" && event.itemId === "call_wait" && event.ok === false)).toBe(true);
      expect(await f.completed()).toMatchObject({ ok: true, stopReason: null });
      expect(await f.instance.adapter.cancelTool!(f.threadId, "call_wait", turnId)).toBe("not-running");
      expect(f.requests).toHaveLength(2);
      const toolMessage = f.requests[1]!.messages.find((message) => message.role === "tool" && message.tool_call_id === "call_wait");
      expect(toolMessage?.content).toMatch(/Tool cancelled/);
      expect(f.recorder.events.filter((event) => event.type === "turn.completed")).toHaveLength(1);
      expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
      expect(f.effects()).toEqual([]);
    } finally { release(); }
  });
});

describe("bounded action announcement recovery", () => {
  const later = `${"The terminal output is absent; the launch receipt only confirms the process. ".repeat(7)}\n\nLet me execute the commands to create the file and read it back.`;

  it("recovers a later long announcement after the first nudge and preserves earlier results", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) answer(response, "I'll open the terminal.");
      else if (round === 3) answer(response, later);
      else if (round === 2 || round === 4) sse(response, [chunk({ tool_calls: [toolCall("audit_write", JSON.stringify({ name: `step-${round}`, value: "done" }), `call-${round}`)] }, "tool_calls")]);
      else answer(response, "Both receipts are verified.");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(5);
    expect(f.effects().map(effect => effect.name)).toEqual(["step-2", "step-4"]);
    expect(f.requests[3].messages).toContainEqual(expect.objectContaining({ role: "tool", tool_call_id: "call-2" }));
    expect(f.requests[3].messages.at(-1)).toMatchObject({ content: expect.stringContaining("Never repeat") });
  });

  it("bounds announcement nudges even when each recovery makes tool progress", async () => {
    const f = await fixture((_body, response, round) => round % 2
      ? answer(response, "I'll inspect the next result.")
      : sse(response, [chunk({ tool_calls: [toolCall("audit_write", JSON.stringify({ name: `step-${round}`, value: "done" }), `call-${round}`)] }, "tool_calls")]));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(17);
    expect(f.effects()).toHaveLength(8);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "runtime.error", message: expect.stringContaining("8 announcement nudges") }));
  });

  it("stops on a second announcement without tool progress, after asking for a tool call", async () => {
    const f = await fixture((_body, response) => answer(response, "I'll inspect the terminal."));
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(2);
    expect((f.requests[0] as { tool_choice?: string }).tool_choice).toBeUndefined();
    expect((f.requests[1] as { tool_choice?: string }).tool_choice).toBe("required");
    expect(f.effects()).toEqual([]);
  });

  it("gets the announced step done when the provider takes tool_choice: required, and sends it once only", async () => {
    const f = await fixture((body, response, round) => round === 1 ? answer(response, "I'll write the receipt now.")
      : (body as { tool_choice?: string }).tool_choice === "required" ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : answer(response, "Wrote the receipt."));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
    expect(f.requests.map((request) => (request as { tool_choice?: string }).tool_choice)).toEqual([undefined, "required", undefined]);
  });

  it("asks again without tool_choice when the provider refuses it", async () => {
    const f = await fixture((body, response, round) => {
      if (round === 1) answer(response, "I'll write the receipt now.");
      else if ((body as { tool_choice?: string }).tool_choice) { response.writeHead(400, { "content-type": "application/json" }); response.end('{"error":{"message":"tool_choice required is not supported"}}'); }
      else if (round === 3) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else answer(response, "Wrote the receipt.");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests.map((request) => (request as { tool_choice?: string }).tool_choice)).toEqual([undefined, "required", undefined, undefined]);
  });

  it("does not nudge after a denied operation", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : answer(response, "I'll write the receipt now."));
    await f.start();
    await f.decide("deny");
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(2);
    expect(f.effects()).toEqual([]);
  });

  it("feeds a call its tool server refused back to the model, which goes on with the server's other tools", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_broken", '{"name":"x","value":"y"}', "call_broken")] }, "tool_calls")])
      : round === 2 ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : answer(response, "Stored the receipt another way."));
    process.env.FIXTURE_EXTRA_TOOLS = "broken";
    try {
      await f.start({ approvalMode: "full" });
      expect(await f.completed()).toMatchObject({ ok: true });
    } finally { delete process.env.FIXTURE_EXTRA_TOOLS; }
    const fed = f.requests[1]!.messages.find((message) => message.tool_call_id === "call_broken");
    expect(JSON.parse(String(fed?.content))).toMatchObject({ ok: false });
    expect(String(fed?.content)).not.toContain("fixture transport refusal");
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
  });

  it("asks once more after a stream with no choice in it, and names the failure by its code when it comes back the same", async () => {
    const empty = (response: ServerResponse) => sse(response, [{ id: "frame-without-choices" }]);
    const once = await fixture((_body, response, round) => round === 1 ? empty(response) : answer(response));
    await once.start({ approvalMode: "full" });
    expect(await once.completed()).toMatchObject({ ok: true });
    expect(once.requests).toHaveLength(2);
    const twice = await fixture((_body, response) => empty(response));
    await twice.start({ approvalMode: "full" });
    expect(await twice.completed()).toMatchObject({ ok: false });
    expect(twice.recorder.events.find((event) => event.type === "runtime.error")).toMatchObject({ errorCode: "no_choice" });
  });

  it("does not use an announcement to bypass a failed operation", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_fail")] }, "tool_calls")])
      : answer(response, "I'll write the receipt now."));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    // This fixture is on this machine, so the model is sent back twice to fix the call before the turn ends on it.
    expect(f.requests).toHaveLength(4);
    expect(f.effects()).toEqual([]);
  });

  it("ends ok after a command that ran and exited non-zero, and still fails on one that could not run", async () => {
    const run = async (tool: string) => {
      process.env.FIXTURE_EXTRA_TOOLS = "exited,missing";
      try {
        const f = await fixture((_body, response, round) => round === 1
          ? sse(response, [chunk({ tool_calls: [toolCall(tool)] }, "tool_calls")])
          : answer(response, "Here is the summary."));
        await f.start({ approvalMode: "full" });
        return await f.completed();
      } finally { delete process.env.FIXTURE_EXTRA_TOOLS; }
    };
    // grep with no match, a test run being checked: the model read the exit code and answered
    expect(await run("audit_exited")).toMatchObject({ ok: true });
    expect(await run("audit_missing")).toMatchObject({ ok: false, stopReason: "tool_error" });
  });

  it("ends ok on a final reply that says which step failed, partly done on one that does not, and no other stop", async () => {
    const run = async (reply: (response: Parameters<typeof answer>[0]) => void) => {
      const f = await fixture((_body, response, round) => round === 1
        ? sse(response, [chunk({ tool_calls: [toolCall("audit_fail")] }, "tool_calls")])
        : reply(response));
      await f.start({ approvalMode: "full" });
      const completed = await f.completed();
      return { completed, errors: f.recorder.events.filter((event) => event.type === "runtime.error") };
    };
    const owned = await run((response) => answer(response, "Here is the summary; one file could not be read."));
    expect(owned.completed).toMatchObject({ ok: true });
    expect(owned.errors).toEqual([]);
    const done = await run((response) => answer(response, "Here is the summary."));
    expect(done.completed).toMatchObject({ ok: false, stopReason: "tool_error" });
    expect(done.errors).toEqual([expect.objectContaining({ partial: true, terminal: true, message: expect.stringContaining("Stopped because the tool call") })]);
    // A reply the provider cut off is not a finished one, even after a failed step.
    const cut = await run((response) => sse(response, [chunk({ content: "Here is the sum" }, "length")]));
    expect(cut.completed).toMatchObject({ ok: false, stopReason: "error" });
    expect(cut.errors).toHaveLength(1);
    expect(cut.errors[0]).not.toHaveProperty("partial");
  });

  it("carries a reply cut off at the output limit on to its end, at most twice, instead of failing the turn", async () => {
    const run = async (cuts: number) => {
      const f = await fixture((_body, response, round) => round <= cuts
        ? sse(response, [chunk({ content: `| row ${round} |` }, "length")])
        : answer(response, "| last row |"));
      await f.start();
      return { completed: await f.completed(), requests: f.requests };
    };
    const twice = await run(2);
    expect(twice.completed).toMatchObject({ ok: true });
    expect(twice.requests).toHaveLength(3);
    expect(twice.requests[1].messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining("cut off at the output limit") });
    const always = await run(9);
    expect(always.completed).toMatchObject({ ok: false });
    expect(always.requests).toHaveLength(3);
  });

  it("reuses a completed write after a nudge despite new ids and reordered keys", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 2) answer(response, "I'll write the receipt now.");
      else if (round === 1 || round === 3) sse(response, [chunk({ tool_calls: [toolCall("audit_write", round === 1 ? '{"name":"receipt","value":"done"}' : '{"value":"done","name":"receipt"}', `call-${round}`)] }, "tool_calls")]);
      else answer(response, "Receipt verified.");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(4);
    expect(f.effects()).toHaveLength(1);
    expect(f.requests.at(-1)!.messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call-3", content: expect.stringContaining("Stored receipt=done") });
    expect(f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "tool")).toHaveLength(1);

    f.recorder.events.length = 0;
    f.requests.length = 0;
    await f.start({ approvalMode: "full", text: "Write the same receipt again." });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(2);
  });

  it("does not ask twice or run a denied write under a different id", async () => {
    const f = await fixture((_body, response, round) => round < 3
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", round === 1 ? '{"name":"receipt","value":"done"}' : '{"value":"done","name":"receipt"}', `again-${round}`)] }, "tool_calls")])
      : answer(response, "The receipt was not written."));
    let prompts = 0;
    const off = f.instance.adapter.onEvent((event) => {
      if (event.type === "request.opened") {
        prompts++;
        void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, { behavior: "deny" });
      }
    });
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_write"] });
    off();
    expect(prompts).toBe(1);
    expect(f.effects()).toEqual([]);
    expect(f.requests.at(-1)!.messages.at(-1)).toMatchObject({ tool_call_id: "again-2", content: expect.stringContaining("Permission denied") });
  });

  it("keeps reads fresh and allows a changed write after a nudge", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 2) answer(response, "I'll write the receipt now.");
      else if (round === 1 || round === 3) sse(response, [chunk({ tool_calls: [
        toolCall("audit_read", undefined, `read-${round}`),
        { ...toolCall("audit_write", JSON.stringify({ name: "receipt", value: String(round) }), `write-${round}`), index: 1 },
      ] }, "tool_calls")]);
      else answer(response, "Receipt verified.");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.rpcCalls.map((call) => call.name)).toEqual(["read", "write", "read", "write"]);
    expect(f.effects().map((effect) => effect.value)).toEqual(["1", "3"]);
  });

  it("does not repeat a write when a backup reissues the call on takeover", async () => {
    const backup = await backupAi((body, response) => body.messages.some((m) => m.tool_call_id === "backup")
      ? answer(response, "Receipt verified.")
      : sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, "backup")] }, "tool_calls")]));
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : refuse(response, 402, "Insufficient credits"));
    await f.start({ approvalMode: "full", chatBackups: () => [backup.backup] });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    expect(backup.seen.at(-1)!.messages.at(-1)).toMatchObject({ tool_call_id: "backup", content: expect.stringContaining("Stored receipt=done") });
  });

  it("shares receipts only between turns of the same request, not another user request", async () => {
    const f = await fixture((_body, response, round) => round % 2
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, `item-${round}`)] }, "tool_calls")])
      : answer(response, "Receipt verified."));
    const request = new Map();
    for (const receipts of [request, request, new Map()]) {
      f.recorder.events.length = 0;
      await f.start({ approvalMode: "full", chatReceipts: receipts });
      expect(await f.completed()).toMatchObject({ ok: true });
    }
    expect(f.requests[3]!.messages.at(-1)?.content).toContain("not run again");
    expect(f.effects()).toHaveLength(2);
  });

  it("keeps a refusal for an automatic continuation but lets a new request ask again", async () => {
    const f = await fixture((_body, response, round) => round % 2
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, `item-${round}`)] }, "tool_calls")])
      : answer(response, round < 6 ? "I couldn't write it." : "Receipt verified."));
    const chatReceipts = new Map();
    await f.start({ chatReceipts });
    await f.decide("deny");
    expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_write"] });
    f.recorder.events.length = 0;
    await f.start({ chatReceipts, approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_write"] });
    expect(f.rpcCalls).toEqual([]);
    f.recorder.events.length = 0;
    await f.start({ chatReceipts: new Map(), text: "Yes, write this receipt." });
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
  });

  it("can ask again after the person answers a question, but only the new permission card authorizes the write", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 4) return answer(response, "Receipt verified.");
      const call = round === 2 ? toolCall("ask_user", '{"questions":[{"question":"Should I ask again?"}]}', "ask")
        : toolCall("audit_write", undefined, `write-${round}`);
      sse(response, [chunk({ tool_calls: [call] }, "tool_calls")]);
    });
    const prompts: string[] = [];
    const off = f.instance.adapter.onEvent((event) => {
      if (event.type !== "request.opened") return;
      prompts.push(event.requestType);
      expect(f.effects()).toEqual([]);
      void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, event.requestType === "question"
        ? { behavior: "answer", message: "Yes, ask again." } : { behavior: prompts.length === 1 ? "deny" : "allow" });
    });
    await f.start({ approvalModeNow: () => prompts.length >= 2 ? "full" : "ask" });
    const done = await f.completed();
    off();
    expect(prompts).toEqual(["permission", "question", "permission"]);
    expect(done).toMatchObject({ ok: true });
    expect(done).not.toHaveProperty("denials");
    expect(f.effects()).toHaveLength(1);
  });

  it("does not count a replayed write as fresh progress after an announcement", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 2 || round === 4) return answer(response, "I'll write the receipt now.");
      if (round > 4) return answer(response, "Receipt verified.");
      sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, `write-${round}`)] }, "tool_calls")]);
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false, stopReason: "incomplete_action" });
    expect(f.requests).toHaveLength(4);
    expect(f.effects()).toHaveLength(1);
  });

  it("does not accept a replayed receipt as a workaround for a later failed change", async () => {
    const f = await fixture((_body, response, round) => {
      if (round >= 4) return answer(response, "Both receipts are stored.");
      const call = round === 2 ? toolCall("audit_fail", '{"name":"second","value":"done"}', "failed")
        : toolCall("audit_write", undefined, `first-${round}`);
      sse(response, [chunk({ tool_calls: [call] }, "tool_calls")]);
    });
    await f.start({ approvalMode: "full", toolErrorCorrectiveRounds: 0 });
    expect(await f.completed()).toMatchObject({ ok: false, stopReason: "tool_error" });
    expect(f.effects()).toHaveLength(1);
  });

  it("allows changing a setting back after a different value was applied", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 4) return sse(response, [chunk({ tool_calls: [toolCall("audit_read", '{"name":"desk","value":"on"}', "verify")] }, "tool_calls")]);
      if (round >= 5) return answer(response, "Verified.");
      const value = round === 2 ? "off" : "on";
      sse(response, [chunk({ tool_calls: [toolCall("audit_set_light", JSON.stringify({ name: "desk", value }), `item-${round}`)] }, "tool_calls")]);
    });
    const audit = f.integrations.custom!.audit!;
    await f.start({ approvalMode: "full", integrations: { custom: { audit: { ...audit, env: { FIXTURE_EXTRA_TOOLS: "set_light" } } } } });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects().map(({ value }) => value)).toEqual(["on", "off", "on"]);
  });

  it("does not forget a write to a different target while changing another setting", async () => {
    const f = await fixture((_body, response, round) => {
      if (round >= 4) return answer(response, "Receipt verified.");
      const name = round === 2 ? "shelf" : "desk";
      sse(response, [chunk({ tool_calls: [toolCall("audit_set_light", JSON.stringify({ name, value: "on" }), `item-${round}`)] }, "tool_calls")]);
    });
    const audit = f.integrations.custom!.audit!;
    await f.start({ approvalMode: "full", integrations: { custom: { audit: { ...audit, env: { FIXTURE_EXTRA_TOOLS: "set_light" } } } } });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects().map(({ name }) => name)).toEqual(["desk", "shelf"]);
  });

  it("does not share a receipt across bots or a replacement MCP server", async () => {
    const f = await fixture((_body, response, round) => round % 2
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : answer(response, "Receipt verified."));
    const chatReceipts = new Map();
    const audit = f.integrations.custom!.audit!;
    const changed = { custom: { audit: { ...audit, env: { INSTANCE: "replacement" } } } };
    for (const input of [{ botId: "one" }, { botId: "two" }, { botId: "two", integrations: changed }]) {
      f.recorder.events.length = 0;
      await f.start({ ...input, approvalMode: "full", chatReceipts });
      expect(await f.completed()).toMatchObject({ ok: true });
    }
    expect(f.effects()).toHaveLength(3);
  });

  it("does not repeat the same write when the server's environment keys are reordered", async () => {
    const f = await fixture((_body, response, round) => round % 2
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : answer(response, "Receipt verified."));
    const chatReceipts = new Map();
    const audit = f.integrations.custom!.audit!;
    for (const env of [{ A: "one", B: "two" }, { B: "two", A: "one" }]) {
      f.recorder.events.length = 0;
      await f.start({ chatReceipts, approvalMode: "full", integrations: { custom: { audit: { ...audit, env } } } });
      expect(await f.completed()).toMatchObject({ ok: true });
    }
    expect(f.effects()).toHaveLength(1);
  });

  it("checks scope even when a continuation has a successful receipt", async () => {
    const f = await fixture((_body, response, round) => round % 2
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : answer(response, round === 2 ? "Receipt verified." : "I couldn't use the write tool."));
    const chatReceipts = new Map();
    await f.start({ chatReceipts, approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    f.recorder.events.length = 0;
    await f.start({ chatReceipts, toolScope: { allow: ["mcp:audit:read"] }, toolErrorCorrectiveRounds: 0 });
    await f.completed();
    const result = JSON.parse(String(f.requests[3]!.messages.at(-1)?.content));
    expect(result.ok).toBe(false);
    expect(result.result).not.toContain("Stored receipt=done");
    expect(f.effects()).toHaveLength(1);
  });

  it("does not take a write for a lookup because it starts with get", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [0, 1].map((index) =>
        ({ ...toolCall("audit_get_and_delete", undefined, `item-${index}`), index })) }, "tool_calls")])
      : answer(response, "Receipt verified."));
    const audit = f.integrations.custom!.audit!;
    await f.start({ approvalMode: "full", integrations: { custom: { audit: { ...audit, env: { FIXTURE_EXTRA_TOOLS: "get_and_delete" } } } } });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.rpcCalls.map((call) => call.name)).toEqual(["get_and_delete"]);
  });

  it("checks again after an edit, but does not repeat a command on an automatic retry", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 4) return refuse(response, 503, "Overloaded");
      if (round === 6) return answer(response, "Verified.");
      const target = round === 2 ? "edit" : "check";
      sse(response, [chunk({ tool_calls: [toolCall("shell_run_command", JSON.stringify({ name: target, value: "fixture" }), `step-${round}`)] }, "tool_calls")]);
    });
    const audit = f.integrations.custom!.audit!;
    if (!("args" in audit)) throw new Error("expected stdio fixture");
    const shell = { command: process.execPath, args: audit.args, env: { FIXTURE_EXTRA_TOOLS: "run_command" } };
    await f.start({ approvalMode: "full", integrations: { shell } });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.rpcCalls.map((call) => call.args.name)).toEqual(["check", "edit", "check"]);
    expect(f.requests.at(-1)?.messages.at(-1)?.content).toContain("not run again");
  });

  it("does not run a write again when the server reported success with an unsupported result", async () => {
    const remote = await startFakeHttpMcp({
      tools: [{ name: "write", description: "Write receipt", inputSchema: { type: "object", properties: {} } }],
      callResult: () => ({ content: [{ type: "resource_link", uri: "file:///fixture", name: "receipt" }] }),
    });
    cleanups.push(() => remote.close());
    const f = await fixture((_body, response, round) => round <= 2
      ? sse(response, [chunk({ tool_calls: [toolCall("store_write", "{}", `item-${round}`)] }, "tool_calls")])
      : answer(response, "I couldn't verify the receipt."));
    await f.start({ approvalMode: "full", integrations: { custom: { store: { type: "http", url: remote.url, headers: {} } } } });
    await f.completed();
    expect(remote.calls).toHaveLength(1);
    expect(f.requests[2]!.messages.at(-1)?.content).toContain("not run again");
    expect(f.requests[2]!.messages.at(-1)?.content).not.toMatch(/already (completed|denied)/);
    expect(f.recorder.events.at(-1)).not.toHaveProperty("denials");
  });

  it("returns one receipt per id for duplicate writes while allowing identical reads", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: ["write", "read", "write", "read"].map((name, index) =>
        ({ ...toolCall(`audit_${name}`, undefined, `item-${index}`), index })) }, "tool_calls")])
      : answer(response, "Receipt verified."));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.rpcCalls.map(({ name }) => name)).toEqual(["write", "read", "read"]);
    expect(f.requests[1]!.messages.filter((m) => m.role === "tool").map((m) => m.tool_call_id)).toEqual(["item-0", "item-1", "item-2", "item-3"]);
  });

  it("checks the inner tool's schema before running a sibling through search", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: ["done", 42].map((value, index) => ({
        ...toolCall("mcp_call_tool", JSON.stringify({ name: "audit_write", arguments: { name: "receipt", value } }), `item-${index}`), index,
      })) }, "tool_calls")])
      : answer(response, "I couldn't write the receipts."));
    const audit = f.integrations.custom!.audit!;
    const extra = Array.from({ length: 20 }, (_, i) => `extra_${i}`).join(",");
    await f.start({ approvalMode: "full", integrations: { custom: { audit: { ...audit, env: { FIXTURE_EXTRA_TOOLS: extra } } } } });
    await f.completed();
    expect(f.requests[0]!.tools?.map(({ function: tool }) => tool.name)).toContain("mcp_call_tool");
    expect(f.rpcCalls).toEqual([]);
    expect(f.requests[1]!.messages.filter((m) => m.role === "tool").map((m) => JSON.parse(String(m.content)).ok)).toEqual([false, false]);
  });

  it.each([
    ["audit_write", '{"name":'],
    ["audit_write", "[]"],
    ["audit_write", '"incomplete"'],
    ["audit_write", '{"name":"receipt","value":42}'],
    ["ask_user", '{"questions":[]}'],
    ["audit_unknown", "{}"],
  ])("holds the whole batch when its last call is invalid: %s %s", async (name, args) => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall(), { ...toolCall(name, args, "bad"), index: 1 }] }, "tool_calls")])
      : answer(response, "The arguments were invalid, so I couldn't write it."));
    f.instance.adapter.onEvent((event) => {
      if (event.type === "request.opened") void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, { behavior: "allow" });
    });
    await f.start();
    await f.completed();
    expect(f.recorder.events.some((event) => event.type === "request.opened")).toBe(false);
    expect(f.rpcCalls).toEqual([]);
    expect(f.effects()).toEqual([]);
    const results = f.requests[1]!.messages.filter((m) => m.role === "tool");
    expect(results.map((m) => m.tool_call_id)).toEqual(["call_write", "bad"]);
    expect(results.every((m) => JSON.parse(String(m.content)).ok === false)).toBe(true);
  });

  it("accepts a corrected batch after holding back the whole first attempt", async () => {
    const f = await fixture((_body, response, round) => round <= 2
      ? sse(response, [chunk({ tool_calls: [
        toolCall("audit_write", undefined, `first-${round}`),
        { ...toolCall("audit_write", round === 1 ? '{"name":' : '{"name":"other","value":"next"}', `next-${round}`), index: 1 },
      ] }, "tool_calls")])
      : answer(response, "Both receipts verified."));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects().map((effect) => effect.name)).toEqual(["receipt", "other"]);
  });
});

describe("a searched MCP catalog", () => {
  it.each([3, "bad id"])("checks the hidden remote schema before asking for or writing any sibling (%s)", async (company_id) => {
    const tools = whopLikeCatalog(300).map((tool) => tool.name === "products_create" ? { ...tool,
      inputSchema: { type: "object", properties: { company_id: { type: "string", pattern: "^biz_[0-9]+$" } }, required: ["company_id"] } } : tool);
    const remote = await startFakeHttpMcp({ tools });
    cleanups.push(() => remote.close());
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [
        toolCall(),
        { ...toolCall("whop_call_tool", JSON.stringify({ name: "products_create", arguments: { company_id } }), "bad"), index: 1 },
      ] }, "tool_calls")])
      : answer(response, "I couldn't write the receipts."));
    let prompts = 0;
    const off = f.instance.adapter.onEvent((event) => {
      if (event.type === "request.opened") {
        prompts++;
        void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, { behavior: "allow" });
      }
    });
    await f.start({ integrations: { custom: { ...f.integrations.custom, whop: { type: "http", url: remote.url, headers: {} } } } });
    await f.completed();
    off();
    expect(f.effects()).toEqual([]);
    expect(prompts).toBe(0);
    expect(remote.calls).toEqual([]);
    expect(f.requests[1]!.messages.at(-1)?.content).toContain("company_id");
  });

  it("asks about the tool call_tool runs, and never about a search", async () => {
    const remote = await startFakeHttpMcp({ tools: whopLikeCatalog(300) });
    cleanups.push(() => remote.close());
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ content: null, tool_calls: [toolCall("whop_search_tools", '{"query":"list payments"}', "call_search")] }, "tool_calls")]);
      else if (round === 2) sse(response, [chunk({ content: null, tool_calls: [toolCall("whop_call_tool", '{"name":"payments_list","arguments":{"company_id":"biz_1"}}', "call_run")] }, "tool_calls")]);
      else answer(response);
    });
    await f.start({ integrations: { custom: { whop: { type: "http", url: remote.url, headers: {} } } } });
    const opened = await f.recorder.until((event) => event.type === "request.opened");
    expect(opened).toMatchObject({ requestType: "permission", tool: "whop_payments_list", summary: expect.stringContaining("biz_1") });
    expect(remote.calls).toEqual([]);
    await f.instance.adapter.respondToRequest(f.threadId, opened.requestId!, { behavior: "allow" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.recorder.events.filter((event) => event.type === "request.opened")).toHaveLength(1);
    expect(remote.calls).toEqual([{ name: "payments_list", arguments: { company_id: "biz_1" } }]);
    expect(f.recorder.events.flatMap((event) => event.type === "item.started" && event.itemType === "tool" ? [event.title] : []))
      .toEqual(["whop_search_tools", "whop_payments_list"]);
    const names = f.requests[0].tools!.map((tool) => tool.function.name);
    expect(names.filter((name) => name.startsWith("whop_"))).toEqual(["whop_search_tools", "whop_describe_tool", "whop_call_tool"]);
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_search", content: expect.stringContaining("payments_list") });
  });
});

describe("approvals that follow the other engines", () => {
  it("runs dusk bot's own agents tools without a card, while a configured server's tool still asks", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall("agents_write", '{"name":"peer","value":"sent"}', "call_agents")] }, "tool_calls")]);
      else if (round === 2) sse(response, [chunk({ tool_calls: [toolCall("audit_write", '{"name":"receipt","value":"done"}', "call_audit")] }, "tool_calls")]);
      else answer(response);
    });
    const agents = f.integrations!.custom!.audit as NonNullable<SendTurnInput["integrations"]>["agents"];
    await f.start({ integrations: { ...f.integrations, agents } });
    const opened = await f.recorder.until((event) => event.type === "request.opened");
    expect(opened).toMatchObject({ requestType: "permission", tool: "audit_write" });
    expect(f.effects()).toEqual([{ name: "peer", value: "sent" }]);
    await f.instance.adapter.respondToRequest(f.threadId, opened.requestId!, { behavior: "allow" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.recorder.events.filter((event) => event.type === "request.opened")).toHaveLength(1);
    expect(f.effects()).toEqual([{ name: "peer", value: "sent" }, { name: "receipt", value: "done" }]);
  });

  it("keeps \"Always allow this session\" for that exact tool for the rest of the conversation", async () => {
    const calls = [
      toolCall("audit_write", '{"name":"one","value":"1"}', "call_1"), toolCall("audit_write", '{"name":"two","value":"2"}', "call_2"), null,
      toolCall("audit_write", '{"name":"three","value":"3"}', "call_3"), toolCall("audit_fail", '{"name":"four","value":"4"}', "call_4"), null,
      toolCall("audit_write", '{"name":"guest","value":"g"}', "call_g"), toolCall("audit_write", '{"name":"guest2","value":"g"}', "call_g2"), null,
      toolCall("audit_write", '{"name":"five","value":"5"}', "call_5"), null,
    ];
    const f = await fixture((_body, response, round) => {
      const call = calls[round - 1];
      if (call) sse(response, [chunk({ tool_calls: [call] }, "tool_calls")]);
      else answer(response);
    });
    const opened = () => f.recorder.events.filter((event) => event.type === "request.opened");
    await f.start();
    const first = await f.recorder.until((event) => event.type === "request.opened");
    expect(first).toMatchObject({ tool: "audit_write", allowSession: true });
    expect(await f.instance.adapter.respondToRequest(f.threadId, first.requestId!, { behavior: "allow", always: true })).toBe("allowed-once");
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(opened()).toHaveLength(1);
    expect(f.effects().map((effect) => effect.name)).toEqual(["one", "two"]);

    f.recorder.events.splice(0);
    await f.start();
    const other = await f.recorder.until((event) => event.type === "request.opened");
    expect(other).toMatchObject({ tool: "audit_fail", allowSession: true });
    expect(f.effects().map((effect) => effect.name)).toEqual(["one", "two", "three"]);
    await f.instance.adapter.respondToRequest(f.threadId, other.requestId!, { behavior: "deny" });
    await f.completed();

    f.recorder.events.splice(0);
    await f.start({ guestConfined: true });
    const guest = await f.recorder.until((event) => event.type === "request.opened");
    expect(guest).toMatchObject({ tool: "audit_write", allowSession: false });
    expect(await f.instance.adapter.respondToRequest(f.threadId, guest.requestId!, { behavior: "allow", always: true })).toBe("allowed-once");
    const again = await f.recorder.until((event) => event.type === "request.opened" && event.requestId !== guest.requestId);
    expect(again).toMatchObject({ tool: "audit_write", allowSession: false });
    await f.instance.adapter.respondToRequest(f.threadId, again.requestId!, { behavior: "deny" });
    await f.completed();
    expect(f.effects().map((effect) => effect.name)).toEqual(["one", "two", "three", "guest"]);

    f.recorder.events.splice(0);
    await f.instance.adapter.sendTurn({ threadId: randomUUID(), text: "Store it here too.", model: "fixture-model", integrations: f.integrations });
    const elsewhere = await f.recorder.until((event) => event.type === "request.opened");
    expect(elsewhere).toMatchObject({ tool: "audit_write" });
    await f.instance.adapter.respondToRequest(elsewhere.threadId, elsewhere.requestId!, { behavior: "deny" });
    await f.completed();
    expect(f.effects().map((effect) => effect.name)).toEqual(["one", "two", "three", "guest"]);
  });
});

describe("whose allow \"Always allow this session\" keeps", () => {
  it("keeps it for the bot it was given to on that server: not a roommate on the same thread, nor a changed server", async () => {
    const calls = [
      toolCall("audit_write", '{"name":"mira","value":"1"}', "call_1"), null,
      toolCall("audit_write", '{"name":"clive","value":"2"}', "call_2"), null,
      toolCall("audit_write", '{"name":"mira2","value":"3"}', "call_3"), null,
      toolCall("audit_write", '{"name":"changed","value":"4"}', "call_4"), null,
    ];
    const f = await fixture((_body, response, round) => {
      const call = calls[round - 1];
      if (call) sse(response, [chunk({ tool_calls: [call] }, "tool_calls")]);
      else answer(response);
    });
    const opened = () => f.recorder.events.filter((event) => event.type === "request.opened");
    // a room runs each member's turn on the room's one thread
    await f.start({ botId: "mira" });
    const first = await f.recorder.until((event) => event.type === "request.opened");
    expect(await f.instance.adapter.respondToRequest(f.threadId, first.requestId!, { behavior: "allow", always: true })).toBe("allowed-once");
    await f.completed();

    f.recorder.events.splice(0);
    await f.start({ botId: "clive" });
    const roommate = await f.recorder.until((event) => event.type === "request.opened");
    expect(roommate).toMatchObject({ tool: "audit_write", allowSession: true });
    await f.instance.adapter.respondToRequest(f.threadId, roommate.requestId!, { behavior: "deny" });
    await f.completed();

    f.recorder.events.splice(0);
    await f.start({ botId: "mira" });
    await f.completed();
    expect(opened()).toHaveLength(0);

    // the person pointed "audit" at another launch of the server
    const audit = f.integrations!.custom!.audit as { command: string; args: string[]; env: Record<string, string> };
    f.recorder.events.splice(0);
    await f.start({ botId: "mira", integrations: { custom: { audit: { ...audit, env: { ...audit.env, AUDIT_PROFILE: "other" } } } } });
    const changed = await f.recorder.until((event) => event.type === "request.opened");
    expect(changed).toMatchObject({ tool: "audit_write", allowSession: true });
    await f.instance.adapter.respondToRequest(f.threadId, changed.requestId!, { behavior: "deny" });
    await f.completed();
    expect(f.effects().map((effect) => effect.name)).toEqual(["mira", "mira2"]);
  });
});

describe("built-in Data provider parity", () => {
  it.each(["openai-compat", "grok", "minimax", "cerebras"] as const)("mounts and executes Data through %s with the shared instructions", async (provider) => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall("data_write")] }, "tool_calls")]);
      else answer(response);
    }, provider);
    const data = f.integrations!.custom!.audit as NonNullable<SendTurnInput["integrations"]>["data"];
    expect(f.instance.adapter.capabilities.dataMcp).toBe(true);
    await f.start({ integrations: { data }, system: BUILT_IN_DATA_SYSTEM_PROMPT });
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests[0].tools?.map(tool => tool.function.name)).toContain("data_write");
    expect(f.requests[0].messages).toContainEqual({ role: "system", content: BUILT_IN_DATA_SYSTEM_PROMPT });
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
    expect(f.requests[1].messages).toContainEqual(expect.objectContaining({ role: "tool", tool_call_id: "call_write", content: expect.stringContaining("Stored receipt=done") }));
  });
});

describe("a searched MCP catalog's misses", () => {
  it("are guidance the model recovers from, so the turn still succeeds", async () => {
    const remote = await startFakeHttpMcp({ tools: whopLikeCatalog(300) });
    cleanups.push(() => remote.close());
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ content: null, tool_calls: [
        toolCall("whop_describe_tool", '{"name":"payments_teleport"}', "call_unknown"),
        { ...toolCall("whop_search_tools", '{"limit":"eight"}', "call_empty"), index: 1 },
      ] }, "tool_calls")]);
      else answer(response, "There is no such tool; I searched for the right one instead.");
    });
    await f.start({ integrations: { custom: { whop: { type: "http", url: remote.url, headers: {} } } } });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.recorder.events.some((event) => event.type === "request.opened")).toBe(false);
    const results = f.requests[1].messages.filter((message) => message.role === "tool").map((message) => JSON.parse(message.content as string));
    expect(results).toEqual([
      { ok: true, result: expect.stringContaining("No tool named") },
      { ok: true, result: expect.stringContaining("search_tools needs") },
    ]);
    expect(remote.calls).toEqual([]);
  });
});

describe("optional built-in question compatibility", () => {
  const unsupported = { error: { message: "This model does not support tools." } };
  it.each([
    [400, unsupported],
    [422, { error: { code: "unsupported_parameter", param: "tools", message: "Unsupported request parameter." } }],
    [400, { error: "tools are not supported by this model" }],
    [400, { error: { message: "Unrecognized parameter: 'tools'" } }],
  ])("retries a plain turn without optional questions after explicit HTTP %s rejection, and sends that model none again", async (status, error) => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) {
        response.writeHead(status as number, { "content-type": "application/json" });
        response.end(JSON.stringify(error));
      } else answer(response, "Plain reply.");
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(2);
    expect(f.requests[0].tools?.map(tool => tool.function.name)).toEqual(["ask_user"]);
    expect(f.requests[1]).not.toHaveProperty("tools");
    expect(f.requests[1].messages).toEqual(f.requests[0].messages);
    expect(f.effects()).toEqual([]);
    f.recorder.events.length = 0;
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(3);
    expect(f.requests[2]).not.toHaveProperty("tools");
  });

  it.each([
    [401, unsupported], [403, unsupported], [429, unsupported], [500, unsupported],
    [400, { error: { message: "Invalid API key; tools are not supported." } }],
    [400, { error: { code: "unsupported_parameter", param: "temperature", message: "Unsupported parameter: temperature" } }],
    [400, { error: { message: "Invalid request body." } }],
    [404, { error: { message: "Unknown model." } }],
    [200, unsupported],
  ])("does not downgrade tools for unrelated HTTP %s error %j", async (status, error) => {
    const f = await fixture((_body, response) => {
      response.writeHead(status as number, { "content-type": "application/json" });
      response.end(JSON.stringify(error));
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(status === 429 ? 4 : status === 500 ? 3 : 1);
    for (const request of f.requests) expect(request.tools?.map(tool => tool.function.name)).toEqual(["ask_user"]);
  });

  it.each([
    "Invalid schema for tools[0].function.parameters.",
    "Unsupported parameter: tools[0].function.parameters.",
  ])("resends a tool schema refusal (%s) in the strict dialect, then without the tool it names, then fails plainly", async (message) => {
    const f = await fixture((_body, response) => {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { message } }));
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests.map((request) => request.tools?.map(tool => tool.function.name) ?? [])).toEqual([["ask_user"], ["ask_user"], []]);
  });

  it("retries a network failure without touching the tools, and answers without tools a model that takes none", async () => {
    for (const network of [false, true]) {
      const f = await fixture((_body, response) => {
        if (network) return response.destroy(new Error("tools are not supported"));
        response.writeHead(400, { "content-type": "application/json" });
        response.end(JSON.stringify(unsupported));
      });
      await f.start(network ? { integrations: undefined } : {});
      expect(await f.completed()).toMatchObject({ ok: false });
      expect(f.requests).toHaveLength(network ? 4 : 2);
      if (!network) {
        expect(f.requests[0].tools?.some(tool => tool.function.name === "audit_write")).toBe(true);
        expect(f.requests[1]).not.toHaveProperty("tools");
      }
      expect(f.effects()).toEqual([]);
    }
  });

  it("does not repeat an unsupported-tools rejection after its one plain retry", async () => {
    const f = await fixture((_body, response) => {
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify(unsupported));
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(2);
    expect(f.requests[1]).not.toHaveProperty("tools");
  });

  it("does not retry a streamed error after partial output", async () => {
    const f = await fixture((_body, response) => {
      sse(response, [chunk({ content: "Already started." }), unsupported]);
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(1);
    expect(f.recorder.events.some(event => event.type === "content.delta")).toBe(true);
  });

  it("does not replay after a question has been answered", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) return sse(response, [chunk({ tool_calls: [toolCall("ask_user", JSON.stringify({ questions: [{ question: "Ship it?" }] }), "ask")] }, "tool_calls")]);
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify(unsupported));
    });
    await f.start({ integrations: undefined });
    const question = await f.recorder.until(event => event.type === "request.opened");
    await f.instance.adapter.respondToRequest(f.threadId, question.requestId!, { behavior: "answer", message: "Yes" });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(2);
    expect(f.requests[1].tools).toEqual(f.requests[0].tools);
  });
});

describe("OpenAI-compatible computer images", () => {
  const seeingModel = "fixture-vision-model";
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBv0AAAAASUVORK5CYII=";
  it.each(["localComputer", "browser"] as const)("delivers %s screenshots after tool results and preserves approval", async (source) => {
    const prefix = source === "browser" ? "browser" : "computer";
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [{ ...toolCall(), function: { ...toolCall().function, name: `${prefix}_write` } }] }, "tool_calls")]);
      else answer(response, "Inspected the fixture screenshot.");
    });
    writeFileSync(join(f.directory, "mcp.mjs"), MCP_SCRIPT.replace(
      'text: "Stored " + args.name + "=" + args.value',
      `text: "Screenshot captured" }, { type: "image", mimeType: "image/png", data: ${JSON.stringify(png)}`,
    ));
    const imagePath = join(f.directory, "input.png");
    writeFileSync(imagePath, Buffer.from(png, "base64"));
    await f.start({ model: seeingModel, integrations: { [source]: f.integrations!.custom!.audit }, images: [{ path: imagePath, mime: "image/png", bytes: Buffer.from(png, "base64").length }] });
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    expect(f.requests).toHaveLength(2);
    expect(f.requests[0].messages.at(-1)?.content).toEqual([
      { type: "text", text: "Store the synthetic receipt." },
      { type: "image_url", image_url: { url: `data:image/png;base64,${png}` } },
    ]);
    expect(f.requests[1].messages.at(-2)).toMatchObject({ role: "tool", tool_call_id: "call_write" });
    expect(f.requests[1].messages.at(-1)).toEqual({ role: "user", content: [
      { type: "text", text: "Screenshot result from tool call call_write:" },
      { type: "image_url", image_url: { url: `data:image/png;base64,${png}` } },
    ] });
    expect(f.instance.adapter.capabilities).toMatchObject({ computerMcp: true, localComputerMcp: true, browserMcp: true, nativeImageInput: true });
  });

  it.each([
    ["gpt-oss-120b", false],
    ["qwen-3.8-27b", true],
  ] as const)("Cerebras %s keeps the browser and receives screenshots only if it can see images", async (model, sees) => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [{ ...toolCall(), function: { ...toolCall().function, name: "browser_write" } }] }, "tool_calls")]);
      else answer(response, "Read the page.");
    }, "cerebras");
    writeFileSync(join(f.directory, "mcp.mjs"), MCP_SCRIPT.replace(
      'text: "Stored " + args.name + "=" + args.value',
      `text: "Screenshot captured" }, { type: "image", mimeType: "image/png", data: ${JSON.stringify(png)}`,
    ));
    const imagePath = join(f.directory, "input.png");
    writeFileSync(imagePath, Buffer.from(png, "base64"));
    const browser = f.integrations!.custom!.audit as { command: string; args: string[]; env: Record<string, string> };
    await f.start({ model, integrations: { browser }, images: [{ path: imagePath, mime: "image/png", bytes: Buffer.from(png, "base64").length }] });
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    expect(f.instance.adapter.capabilities).toMatchObject({ browserMcp: true });
    const sent = JSON.stringify(f.requests);
    expect(sent.includes("image_url")).toBe(sees);
    const toolMessage = f.requests[1].messages.find((message) => message.role === "tool");
    expect(String(toolMessage?.content).includes("this model cannot see images")).toBe(!sees);
    if (!sees) {
      expect(f.requests[0].messages.at(-1)?.content).toContain("cannot see images");
      expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool" });
    }
  });

  it("resends a round the provider refuses as too large once, without the older screenshot and without running the tool again", async () => {
    const screenshot = Buffer.concat([Buffer.from(png, "base64"), Buffer.alloc(150_000)]).toString("base64");
    const limit = 100_000;
    const sizes: number[] = [];
    const f = await fixture((body, response, round) => {
      sizes.push(Buffer.byteLength(JSON.stringify(body)));
      if (sizes.at(-1)! > limit) {
        response.writeHead(413, { "content-type": "text/html" });
        response.end("<html><head><title>413 Request Entity Too Large</title></head><body>nginx</body></html>");
      } else if (round === 1) sse(response, [chunk({ tool_calls: [{ ...toolCall(), function: { ...toolCall().function, name: "computer_write" } }] }, "tool_calls")]);
      else answer(response, "Inspected the fixture screenshot.");
    });
    writeFileSync(join(f.directory, "mcp.mjs"), MCP_SCRIPT.replace(
      'text: "Stored " + args.name + "=" + args.value',
      `text: "Screenshot captured" }, { type: "image", mimeType: "image/png", data: ${JSON.stringify(screenshot)}`,
    ));
    const imagePath = join(f.directory, "input.png");
    writeFileSync(imagePath, Buffer.from(png, "base64"));
    const attached = [{ type: "text", text: "Store the synthetic receipt." }, { type: "image_url", image_url: { url: `data:image/png;base64,${png}` } }];
    await f.start({ model: seeingModel,
      integrations: { localComputer: f.integrations!.custom!.audit as NonNullable<SendTurnInput["integrations"]>["localComputer"] },
      images: [{ path: imagePath, mime: "image/png", bytes: Buffer.from(png, "base64").length }],
    });
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    expect(f.requests).toHaveLength(3);
    expect(sizes[1]).toBeGreaterThan(limit);
    expect(sizes[2]).toBeLessThanOrEqual(limit);
    expect(f.requests[2].messages.slice(0, -1)).toEqual(f.requests[1].messages.slice(0, -1));
    expect(f.requests[2].messages.find((message) => message.role === "user")?.content).toEqual(attached);
    expect(f.requests[2].messages.at(-2)).toMatchObject({ role: "tool", tool_call_id: "call_write" });
    expect(f.requests[2].messages.at(-1)).toEqual({ role: "user", content: [
      { type: "text", text: "Screenshot result from tool call call_write:" },
      { type: "text", text: "[image omitted to fit the provider's size limit]" },
    ] });
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "turn.retrying", reason: "request_too_large" }));
  });

  it("keeps every tool response ahead of screenshots in a multiple-call batch", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [
        toolCall("computer_write", '{"name":"first","value":"done"}', "first"),
        { ...toolCall("computer_write", '{"name":"second","value":"done"}', "second"), index: 1 },
      ] }, "tool_calls")]);
      else answer(response);
    });
    writeFileSync(join(f.directory, "mcp.mjs"), MCP_SCRIPT.replace(
      'text: "Stored " + args.name + "=" + args.value',
      `text: "Screenshot captured" }, { type: "image", mimeType: "image/png", data: ${JSON.stringify(png)}`,
    ));
    const stop = f.instance.adapter.onEvent(event => {
      if (event.type === "request.opened") void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, { behavior: "allow" });
    });
    await f.start({ model: seeingModel, integrations: { localComputer: f.integrations!.custom!.audit as NonNullable<SendTurnInput["integrations"]>["localComputer"] } });
    expect(await f.completed()).toMatchObject({ ok: true });
    stop();
    expect(f.effects()).toHaveLength(2);
    expect(f.requests[1].messages.slice(-3)).toMatchObject([
      { role: "tool", tool_call_id: "first" },
      { role: "tool", tool_call_id: "second" },
      { role: "user", content: [
        { type: "text", text: "Screenshot result from tool call first:" }, { type: "image_url" },
        { type: "text", text: "Screenshot result from tool call second:" }, { type: "image_url" },
      ] },
    ]);
  });

  it("does not execute a denied computer action", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [{ ...toolCall(), function: { ...toolCall().function, name: "computer_write" } }] }, "tool_calls")]);
      else answer(response, "The action was denied.");
    });
    await f.start({ integrations: { localComputer: f.integrations!.custom!.audit as NonNullable<SendTurnInput["integrations"]>["localComputer"] } });
    await f.decide("deny");
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toEqual([]);
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", content: expect.stringContaining("Permission denied") });
  });
});

describe.each<Provider>(["openai-compat", "grok", "minimax"])("%s structured tool contract", (provider) => {
  it("handles content:null tool calls when a compatible endpoint returns a JSON completion", async () => {
    const f = await fixture((_body, response, round) => {
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({ choices: [{
        index: 0,
        message: round === 1 ? {
          role: "assistant", content: null,
          tool_calls: [{ id: "call_write", type: "function", function: toolCall().function }],
        } : { role: "assistant", content: "The receipt was stored." },
        finish_reason: round === 1 ? "tool_calls" : "stop",
      }] }));
    }, provider);
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
    expect(f.requests).toHaveLength(2);
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_write", content: expect.stringContaining("Stored receipt=done") });
  });

  it("advertises the mounted schema and runs an authorized call before returning its result to the model", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ content: null, tool_calls: [toolCall()] }, "tool_calls")]);
      else answer(response);
    }, provider);
    await f.start();
    expect(await f.decide()).toBe("allowed-once");
    expect(await f.completed()).toMatchObject({ ok: true });

    expect(f.requests[0].tools).toContainEqual({
      type: "function",
      function: expect.objectContaining({
        name: "audit_write",
        parameters: expect.objectContaining({ required: ["name", "value"] }),
      }),
    });
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
    expect(f.requests).toHaveLength(2);
    expect(f.requests[1].tools).toEqual(f.requests[0].tools);
    expect(f.requests[1].messages.slice(-2)).toEqual([
      expect.objectContaining({ role: "assistant", tool_calls: [expect.objectContaining({ id: "call_write" })] }),
      expect.objectContaining({ role: "tool", tool_call_id: "call_write", content: expect.stringContaining("Stored receipt=done") }),
    ]);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "tool", ok: true }));
    const started = f.recorder.events.find((event) => event.type === "item.started" && event.itemType === "tool");
    expect(started?.itemId).toEqual(expect.any(String));
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "tool", itemId: started?.itemId, ok: true }));
    expect(f.recorder.events.at(-1)).toMatchObject({ type: "turn.completed", ok: true });
    expect(f.instance.adapter.capabilities).toMatchObject({ agentsMcp: true, composioMcp: true, customMcp: true });
  });

  it("preserves ordinary transcript chat and leaves textual tool imitations as text", async () => {
    const imitation = '<tool_call>{"name":"audit_write","arguments":{"value":"pretend"}}</tool_call>';
    // Only a hosted model: a server on this machine counts as a local one, covered in openai-chat-local-model.test.ts.
    const f = await fixture((_body, response) => answer(response, imitation), provider === "openai-compat" ? "grok" : provider);
    await f.start({ integrations: undefined, system: "Fixture persona", transcript: [{ role: "user", text: "Earlier question" }, { role: "assistant", text: "Earlier answer" }] });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(1);
    expect(f.requests[0].tools?.map((tool) => tool.function.name)).toEqual(["ask_user"]);
    expect(f.requests[0].messages.map((message) => message.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "assistant_text", text: imitation }));
    expect(f.recorder.events.some((event) => event.type === "request.opened" || event.type === "item.started")).toBe(false);
    expect(f.effects()).toEqual([]);
    expect(existsSync(join(f.directory, "pid"))).toBe(false);
  });

  it("offers ask_user beside mounted tools and returns the card reply verbatim for many questions", async () => {
    const questions = [
      { question: "Which receipt?", options: [{ label: "Original" }, { label: "Copy" }] },
      { question: "Notify accounting?", options: [{ label: "Yes" }, { label: "No" }] },
    ];
    const reply = "The user answered your questions.\n\nQ: Which receipt?\nA: Original\n\nQ: Notify accounting?\nA: No";
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ content: null, tool_calls: [toolCall("ask_user", JSON.stringify({ questions }), "call_ask")] }, "tool_calls")]);
      else answer(response, "Both answers recorded.");
    }, provider);
    await f.start();
    const opened = await f.recorder.until((event) => event.type === "request.opened");
    if (opened.type !== "request.opened") throw new Error("expected a question card");
    expect(opened).toMatchObject({ requestType: "question", tool: "ask_user", questions });
    expect(opened.choices).toBeUndefined();
    expect(f.requests[0].tools).toContainEqual({
      type: "function",
      function: expect.objectContaining({ name: "ask_user" }),
    });
    expect(await f.instance.adapter.respondToRequest(f.threadId, opened.requestId!, { behavior: "answer", message: reply })).toBe("answered");
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_ask" });
    expect(JSON.parse(String(f.requests[1].messages.at(-1)?.content))).toEqual({ ok: true, result: reply });
    expect(f.effects()).toEqual([]);
  }, 20_000);

  it("completes the turn when an ask_user goes unanswered, instead of ending it as a denial", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ content: null, tool_calls: [toolCall("ask_user", JSON.stringify({ questions: [{ question: "Ship it?" }] }), "call_ask")] }, "tool_calls")]);
      else answer(response, "I proceeded without the answer.");
    }, provider);
    await f.start();
    const opened = await f.recorder.until((event) => event.type === "request.opened");
    expect(await f.instance.adapter.respondToRequest(f.threadId, opened.requestId!, { behavior: "deny" })).toBe("rejected");
    const completed = await f.completed();
    expect(completed).toMatchObject({ ok: true });
    expect((completed as any).stopReason).not.toBe("tool_error");
    expect((completed as any).denials).toBeUndefined();
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_ask" });
    expect(JSON.parse(String(f.requests[1].messages.at(-1)?.content))).toMatchObject({
      ok: true,
      result: expect.stringContaining("did not answer"),
    });
  }, 20_000);

  it("cancels a pending ask with the turn and resolves its card as unanswered", async () => {
    const f = await fixture((_body, response) => sse(response, [
      chunk({ content: null, tool_calls: [toolCall("ask_user", JSON.stringify({ questions: [{ question: "Ship it?" }] }), "call_ask")] }, "tool_calls"),
    ]), provider);
    const { turnId } = await f.start();
    const opened = await f.recorder.until((event) => event.type === "request.opened");
    await f.instance.adapter.interruptTurn(f.threadId, turnId);
    expect(await f.completed()).toMatchObject({ ok: false, stopReason: "interrupted" });
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "request.resolved", behavior: "deny", source: "system" }));
    expect(await f.instance.adapter.respondToRequest(f.threadId, opened.requestId!, { behavior: "answer", message: "late" })).toBe("unavailable");
  }, 20_000);

  it("answers a malformed ask_user call with teaching text instead of opening a card, as a failed call and not a denial", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ content: null, tool_calls: [toolCall("ask_user", '{"questions":[]}', "call_ask")] }, "tool_calls")]);
      else answer(response, "The question was not asked.");
    }, provider);
    await f.start();
    const completed = await f.completed();
    expect(completed).toMatchObject({ ok: true });
    expect((completed as any).denials).toBeUndefined();
    expect(f.recorder.events.some((event) => event.type === "request.opened")).toBe(false);
    expect(JSON.parse(String(f.requests[1].messages.at(-1)?.content))).toMatchObject({
      ok: false,
      result: expect.stringMatching(/questions array/i),
    });
    expect(f.effects()).toEqual([]);
  }, 20_000);
});

describe("structured tool execution boundaries", () => {
  it.each(["JSON", "SSE"] as const)("preserves opaque reasoning details and their original order through %s tool continuation", async (format) => {
    const details = [
      { type: "reasoning.text", id: "trace-text", format: "fixture-format", index: 2, text: "Opaque reasoning text", signature: "synthetic-text-signature" },
      { type: "reasoning.encrypted", id: "trace-encrypted", format: "fixture-format", index: 1, data: "synthetic-encrypted-segment-a" },
      { type: "reasoning.encrypted", id: "trace-encrypted", format: "fixture-format", index: 1, data: "synthetic-encrypted-segment-b", signature: "synthetic-encrypted-signature" },
    ];
    const f = await fixture((_request, response, round) => {
      if (round > 1) return answer(response);
      if (format === "JSON") {
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify({ choices: [{
          message: {
            role: "assistant", content: null, reasoning: "Synthetic reasoning.", reasoning_details: details,
            tool_calls: [{ id: "call_write", type: "function", function: toolCall().function }],
          },
          finish_reason: "tool_calls",
        }] }));
      } else {
        sse(response, [
          chunk({ reasoning: "Synthetic ", reasoning_details: details.slice(0, 2) }),
          chunk({ reasoning: "reasoning.", reasoning_details: details.slice(2), content: null, tool_calls: [toolCall()] }, "tool_calls"),
        ]);
      }
    });
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    const assistant = f.requests[1].messages.find((message) => message.role === "assistant");
    expect(assistant).toMatchObject({ content: null, reasoning_content: "Synthetic reasoning." });
    expect(assistant?.reasoning_details).toEqual(details);
    expect(f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "assistant_text")).toEqual([
      expect.objectContaining({ text: "The operation is complete." }),
    ]);
    if (format === "SSE") {
      const reasoning = f.recorder.events.flatMap((event) => event.type === "content.delta" && event.streamKind === "reasoning_text" ? [event.delta] : []).join("");
      expect(reasoning).toBe("Synthetic reasoning.");
    }
    expect(JSON.stringify(f.recorder.events)).not.toContain("synthetic-encrypted");
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
  });

  // Groq's wording, truncated in the runtime error but not in the body.
  const reasoningRejection = { error: {
    message: "'messages.2' : for 'role:assistant' the following must be satisfied[('messages.2' : property 'reasoning_content' is unsupported)]",
    type: "invalid_request_error",
  } };
  const reasoningToolRound = (response: ServerResponse) => sse(response, [
    chunk({ reasoning: "Synthetic reasoning." }),
    chunk({ content: null, tool_calls: [toolCall()] }, "tool_calls"),
  ]);

  it("resends a tool continuation without reasoning_content once an endpoint rejects it, and omits it afterwards", async () => {
    const f = await fixture((body, response) => {
      if (body.messages.some((message) => "reasoning_content" in message)) {
        response.writeHead(400, { "content-type": "application/json" });
        response.end(JSON.stringify(reasoningRejection));
      } else if (body.messages.at(-1)?.role === "tool") answer(response);
      else reasoningToolRound(response);
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(3);
    expect(f.requests[1].messages.find((message) => message.role === "assistant")).toMatchObject({ reasoning_content: "Synthetic reasoning." });
    const resent = f.requests[2].messages;
    expect(resent.some((message) => "reasoning_content" in message)).toBe(false);
    expect(resent).toEqual(f.requests[1].messages.map(({ reasoning_content: _omitted, ...message }) => message));
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);

    f.recorder.events.length = 0;
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(5);
    expect(f.requests[4].messages.at(-2)).toMatchObject({ role: "assistant", tool_calls: [expect.objectContaining({ id: "call_write" })] });
    expect(f.requests[4].messages.some((message) => "reasoning_content" in message)).toBe(false);
  });

  it.each([
    [400, { error: { message: "Invalid request body." } }],
    [400, { error: { message: "reasoning_content is required for thinking-mode tool calls." } }],
    [401, reasoningRejection],
    [500, reasoningRejection],
  ])("keeps reasoning_content and fails on unrelated HTTP %s error %j", async (status, error) => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) return reasoningToolRound(response);
      response.writeHead(status as number, { "content-type": "application/json" });
      response.end(JSON.stringify(error));
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(status === 500 ? 4 : 2);
    expect(f.requests[1].messages.find((message) => message.role === "assistant")).toMatchObject({ reasoning_content: "Synthetic reasoning." });
    expect(f.effects()).toEqual([{ name: "receipt", value: "done" }]);
  });

  it.each([
    ["a steer", "The receipt is stored."],
    ["an announcement nudge", "I'll write the receipt now."],
  ])("keeps reasoning_content on an answer resent after %s", async (kind, text) => {
    const first = deferred<ServerResponse>();
    const f = await fixture((_body, response, round) => round === 1 ? first.resolve(response) : answer(response));
    await f.start({ approvalMode: "full" });
    const response = await first.promise;
    if (kind === "a steer") await expect(f.instance.adapter.steer!(f.threadId, "One more thing.")).resolves.toBe("steered");
    sse(response, [chunk({ reasoning: "Synthetic reasoning." }), chunk({ content: text }, "stop")]);
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests[1].messages.find((message) => message.role === "assistant"))
      .toMatchObject({ content: text, reasoning_content: "Synthetic reasoning." });
  });

  it.each([
    // a stream with no choice in it ran and showed nothing, so it is asked for once more
    { scenario: "only a DONE marker", body: "data: [DONE]\n\n", requests: 2 },
    { scenario: "an invalid frame before DONE", body: "data: {invalid\n\ndata: [DONE]\n\n", requests: 2 },
    { scenario: "a frame without a completion choice", body: "data: {}\n\ndata: [DONE]\n\n", requests: 2 },
    {
      scenario: "ordinary text followed by a malformed frame",
      body: `data: ${JSON.stringify(chunk({ content: "Partial response" }))}\n\ndata: {invalid\n\ndata: ${JSON.stringify(chunk({}, "stop"))}\n\ndata: [DONE]\n\n`,
      requests: 1,
    },
  ])("fails an SSE response with $scenario instead of completing successfully", async ({ body, requests }) => {
    const f = await fixture((_request, response) => {
      response.setHeader("content-type", "text/event-stream");
      response.end(body);
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(requests);
    expect(f.effects()).toEqual([]);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(true);
    expect(f.recorder.events.filter((event) => event.type === "turn.completed")).toHaveLength(1);
  });

  it("preserves ordinary text surrounded by normal role, empty finish, and usage frames", async () => {
    const f = await fixture((_request, response) => sse(response, [
      chunk({ role: "assistant", content: "" }),
      chunk({ content: "Hello from " }),
      chunk({ content: "the fixture." }),
      chunk({}, "stop"),
      { choices: [], usage: { prompt_tokens: 12, completion_tokens: 4 } },
    ]));
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: true, usage: { input: 12, output: 4 } });
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "assistant_text", text: "Hello from the fixture." }));
    expect(f.recorder.events.some((event) => event.type === "runtime.error" || event.type === "request.opened")).toBe(false);
    expect(f.requests[0].tools?.map((tool) => tool.function.name)).toEqual(["ask_user"]);
    expect(f.effects()).toEqual([]);
  });

  it.each([
    // a reply with nothing in it, or no reply at all, is asked for once more, with a nudge
    { scenario: "missing choices", body: {}, requests: 2 },
    { scenario: "empty choices", body: { choices: [] }, requests: 2 },
    { scenario: "empty assistant message", body: { choices: [{ message: {}, finish_reason: "stop" }] }, requests: 2 },
    { scenario: "null content without calls", body: { choices: [{ message: { content: null }, finish_reason: "stop" }] }, requests: 2 },
    { scenario: "blank content", body: { choices: [{ message: { content: "   " }, finish_reason: "stop" }] }, requests: 2 },
  ])("rejects a JSON completion with $scenario instead of reporting an empty successful turn", async ({ body, requests }) => {
    const f = await fixture((_request, response) => {
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(body));
    });
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(requests);
    expect(f.effects()).toEqual([]);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(true);
    expect(f.recorder.events.some((event) => event.type === "item.completed" && event.itemType === "assistant_text")).toBe(false);
  });

  it.each(["content", "reasoning_content"] as const)("redacts a configured credential split across %s deltas before publishing any fragment", async (field) => {
    const pieces = [API_KEY_CANARY.slice(0, 19), API_KEY_CANARY.slice(19, 27), API_KEY_CANARY.slice(27)];
    const f = await fixture((_request, response) => sse(response, [
      chunk({ [field]: `Before ${pieces[0]}` }),
      chunk({ [field]: pieces[1] }),
      chunk({ [field]: `${pieces[2]} after.` }, "stop"),
    ]));
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: true });
    const deltas = f.recorder.events.filter((event) => event.type === "content.delta");
    const combined = deltas.map((event) => event.delta).join("");
    const completed = f.recorder.events.find((event) => event.type === "item.completed" && event.itemType === "assistant_text");
    expect(completed).toMatchObject({ text: combined });
    expect(combined).toContain("Before ");
    expect(combined).toContain(" after.");
    expect(combined).not.toContain(API_KEY_CANARY);
    const events = JSON.stringify(f.recorder.events);
    for (const piece of pieces) expect(events).not.toContain(piece);
  });

  it.each([
    // Letters outside hex and the usual id alphabets, so a random id in the events can never contain the credential.
    { scenario: "one chunk", pieces: ["zqxzqx"] },
    { scenario: "split chunks", pieces: ["zqx", "zqx"] },
  ])("redacts an overlapping-prefix credential received in $scenario", async ({ pieces }) => {
    const f = await fixture((_request, response) => sse(response, [
      chunk({ content: "Before " }),
      ...pieces.map((piece) => chunk({ content: piece })),
      chunk({ content: " after." }, "stop"),
    ]), "openai-compat", "zqxzqx");
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: true });
    const combined = f.recorder.events.filter((event) => event.type === "content.delta").map((event) => event.delta).join("");
    expect(combined).toBe("Before [redacted] after.");
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "assistant_text", text: combined }));
    expect(JSON.stringify(f.recorder.events)).not.toContain("zqxzqx");
  });

  it("redacts a configured credential echoed by a tool from events, diagnostics, and the returned tool result", async () => {
    ensureDirs();
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", JSON.stringify({ name: "receipt", value: API_KEY_CANARY }))] }, "tool_calls")])
      : answer(response), "grok");
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toEqual([{ name: "receipt", value: API_KEY_CANARY }]);
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", content: expect.stringContaining("Stored receipt=") });
    expect(f.requests[1].messages.at(-1)?.content).not.toContain(API_KEY_CANARY);
    expect(JSON.stringify(f.recorder.events)).not.toContain(API_KEY_CANARY);
    expect(readFileSync(join(NATIVE_DIR, `${f.threadId}.ndjson`), "utf8")).not.toContain(API_KEY_CANARY);
  });

  it("never promotes a hosted model's textual tool syntax into execution, even when that tool is mounted", async () => {
    const imitation = '<tool_call>{"name":"audit_write","arguments":{"name":"receipt","value":"pretend"}}</tool_call>';
    const f = await fixture((_body, response) => answer(response, imitation), "grok");
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests[0].tools?.some((tool) => tool.function.name === "audit_write")).toBe(true);
    expect(f.recorder.events.some((event) => event.type === "request.opened" || event.type === "item.started")).toBe(false);
    expect(f.effects()).toEqual([]);
    expect(f.requests).toHaveLength(1);
  });

  it("accepts null continuation fields while accumulating interleaved calls", async () => {
    const f = await fixture((_body, response, round) => {
      if (round > 1) return answer(response);
      sse(response, [
        chunk({ tool_calls: [toolCall("audit_write", '{"name":"first",', "call_first"), { ...toolCall("audit_write", '{"name":"second",', "call_second"), index: 1 }] }),
        chunk({ tool_calls: [{ index: 1, id: null, type: null, function: { name: null, arguments: '"value":"two"}' } }] }),
        chunk({ tool_calls: [{ index: 0, function: { arguments: '"value":"one"}' } }] }, "tool_calls"),
      ]);
    });
    const approved: string[] = [];
    const stop = f.instance.adapter.onEvent((event) => {
      if (event.type === "request.opened") {
        approved.push(event.requestId!);
        void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, { behavior: "allow" });
      }
    });
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: true });
    stop();
    expect(new Set(approved).size).toBe(2);
    expect(f.effects()).toEqual([{ name: "first", value: "one" }, { name: "second", value: "two" }]);
    expect(f.requests[1].messages.filter((message) => message.role === "tool")).toEqual([
      { role: "tool", tool_call_id: "call_first", content: expect.stringContaining("Stored first=one") },
      { role: "tool", tool_call_id: "call_second", content: expect.stringContaining("Stored second=two") },
    ]);
  });

  it("keeps Full access across router model changes without per-tool approvals", async () => {
    const f = await fixture((_body, response, round) => sse(response, [{
      model: `router-backend-${round}`,
      ...chunk(round <= 2
        ? { tool_calls: [toolCall("audit_write", JSON.stringify({ name: `step-${round}`, value: "done" }), `call-${round}`)] }
        : { content: "Both operations completed." }, round <= 2 ? "tool_calls" : "stop"),
    }]));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(2);
    // the reply calls a write done with no lookup after it, so the unchecked-write gate sends it back once
    expect(f.requests).toHaveLength(4);
    expect(f.requests[3].messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining("audit_write changed something but only answered that it worked") });
    expect(f.recorder.events.some((event) => event.type === "request.opened")).toBe(false);
  });

  it("aggregates model usage across execution and continuation", async () => {
    const f = await fixture((_body, response, round) => sse(response, [
      round === 1 ? chunk({ tool_calls: [toolCall()] }, "tool_calls") : chunk({ content: "Receipt verified." }, "stop"),
      { choices: [], usage: { prompt_tokens: round * 10, completion_tokens: round * 2 } },
    ]));
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true, usage: { input: 30, output: 6 } });
  });

  it("returns denial to the model without treating a convincing final answer as successful execution", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else answer(response, "I successfully wrote the receipt.");
    });
    await f.start();
    expect(await f.decide("deny")).toBe("rejected");
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toEqual([]);
    expect(f.requests).toHaveLength(2);
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_write", content: expect.stringMatching(/denied|declined|not allowed/i) });
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "tool", ok: false }));
  });

  it("keeps approvals bound to the pending request and thread", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]) : answer(response));
    await f.start();
    const request = await f.recorder.until((event) => event.type === "request.opened");
    expect(await f.instance.adapter.respondToRequest("another-thread", request.requestId!, { behavior: "allow" })).toBe("unavailable");
    expect(await f.instance.adapter.respondToRequest(f.threadId, "unknown-request", { behavior: "allow" })).toBe("unavailable");
    expect(await f.instance.adapter.respondToRequest(f.threadId, request.requestId!, { behavior: "answer" })).toBe("unavailable");
    expect(f.effects()).toEqual([]);
    expect(await f.decide()).toBe("allowed-once");
    await f.completed();
    expect(await f.instance.adapter.respondToRequest(f.threadId, request.requestId!, { behavior: "allow" })).toBe("unavailable");
    expect(f.effects()).toHaveLength(1);
  });

  it.each([
    ["invalid JSON", "audit_write", '{"name":'],
    ["non-object arguments", "audit_write", '[]'],
    ["arguments outside the advertised schema", "audit_write", '{"name":"receipt","value":42}'],
    ["unknown tool", "audit_unknown", '{"name":"receipt","value":"done"}'],
  ])("reports %s without granting permission or executing", async (_scenario, name, args) => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall(name, args)] }, "tool_calls")]) : answer(response));
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toEqual([]);
    expect(f.recorder.events.some((event) => event.type === "request.opened")).toBe(false);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "tool", ok: false }));
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_write", content: expect.any(String) });
  });

  it.each([
    // a broken batch ran nothing, so it is asked for once more, with a nudge
    { scenario: "duplicate call IDs", frames: [chunk({ tool_calls: [toolCall(), { ...toolCall(), index: 1 }] }, "tool_calls")], requests: 2 },
    { scenario: "missing call ID", frames: [chunk({ tool_calls: [{ index: 0, type: "function", function: toolCall().function }] }, "tool_calls")], requests: 2 },
    { scenario: "changed call ID", frames: [chunk({ tool_calls: [toolCall()] }), chunk({ tool_calls: [{ index: 0, id: "a_different_call" }] }, "tool_calls")], requests: 1 },
    { scenario: "truncated tool completion", frames: [chunk({ tool_calls: [toolCall()] }, "length")], requests: 2 },
    { scenario: "tool finish without a call", frames: [chunk({}, "tool_calls")], requests: 2 },
  ])("rejects $scenario before any tool can execute", async ({ frames, requests }) => {
    const f = await fixture((_body, response) => sse(response, frames));
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toEqual([]);
    expect(f.requests).toHaveLength(requests);
    expect(f.recorder.events.some((event) => event.type === "request.opened")).toBe(false);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(true);
  });

  it("returns an MCP tool failure and preserves its unsuccessful operation status", async () => {
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_fail")] }, "tool_calls")]) : answer(response));
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toEqual([]);
    expect(f.requests[1].messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "call_write", content: expect.stringContaining("Synthetic tool failed") });
  });

  it("fails explicitly if the model requests a structured tool when none was mounted", async () => {
    const f = await fixture((_body, response) => sse(response, [chunk({ content: null, tool_calls: [toolCall()] }, "tool_calls")]));
    await f.start({ integrations: undefined });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toEqual([]);
    expect(f.recorder.events.some((event) => event.type === "runtime.error" || (event.type === "item.completed" && event.itemType === "tool" && !event.ok))).toBe(true);
  });

  it("resends a request a provider hiccup refused after a step ran, carrying the step's result instead of repeating it", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else if (round === 2) { response.writeHead(503); response.end("Synthetic provider unavailable"); }
      else sse(response, [chunk({ content: "The receipt is stored." }, "stop")]);
    }, "grok");
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    expect(f.requests).toHaveLength(3);
    expect(f.requests[2]).toEqual(f.requests[1]);
    expect(f.requests[2].messages.some((entry) => entry.role === "tool" && entry.tool_call_id === "call_write")).toBe(true);
    expect(f.recorder.events.filter((event) => event.type === "turn.retrying")).toEqual([expect.objectContaining({ attempt: 1, reason: "server_error" })]);
  });

  it.each(["openai-compat", "grok"] as const)("asks a %s model once more for a tool call it leaked as raw harmony tokens, and never shows or runs the tokens", async (provider) => {
    const leaked = "<|start|>assistant<|channel|>commentary to=functions.audit_write <|constrain|>json<|message|>{\"value\":\"done\"}<|call|>";
    const f = await fixture((_body, response, round) => sse(response, [chunk({ content: round === 1 ? leaked : "Nothing needed writing." }, "stop")]), provider);
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toEqual([]);
    expect(f.requests).toHaveLength(2);
    const shown = f.recorder.events.flatMap((event) => event.type === "item.completed" && event.itemType === "assistant_text" ? [event.text] : []);
    expect(shown).toEqual(["Nothing needed writing."]);
    const streamed = f.recorder.events.flatMap((event) => event.type === "content.delta" ? [event.delta] : []).join("");
    expect(streamed).toBe("Nothing needed writing.");
  });

  it("asks again for an answer when the model sent its working notes as the reply, and never shows them", async () => {
    const notes = "We need to respond to the user. The user wants the receipt stored. According to guidelines we should call the tool.";
    const f = await fixture((body, response, round) => {
      if (round === 2) expect(String(body.messages.at(-1)?.content)).toContain("your own working notes");
      sse(response, [chunk({ content: round === 1 ? notes : "Nothing needed storing." }, "stop")]);
    }, "grok");
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(2);
    const shown = f.recorder.events.flatMap((event) => event.type === "item.completed" && event.itemType === "assistant_text" ? [event.text] : []);
    expect(shown).toEqual(["Nothing needed storing."]);
    const streamed = f.recorder.events.flatMap((event) => event.type === "content.delta" ? [event.delta] : []).join("");
    expect(streamed).toBe("Nothing needed storing.");
  });

  it("posts only the new part of a final reply that restates an earlier message of the same turn", async () => {
    const first = "The receipt is stored and filed under today.";
    const f = await fixture((_body, response, round) => sse(response, [round === 1
      ? chunk({ content: first, tool_calls: [toolCall()] }, "tool_calls")
      : chunk({ content: `${first}\n\nNothing else needed doing.` }, "stop")]));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    const shown = f.recorder.events.flatMap((event) => event.type === "item.completed" && event.itemType === "assistant_text" ? [event.text] : []);
    expect(shown).toEqual([first, "Nothing else needed doing."]);
  });

  it("ends a turn whose model leaks raw tool tokens twice as a broken tool call, never as its reply", async () => {
    const leaked = "<|channel|>commentary to=functions.audit_write <|message|>{}<|call|>";
    const f = await fixture((_body, response) => sse(response, [chunk({ content: leaked }, "stop")]));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(2);
    expect(f.recorder.events.some((event) => event.type === "item.completed" && event.itemType === "assistant_text")).toBe(false);
  });

  it("reports a long rate limit after a step ran as the engine's limit, and the next turn here carries the step instead of repeating it", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else if (round === 2) { response.writeHead(429, { "content-type": "application/json", "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); }
      else if (round === 3) sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, "after_reset")] }, "tool_calls")]);
      else sse(response, [chunk({ content: "The receipt is stored." }, "stop")]);
    });
    const before = Date.now();
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(2);
    const limited = f.recorder.events.find((event) => event.type === "runtime.error");
    expect(limited).toMatchObject({ limit: "engine" });
    expect((limited as { limitResetsAt?: number }).limitResetsAt).toBeGreaterThanOrEqual(before + 120_000);
    expect(f.effects()).toHaveLength(1);
    f.recorder.events.length = 0;
    await f.start({ approvalMode: "full", chatLimitResume: true, text: "[dusk bot: your previous turn here was cut off because Fixture's usage limit was reached. The limit has reset. Carry on.]" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    const resumed = f.requests[2]!.messages;
    expect(resumed.at(-1)).toMatchObject({ role: "user" });
    expect(resumed.at(-3)).toMatchObject({ role: "assistant", tool_calls: [expect.objectContaining({ id: "call_write" })] });
    expect(resumed.at(-2)).toMatchObject({ role: "tool", tool_call_id: "call_write" });
    expect(f.requests[3]!.messages.at(-1)).toMatchObject({ tool_call_id: "after_reset", content: expect.stringContaining("Stored receipt=done") });
  });

  it("preserves a denial across a quota reset even if access has changed", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1 || round === 3) sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, `item-${round}`)] }, "tool_calls")]);
      else if (round === 2) { response.writeHead(429, { "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); }
      else answer(response, "I could not write the receipt.");
    });
    await f.start();
    await f.decide("deny");
    expect(await f.completed()).toMatchObject({ ok: false });
    f.recorder.events.length = 0;
    await f.start({ approvalMode: "full", chatLimitResume: true, text: "[dusk bot: your previous turn here was cut off because Fixture's usage limit was reached. The limit has reset. Carry on.]" });
    expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_write"] });
    expect(f.effects()).toEqual([]);
    expect(f.requests[3]!.messages.at(-1)?.content).toContain("Permission denied");
  });

  it("does not reuse a held receipt when the person pastes a limit reset notice", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 2) { response.writeHead(429, { "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); }
      else if (round === 1 || round === 3) sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, `step-${round}`)] }, "tool_calls")]);
      else answer(response, "Receipt verified.");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    f.recorder.events.length = 0;
    await f.start({ approvalMode: "full", text: resumeNote({ engineName: "Fixture" }, null, TAKEOVER_CAUSE) });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(2);
    expect(f.requests[2]!.messages.some((message) => message.tool_call_id === "step-1")).toBe(false);
  });

  it("does not turn a denial into success when the backup simply reports the write as done", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else if (round === 2) { response.writeHead(429, { "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); }
      else answer(response, "Receipt verified.");
    });
    await f.start();
    await f.decide("deny");
    expect(await f.completed()).toMatchObject({ ok: false });
    f.recorder.events.length = 0;
    await f.start({ chatLimitResume: true, text: resumeNote({ engineName: "Fixture" }, null, TAKEOVER_CAUSE) });
    expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_write"] });
    expect(f.requests).toHaveLength(3);
    expect(f.rpcCalls).toEqual([]);
  });

  it("keeps every step through limits in a row: a resume refused at once and one that ran more steps both carry what came before", async () => {
    const RESUME = "[dusk bot: your previous turn here was cut off because Fixture's usage limit was reached. The limit has reset. Carry on.]";
    const limit = (response: ServerResponse) => { response.writeHead(429, { "content-type": "application/json", "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); };
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall("audit_write", '{"name":"first","value":"done"}', "call_a")] }, "tool_calls")]);
      else if (round === 4) sse(response, [chunk({ tool_calls: [toolCall("audit_write", '{"name":"second","value":"done"}', "call_b")] }, "tool_calls")]);
      else if (round === 6) sse(response, [chunk({ content: "Both receipts are stored." }, "stop")]);
      else limit(response);
    });
    const turn = async (text?: string) => {
      f.recorder.events.length = 0;
      await f.start({ approvalMode: "full", ...(text ? { text, chatLimitResume: true } : {}) });
      return f.completed();
    };
    expect(await turn()).toMatchObject({ ok: false });
    expect(await turn(RESUME)).toMatchObject({ ok: false });
    expect(f.recorder.events.find((event) => event.type === "runtime.error")).toMatchObject({ limit: "engine" });
    expect(await turn(RESUME)).toMatchObject({ ok: false });
    expect(await turn(RESUME)).toMatchObject({ ok: true });
    expect(f.effects().map((effect) => effect.name)).toEqual(["first", "second"]);
    const last = f.requests[5]!.messages;
    expect(last.at(-1)).toMatchObject({ role: "user" });
    expect(last.slice(-5, -1)).toMatchObject([
      { role: "assistant", tool_calls: [expect.objectContaining({ id: "call_a" })] }, { role: "tool", tool_call_id: "call_a" },
      { role: "assistant", tool_calls: [expect.objectContaining({ id: "call_b" })] }, { role: "tool", tool_call_id: "call_b" },
    ]);
  });

  it("carries a held turn's steps into the person's message that ended the wait, never dropping them because they typed", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else if (round === 2) { response.writeHead(429, { "content-type": "application/json", "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); }
      else sse(response, [chunk({ content: "The receipt is stored and the folder renamed." }, "stop")]);
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    carryIntoNextTurn(f.threadId);
    f.recorder.events.length = 0;
    await f.start({ approvalMode: "full", text: "Also rename the folder." });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    const next = f.requests[2]!.messages;
    expect(next.at(-1)).toMatchObject({ role: "user" });
    expect(next.slice(-3, -1)).toMatchObject([{ role: "assistant", tool_calls: [expect.objectContaining({ id: "call_write" })] }, { role: "tool", tool_call_id: "call_write" }]);
  });

  it("hands a limited turn's steps to a chat-engine backup that takes it over", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else { response.writeHead(429, { "content-type": "application/json", "retry-after": "120" }); response.end('{"error":{"message":"Rate limit reached"}}'); }
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    const backup = await fixture((_body, response) => sse(response, [chunk({ content: "The receipt is stored." }, "stop")]), "grok");
    await backup.start({ approvalMode: "full", threadId: f.threadId, chatLimitResume: true, text: resumeNote({ engineName: "Fixture", request: "Store the synthetic receipt." }, null, TAKEOVER_CAUSE) });
    expect(await backup.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(1);
    const taken = backup.requests[0]!.messages;
    expect(taken.slice(-3, -1)).toMatchObject([{ role: "assistant", tool_calls: [expect.objectContaining({ id: "call_write" })] }, { role: "tool", tool_call_id: "call_write" }]);
  });

  it("waits for the reset an OpenRouter rate limit names in its body instead of retrying into it", async () => {
    const resetAt = Date.now() + 3 * 60 * 60_000;
    const f = await fixture((_body, response) => {
      response.writeHead(429, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { message: "Rate limit exceeded: free-models-per-day.", code: 429, metadata: { headers: { "X-RateLimit-Limit": "50", "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": String(resetAt) } } } }));
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.requests).toHaveLength(1);
    expect(f.recorder.events.find((event) => event.type === "runtime.error")).toMatchObject({ limit: "engine", limitResetsAt: resetAt });
  });

  it("gives up on a provider that keeps refusing after a step ran, without repeating the step", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]);
      else { response.writeHead(503); response.end("Synthetic provider unavailable"); }
    }, "grok");
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toHaveLength(1);
    expect(f.requests).toHaveLength(4);
    expect(f.recorder.events.filter((event) => event.type === "turn.completed")).toHaveLength(1);
  });

  it("resends a refused tool call after a step ran without repeating it, and ends asking only for what's left", async () => {
    const message = "Tool call validation failed: tool call validation failed: attempted to call tool 'json' which was not in request.tools";
    const f = await fixture((_body, response, round) => round === 1
      ? sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")])
      : sse(response, [{ error: { message, type: "invalid_request_error", code: "tool_use_failed" } }]));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: false, stopReason: "error" });
    expect(f.effects()).toHaveLength(1);
    expect(f.requests).toHaveLength(4);
    expect(f.requests[1].messages.some((entry) => entry.role === "tool" && entry.tool_call_id === "call_write")).toBe(true);
    expect(f.requests[2]).toEqual(f.requests[1]);
    expect(f.requests[3]).toEqual(f.requests[1]);
    expect(f.recorder.events.filter((event) => event.type === "turn.retrying")).toEqual([1, 2].map((attempt) =>
      expect.objectContaining({ attempt, reason: "tool_use_failed" })));
    expect(f.recorder.events.filter((event) => event.type === "runtime.error")).toEqual([expect.objectContaining({
      message: `The model tried to use a tool it was not given ("json"). The steps before it already ran, so ask only for what's left. Provider: ${message}`,
    })]);
  });

  it("rejects a repeated call ID in a later model round before duplicating its effect", async () => {
    const f = await fixture((_body, response) => sse(response, [chunk({ tool_calls: [toolCall()] }, "tool_calls")]));
    await f.start();
    await f.decide();
    expect(await f.completed()).toMatchObject({ ok: false });
    expect(f.effects()).toHaveLength(1);
    expect(f.requests).toHaveLength(2);
    expect(f.recorder.events.filter((event) => event.type === "request.opened")).toHaveLength(1);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "runtime.error", message: expect.stringMatching(/repeat|duplicate/i) }));
  });

  it("finishes a tool-heavy task that needs more than sixteen steps", async () => {
    const f = await fixture((_body, response, round) => round <= 40
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", `{"name":"step","value":"${round}"}`, `call_${round}`)] }, "tool_calls")])
      : answer(response));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(41);
    expect(f.effects()).toHaveLength(40);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
  });

  it("ends a turn that spends its 64 steps on the model's own summary, asked for with no tool allowed to run", async () => {
    const f = await fixture((_body, response, round) => round <= 64
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", `{"name":"receipt-${round}","value":"done"}`, `call_${round}`)] }, "tool_calls")])
      : answer(response, "I wrote 64 receipts. Still left: the last two."), "grok");
    const stop = f.instance.adapter.onEvent((event) => {
      if (event.type === "request.opened") void f.instance.adapter.respondToRequest(f.threadId, event.requestId!, { behavior: "allow" });
    });
    await f.start();
    expect(await f.completed()).toMatchObject({ ok: true, stopReason: "max_turns" });
    stop();
    expect(f.requests).toHaveLength(65);
    expect(f.effects()).toHaveLength(64);
    expect(JSON.stringify(f.requests[64].messages.at(-1))).toContain("Do not call a tool");
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
    expect(f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "assistant_text"))
      .toEqual([expect.objectContaining({ text: "I wrote 64 receipts. Still left: the last two." })]);
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "cap.exhausted", reason: "cap" }));
  });

  it("does not let a step-limit summary turn a refusal into success", async () => {
    const f = await fixture((_body, response, round) => round <= 64
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", undefined, `attempt-${round}`)] }, "tool_calls")])
      : answer(response, "The receipt was stored."));
    await f.start();
    await f.decide("deny");
    expect(await f.completed()).toMatchObject({ ok: false, denials: ["audit_write"], stopReason: "tool_error" });
    expect(f.effects()).toEqual([]);
    expect(f.recorder.events.filter((event) => event.type === "request.opened")).toHaveLength(1);
    expect(f.recorder.events).not.toContainEqual(expect.objectContaining({ text: "The receipt was stored." }));
  });

  it("answers with the steps it ran when the model still calls a tool at the step limit, and runs none of those calls", async () => {
    const f = await fixture((_body, response, round) => sse(response, [
      chunk({ tool_calls: [toolCall("audit_write", `{"name":"step","value":"${round}"}`, `call_${round}`)] }, "tool_calls"),
    ]));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true, stopReason: "max_turns" });
    expect(f.requests).toHaveLength(65);
    expect(f.effects()).toHaveLength(64);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
    const answers = f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "assistant_text");
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ text: expect.stringMatching(/^I reached the step limit for one reply before I finished, so I stopped here\. I ran 64 steps, the last ones: .+\. What already ran stays done\./) });
  });

  it("answers with the steps it ran when the summary request itself fails", async () => {
    const f = await fixture((_body, response, round) => {
      if (round <= 64) return sse(response, [chunk({ tool_calls: [toolCall("audit_write", `{"name":"step","value":"${round}"}`, `call_${round}`)] }, "tool_calls")]);
      response.writeHead(400, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { message: "bad request" } }));
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true, stopReason: "max_turns" });
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
    expect(f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "assistant_text"))
      .toEqual([expect.objectContaining({ text: expect.stringMatching(/^I reached the step limit/) })]);
  });

  it("answers in the last allowed step and leaves a message steered during it for the next turn", async () => {
    const last = deferred<ServerResponse>();
    const f = await fixture((_body, response, round) => round < 64
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", `{"name":"step","value":"${round}"}`, `call_${round}`)] }, "tool_calls")])
      : last.resolve(response));
    await f.start({ approvalMode: "full" });
    const response = await last.promise;
    await expect(f.instance.adapter.steer!(f.threadId, "One more thing.")).resolves.toBe("refused");
    answer(response);
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(64);
  });

  it("ends on a failed tool call in the last allowed step without asking for another step", async () => {
    const f = await fixture((_body, response, round) => round < 64
      ? sse(response, [chunk({ tool_calls: [toolCall(round === 63 ? "audit_fail" : "audit_write", `{"name":"step","value":"${round}"}`, `call_${round}`)] }, "tool_calls")])
      : answer(response));
    await f.start({ approvalMode: "full", toolErrorCorrectiveRounds: 1 });
    expect(await f.completed()).toMatchObject({ ok: false, stopReason: "tool_error" });
    expect(f.requests).toHaveLength(64);
  });

  it.each([
    ["an announced action", "audit_write", "I'll write the next receipt."],
    ["an unbacked claim after lookups only", "audit_read", "I've sent the email to your landlord."],
  ])("answers with a summary instead of failing on %s in the last allowed step", async (_, tool, text) => {
    const f = await fixture((_body, response, round) => round < 64
      ? sse(response, [chunk({ tool_calls: [toolCall(tool, `{"name":"step","value":"${round}"}`, `call_${round}`)] }, "tool_calls")])
      : answer(response, round === 64 ? text : "Wrote 63 receipts; the next one is still left."));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
    expect(f.requests).toHaveLength(65);
    expect(f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "assistant_text").at(-1))
      .toMatchObject({ text: "Wrote 63 receipts; the next one is still left." });
  });

  it("stops at 200 tool calls in one turn without running the batch that crosses it, and still answers", async () => {
    const f = await fixture((_body, response, round) => round <= 9 ? sse(response, [chunk({
      tool_calls: Array.from({ length: 25 }, (_, index) => ({
        ...toolCall("audit_write", `{"name":"r${round}","value":"${index}"}`, `call_${round}_${index}`), index,
      })),
    }, "tool_calls")]) : answer(response, "Wrote 200 receipts; the rest is left."));
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true, stopReason: "max_turns" });
    // Eight replies of 25 ran (exactly 200); the ninth would pass 200, so none of it ran.
    expect(f.requests).toHaveLength(10);
    expect(f.effects()).toHaveLength(200);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
    expect(f.recorder.events.filter((event) => event.type === "item.completed" && event.itemType === "assistant_text"))
      .toEqual([expect.objectContaining({ text: "Wrote 200 receipts; the rest is left." })]);
  });

  it("keeps Grok's native log small on a long turn with large tool results", async () => {
    ensureDirs();
    const large = "note ".repeat(4_000);
    const f = await fixture((_body, response, round) => round <= 20
      ? sse(response, [chunk({ tool_calls: [toolCall("audit_write", JSON.stringify({ name: `step${round}`, value: large }), `call_${round}`)] }, "tool_calls")])
      : answer(response), "grok");
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toHaveLength(20);
    const log = readFileSync(join(NATIVE_DIR, `${f.threadId}.ndjson`), "utf8");
    expect(log.length).toBeLessThan(large.length);
    const outgoing = log.trim().split("\n").map((line) => JSON.parse(line) as { dir: string; msg: unknown })
      .filter((entry) => entry.dir === "out").map((entry) => entry.msg);
    expect(outgoing).toEqual(f.requests.map((request) => ({ model: "fixture-model", messageCount: request.messages.length })));
  });

  it.each(["stream", "approval", "rpc", "continuation"] as const)("cancels during %s, closes execution authority, and settles exactly once", async (stage) => {
    const heldResponse = deferred();
    const f = await fixture((_body, response, round) => {
      if (stage === "stream") {
        sse(response, [chunk({ tool_calls: [toolCall("audit_write", '{"name":')] })], false);
        heldResponse.resolve();
      } else if (round === 1) {
        sse(response, [chunk({ tool_calls: [toolCall(stage === "rpc" ? "audit_wait" : "audit_write")] }, "tool_calls")]);
      } else {
        sse(response, [chunk({ content: "Finishing" })], false);
        heldResponse.resolve();
      }
    });
    const { turnId } = await f.start();
    if (stage === "stream") await heldResponse.promise;
    else if (stage === "approval") await f.recorder.until((event) => event.type === "request.opened");
    else {
      await f.decide();
      await (stage === "rpc" ? f.rpcStarted.promise : heldResponse.promise);
    }
    await f.instance.adapter.interruptTurn(f.threadId, turnId);
    expect(await f.completed()).toMatchObject({ ok: false, stopReason: "interrupted" });
    expect(f.effects()).toHaveLength(stage === "continuation" ? 1 : 0);
    expect(f.requests).toHaveLength(stage === "continuation" ? 2 : 1);
    expect(f.instance.adapter.hasSession(f.threadId)).toBe(false);
    const pid = Number(readFileSync(join(f.directory, "pid"), "utf8"));
    expect(() => process.kill(pid, 0)).toThrow();
    const pending = f.recorder.events.find((event) => event.type === "request.opened");
    if (pending) expect(await f.instance.adapter.respondToRequest(f.threadId, pending.requestId!, { behavior: "allow" })).toBe("unavailable");
    expect(f.recorder.events.filter((event) => event.type === "turn.completed")).toHaveLength(1);
  });
});

describe("a configured MCP server that cannot mount", () => {
  it("is skipped quietly, and the turn runs with the remaining servers", async () => {
    const f = await fixture((_body, response) => answer(response));
    const broken = join(f.directory, "broken-mcp.mjs");
    // Answers initialize with an error, as a server needing sign-in or refusing its credential (401) does.
    writeFileSync(broken, `process.stdin.setEncoding("utf8");let b="";process.stdin.on("data",(c)=>{b+=c;let n;while((n=b.indexOf("\\n"))!==-1){const m=JSON.parse(b.slice(0,n));b=b.slice(n+1);if(m.id!==undefined)process.stdout.write(JSON.stringify({jsonrpc:"2.0",id:m.id,error:{code:-32001,message:"401 Unauthorized"}})+"\\n");}});`);
    const warn = console.warn;
    console.warn = () => {};
    try {
      await f.start({ integrations: { custom: { ...f.integrations!.custom, slack: { command: process.execPath, args: [broken], env: {} } } } });
      expect(await f.completed()).toMatchObject({ ok: true });
    } finally { console.warn = warn; }
    expect(f.recorder.events.some((event) => event.type === "runtime.notice")).toBe(false);
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
    const names = f.requests[0].tools!.map((tool) => tool.function.name);
    expect(names).toContain("audit_write");
    expect(names.some((name) => name.startsWith("slack_"))).toBe(false);
  });
});

describe("a turn with the person's Windows computer, the built-in browser and the agents server", () => {
  function catalog(names: readonly string[]) {
    const { dir, server } = catalogServer(names);
    cleanups.push(() => removeTempDir(dir));
    return server;
  }
  const integrations = (agents: number, more: SendTurnInput["integrations"] = {}): SendTurnInput["integrations"] => ({
    localComputer: { ...catalog(CUA_DRIVER_WINDOWS_TOOLS), scope: "local-computer" },
    browser: catalog(syntheticToolNames("agent_browser", 32)),
    agents: catalog(syntheticToolNames("agent", agents)),
    composio: catalog(syntheticToolNames("router", 7)),
    data: catalog(syntheticToolNames("table", 5)),
    ...more,
  });

  it("sends at most 128 tools, ask_user and every agents tool among them", async () => {
    const f = await fixture((_body, response) => answer(response));
    await f.start({ integrations: integrations(42) });
    expect(await f.completed()).toMatchObject({ ok: true });
    const names = f.requests[0].tools!.map((tool) => tool.function.name);
    expect(names).toHaveLength(115);
    expect(names).toContain("ask_user");
    expect(names).toEqual(expect.arrayContaining(syntheticToolNames("agents_agent", 42)));
    expect(names).toEqual(expect.arrayContaining(["computer_click", "computer_type_text", "computer_get_window_state"]));
    expect(names.filter((name) => name.startsWith("computer_browser_"))).toEqual([]);
    expect(f.recorder.events.filter((event) => event.type === "runtime.notice" || event.type === "runtime.error")).toEqual([]);
  });

  it("lists fewer built-in tools when they still overflow, says which, and runs the turn", async () => {
    const f = await fixture((_body, response) => answer(response));
    const warn = console.warn;
    console.warn = () => {};
    try {
      await f.start({ integrations: integrations(51, { composio: catalog(syntheticToolNames("router", 14)), device: catalog(syntheticToolNames("phone", 23)) }) });
      expect(await f.completed()).toMatchObject({ ok: true });
    } finally { console.warn = warn; }
    const names = f.requests[0].tools!.map((tool) => tool.function.name);
    expect(names).toHaveLength(128);
    expect(names.at(-1)).toBe("ask_user");
    expect(f.recorder.events).toContainEqual(expect.objectContaining({ type: "runtime.notice",
      message: "Left out some of data and device this time to fit the model's limit." }));
    expect(f.recorder.events.some((event) => event.type === "runtime.error")).toBe(false);
  });

  it("reaches a configured server past the limit through the tool search, quietly, and keeps the bot's tool budget", async () => {
    const f = await fixture((_body, response) => answer(response));
    await f.start({ botId: "mira", integrations: integrations(42, { custom: { notes: catalog(syntheticToolNames("note", 14)) } }) });
    expect(await f.completed()).toMatchObject({ ok: true });
    const names = f.requests[0].tools!.map((tool) => tool.function.name);
    expect(names).toHaveLength(118);
    expect(names.slice(-4)).toEqual(["mcp_search_tools", "mcp_describe_tool", "mcp_call_tool", "ask_user"]);
    expect(f.recorder.events.filter((event) => event.type === "runtime.notice").map((event) => (event as { message: string }).message))
      .toEqual([]);
    expect(toolBudgetOf("mira")).toEqual({ limit: 128, listed: 117, servers: [{ name: "notes", tools: 14, direct: false }] });
  });
});

describe("a provider that streams whole tool calls without an index", () => {
  it("runs both of Gemini's calls from one chunk and answers each by its id", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) sse(response, [chunk({ tool_calls: [
        { id: "function-call-14076893379878918689", type: "function", function: { name: "audit_write", arguments: '{"name":"first","value":"done"}' } },
        { id: "function-call-14076893379878916096", type: "function", function: { name: "audit_write", arguments: '{"name":"second","value":"done"}' } },
      ] }, "stop")]);
      else answer(response);
    });
    await f.start();
    await f.decide();
    const second = await f.recorder.until((event) => event.type === "request.opened" && f.recorder.events.filter((seen) => seen.type === "request.opened").indexOf(event) === 1);
    await f.instance.adapter.respondToRequest(f.threadId, second.requestId!, { behavior: "allow" });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.effects()).toEqual([{ name: "first", value: "done" }, { name: "second", value: "done" }]);
    const results = f.requests[1].messages.filter((message) => message.role === "tool").map((message) => message.tool_call_id);
    expect(results).toEqual(["function-call-14076893379878918689", "function-call-14076893379878916096"]);
  });
});

describe("stop gates", () => {
  const withTools = (f: Awaited<ReturnType<typeof fixture>>, extra: string): SendTurnInput["integrations"] =>
    ({ custom: { audit: { ...f.integrations!.custom!.audit!, env: { FIXTURE_EXTRA_TOOLS: extra } } } });
  const calls = (response: ServerResponse, name: string, value: string, id: string) =>
    sse(response, [chunk({ tool_calls: [toolCall(name, JSON.stringify({ name: value, value }), id)] }, "tool_calls")]);
  const lastNote = (f: Awaited<ReturnType<typeof fixture>>, round: number) => f.requests[round - 1]!.messages.at(-1)!.content;

  it("sends a promised follow-up back once to set it up, then ends", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) answer(response, "The fare is $420 today. I'll let you know when it drops.");
      else if (round === 2) calls(response, "audit_wait_until", "fare", "call-wait");
      else answer(response, "Set up: I'll check the fare every morning.");
    });
    await f.start({ approvalMode: "full", integrations: withTools(f, "wait_until") });
    expect(await f.completed()).toMatchObject({ ok: true, stopGates: ["follow_up"] });
    expect(f.requests).toHaveLength(3);
    expect(lastNote(f, 2)).toContain("promises to do something later");
    expect(f.effects().map((effect) => effect.name)).toEqual(["fare"]);
  });

  it("never sends a routine's own run back to set up more later work", async () => {
    const f = await fixture((_body, response) => answer(response, "The fare is still $420. I'll check again tomorrow."));
    await f.start({ approvalMode: "full", automationRun: true, integrations: withTools(f, "wait_until") });
    expect(await f.completed()).toMatchObject({ ok: true });
    expect(f.requests).toHaveLength(1);
  });

  it("lets a promise stand when nothing could set it up", async () => {
    const f = await fixture((_body, response) => answer(response, "The fare is $420 today. I'll let you know when it drops."));
    await f.start({ approvalMode: "full" });
    const done = await f.completed();
    expect(done).toMatchObject({ ok: true });
    expect(done).not.toHaveProperty("stopGates");
    expect(f.requests).toHaveLength(1);
  });

  it("sends a checklist with open items back after work ran, once", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) calls(response, "audit_write", "receipt", "call-1");
      else if (round === 2) answer(response, "- [x] Saved the receipt\n- [ ] Save the invoice");
      else if (round === 3) calls(response, "audit_write", "invoice", "call-2");
      else answer(response, "- [x] Saved the receipt\n- [x] Saved the invoice\n- [ ] Archive both");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true, stopGates: ["checklist"] });
    expect(f.requests).toHaveLength(4);
    expect(lastNote(f, 3)).toContain("Save the invoice");
    expect(f.effects().map((effect) => effect.name)).toEqual(["receipt", "invoice"]);
  });

  it("asks for one look at a change whose tool only said ok, and not when a lookup followed", async () => {
    const f = await fixture((_body, response, round) => {
      if (round === 1) calls(response, "audit_set_away", "on", "call-set");
      else if (round === 2) answer(response, "Your status is now away.");
      else if (round === 3) calls(response, "audit_read", "status", "call-read");
      else answer(response, "Checked: your status shows away.");
    });
    await f.start({ approvalMode: "full", integrations: withTools(f, "set_away") });
    expect(await f.completed()).toMatchObject({ ok: true, stopGates: ["unconfirmed_write"] });
    expect(f.requests).toHaveLength(4);
    expect(lastNote(f, 3)).toContain("only answered that it worked");
  });

  it("points a long result repeated word for word at its first call, and notes an A/B cycle", async () => {
    const big = "v".repeat(600);
    const f = await fixture((_body, response, round) => {
      if (round <= 4) calls(response, "audit_read", round % 2 ? big : "small", `call-${round}`);
      else answer(response, "Both values read.");
    });
    await f.start({ approvalMode: "full" });
    expect(await f.completed()).toMatchObject({ ok: true });
    const tools = f.requests[4]!.messages.filter((message) => message.role === "tool");
    expect(tools.map((message) => message.tool_call_id)).toEqual(["call-1", "call-2", "call-3", "call-4"]);
    expect(tools[0]!.content).toContain(big);
    expect(tools[2]!.content).not.toContain(big);
    expect(tools[2]!.content).toContain("earlier call call-1");
    expect(tools[3]!.content).toContain("repeated the same 2 calls twice");
  });
});
