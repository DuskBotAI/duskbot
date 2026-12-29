import { createServer, type ServerResponse } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
process.env.FAKE_CHAT_RETRY_SCALE = "0.001";

import { requestTooLargeMessage } from "../../shared/request-too-large.ts";
import { resumeNote } from "../host/limit-hold.ts";
import { recordEvents } from "../testing/events.ts";
import { startFakeHttpMcp } from "../testing/fake-http-mcp-server.ts";
import { smallerResend, TOOL_OUTPUT_SHORTENED } from "./chat-size-limit.ts";
import type { OpenAIChatMessage } from "./openai-chat.ts";
import { carriedSteps } from "./openai-chat-carry.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";

const bytesOf = (value: unknown) => Buffer.byteLength(JSON.stringify(value));
const system: OpenAIChatMessage = { role: "system", content: "Fixture system prompt." };
const request: OpenAIChatMessage = { role: "user", content: "Carry on." };
const envelope = (result: string) => JSON.stringify({ ok: true, result });
const step = (results: Record<string, string>): OpenAIChatMessage[] => [
  { role: "assistant", content: null, tool_calls: Object.keys(results).map((id) => ({ id, type: "function", function: { name: "notes_read_notes", arguments: `{"page":"${id}"}` } })) },
  ...Object.entries(results).map(([id, result]): OpenAIChatMessage => ({ role: "tool", tool_call_id: id, content: envelope(result) })),
];
const carried = (...steps: OpenAIChatMessage[][]): OpenAIChatMessage[] => carriedSteps([request, ...steps.flat()], 0);

function expectPaired(messages: ReadonlyArray<{ role: string; tool_calls?: Array<{ id: string }>; tool_call_id?: string }>) {
  const open = new Set<string>();
  for (const message of messages) {
    if (message.role === "tool") {
      expect(open.delete(message.tool_call_id!)).toBe(true);
      continue;
    }
    expect([...open]).toEqual([]);
    for (const call of message.tool_calls ?? []) open.add(call.id);
  }
  expect([...open]).toEqual([]);
}

describe("smallerResend with steps carried before the request", () => {
  it("drops plain history before touching a carried step", () => {
    const history = Array.from({ length: 8 }, (_, index): OpenAIChatMessage => ({ role: index % 2 ? "assistant" : "user", content: `history ${index} ${"h".repeat(3_000)}` }));
    const steps = carried(step({ call_a: `receipt a ${"a".repeat(1_500)}`, call_b: "receipt b" }));
    const messages = [system, ...history, ...steps, request];
    const resend = smallerResend(messages, request, bytesOf(messages))!;
    expect(resend.messages[0]).toBe(system);
    expect(resend.messages.slice(-1 - steps.length)).toEqual([...steps, request]);
    expect(resend.messages.length).toBeLessThan(messages.length);
    expect(resend.after.bytes).toBeLessThanOrEqual(resend.before.bytes / 2);
  });

  it("shortens carried results in place, keeping every call, its results and how each one began", () => {
    const steps = carried(
      step({ call_a: `receipt a ${"a".repeat(9_000)}`, call_b: `receipt b ${"b".repeat(9_000)}` }),
      step({ call_c: `receipt c ${"c".repeat(9_000)}` }),
    );
    const messages = [system, { role: "user" as const, content: "Read the notes." }, ...steps, request];
    const resend = smallerResend(messages, request, bytesOf(messages) + 20_000)!;
    const kept = resend.messages.slice(-1 - steps.length, -1);
    expectPaired(resend.messages);
    expect(resend.messages[0]).toBe(system);
    expect(resend.messages.at(-1)).toBe(request);
    expect(kept.filter((message) => message.role === "assistant")).toEqual(steps.filter((message) => message.role === "assistant"));
    for (const [id, name] of [["call_a", "receipt a"], ["call_b", "receipt b"], ["call_c", "receipt c"]]) {
      const content = JSON.parse(String(kept.find((message) => message.tool_call_id === id)!.content));
      expect(content.ok).toBe(true);
      expect(content.result.startsWith(`${name} `)).toBe(true);
      expect(content.result.endsWith(TOOL_OUTPUT_SHORTENED)).toBe(true);
    }
    expect(resend.after.bytes).toBeLessThan(resend.before.bytes);
  });

  it("keeps a failed result readable as a failure", () => {
    const failed: OpenAIChatMessage = { role: "tool", tool_call_id: "call_a", content: JSON.stringify({ ok: false, result: `denied ${"d".repeat(1_500)}` }) };
    const steps = carried([step({ call_a: "" })[0]!, failed]);
    const messages = [system, ...steps, request];
    const resend = smallerResend(messages, request, bytesOf(messages))!;
    const result = JSON.parse(String(resend.messages[2]!.content)) as { ok: boolean; result: string };
    expect(result.ok).toBe(false);
    expect(result.result.startsWith("denied ")).toBe(true);
    expect(result.result.endsWith(TOOL_OUTPUT_SHORTENED)).toBe(true);
  });

  it("offers nothing when the carried steps are already short", () => {
    const messages = [system, ...carried(step({ call_a: "receipt a", call_b: "receipt b" })), request];
    expect(smallerResend(messages, request, bytesOf(messages) + 5_000)).toBeNull();
  });

  it("offers nothing when the omission notice would outweigh what it replaces", () => {
    const messages = [system, { role: "user" as const, content: "hi" }, request];
    expect(smallerResend(messages, request, bytesOf(messages))).toBeNull();
  });

  it("leaves a result alone when the shortened note would make it longer", () => {
    const escaped = envelope("\u0001".repeat(900));
    const after: OpenAIChatMessage[] = [step({ call_a: "" })[0]!, { role: "tool", tool_call_id: "call_a", content: escaped }];
    const messages = [system, request, ...after];
    expect(smallerResend(messages, request, bytesOf(messages))).toBeNull();
  });
});

