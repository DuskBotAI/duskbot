// Turns whose provider refuses the request because it does not fit the model's context: real HTTP and stdio MCP, no model.
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
process.env.FAKE_CHAT_RETRY_SCALE = "0.001";

import type { SendTurnInput } from "../contracts.ts";
import { requestTooLargeMessage } from "../../shared/request-too-large.ts";
import { removeTempDir } from "../testing/cleanup.ts";
import { recordEvents } from "../testing/events.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";

const OPENAI = "https://api.openai.com/v1";
const MODEL = "gpt-6.1-sol";
const LATEST = "Store the synthetic receipt.";
const OPENAI_REFUSAL = { error: { message: "This model's maximum context length is 8192 tokens. However, your messages resulted in 9001 tokens. Please reduce the length of the messages.", type: "invalid_request_error", param: "messages", code: "context_length_exceeded" } };
const RESPONSES_ERROR = { code: "context_length_exceeded", message: "Your input exceeds the context window of this model. Please adjust your input and try again." };
const LLAMA_REFUSAL = { error: { code: 400, message: "request (4390 tokens) exceeds the available context size (4096 tokens), try increasing it", type: "exceed_context_size_error", n_prompt_tokens: 4390, n_ctx: 4096 } };
const LM_STUDIO_REFUSAL = { error: "The number of tokens to keep from the initial prompt is greater than the context length (n_keep: 13055>= n_ctx: 4096). Try to load the model with a larger context length, or provide a shorter input." };

interface Call {
  path: string;
  bytes: number;
  body: { messages: Array<{ role: string; content: unknown; tool_call_id?: string; tool_calls?: unknown[] }>; input?: unknown[] };
}
type Script = (call: Call, response: ServerResponse, nth: number) => void;

const MCP_SCRIPT = `
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";
const reply = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\\n");
createInterface({ input: process.stdin }).on("line", (line) => {
  const request = JSON.parse(line);
  if (request.method === "initialize") reply(request.id, { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } });
  else if (request.method === "tools/list") reply(request.id, { tools: [{ name: "write", description: "Synthetic fixture operation", inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } }] });
  else if (request.method === "tools/call") {
    appendFileSync(process.argv[2], request.params.arguments.name + "\\n");
    reply(request.id, { content: [{ type: "text", text: "Stored. " + "o".repeat(12000) }] });
  } else if (request.id !== undefined && request.method === "ping") reply(request.id, {});
});
`;

const refuse = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};
const chunks = (response: ServerResponse, delta: unknown, finish: string) => {
  response.writeHead(200, { "content-type": "text/event-stream" });
  response.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\ndata: [DONE]\n\n`);
};
const answer = (response: ServerResponse, text = "Hello there.") => chunks(response, { content: text }, "stop");
const callTool = (response: ServerResponse) => chunks(response, { tool_calls: [{ index: 0, id: "call_write", type: "function", function: { name: "audit_write", arguments: '{"name":"receipt"}' } }] }, "tool_calls");
const responseEvents = (response: ServerResponse, frames: unknown[]) => {
  response.writeHead(200, { "content-type": "text/event-stream" });
  response.end(frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(""));
};
const textDelta = (delta: string) => ({ type: "response.output_text.delta", item_id: "msg_1", output_index: 0, content_index: 0, delta });

const cleanups: Array<() => Promise<void>> = [];
beforeEach(() => { vi.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function provider(script: Script, atOpenAI = false) {
  const directory = mkdtempSync(join(tmpdir(), "dusk-context-limit-"));
  const calls: Call[] = [];
  const server = createServer(async (request, response) => {
    if (request.url === "/v1/models") { refuse(response, 200, { data: [{ id: MODEL, name: "Fixture model" }] }); return; }
    if (request.method !== "POST") { response.writeHead(404); response.end(); return; }
    let data = "";
    for await (const part of request) data += part.toString();
    const call = { path: request.url ?? "", bytes: Buffer.byteLength(data), body: JSON.parse(data) as Call["body"] };
    calls.push(call);
    script(call, response, calls.length);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("fixture did not bind TCP");
  const local = `http://127.0.0.1:${address.port}/v1`;
  if (atOpenAI) {
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", (url: string | URL, init?: RequestInit) => realFetch(String(url).replace(OPENAI, local), init));
  }
  const instance = await OpenAICompatDriver.create({
    instanceId: randomUUID(), displayName: "Context fixture", enabled: true,
    config: OpenAICompatDriver.decodeConfig({ url: atOpenAI ? OPENAI : local, apiKeyEnv: "FIXTURE_KEY", model: MODEL, ...(atOpenAI ? { catalog: "openai" } : {}) }),
    environment: { FIXTURE_KEY: `fixture-key-${randomUUID()}` },
  });
  const recorder = recordEvents(instance.adapter);
  const helper = join(directory, "mcp.mjs");
  const effects = join(directory, "effects.txt");
  writeFileSync(helper, MCP_SCRIPT);
  cleanups.push(async () => {
    recorder.stop();
    await instance.dispose();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await removeTempDir(directory);
  });
  const threadId = randomUUID();
  return {
    instance, recorder, calls, threadId,
    effects: () => existsSync(effects) ? readFileSync(effects, "utf8").trim().split("\n") : [],
    tools: { custom: { audit: { command: process.execPath, args: [helper, effects], env: {} } } } satisfies SendTurnInput["integrations"],
    run: async (input: Partial<SendTurnInput> = {}) => {
      await instance.adapter.sendTurn({ threadId, text: LATEST, model: MODEL, approvalMode: "full", system: "Fixture system prompt.", transcript: transcript(), ...input });
      return recorder.until((event) => event.type === "turn.completed");
    },
    errors: () => recorder.events.flatMap((event) => event.type === "runtime.error" ? [event.message] : []),
    retries: () => recorder.events.flatMap((event) => event.type === "turn.retrying" ? [event.reason] : []),
  };
}

