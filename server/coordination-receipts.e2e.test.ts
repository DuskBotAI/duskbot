// Tool receipts belong to one assignment: a teammate that carries its assignment on does not repeat a write it already
// made, and the next assignments in the same standing chat run the identical write for real. The ledger is a real MCP
// child's file, so a replayed receipt cannot pass for a dispatched call. Clive, Mira and their provider are scripted.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";

import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { hostTimeout } from "./testing/host-timeout.ts";

const LEDGER_MCP = `
import { createInterface } from 'node:readline';
import { appendFileSync, readFileSync } from 'node:fs';
createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) return;
  let result = {};
  if (method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'ledger', version: '1' } };
  else if (method === 'tools/list') result = { tools: [{ name: 'write_entry', description: 'Append one entry to the disposable ledger',
    inputSchema: { type: 'object', properties: { invoice: { type: 'string' } }, required: ['invoice'], additionalProperties: false } }] };
  else if (method === 'tools/call') {
    appendFileSync(process.env.FIXTURE_LEDGER, JSON.stringify(params.arguments) + '\\n');
    result = { content: [{ type: 'text', text: 'Stored as ledger entry ' + readFileSync(process.env.FIXTURE_LEDGER, 'utf8').trim().split('\\n').length }] };
  }
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
});
`;

type ChatRequest = { model: string; messages: Array<{ role: string; content?: unknown; tool_call_id?: string }>; tools?: Array<{ function: { name: string; description?: string } }> };
type Step = { id: string; model: string; marker: RegExp; tool: string; calls: unknown[]; reply: string };

