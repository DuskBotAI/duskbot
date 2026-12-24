import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { QUICK_QUESTION_HINT } from "./habit-reminder.ts";

const MCP_FIXTURE = `
import { createInterface } from 'node:readline';
const lines = createInterface({ input: process.stdin });
const row = (i) => JSON.stringify({ order: 'ORD-' + (10000 + i), customer: 'customer ' + i, item: 'widget model ' + (i % 17), qty: 1 + (i % 5), status: i % 3 ? 'posted' : 'queued', note: 'handled by the bot during the scheduled batch run' });
lines.on('line', (line) => {
  const request = JSON.parse(line);
  if (request.id === undefined) return;
  let result;
  if (request.method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'orders', version: '1' } };
  else if (request.method === 'tools/list') result = { tools: [{ name: 'orders_report', description: 'Read the full orders report for a batch', inputSchema: { type: 'object', properties: { batch: { type: 'number' } }, required: ['batch'], additionalProperties: false } }] };
  else if (request.method === 'tools/call') {
    const batch = Number(request.params.arguments.batch) || 0;
    result = { content: [{ type: 'text', text: 'Orders report for batch ' + batch + '\\n' + Array.from({ length: 160 }, (_, i) => row(batch * 1000 + i)).join('\\n') }] };
  } else result = { content: [{ type: 'text', text: 'unknown' }], isError: true };
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }) + '\\n');
});
`;

type ChatMessage = { role: string; content?: unknown; tool_call_id?: string; tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }> };
type ChatRequest = { messages: ChatMessage[]; tools?: Array<{ function: { name: string; description?: string } }>; tool_choice?: unknown };

const text = (content: unknown) => typeof content === "string" ? content : JSON.stringify(content ?? "");
const bytes = (value: unknown) => Buffer.byteLength(typeof value === "string" ? value : JSON.stringify(value ?? null));

/** The leading bytes two requests share: what a provider's automatic prefix cache can reuse. */
function sharedPrefix(a: string, b: string): number {
  const length = Math.min(a.length, b.length);
  let at = 0;
  while (at < length && a.charCodeAt(at) === b.charCodeAt(at)) at++;
  return at;
}

/** The request as an OpenAI-compatible server tokenizes it: tools first, then the messages in order. */
const prefixForm = (request: ChatRequest) => JSON.stringify(request.tools ?? []) + JSON.stringify(request.messages);

const LONG_CHAT_TURNS = Number(process.env.API_TURNS) || 40;
const ROUNDS = 4;
/** system prompt and tool list (about 80KB in this fixture), the replayed window, and the turn's tool results under their budget */
const MAX_REQUEST_BYTES = 160_000;
const PAUSE_MS = 2_500;
/** A modelled provider for first-token time: 4 bytes a token, uncached input read at 2,500 tokens a second and a cached
 * prefix ten times faster. Real providers differ; the fixture compares the same model before and after. */
const prefillMs = (cached: number, of: number) => ((of - cached) / 4 / 2_500 + cached / 4 / 25_000) * 1_000;