describe("a turn resumed after a usage limit that the provider then refuses as too large", () => {
  const cleanups: Array<() => Promise<void>> = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
    vi.restoreAllMocks();
  });

  interface Sent { bytes: number; messages: Array<{ role: string; content: string; tool_calls?: Array<{ id: string }>; tool_call_id?: string }> }

  async function resumedTurn(result: string, refuse: (resume: number) => boolean) {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const notes = await startFakeHttpMcp({
      tools: [{ name: "read_notes", description: "Read a page of notes", inputSchema: { type: "object", properties: { page: { type: "string" } }, required: ["page"] } }],
      callResult: () => ({ content: [{ type: "text", text: result }] }),
    });
    cleanups.push(() => notes.close());
    const sse = (response: ServerResponse, delta: unknown, finish: string) => {
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\ndata: [DONE]\n\n`);
    };
    const sent: Sent[] = [];
    const server = createServer(async (incoming, response) => {
      if (incoming.method !== "POST") { response.writeHead(404); response.end(); return; }
      const chunks: Buffer[] = [];
      for await (const part of incoming) chunks.push(part as Buffer);
      const raw = Buffer.concat(chunks);
      sent.push({ bytes: raw.length, messages: JSON.parse(raw.toString("utf8")).messages });
      if (sent.length === 1) {
        sse(response, { tool_calls: ["call_a", "call_b"].map((id, index) => ({ index, id, type: "function", function: { name: "notes_read_notes", arguments: `{"page":"${id}"}` } })) }, "tool_calls");
      } else if (sent.length === 2) {
        response.writeHead(429, { "content-type": "application/json", "retry-after": "120" });
        response.end('{"error":{"message":"Rate limit reached"}}');
      } else if (refuse(sent.length - 2)) {
        response.writeHead(413);
        response.end("413 Request Entity Too Large");
      } else sse(response, { content: "The notes are read." }, "stop");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("fixture did not bind TCP");
    const instance = await OpenAICompatDriver.create({
      instanceId: "resume-size", displayName: "Resume size fixture", enabled: true,
      config: OpenAICompatDriver.decodeConfig({ url: `http://127.0.0.1:${address.port}/v1`, apiKeyEnv: "FIXTURE_KEY", model: "fixture-model" }),
      environment: { FIXTURE_KEY: "synthetic-fixture-key" },
    });
    const recorder = recordEvents(instance.adapter);
    cleanups.push(async () => {
      recorder.stop();
      await instance.dispose();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });
    const run = async (text: string, chatLimitResume = false) => {
      recorder.events.length = 0;
      await instance.adapter.sendTurn({
        threadId: "resume-size", text, chatLimitResume, system: "Fixture system prompt.", model: "fixture-model", approvalMode: "full",
        integrations: { custom: { notes: { type: "http", url: notes.url, headers: {} } } },
      });
      return recorder.until((event) => event.type === "turn.completed");
    };
    expect(await run("Read both notes.")).toMatchObject({ ok: false });
    expect(notes.calls).toHaveLength(2);
    const done = await run(resumeNote({ engineName: "Fixture", request: "Read both notes." }, null), true);
    expect(sent[2]!.messages.filter((message) => message.role === "tool").map((message) => message.tool_call_id)).toEqual(["call_a", "call_b"]);
    const errors = recorder.events.flatMap((event) => event.type === "runtime.error" ? [event.message] : []);
    return { done, errors, resumed: sent.slice(2), calls: notes.calls };
  }

  it("resends once, smaller, with both calls still answered and no tool run again", async () => {
    const { done, errors, resumed, calls } = await resumedTurn(`note text ${"n".repeat(6_000)}`, (resume) => resume === 1);
    expect(done).toMatchObject({ ok: true });
    expect(errors).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(resumed).toHaveLength(2);
    const [refused, resent] = resumed;
    expect(resent!.bytes).toBeLessThan(refused!.bytes);
    expectPaired(resent!.messages);
    expect(resent!.messages[0]).toEqual(refused!.messages[0]);
    expect(resent!.messages.at(-1)).toEqual(refused!.messages.at(-1));
    expect(resent!.messages.at(-4)).toEqual(refused!.messages.at(-4));
    expect(resent!.messages.slice(-3, -1)).toMatchObject(["call_a", "call_b"].map((id) => ({ role: "tool", tool_call_id: id, content: expect.stringContaining("note text ") })));
  });

  it("stops after the refusal when nothing carried can get smaller", async () => {
    const { done, errors, resumed, calls } = await resumedTurn("note text", () => true);
    expect(done).toMatchObject({ ok: false });
    expect(errors).toEqual([requestTooLargeMessage("fixture-model")]);
    expect(resumed).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });
});
