import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

const MCP_FIXTURE = `
import { createInterface } from 'node:readline';
const lines = createInterface({ input: process.stdin });
lines.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.id === undefined) return;
  let result;
  if (request.method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'words', version: '1' } };
  else if (request.method === 'tools/list') result = { tools: [{ name: 'count_letters', description: 'Count the letters in a word', inputSchema: { type: 'object', properties: { word: { type: 'string' } }, required: ['word'], additionalProperties: false } }] };
  else if (request.method === 'tools/call') setTimeout(() => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { content: [{ type: 'text', text: String(request.params.arguments.word.length) }] } }) + '\\n'), 2500);
  else result = { content: [{ type: 'text', text: 'unknown' }], isError: true };
  if (result) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }) + '\\n');
});
`;

type ChatRequest = { messages: Array<{ role: string; content?: unknown }>; tools?: Array<{ function: { name: string } }> };
const text = (content: unknown) => typeof content === "string" ? content : JSON.stringify(content ?? "");
const ROUTINE = "Post one line: DURIAN followed by the number of letters in the word durian.";
const PERSON = "quick one while you work: what is 2+2? answer with just the number";

it("keeps a routine's turn its own when the person writes in the starred chat mid-run: the routine posts its result, then the person's message gets its own reply", async () => {
  const upstream = createServer(async (req, res) => {
    if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ data: [{ id: "fixture-model" }] }));
      return;
    }
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const request = JSON.parse(raw) as ChatRequest;
    const frame = (delta: unknown, finish: string | null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
    const say = (words: string) => { res.writeHead(200, { "content-type": "text/event-stream" }); res.end(frame({ content: words }, "stop") + "data: [DONE]\n\n"); };
    if (request.messages[0]?.role !== "system" || !request.tools?.length) return say("Summary: the bot posts fruit lines.");
    const lastUser = request.messages.findLastIndex((message) => message.role === "user");
    const asked = text(request.messages[lastUser]?.content);
    if (asked.includes("2+2")) return say("4");
    if (!asked.includes("DURIAN")) return say("Done.");
    if (!request.messages.slice(lastUser).some((message) => message.role === "tool")) {
      const tool = request.tools.find((entry) => entry.function.name.endsWith("count_letters"))!.function.name;
      res.writeHead(200, { "content-type": "text/event-stream" });
      const call = { index: 0, id: "call-durian", type: "function", function: { name: tool, arguments: JSON.stringify({ word: "durian" }) } };
      return res.end(frame({ tool_calls: [call] }, "tool_calls") + "data: [DONE]\n\n");
    }
    return say("DURIAN 6");
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  const address = upstream.address();
  if (!address || typeof address === "string") throw new Error("fixture provider address missing");
  const fixture = await launchVerificationServer({ ...process.env });
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${fixture.info.url}${path}`, { method, headers: { "content-type": "application/json", origin: fixture.info.url }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await response.json() as any;
    expect(response.ok, `${method} ${path}: ${JSON.stringify(result)}`).toBe(true);
    return result;
  };
  try {
    await api("PATCH", "/api/config", { openaiCompat: { key: "synthetic-fixture-key", url: `http://127.0.0.1:${address.port}/v1`, model: "fixture-model" } });
    await api("POST", "/api/instances/openaiCompat/refresh-models", {});
    const mcpScript = join(fixture.info.dataDir, "words-mcp.mjs");
    writeFileSync(mcpScript, MCP_FIXTURE);
    await api("POST", "/api/mcp/servers", { name: "words", command: process.execPath, args: [mcpScript], enabled: true });
    await api("PATCH", "/api/mcp/servers/words", { enabled: true });
    const { bot } = await api("POST", "/api/bots", { name: "Pepper" });
    await api("PATCH", `/api/bots/${bot.id}`, { mcpServers: ["words"], approvalMode: "full" });
    await runControlDusk(["set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", "fixture-model", "--url", fixture.info.url]);
    const { routine } = await api("POST", "/api/routines", {
      name: "Durian", prompt: ROUTINE, botId: bot.id, enabled: false,
      schedule: { type: "interval", everyMinutes: 60, anchorAt: Date.now() + 3_600_000 },
    });
    const runId = (await api("POST", `/api/routines/${routine.id}/run`)).run.id as string;
    const runOf = async () => (await api("GET", "/api/routines")).runs.find((run: any) => run.id === runId);
    await expect.poll(async () => (await runOf())?.status, { timeout: 30_000, interval: 100 }).toBe("running");
    const messages = async () => (await api("GET", `/api/threads/${bot.threadId}/messages?limit=100`)).messages as any[];
    await expect.poll(async () => (await messages()).some((row) => row.kind === "tool" || row.tool), { timeout: 30_000, interval: 100 }).toBe(true);
    const sent = await api("POST", `/api/bots/${bot.id}/messages`, { text: PERSON, threadId: bot.threadId });
    expect(sent.threadId).toBe(bot.threadId);

    await expect.poll(async () => (await runOf())?.status, { timeout: 60_000, interval: 200 }).toBe("completed");
    expect((await runOf()).output).toBe("DURIAN 6");
    const said = async () => (await messages()).filter((row) => row.role === "bot" && row.kind === "text").map((row) => row.text as string);
    await expect.poll(said, { timeout: 60_000, interval: 200 }).toEqual(expect.arrayContaining(["DURIAN 6", "4"]));
    const rows = await messages();
    const routineReply = rows.findIndex((row) => row.role === "bot" && row.kind === "text" && row.text === "DURIAN 6");
    const answer = rows.findIndex((row) => row.role === "bot" && row.kind === "text" && row.text === "4");
    const question = rows.findIndex((row) => row.role === "user" && row.text === PERSON);
    expect(question).toBeGreaterThanOrEqual(0);
    expect(answer).toBeGreaterThan(routineReply);
    expect(rows[answer].turnId).not.toBe(rows[routineReply].turnId);
    expect((await said()).filter((line) => line.includes("DURIAN"))).toEqual(["DURIAN 6"]);
  } finally {
    await fixture.close();
    upstream.closeAllConnections();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  }
}, 240_000);