it("keeps an API engine's per-request prompt bounded, its prefix stable, its early turns summarized, and answers a short question without tools", async () => {
  const main: Array<{ request: ChatRequest; raw: string; at: number; cached: number; of: number }> = [];
  const seen: string[] = [];
  const other: ChatRequest[] = [];
  const upstream = createServer(async (req, res) => {
    if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ data: [{ id: "fixture-model" }] }));
      return;
    }
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const request = JSON.parse(raw) as ChatRequest;
    let usage: unknown;
    const frame = (delta: unknown, finish: string | null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }], ...(finish && usage ? { usage } : {}) })}\n\n`;
    const say = (words: string) => { res.writeHead(200, { "content-type": "text/event-stream" }); res.end(frame({ content: words }, "stop") + "data: [DONE]\n\n"); };
    const system = text(request.messages[0]?.content);
    if (request.messages[0]?.role !== "system" || !request.tools?.length) {
      other.push(request);
      return say(/one short chat message/.test(system) ? "SKIP" : "Summary: the person runs order batches; the bot reads each batch report and posts the orders.");
    }
    const form = prefixForm(request);
    const cached = Math.max(0, ...seen.slice(-8).map((earlier) => sharedPrefix(earlier, form)));
    seen.push(form);
    main.push({ request, raw, at: Date.now(), cached, of: form.length });
    usage = { prompt_tokens: Math.ceil(form.length / 4), completion_tokens: 60, prompt_tokens_details: { cached_tokens: Math.floor(cached / 4) } };
    const lastUser = request.messages.findLastIndex((message) => message.role === "user");
    const asked = text(request.messages[lastUser]?.content);
    const person = request.messages.findLast((message) => message.role === "user" && !text(message.content).startsWith("[dusk bot") && !text(message.content).startsWith("Your reply says"));
    const resultsSince = request.messages.slice(lastUser).filter((message) => message.role === "tool").length;
    const batch = Number(/batch (\d+)/.exec(text(person?.content))?.[1] ?? 0);
    const tool = request.tools.find((entry) => entry.function.name.endsWith("orders_report"))?.function.name ?? "orders_report_missing";
    const callTool = (n: number) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      const call = { index: 0, id: `call-${main.length}`, type: "function", function: { name: tool, arguments: JSON.stringify({ batch: batch * 10 + n }) } };
      res.end(frame({ tool_calls: [call] }, "tool_calls") + "data: [DONE]\n\n");
    };
    // a model told its recap "did not happen" does the work again, as the owner's bot did
    if (/^\[dusk bot: your reply says something was|^Your reply says something was done/.test(asked) && resultsSince < 1) return callTool(9);
    if (/batch \d+/.test(asked) && resultsSince < ROUNDS) return callTool(resultsSince);
    if (/batch \d+/.test(text(person?.content))) return say(`Batch ${batch} is through: ${"orders ORD-1 to ORD-160 were checked and the posted ones match the shop's list. ".repeat(8)}`);
    return say("Yes, all the orders are posted and there are none left to do.");
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  const address = upstream.address();
  if (!address || typeof address === "string") throw new Error("fixture provider address missing");
  // idle summaries run at 1/100 of their real delay, so the pause between turns below is the person's few minutes away
  const fixture = await launchVerificationServer({ ...process.env, DUSK_WARM_SUMMARY_TIME_SCALE: "0.01" });
  const control = (args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${fixture.info.url}${path}`, { method, headers: { "content-type": "application/json", origin: fixture.info.url }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await response.json() as any;
    expect(response.ok, JSON.stringify(result)).toBe(true);
    return result;
  };
  try {
    await api("PATCH", "/api/config", { openaiCompat: { key: "synthetic-fixture-key", url: `http://127.0.0.1:${address.port}/v1`, model: "fixture-model" } });
    await api("POST", "/api/instances/openaiCompat/refresh-models", {});
    const mcpScript = join(fixture.info.dataDir, "orders-mcp.mjs");
    writeFileSync(mcpScript, MCP_FIXTURE);
    await api("POST", "/api/mcp/servers", { name: "orders", command: process.execPath, args: [mcpScript], enabled: true });
    await api("PATCH", "/api/mcp/servers/orders", { enabled: true });
    const { bot } = await control(["new-bot", "--name", "Shop helper"]);
    await control(["set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", "fixture-model"]);
    await api("PATCH", `/api/bots/${bot.id}`, { mcpServers: ["orders"], approvalMode: "full" });
    const turnStarts: number[] = [], sentAt: number[] = [];
    const send = async (words: string) => {
      turnStarts.push(main.length);
      sentAt.push(Date.now());
      expect((await control(["send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", words])).success).toBe(true);
      expect((await control(["wait", "--bot", bot.id, "--task", bot.activeTaskId, "--timeout", "60"])).status).toBe("settled");
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    };
    for (let turn = 1; turn <= LONG_CHAT_TURNS; turn++) await send(`Run order batch ${turn} and post what is ready.`);
    const beforeQuestion = main.length;
    await send("yeah so like ur done with doing more orders right");
    const questionRequests = main.slice(beforeQuestion);

    const perTurn = turnStarts.map((start, index) => main.slice(start, turnStarts[index + 1] ?? main.length));
    const rows = perTurn.map((requests, index) => ({
      turn: index + 1,
      requests: requests.length,
      inputBytes: requests.reduce((sum, entry) => sum + bytes(entry.raw), 0),
      largest: Math.max(...requests.map((entry) => bytes(entry.raw))),
      systemBytes: bytes(text(requests[0]?.request.messages[0]?.content)),
      toolBytes: bytes(requests[0]?.request.tools),
      tools: requests[0]?.request.tools?.length ?? 0,
      messages: requests[0]?.request.messages.length ?? 0,
      cachedShare: Number((requests.reduce((sum, entry) => sum + entry.cached, 0) / requests.reduce((sum, entry) => sum + entry.of, 0)).toFixed(3)),
      harnessMs: requests[0] ? requests[0].at - sentAt[index]! : null,
      firstTokenMs: requests[0] ? Math.round(requests[0].at - sentAt[index]! + prefillMs(requests[0].cached, requests[0].of)) : null,
    }));
    const prefixes = perTurn.slice(1).map((requests, index) => {
      const previous = perTurn[index]!.at(-1)!.request, next = requests[0]!.request;
      const a = prefixForm(previous), b = prefixForm(next);
      return { turn: index + 2, shared: sharedPrefix(a, b), of: b.length };
    });
    const lastQuestion = questionRequests.at(-1)!.request.messages;
    const questionAt = lastQuestion.findLastIndex((message) => text(message.content).includes("ur done with doing more orders"));
    const questionToolCalls = lastQuestion.slice(questionAt).filter((message) => message.role === "tool").length;
    const summaries = other.filter((request) => !/one short chat message/.test(text(request.messages[0]?.content))).length;
    const replayed = JSON.stringify(lastQuestion);
    const report = { rows, prefixes, questionRequests: questionRequests.length, questionToolCalls, questionHint: text(lastQuestion[questionAt]?.content), summaries,
      summarized: replayed.includes("Earlier conversation summary"), firstAsk: replayed.includes("Run order batch 1 and post"),
      dump: process.env.API_TURN_BUDGET_DUMP ? { tools: lastQuestion.length && questionRequests.at(-1)!.request.tools, system: text(lastQuestion[0]?.content), preview: await api("GET", `/api/bots/${bot.id}/system-prompt`) } : undefined };
    if (process.env.API_TURN_BUDGET_REPORT) writeFileSync(process.env.API_TURN_BUDGET_REPORT, JSON.stringify(report, null, 1));
    for (const row of rows) expect(row.largest, JSON.stringify(row)).toBeLessThanOrEqual(MAX_REQUEST_BYTES);
    const fixed = rows[0]!.systemBytes + rows[0]!.toolBytes;
    for (const prefix of prefixes) expect(prefix.shared).toBeGreaterThan(fixed);
    const kept = prefixes.filter((prefix) => prefix.shared / prefix.of >= 0.95);
    expect(kept.length / prefixes.length, JSON.stringify(prefixes)).toBeGreaterThanOrEqual(0.7);
    expect(report.questionRequests).toBe(1);
    expect(report.questionToolCalls).toBe(0);
    expect(report.questionHint).toContain(QUICK_QUESTION_HINT);
    // the window dropped the early turns, and an idle summary kept them: the first ask still reaches the question's turn
    expect(report.summarized).toBe(true);
    expect(report.firstAsk).toBe(true);
  } finally {
    await fixture.close();
    upstream.closeAllConnections();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  }
}, 900_000);