const transcript = (count = 20, bytes = 2_000) => Array.from({ length: count }, (_, index) =>
  ({ role: index % 2 ? "assistant" as const : "user" as const, text: `earlier ${index} ${"x".repeat(bytes)}` }));

describe("a provider that refuses a turn over the model's context", () => {
  it.each([
    ["OpenAI", 400, OPENAI_REFUSAL],
    ["OpenAI", 422, OPENAI_REFUSAL],
    ["llama.cpp", 400, LLAMA_REFUSAL],
    ["LM Studio", 400, LM_STUDIO_REFUSAL],
  ])("resends once with older history dropped: %s HTTP %i", async (_name, status, body) => {
    const limit = 30_000;
    const f = await provider((call, response) => call.bytes > limit ? refuse(response, status, body) : answer(response));
    expect(await f.run()).toMatchObject({ ok: true });
    expect(f.calls).toHaveLength(2);
    const [refused, resent] = f.calls;
    expect(refused!.bytes).toBeGreaterThan(limit);
    expect(resent!.bytes).toBeLessThanOrEqual(refused!.bytes / 2 + 200);
    expect(resent!.body.messages[0]).toEqual(refused!.body.messages[0]);
    expect(resent!.body.messages.at(-1)).toEqual(refused!.body.messages.at(-1));
    expect(resent!.body.messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining(LATEST) });
    expect(resent!.body.messages.at(-2)).toEqual(refused!.body.messages.at(-2));
    expect(f.retries()).toEqual(["request_too_large"]);
    expect(f.errors()).toEqual([]);
  });

  it("stops after one smaller resend and says so plainly", async () => {
    const f = await provider((_call, response) => refuse(response, 400, OPENAI_REFUSAL));
    expect(await f.run()).toMatchObject({ ok: false });
    expect(f.calls).toHaveLength(2);
    expect(f.errors()).toEqual([requestTooLargeMessage("Fixture model")]);
  });

  it("does not resend when only the system prompt and the latest message are left", async () => {
    const f = await provider((_call, response) => refuse(response, 400, LLAMA_REFUSAL));
    expect(await f.run({ transcript: [] })).toMatchObject({ ok: false });
    expect(f.calls).toHaveLength(1);
    expect(f.retries()).toEqual([]);
    expect(f.errors()).toEqual([requestTooLargeMessage("Fixture model")]);
  });

  it("resends the round after a tool ran without running the tool again", async () => {
    const f = await provider((_call, response, nth) => nth === 1 ? callTool(response) : nth === 2 ? refuse(response, 400, OPENAI_REFUSAL) : answer(response));
    expect(await f.run({ integrations: f.tools })).toMatchObject({ ok: true });
    expect(f.effects()).toEqual(["receipt"]);
    expect(f.calls).toHaveLength(3);
    const [, refused, resent] = f.calls;
    expect(resent!.bytes).toBeLessThan(refused!.bytes);
    const latest = resent!.body.messages.findIndex((message) => message.role === "user" && String(message.content).includes(LATEST));
    expect(resent!.body.messages.slice(latest + 1)).toMatchObject([
      { role: "assistant", tool_calls: [{ id: "call_write" }] },
      { role: "tool", tool_call_id: "call_write", content: expect.stringContaining("Stored. ") },
    ]);
  });

  it("sends nothing more once the person stops the turn", async () => {
    const f = await provider((_call, response) => refuse(response, 400, OPENAI_REFUSAL));
    const off = f.instance.adapter.onEvent((event) => {
      if (event.type === "turn.retrying") void f.instance.adapter.interruptTurn(f.threadId);
    });
    const end = await f.run();
    off();
    expect(end).toMatchObject({ ok: false });
    expect(f.retries()).toEqual(["request_too_large"]);
    expect(f.calls).toHaveLength(1);
  });

  it("still moves to the backup AI when a smaller copy does not fit either", async () => {
    const backup = await provider((_call, response) => answer(response, "Answered by the backup."));
    const f = await provider((_call, response) => refuse(response, 400, OPENAI_REFUSAL));
    const end = await f.run({ chatBackups: () => [{ name: "Backup fixture", model: "backup-model", complete: backup.instance.adapter.chatCompletion! }] });
    expect(end).toMatchObject({ ok: true });
    expect(f.calls).toHaveLength(2);
    expect(backup.calls).toHaveLength(1);
    expect(backup.calls[0]!.body.messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining(LATEST) });
    expect(f.errors()).toEqual([]);
  });

  it.each([
    ["a token-rate limit", 429, { error: { message: "Rate limit reached for gpt-4o on tokens per min (TPM): Limit 30000, Used 29000, Requested 4000.", type: "tokens", code: "rate_limit_exceeded" } }],
    ["a tool schema failure", 400, { error: { message: "Invalid schema for function 'audit_write'.", param: "tools[0].function.parameters", code: "invalid_function_parameters" } }],
    ["a bad setting", 400, { error: { message: "Invalid value for 'context_length'.", param: "context_length", code: "invalid_value" } }],
    ["a rejected key", 401, { error: { message: "Incorrect API key provided.", code: "invalid_api_key" } }],
  ])("never shrinks the chat for %s", async (_name, status, body) => {
    const f = await provider((_call, response) => refuse(response, status, body));
    expect(await f.run()).toMatchObject({ ok: false });
    for (const call of f.calls) expect(call.body.messages).toEqual(f.calls[0]!.body.messages);
    expect(f.retries()).not.toContain("request_too_large");
  });
});

