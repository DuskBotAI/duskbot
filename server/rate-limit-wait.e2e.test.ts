// An API key that answers 429 again and again (a MiniMax-style custom key behind an OpenAI-compatible URL), end to end
// against a real server: the person's turn waits with the calm card instead of failing, their next message waits too
// without a request reaching the provider, the turn carries on by itself once the limit passes, a Retry-After is
// honoured, and a 402 is told once as out of credit without being sent again. The limit clock hook makes a rate limit's
// first wait 3 s, so each wait is watched without a minute's delay.
import { spawn, type ChildProcess } from "node:child_process";
import { closeSync, existsSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

import { launchVerificationServer, runControlDusk, verificationServerEnvironment } from "../scripts/control-dusk.ts";
import { RESUME_OPENS } from "./limit-resume.ts";
import { waitForExit } from "./testing/cleanup.ts";

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type Answer = { status: 429; retryAfter?: string } | { status: 402 } | { status: 200; call?: ToolCall };

interface Provider { server: Server; port: number; requests: string[]; answer: Answer; answerFor?: (raw: string) => Answer }

async function startProvider(): Promise<Provider> {
  const provider = { requests: [] as string[], answer: { status: 200 } as Answer } as Provider;
  provider.server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      if (req.url === "/v1/models") {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ data: [{ id: "minimax-m3" }] }));
        return;
      }
      if (req.url !== "/v1/chat/completions") { res.writeHead(404).end(); return; }
      provider.requests.push(raw);
      const answer = provider.answerFor?.(raw) ?? provider.answer;
      if (answer.status === 429) {
        res.writeHead(429, { "content-type": "application/json", ...(answer.retryAfter ? { "retry-after": answer.retryAfter } : {}) })
          .end(JSON.stringify({ error: { message: "Rate limit reached for requests", type: "rate_limit_error" } }));
        return;
      }
      if (answer.status === 402) {
        res.writeHead(402, { "content-type": "application/json" }).end(JSON.stringify({ error: { message: "Insufficient balance" } }));
        return;
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      const choice = answer.call
        ? { delta: { tool_calls: [{ index: 0, ...answer.call }] }, finish_reason: "tool_calls" }
        : { delta: { content: "fixture reply" }, finish_reason: "stop" };
      res.end(`data: ${JSON.stringify({ choices: [choice] })}\n\ndata: [DONE]\n\n`);
    });
  });
  await new Promise<void>((resolve) => provider.server.listen(0, "127.0.0.1", resolve));
  const address = provider.server.address();
  if (!address || typeof address === "string") throw new Error("fixture provider has no port");
  provider.port = address.port;
  return provider;
}

interface Fixture {
  api: (method: string, path: string, body?: unknown) => Promise<any>;
  control: (...args: string[]) => Promise<any>;
  provider: Provider;
  dataDir: string;
  logPath: string;
}