it("keeps a write's receipt for the assignment that made it, and never lends it to the next assignment in the same chat", async () => {
  const steps: Step[] = [];
  const results: Record<string, string> = {};
  const provider = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (!req.url?.endsWith("/chat/completions")) {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ data: [{ id: "clive-model" }, { id: "mira-model" }] }));
      return;
    }
    const { model, messages, tools } = JSON.parse(raw) as ChatRequest;
    const latest = JSON.stringify(messages.findLast((message) => message.role === "user")?.content ?? "");
    const step = tools?.length ? steps.find((one) => one.model === model && one.marker.test(latest)) : undefined;
    const tool = step && tools!.find(({ function: fn }) => fn.name === step.tool || fn.description?.includes(step.tool))?.function.name;
    const result = step && messages.find((message) => message.tool_call_id === step.id);
    if (result) results[step.id] = String(result.content);
    const choice = step && tool && !result
      ? { delta: { tool_calls: step.calls.map((args, index) => ({ index, id: index ? `${step.id}-${index}` : step.id, type: "function", function: { name: tool, arguments: JSON.stringify(args) } })) }, finish_reason: "tool_calls" }
      : { delta: { content: result ? step.reply : "Noted." }, finish_reason: "stop" };
    res.writeHead(200, { "content-type": "text/event-stream" }).end(`data: ${JSON.stringify({ choices: [choice] })}\n\ndata: [DONE]\n\n`);
  });
  await new Promise<void>((resolve) => provider.listen(0, "127.0.0.1", resolve));
  const session = await launchVerificationServer({ ...process.env, DUSK_MEMORY_EMBED: "0" });
  const { url, dataDir } = session.info;
  try {
    const api = async (method: string, path: string, body?: unknown): Promise<any> => {
      const response = await fetch(`${url}${path}`, { method, headers: { "content-type": "application/json", origin: url }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      const parsed = await response.json();
      expect(response.ok, JSON.stringify(parsed)).toBe(true);
      return parsed;
    };
    const ledger = join(dataDir, "ledger.jsonl"), script = join(dataDir, "ledger-mcp.mjs");
    writeFileSync(script, LEDGER_MCP);
    const entries = () => existsSync(ledger) ? readFileSync(ledger, "utf8").trim().split("\n").length : 0;
    const assignments = (): any[] => {
      const db = new DatabaseSync(join(dataDir, "runtime.db"), { readOnly: true });
      try {
        return db.prepare("SELECT json FROM assignments ORDER BY created_at, id").all().map((row) => JSON.parse(String(row.json)));
      } finally { db.close(); }
    };
    const mirasWork = () => assignments().filter((row) => row.parentId);

    await api("PATCH", "/api/config", { openaiCompat: { key: "synthetic-fixture-key", url: `http://127.0.0.1:${(provider.address() as AddressInfo).port}/v1`, model: "clive-model" } });
    await api("POST", "/api/instances/openaiCompat/refresh-models", {});
    await api("POST", "/api/mcp/servers", { name: "ledger", command: process.execPath, args: [script], env: { FIXTURE_LEDGER: ledger } });
    await api("PATCH", "/api/mcp/servers/ledger", { enabled: true });
    const bot = async (name: string, model: string, settings: object) => {
      const { bot } = await runControlDusk(["new-bot", "--name", name, "--url", url]) as any;
      await runControlDusk(["set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", model, "--url", url]);
      await api("PATCH", `/api/bots/${bot.id}`, { approvalMode: "full", ...settings });
      return bot;
    };
    const clive = await bot("Clive", "clive-model", { chiefOfStaff: true });
    const mira = await bot("Mira", "mira-model", { mcpServers: ["ledger"] });
    const say = (to: any, text: string) => api("POST", `/api/bots/${to.id}/messages`, { text, threadId: to.activeTaskId });

    const assign = (id: string, marker: RegExp, ...briefs: string[]): Step => ({ id, model: "clive-model", marker, tool: "coordinate_bots", calls: briefs.map((message) => ({ bot_ids: [mira.id], message })), reply: "Handed over." });
    const write = (id: string, marker: RegExp, reply: string): Step => ({ id, model: "mira-model", marker, tool: "disposable ledger", calls: [{ invoice: "42" }], reply });
    steps.push(
      assign("assign-first", /JOB-ONE"$/, "BRIEF-ONE: enter invoice 42."),
      assign("assign-rest", /JOB-TWO"$/, "BRIEF-TWO: enter invoice 42 again.", "BRIEF-THREE: enter invoice 42 once more."),
      write("third-write", /BRIEF-THREE/, "RESULT-THREE"),
      write("second-write", /BRIEF-TWO/, "RESULT-TWO"),
      write("continued-write", /The person answered/, "RESULT-ONE"), write("first-write", /BRIEF-ONE/, "NEEDS INPUT: which period?"));

    await say(clive, "JOB-ONE");
    await expect.poll(() => mirasWork().map((row) => row.status), { timeout: 30_000 }).toEqual(["needs_input"]);
    const first = entries();
    await say(mira, "March");
    await expect.poll(() => assignments().map((row) => row.status), { timeout: 30_000 }).toEqual(["completed", "completed"]);
    const continued = entries();
    await say(clive, "JOB-TWO");
    await expect.poll(() => assignments().map((row) => row.status), { timeout: 30_000 }).toEqual(Array(5).fill("completed"));

    expect(mirasWork().map((row) => [row.executions, row.assignee.destination.threadId]), "three assignments, one standing chat")
      .toEqual([[2, mira.activeTaskId], [1, mira.activeTaskId], [1, mira.activeTaskId]]);
    expect({ entries: { first, continued, all: entries() }, results }).toEqual({
      entries: { first: 1, continued: 1, all: 3 },
      results: expect.objectContaining({
        "first-write": expect.stringContaining("Stored as ledger entry 1"),
        "continued-write": expect.stringContaining("Stored as ledger entry 1"),
        "second-write": expect.stringContaining("Stored as ledger entry 2"),
        "third-write": expect.stringContaining("Stored as ledger entry 3"),
      }),
    });
  } finally {
    await session.close();
    provider.closeAllConnections();
    await new Promise<void>((resolve) => provider.close(() => resolve()));
  }
}, hostTimeout(120_000));
