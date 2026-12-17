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
  if (request.method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'orders', version: '1' } };
  else if (request.method === 'tools/list') result = { tools: [{ name: 'orders_report', description: 'Read the orders report for a batch', inputSchema: { type: 'object', properties: { batch: { type: 'number' } }, required: ['batch'], additionalProperties: false } }] };
  else if (request.method === 'tools/call') result = { content: [{ type: 'text', text: 'Orders report for batch ' + request.params.arguments.batch + '\\n' + 'ORD-1 ready\\n'.repeat(400) }] };
  else result = { content: [{ type: 'text', text: 'unknown' }], isError: true };
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }) + '\\n');
});
`;

type ChatRequest = { messages: Array<{ role: string; content?: unknown }>; tools?: Array<{ function: { name: string } }> };
const text = (content: unknown) => typeof content === "string" ? content : JSON.stringify(content ?? "");
const JOBS = 3;
const STEPS = 3;

it("runs several routines of one bot through its starred chat one at a time, each on its own instructions with its own result", async () => {
  const started: number[] = [];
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
    await new Promise((resolve) => setTimeout(resolve, Math.round(Buffer.byteLength(raw) / 400)));
    if (request.messages[0]?.role !== "system" || !request.tools?.length) return say("Summary: the bot runs order batch jobs.");
    const lastUser = request.messages.findLastIndex((message) => message.role === "user");
    const job = Number(/Batch job (\d+):/.exec(text(request.messages[lastUser]?.content))?.[1] ?? 0);
    if (!job) return say("Done.");
    const steps = request.messages.slice(lastUser).filter((message) => message.role === "tool").length;
    if (steps === 0) started.push(job);
    if (steps < STEPS) {
      const tool = request.tools.find((entry) => entry.function.name.endsWith("orders_report"))!.function.name;
      res.writeHead(200, { "content-type": "text/event-stream" });
      const call = { index: 0, id: `call-${job}-${steps}`, type: "function", function: { name: tool, arguments: JSON.stringify({ batch: job * 10 + steps }) } };
      return res.end(frame({ tool_calls: [call] }, "tool_calls") + "data: [DONE]\n\n");
    }
    return say(`Batch job ${job} is through: its reports show 400 orders.`);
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
    const mcpScript = join(fixture.info.dataDir, "orders-mcp.mjs");
    writeFileSync(mcpScript, MCP_FIXTURE);
    await api("POST", "/api/mcp/servers", { name: "orders", command: process.execPath, args: [mcpScript], enabled: true });
    await api("PATCH", "/api/mcp/servers/orders", { enabled: true });
    const { bot } = await api("POST", "/api/bots", { name: "Shop helper" });
    await api("PATCH", `/api/bots/${bot.id}`, { mcpServers: ["orders"], approvalMode: "full" });
    await runControlDusk(["set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", "fixture-model", "--url", fixture.info.url]);
    const routines: any[] = [];
    for (let job = 1; job <= JOBS; job++) {
      routines.push((await api("POST", "/api/routines", {
        name: `Batch job ${job}`, prompt: `Batch job ${job}: read the orders reports for batch ${job} and post what is ready.`, botId: bot.id, enabled: false,
        schedule: { type: "interval", everyMinutes: 60, anchorAt: Date.now() + 3_600_000 },
      })).routine);
    }
    const ids = await Promise.all(routines.map(async (routine) => (await api("POST", `/api/routines/${routine.id}/run`)).run.id as string));
    const finished = async () => (await api("GET", "/api/routines")).runs.filter((run: any) => ids.includes(run.id) && ["completed", "failed"].includes(run.status));
    await expect.poll(async () => (await finished()).length, { timeout: 120_000, interval: 250 }).toBe(JOBS);
    const runs = await finished();
    for (const run of runs) {
      const job = /Batch job (\d+)/.exec(run.routineName)![1];
      expect(run, JSON.stringify(run)).toMatchObject({ status: "completed", threadId: bot.threadId });
      expect(run.output).toBe(`Batch job ${job} is through: its reports show 400 orders.`);
    }
    expect([...started].sort()).toEqual(Array.from({ length: JOBS }, (_, index) => index + 1));
    const starts = runs.map((run: any) => run.startedAt).sort((a: number, b: number) => a - b);
    const ends = runs.map((run: any) => run.finishedAt).sort((a: number, b: number) => a - b);
    for (let index = 1; index < JOBS; index++) expect(starts[index]).toBeGreaterThanOrEqual(ends[index - 1]);
  } finally {
    await fixture.close();
    upstream.closeAllConnections();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  }
}, 240_000);