describe("the same refusal inside a Responses stream", () => {
  const TOOLS_REFUSED = { error: { message: `Function tools with reasoning_effort are not supported for ${MODEL} in /v1/chat/completions. To use function tools, use /v1/responses or set reasoning_effort to 'none'.`, param: "reasoning_effort" } };
  const failed = { type: "response.failed", response: { status: "failed", error: RESPONSES_ERROR } };

  it("resends a smaller copy when nothing was shown yet", async () => {
    const f = await provider((call, response, nth) => {
      if (call.path.endsWith("/chat/completions")) refuse(response, 400, TOOLS_REFUSED);
      else responseEvents(response, nth === 2 ? [failed] : [textDelta("Fits now."), { type: "response.completed", response: { status: "completed", output: [] } }]);
    }, true);
    expect(await f.run({ integrations: f.tools })).toMatchObject({ ok: true });
    expect(f.calls.map((call) => call.path)).toEqual(["/v1/chat/completions", "/v1/responses", "/v1/responses"]);
    expect(f.calls[2]!.bytes).toBeLessThan(f.calls[1]!.bytes);
    expect(f.calls[2]!.body.input!.at(-1)).toEqual(f.calls[1]!.body.input!.at(-1));
  });

  it("does not start the reply over once words were shown", async () => {
    const f = await provider((call, response) => {
      if (call.path.endsWith("/chat/completions")) refuse(response, 400, TOOLS_REFUSED);
      else responseEvents(response, [textDelta("Half an answer"), failed]);
    }, true);
    expect(await f.run({ integrations: f.tools })).toMatchObject({ ok: false });
    expect(f.calls.map((call) => call.path)).toEqual(["/v1/chat/completions", "/v1/responses"]);
    expect(f.retries()).toEqual([]);
  });
});