async function withRateLimitFixture(check: (fixture: Fixture) => Promise<void>) {
  const provider = await startProvider();
  const fixture = await launchVerificationServer({});
  const { dataDir, url, logPath } = fixture.info;
  let server: ChildProcess | undefined;
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(url + path, {
      method, headers: { "content-type": "application/json", origin: url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(30_000),
    });
    const result = await response.json();
    expect(response.ok, `${method} ${path}: ${JSON.stringify(result)}`).toBe(true);
    return result;
  };
  const control = (...args: string[]) => runControlDusk([...args, "--url", url]) as Promise<any>;
  try {
    await waitForExit(fixture.child, { signal: "SIGTERM" });
    const log = openSync(logPath, "a", 0o600);
    server = spawn(process.execPath, [
      "--experimental-strip-types", "--import", new URL("./testing/limit-clock-hooks.mjs", import.meta.url).href, fileURLToPath(new URL("./index.ts", import.meta.url)),
    ], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: { ...verificationServerEnvironment({}, dataDir, Number(new URL(url).port)), DUSK_TEST_LIMIT_CLOCK: "1", DUSK_MEMORY_EMBED: "0", FAKE_CHAT_RETRY_SCALE: "0.01",
        // the fixture's signed-in fake Claude would otherwise carry the turn on: these tests are about a key with no other AI
        DUSK_QUOTA_SWITCH: "0" },
      stdio: ["ignore", log, log],
    });
    closeSync(log);
    await expect.poll(async () => {
      try { return (await fetch(url + "/api/health", { signal: AbortSignal.timeout(1_000) })).ok; } catch { return false; }
    }, { timeout: 20_000 }).toBe(true);
    await api("PUT", "/api/config", {
      openaiCompat: { url: `http://127.0.0.1:${provider.port}/v1`, key: "fixture-minimax-key", model: "minimax-m3" },
      instances: { openaiCompat: { driver: "openai-compat" } },
    });
    const { bots } = await api("GET", "/api/bots") as { bots: Array<{ id: string; chiefOfStaff?: boolean }> };
    const starter = bots.find((bot) => bot.chiefOfStaff);
    if (starter) await api("PATCH", `/api/bots/${starter.id}`, { chiefOfStaff: false });
    await check({ api, control, provider, dataDir, logPath });
  } finally {
    await waitForExit(server, { signal: "SIGTERM" });
    await fixture.close();
    await new Promise<void>((resolve) => provider.server.close(() => resolve()));
    console.info(JSON.stringify({ logPath, fixtureRemoved: !existsSync(dataDir) }));
  }
}

