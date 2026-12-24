// An API-model turn whose built-in tool server fails to start still answers; a turn that cannot start says why in its code.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RuntimeEvent, SendTurnInput } from "../contracts.ts";
import { failureOf } from "../../shared/usage-signals.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";
import { TEAM_TOOLS_FAILED } from "./team-tools.ts";
import { SERVERS_MAX, SERVERS_OVER_LIMIT, TOOLS_MOUNT_FAILED } from "./chat-mcp-tools.ts";

const budget = vi.hoisted(() => ({ fails: false }));
vi.mock("../tool-count-limit.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../tool-count-limit.ts")>();
  return { ...actual, shareToolBudget: (...args: Parameters<typeof actual.shareToolBudget>) => {
    if (budget.fails) throw new Error("budget exploded");
    return actual.shareToolBudget(...args);
  } };
});

afterEach(() => { vi.unstubAllGlobals(); budget.fails = false; });

const frame = (delta: unknown, finish: string | null = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
const say = (text: string) => frame({ role: "assistant", content: text }) + frame({}, "stop") + "data: [DONE]\n\n";
const exits = { command: process.execPath, args: ["-e", "process.exit(1)"], env: {} };

async function turn(extra: Partial<SendTurnInput>) {
  let asked = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL) => {
    if (!String(url).endsWith("/chat/completions")) return new Response(JSON.stringify({ data: [] }));
    asked += 1;
    return new Response(say("Done."), { headers: { "content-type": "text/event-stream" } });
  }));
  const instance = await OpenAICompatDriver.create({
    instanceId: "api", displayName: "API", enabled: true,
    config: OpenAICompatDriver.decodeConfig({ url: "https://api.example.test/v1", apiKeyEnv: "K", model: "fixture" }),
    environment: { K: "synthetic" },
  });
  const events: RuntimeEvent[] = [];
  instance.adapter.onEvent((event) => events.push(event));
  try {
    await instance.adapter.sendTurn({ threadId: "t", text: "hi", approvalMode: "full", ...extra });
    await vi.waitFor(() => expect(events.some((event) => event.type === "turn.completed")).toBe(true), { timeout: 20_000 });
  } finally {
    await instance.dispose();
  }
  const of = <T extends RuntimeEvent["type"]>(type: T) => events.filter((event): event is Extract<RuntimeEvent, { type: T }> => event.type === type);
  return { asked, notices: of("runtime.notice").map((event) => event.message), errors: of("runtime.error"), completed: of("turn.completed")[0]! };
}

describe("mounting an API-model turn's tools", () => {
  it("answers when a built-in tool server fails to start, and says which one", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const run = await turn({ integrations: { agents: exits, data: exits } });
      expect(run.errors).toEqual([]);
      expect(run.completed).toMatchObject({ ok: true });
      expect(run.asked).toBe(1);
      expect(run.notices).toEqual([TEAM_TOOLS_FAILED, "Couldn't start Data this time, so the bot went on without it."]);
    } finally { warn.mockRestore(); }
  }, 30_000);

  it("answers without its computer when the computer cannot start, and says so", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const run = await turn({ integrations: { localComputer: exits } });
      expect(run.errors).toEqual([]);
      expect(run.completed).toMatchObject({ ok: true });
      expect(run.asked).toBe(1);
      expect(run.notices).toEqual(["Couldn't start its computer this time, so the bot went on without it."]);
    } finally { warn.mockRestore(); }
  }, 30_000);

  it("names a tool selection it cannot read, rather than calling it a mount failure", async () => {
    const run = await turn({ toolScope: { allow: "everything" } as never });
    expect(run.asked).toBe(0);
    expect(run.errors[0]).toMatchObject({ errorCode: "tool_scope_invalid" });
    expect(failureOf(run.errors[0]!.message, { code: run.errors[0]!.errorCode })).toEqual({ reason: "tool", detail: "tool_scope_invalid" });
  }, 30_000);

  it("answers with the servers that fit when more are on than one reply can use, and says so once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const custom = Object.fromEntries(Array.from({ length: SERVERS_MAX + 2 }, (_, index) => [`app${index}`, exits]));
      const run = await turn({ integrations: { data: exits, custom } });
      expect(run.errors).toEqual([]);
      expect(run.completed).toMatchObject({ ok: true });
      expect(run.asked).toBe(1);
      expect(run.notices).toEqual(["Couldn't start Data this time, so the bot went on without it.", SERVERS_OVER_LIMIT]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`skipping MCP server "app${SERVERS_MAX}" for this turn`));
    } finally { warn.mockRestore(); }
  }, 60_000);

  it("answers without a configured server that cannot be prepared, and posts nothing about it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const run = await turn({ integrations: { custom: { "Not A Name": { type: "http", url: "https://mcp.example.test/mcp", headers: {} } } } });
      expect(run.errors).toEqual([]);
      expect(run.completed).toMatchObject({ ok: true });
      expect(run.asked).toBe(1);
      expect(run.notices).toEqual([]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('MCP server "Not A Name" could not be prepared'));
    } finally { warn.mockRestore(); }
  }, 30_000);

  it("fails a turn whose tools cannot be set up at all in plain words, with a code that says where, and logs the cause", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    budget.fails = true;
    try {
      const run = await turn({ integrations: { data: exits } });
      expect(run.asked).toBe(0);
      expect(run.errors).toHaveLength(1);
      expect(run.errors[0]).toMatchObject({ message: TOOLS_MOUNT_FAILED, errorCode: "tool_catalog_failed" });
      expect(failureOf(run.errors[0]!.message, { code: run.errors[0]!.errorCode })).toEqual({ reason: "tool", detail: "tool_catalog_failed" });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("budget exploded"));
    } finally { warn.mockRestore(); }
  }, 30_000);
});
