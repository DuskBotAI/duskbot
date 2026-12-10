// An API key that answers 429 again and again (a MiniMax-style custom key behind an OpenAI-compatible URL), end to end
// against a real server: the person's turn waits with the calm card instead of failing, their next message waits too
// without a request reaching the provider, the turn carries on by itself once the limit passes, a Retry-After is
// honoured, and a 402 is told once as out of credit without being sent again. The limit clock hook makes a rate limit's
// first wait 3 s, so each wait is watched without a minute's delay.
import { spawn, type ChildProcess } from "node:child_process";
import { closeSync, existsSync, openSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

import { launchVerificationServer, runControlDusk, verificationServerEnvironment } from "../scripts/control-dusk.ts";
import { waitForExit } from "./testing/cleanup.ts";

type Answer = { status: 429; retryAfter?: string } | { status: 402 } | { status: 200 };

interface Provider { server: Server; port: number; requests: string[]; answer: Answer }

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
      const { answer } = provider;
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
      res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: "fixture reply" }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`);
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
      env: { ...verificationServerEnvironment({}, dataDir, Number(new URL(url).port)), DUSK_TEST_LIMIT_CLOCK: "1", FAKE_CHAT_RETRY_SCALE: "0.01",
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
    const firstTurn = provider.requests.length;
    expect(provider.requests.filter((body) => !body.includes(SIDE_JOB))).toHaveLength(4);

    await expect.poll(async () => errorRows(await messagesOf(api, threadId)).at(-1)?.tool?.limitHold, { timeout: 10_000 }).toBeDefined();
    const row = errorRows(await messagesOf(api, threadId)).at(-1).tool;
    expect(row.reason).toBe("usage_limit");
    expect(row.limitHold.resetsAt).toBeGreaterThanOrEqual(sentAt);
    expect(row.limitHold.resetsAt).toBeLessThan(Date.now() + 4_000);
    expect(heldTurns(dataDir)).toEqual([expect.objectContaining({ threadId, engine: "openaiCompat", rate: true, request: "Draft the reply to Acme" })]);

    // a second message while the key waits: it waits too, and reaches no provider
    await control("send", "--bot", botId, "--task", threadId, "--text", "Also cc Dana");
    await control("wait", "--bot", botId, "--task", threadId, "--timeout", "30");
    expect(provider.requests.length).toBe(firstTurn);
    expect(heldTurns(dataDir)).toEqual([expect.objectContaining({ threadId, rate: true, request: "Also cc Dana" })]);

    // still limited at the first try after the wait: one more refused turn, then a longer wait, not a storm
    await expect.poll(() => provider.requests.length, { timeout: 30_000, interval: 250 }).toBeGreaterThan(firstTurn);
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