/** the short "working on it" line a turn's start writes on the same AI, beside the turn's own requests */
const SIDE_JOB = "You write one short chat message for";
const messagesOf = async (api: Fixture["api"], threadId: string) => (await api("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as any[];
const errorRows = (messages: any[]) => messages.filter((message) => message.tool?.name?.startsWith("error:"));
const heldTurns = (dataDir: string) => {
  const file = join(dataDir, "limit-held-turns.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as any[] : [];
};

async function scoutOnMiniMax(control: Fixture["control"]) {
  const { bot } = await control("new-bot", "--name", "Scout");
  await control("set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", "minimax-m3");
  return { botId: bot.id as string, threadId: bot.activeTaskId as string };
}

it("a key answering 429 with no Retry-After: the turn and the next message wait without asking the key again, then carry on by themselves", async () => {
  await withRateLimitFixture(async ({ api, control, provider, dataDir }) => {
    const { botId, threadId } = await scoutOnMiniMax(control);
    provider.answer = { status: 429 };
    const sentAt = Date.now();
    await control("send", "--bot", botId, "--task", threadId, "--text", "Draft the reply to Acme");
    expect((await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30")).status).toBe("failed");
    // the driver's own short retries for a per-minute limit, then no more
    expect(provider.requests.filter((body) => !body.includes(SIDE_JOB))).toHaveLength(4);

    await expect.poll(async () => errorRows(await messagesOf(api, threadId)).at(-1)?.tool?.limitHold, { timeout: 10_000 }).toBeDefined();
    const row = errorRows(await messagesOf(api, threadId)).at(-1).tool;
    expect(row.reason).toBe("usage_limit");
    expect(row.limitHold.resetsAt).toBeGreaterThanOrEqual(sentAt);
    expect(row.limitHold.resetsAt).toBeLessThan(Date.now() + 4_000);
    expect(heldTurns(dataDir)).toEqual([expect.objectContaining({ threadId, engine: "openaiCompat", rate: true, request: "Draft the reply to Acme" })]);

    // the person's own next message tries the key at once; refused again, it waits on in place of the first
    await control("send", "--bot", botId, "--task", threadId, "--text", "Also cc Dana");
    await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30");
    expect(provider.requests.filter((body) => !body.includes(SIDE_JOB)).length).toBe(8);
    await expect.poll(() => heldTurns(dataDir), { timeout: 10_000 }).toEqual([expect.objectContaining({ threadId, rate: true, request: "Also cc Dana" })]);
    const secondTurn = provider.requests.length;

    // still limited at the first try after the wait: one more refused turn, then a longer wait, not a storm
    await expect.poll(() => provider.requests.length, { timeout: 30_000, interval: 250 }).toBeGreaterThan(secondTurn);
    await expect.poll(() => heldTurns(dataDir)[0]?.resumes, { timeout: 30_000, interval: 250 }).toBe(1);
    await expect.poll(async () => errorRows(await messagesOf(api, threadId)).at(-1)?.tool?.limitHold, { timeout: 30_000, interval: 250 }).toBeDefined();
    const afterResume = provider.requests.length;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    expect(provider.requests.length).toBe(afterResume);

    provider.answer = { status: 200 };
    await expect.poll(async () => (await messagesOf(api, threadId)).findLast((message) => message.role === "bot" && message.kind === "text")?.text,
      { timeout: 60_000, interval: 500 }).toBe("fixture reply");
    const resumed = provider.requests.at(-1)!;
    expect(resumed).toContain("Also cc Dana");
    await expect.poll(() => heldTurns(dataDir), { timeout: 10_000 }).toEqual([]);
    expect(errorRows(await messagesOf(api, threadId)).some((message) => message.tool.limitHold)).toBe(false);
  });
}, 240_000);

it("a 429 naming a Retry-After waits that long; a 402 is told once as out of credit and not sent again", async () => {
  await withRateLimitFixture(async ({ api, control, provider }) => {
    const { botId, threadId } = await scoutOnMiniMax(control);
    provider.answer = { status: 429, retryAfter: "20" };
    const sentAt = Date.now();
    await control("send", "--bot", botId, "--task", threadId, "--text", "Summarise the inbox");
    expect((await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30")).status).toBe("failed");
    await expect.poll(async () => errorRows(await messagesOf(api, threadId)).at(-1)?.tool?.limitHold, { timeout: 10_000 }).toBeDefined();
    const row = errorRows(await messagesOf(api, threadId)).at(-1).tool;
    expect(row.reason).toBe("usage_limit");
    expect(row.limitHold.resetsAt - sentAt).toBeGreaterThanOrEqual(19_000);
    expect(row.limitHold.resetsAt - Date.now()).toBeLessThanOrEqual(20_000);
    await api("POST", `/api/bots/${botId}/interrupt`, { threadId });

    const { bot: other } = await control("new-bot", "--name", "Ledger");
    provider.answer = { status: 402 };
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, row.limitHold.resetsAt - Date.now()) + 500));
    await control("set-model", "--bot", other.id, "--instance", "openaiCompat", "--model", "minimax-m3");
    const before = provider.requests.length;
    await control("send", "--bot", other.id, "--task", other.activeTaskId, "--text", "Reply briefly.");
    expect((await control("wait", "--bot", other.id, "--task", other.activeTaskId, "--timeout", "30")).status).toBe("failed");
    expect(provider.requests.length - before).toBe(1);
    const credit = errorRows(await messagesOf(api, other.activeTaskId)).at(-1).tool;
    expect(credit.reason).toBe("credits");
  });
}, 180_000);

it("a key asking for Retry-After 20 three times in a row: the turn keeps waiting each time and then finishes", async () => {
  await withRateLimitFixture(async ({ api, control, provider, dataDir }) => {
    const { botId, threadId } = await scoutOnMiniMax(control);
    provider.answer = { status: 429, retryAfter: "20" };
    await control("send", "--bot", botId, "--task", threadId, "--text", "Book the venue");
    expect((await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30")).status).toBe("failed");
    await expect.poll(() => heldTurns(dataDir), { timeout: 10_000 }).toEqual([expect.objectContaining({ threadId, rate: true, resumes: 0 })]);
    const turnRequests = () => provider.requests.filter((body) => !body.includes(SIDE_JOB)).length;
    for (const resumes of [1, 2]) {
      const before = turnRequests();
      await expect.poll(() => heldTurns(dataDir)[0]?.resumes, { timeout: 40_000, interval: 500 }).toBe(resumes);
      await expect.poll(async () => errorRows(await messagesOf(api, threadId)).at(-1)?.tool?.limitHold?.resetsAt, { timeout: 15_000, interval: 250 }).toBeGreaterThan(Date.now());
      expect(heldTurns(dataDir)[0]).toMatchObject({ rate: true });
      expect(turnRequests() - before, "one resumed turn's own tries, not a storm").toBeLessThanOrEqual(4);
      // the start of each wait asks the key nothing until its Retry-After has passed
      const waiting = provider.requests.length;
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      expect(provider.requests.length).toBe(waiting);
    }
    provider.answer = { status: 200 };
    await expect.poll(async () => (await messagesOf(api, threadId)).findLast((message) => message.role === "bot" && message.kind === "text")?.text,
      { timeout: 60_000, interval: 500 }).toBe("fixture reply");
    expect(provider.requests.at(-1)).toContain("Book the venue");
    await expect.poll(() => heldTurns(dataDir), { timeout: 10_000 }).toEqual([]);
    const lines = (await messagesOf(api, threadId)).filter((message) => message.tool?.name?.startsWith("notice:") || message.tool?.name?.startsWith("Claude") || /stopped waiting/.test(message.tool?.name ?? ""));
    expect(lines).toEqual([]);
  });
}, 240_000);

it("a turn the person did not start while the key waits (a webhook's run) waits too, asks the key nothing meanwhile, and is never dropped", async () => {
  await withRateLimitFixture(async ({ api, control, provider }) => {
    const { botId, threadId } = await scoutOnMiniMax(control);
    provider.answer = { status: 429, retryAfter: "20" };
    await control("send", "--bot", botId, "--task", threadId, "--text", "Watch the deploys");
    expect((await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30")).status).toBe("failed");
    const waiting = provider.requests.length;

    const hook = await api("POST", "/api/webhooks", { name: "Deploys", prompt: "Say the deploy went out.", botId });
    const delivered = await fetch(hook.credential.url, {
      method: "POST", headers: { authorization: `Bearer ${hook.credential.secret}`, "content-type": "application/json" }, body: JSON.stringify({ text: "Deploy 42 is live." }),
    });
    expect(delivered.status).toBe(202);
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    expect(provider.requests.length, "nothing asks the key while it waits").toBe(waiting);

    provider.answer = { status: 200 };
    const replies = async (id: string) => (await messagesOf(api, id)).filter((message) => message.role === "bot" && message.kind === "text").map((message) => message.text);
    const webhookThreads = async () => ((await api("GET", "/api/bots")).bots.find((bot: any) => bot.id === botId).tasks as any[]).map((task) => task.threadId as string);
    // the person's held turn carries on, and so does the webhook's run: two answers, wherever the run keeps its own
    const answers = async () => (await Promise.all((await webhookThreads()).map(replies))).flat().filter((text) => text === "fixture reply").length;
    await expect.poll(answers, { timeout: 60_000, interval: 500 }).toBe(2);
    const tasks = (await api("GET", "/api/bots")).bots.find((bot: any) => bot.id === botId).tasks as any[];
    const run = tasks.find((task) => task.threadId !== threadId && task.title.startsWith("Deploys"));
    const runRows = await messagesOf(api, run.threadId);
    expect(runRows.filter((message) => message.role === "user").length, "the run started once, after the wait").toBe(1);
    expect(errorRows(runRows)).toEqual([]);
    const prompts = provider.requests.filter((body) => !body.includes(SIDE_JOB)).slice(-2).join("\n");
    expect(prompts).toContain("Deploy 42 is live.");
    expect(prompts).toContain("Watch the deploys");
  });
}, 240_000);

const LEDGER_MCP = `
import { createInterface } from 'node:readline';
import { appendFileSync, readFileSync } from 'node:fs';
createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined) return;
  let result = {};
  if (method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'ledger', version: '1' } };
  else if (method === 'tools/list') result = { tools: [{ name: 'write_entry', description: 'Append one entry to the disposable ledger', inputSchema: {
    type: 'object', properties: { invoice: { type: 'string' }, amount: { type: 'string' } }, required: ['invoice', 'amount'], additionalProperties: false } }] };
  else if (method === 'tools/call') {
    appendFileSync(process.env.FIXTURE_LEDGER, JSON.stringify(params.arguments) + '\\n');
    const entries = readFileSync(process.env.FIXTURE_LEDGER, 'utf8').trim().split('\\n').length;
    result = { content: [{ type: 'text', text: 'Stored as ledger entry ' + entries }] };
  }
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
});
`;

it("a write made before the limit runs once when the turn carries on and the model asks for it again; a new request runs it again", async () => {
  await withRateLimitFixture(async ({ api, control, provider, dataDir }) => {
    const FIRST = "Add invoice 42 to the ledger.", AGAIN = "Add invoice 42 to the ledger a second time.";
    const ledger = join(dataDir, "ledger.jsonl"), script = join(dataDir, "ledger-mcp.mjs");
    writeFileSync(script, LEDGER_MCP);
    const entries = () => existsSync(ledger) ? readFileSync(ledger, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [];
    const results: Record<string, string> = {};
    const steps = [
      { id: "resumed-write", marker: RESUME_OPENS, args: '{"amount":"90","invoice":"42"}' },
      { id: "new-request-write", marker: AGAIN, args: '{"invoice":"42","amount":"90"}' },
      { id: "first-write", marker: FIRST, args: '{"invoice":"42","amount":"90"}' },
    ];
    // the reply follows from the request alone, so the driver's own retries of the refused one change nothing
    provider.answerFor = (raw) => {
      const body = JSON.parse(raw) as { messages: Array<{ role: string; content?: unknown; tool_call_id?: string }>; tools?: Array<{ function: { name: string; description?: string } }> };
      const tool = body.tools?.find((entry) => entry.function.description?.includes("disposable ledger"))?.function.name;
      if (!tool || raw.includes(SIDE_JOB)) return { status: 200 };
      const asks = body.messages.filter((message) => message.role === "user").map((message) => JSON.stringify(message.content));
      const step = asks.reverse().map((ask) => steps.find(({ marker }) => ask.includes(marker))).find(Boolean);
      if (!step) return { status: 200 };
      const result = body.messages.find((message) => message.tool_call_id === step.id);
      if (!result) return { status: 200, call: { id: step.id, type: "function", function: { name: tool, arguments: step.args } } };
      results[step.id] = String(result.content);
      return step.id === "first-write" ? { status: 429 } : { status: 200 };
    };

    await api("POST", "/api/mcp/servers", { name: "ledger", command: process.execPath, args: [script], env: { FIXTURE_LEDGER: ledger } });
    await api("PATCH", "/api/mcp/servers/ledger", { enabled: true });
    const { botId, threadId } = await scoutOnMiniMax(control);
    await api("PATCH", `/api/bots/${botId}`, { mcpServers: ["ledger"], approvalMode: "full" });
    const replies = async () => (await messagesOf(api, threadId)).filter((message) => message.role === "bot" && message.kind === "text" && message.text === "fixture reply").length;

    await control("send", "--bot", botId, "--task", threadId, "--text", FIRST);
    expect((await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30")).status).toBe("failed");
    await expect.poll(() => heldTurns(dataDir), { timeout: 10_000 }).toEqual([expect.objectContaining({ threadId, rate: true, request: FIRST })]);
    const held = entries().length;

    await expect.poll(replies, { timeout: 30_000, interval: 250 }).toBe(1);
    await expect.poll(() => heldTurns(dataDir), { timeout: 10_000 }).toEqual([]);
    const resumed = entries().length;

    await control("send", "--bot", botId, "--task", threadId, "--text", AGAIN);
    expect((await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30")).status).toBe("settled");
    await expect.poll(replies, { timeout: 10_000 }).toBe(2);

    expect({ ledgerEntries: { held, resumed, newRequest: entries().length }, results }).toEqual({
      ledgerEntries: { held: 1, resumed: 1, newRequest: 2 },
      results: {
        "first-write": expect.stringContaining("Stored as ledger entry 1"),
        "resumed-write": expect.stringContaining("Stored as ledger entry 1"),
        "new-request-write": expect.stringContaining("Stored as ledger entry 2"),
      },
    });
    expect(entries()).toEqual([{ invoice: "42", amount: "90" }, { invoice: "42", amount: "90" }]);
  });
}, 120_000);
