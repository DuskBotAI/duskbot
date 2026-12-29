// The size of a new chat's first request, so a tool, description or prompt line that makes every message dearer is a
// decision someone took. The API turn is the bytes a hosted provider receives; an engine CLI is not in CI, so for Claude
// Code and Pi it is the part dusk bot adds. scripts/context-size.ts measures the CLIs whole.
import { expect, it } from "vitest";

import { breakdown, declaredTools, startRecorder } from "../scripts/context-size.ts";
import { client } from "../scripts/memory-eval/client.ts";
import { launchSandbox } from "../scripts/memory-eval/sandbox.ts";
import { AGENTS_DEFER_ENV } from "./drivers/agents-mcp-env.ts";
import { agentsToolList } from "./drivers/agents-mcp.ts";

const API_GREETING_BYTES = 76_000;
const API_FIRST_REQUEST_BYTES = 100_000;
const DEFERRED_AGENTS_TOOLS_BYTES = 31_500;

it("sends a hosted API model's first request inside its budget, once", async () => {
  const recorder = await startRecorder();
  const box = await launchSandbox(process.cwd(), { url: `${recorder.url}/v1`, key: "recorder", model: "eval-model" }, { captureQuietMs: 3_600_000 }, {
    config: { instances: { api: { driver: "mistral", config: { url: `${recorder.url}/v1`, model: "eval-model" }, environment: { MISTRAL_API_KEY: "recorder" } } } },
    // no agent-browser on PATH, so the size is the same on every machine
    env: { DUSK_NO_TEST_BOTS: "1", DUSK_ARTIFACTS: "1", PATH: "/usr/bin:/bin" },
  });
  try {
    const api = client(box.url);
    const { bot } = await api.call("POST", "/api/bots", { name: "Sage", greeting: false });
    await api.call("PATCH", `/api/bots/${bot.id}`, { modelSelection: { instanceId: "api", model: "eval-model" } });
    await api.say(bot.id, bot.threadId, "hi");
    const calls = recorder.captured.filter((call) => declaredTools(call.body).length > 0);
    expect(calls, "a greeting is one request").toHaveLength(1);
    const size = breakdown(calls[0]!);
    const names = (call: typeof calls[number]) => declaredTools(call.body).map((tool) => tool.function?.name ?? tool.name);
    expect(names(calls[0]!)).toEqual(expect.arrayContaining(["agents_find_tool", "agents_use_tool", "agents_memory_update", "agents_trigger"]));
    expect(size.bytes, `a greeting grew past its budget: ${JSON.stringify(size)}`).toBeLessThanOrEqual(API_GREETING_BYTES);

    await api.say(bot.id, bot.threadId, "List my documents");
    const next = await api.newThread(bot.id);
    await api.say(bot.id, next, "hi, list my documents");
    const requests = recorder.captured.filter((call) => declaredTools(call.body).length > 0);
    expect(requests).toHaveLength(3);
    for (const task of requests.slice(1)) {
      expect(names(task)).toContain("agents_list_documents");
      expect(breakdown(task).tools.agents!.count).toBeGreaterThan(size.tools.agents!.count);
    }
    expect(breakdown(requests[2]!).bytes).toBeLessThanOrEqual(API_FIRST_REQUEST_BYTES);
  } finally {
    await box.close();
    recorder.close();
  }
}, 180_000);

it("keeps what Claude Code and Pi are listed up front inside its budget", () => {
  const { listed } = agentsToolList({ DUSK_BOT_ID: "b", DUSK_THREAD_ID: "t", DUSK_MEMORY_ENABLED: "1", DUSK_VOICE_NOTES: "1", DUSK_ARTIFACTS: "1", DUSK_CHIEF_OF_STAFF: "1", DUSK_SKILL_AUTHORING_ENABLED: "1", [AGENTS_DEFER_ENV]: "1" });
  const upFront = listed.filter((tool) => (tool as { _meta?: Record<string, unknown> })._meta?.["anthropic/alwaysLoad"] !== false);
  expect(upFront.length).toBeGreaterThan(10);
  expect(Buffer.byteLength(JSON.stringify(upFront)), upFront.map((tool) => `${tool.name} ${JSON.stringify(tool).length}`).join(", ")).toBeLessThanOrEqual(DEFERRED_AGENTS_TOOLS_BYTES);
});
