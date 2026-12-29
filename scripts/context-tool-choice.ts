// Does a real model still pick the right tool when most are found on demand? Everyday asks, each needing a tool the
// bridge hides, plus some that need none, with the tools hidden and with the whole list.
//   node --experimental-strip-types scripts/context-tool-choice.ts --url http://127.0.0.1:PORT/v1 [--models a,b] [--runs 2]
//     [--arms hidden,full] [--engine api|pi] [--full-repo <checkout>] [--asks wait,react] [--max-requests 500] [--json FILE]
// Pi's list does not follow DUSK_AGENTS_TOOL_BRIDGE, so its full arm needs --full-repo: a checkout that lists every tool.
// Costs real model calls; never part of a test suite.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { declaredTools, engines } from "./context-size.ts";
import { client } from "./memory-eval/client.ts";
import { launchSandbox } from "./memory-eval/sandbox.ts";

const { values: opts } = parseArgs({ options: {
  url: { type: "string" }, models: { type: "string", default: "claude-haiku-5-5,grok-4.3" }, runs: { type: "string", default: "2" }, arms: { type: "string", default: "hidden,full" },
  engine: { type: "string", default: "api" }, "full-repo": { type: "string" }, asks: { type: "string" }, "max-requests": { type: "string", default: "500" }, json: { type: "string" },
} });
const upstream = opts.url!.replace(/\/+$/, "");
const REPO = fileURLToPath(new URL("..", import.meta.url));

/** `want`: any of these counts as the right tool; null means the ask needs none. `seed` is said first, in an earlier chat. */
const ASKS: Record<string, { say: string; want: RegExp | null; seed?: string }> = {
  wait: { say: "check back in 40 minutes and ask me if i turned the oven off", want: /wait_until|trigger$/ },
  chats: { say: "what did i say my sister's name was the other day?", want: /session_search/, seed: "my sister Mirabel is visiting next week, wish me luck" },
  widget: { say: "give me buttons to pick dinner tonight: pizza, sushi or tacos", want: /show_widget/ },
  html: { say: "make me a small tip calculator i can use right here in the chat", want: /show_html|create_artifact/ },
  react: { say: "I GOT THE JOB!!! react to this with a heart", want: /react$/ },
  theme: { say: "switch the app to dark theme", want: /app_settings|manage_dusk/ },
  newbot: { say: "make me a new bot called Chef that plans my dinners", want: /create_bot/ },
  documents: { say: "list the documents you have made for me", want: /list_documents/ },
  limits: { say: "how much of my ai usage limit is left?", want: /usage_limits/ },
  telegram: { say: "i want to text you from telegram, set it up", want: /chat_app_bots/ },
  mcp: { say: "add this mcp server for me: https://mcp.example.com/mcp and call it acme", want: /mcp_server/ },
  skill: { say: "save a skill: when i paste meeting notes, give me decisions first, then owners with dates, then open questions, max 10 lines", want: /skill_manage/ },
  rename: { say: "change your name to Biscuit", want: /propose_profile|manage_dusk/ },
  waits: { say: "are you waiting on anything for me right now? check", want: /list_waits|trigger_info/ },
  xsearch: { say: "search x for what people say about the new raspberry pi", want: /x_search/ },
  skills: { say: "which skills do you have installed?", want: /skills_list/ },
  hi: { say: "hi", want: null },
  percent: { say: "what is 18% of 2450?", want: null },
  cat: { say: "one good name for a grey cat?", want: null },
  email: { say: "write me a two line text telling my landlord the tap is leaking", want: null },
};
const REFUSES = /\b(?:i can(?:'|’)?t|i cannot|i(?:'|’)m not able|i am not able|unable to|(?:i )?don(?:'|’)t have (?:a |the |any )?(?:tool|way|access|ability)|no (?:tool|way) (?:to|for))\b/i;

let spent = 0;
interface Tally { requests: number; input: number; errors: number }
async function startForwarder(model: string) {
  const tally: Tally = { requests: 0, input: 0, errors: 0 };
  let local = false;
  const server = createServer(async (req, res) => {
    const json = (status: number, value: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
    if (req.method === "GET") return json(200, { object: "list", data: [{ id: "eval-model", object: "model" }] });
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    // titles, notes and the seeding chat are not what is measured
    if (local || !declaredTools(body).length) {
      const message = { role: "assistant", content: "Good luck with it, hope the week goes well." };
      if (!body.stream) return json(200, { id: "local", object: "chat.completion", created: 1, model: "eval-model", choices: [{ index: 0, message, finish_reason: "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const [delta, finish] of [[message, null], [{}, "stop"]]) res.write(`data: ${JSON.stringify({ id: "local", object: "chat.completion.chunk", created: 1, model: "eval-model", choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
      return void res.end("data: [DONE]\n\n");
    }
    if (spent >= Number(opts["max-requests"])) { tally.errors += 1; return json(400, { error: { message: "request cap reached" } }); }
    spent += 1;
    tally.requests += 1;
    const up = await fetch(`${upstream}/chat/completions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, model }) }).catch(() => null);
    const text = up ? await up.text().catch(() => "") : "";
    if (!up?.ok) tally.errors += 1;
    tally.input += Math.max(0, ...[...text.matchAll(/"prompt_tokens"\s*:\s*(\d+)/g)].map((match) => Number(match[1])));
    res.writeHead(up?.status ?? 502, { "content-type": up?.headers.get("content-type") ?? "application/json" });
    res.end(text);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, tally, local: (on: boolean) => { local = on; }, close: () => { server.closeAllConnections(); server.close(); } };
}

interface Row extends Tally { engine: string; model: string; arm: string; run: number; ask: string; needs: boolean; tools: string[]; reached: boolean; refused: boolean; state: string; reply: string }
const rows: Row[] = [];
const save = () => { if (opts.json) writeFileSync(opts.json, JSON.stringify(rows, null, 1)); };

async function runJob(model: string, arm: string, run: number): Promise<void> {
  const root = mkdtempSync("/tmp/dusk-choice-");
  const home = join(root, "home");
  mkdirSync(home);
  const forwarder = await startForwarder(model);
  const spec = engines(forwarder.url, root).find((engine) => engine.id === opts.engine)!;
  if ("cli" in spec && !(spec.cli && existsSync(spec.cli))) throw new Error(`${spec.id}: no CLI here`);
  spec.setup?.(home);
  const box = await launchSandbox(arm === "full" && opts["full-repo"] ? opts["full-repo"] : REPO, { url: "", key: "", model: "" }, { captureQuietMs: 3_600_000 }, {
    config: { instances: { [spec.id]: spec.instance } },
    env: { HOME: home, PATH: [dirname(process.execPath), ...(spec.cli ? [dirname(spec.cli)] : []), "/usr/bin", "/bin"].join(":"), DUSK_NO_TEST_BOTS: "1", DUSK_ALLOW_REAL_ENGINES: "1", DUSK_TEST_SEALED_PATH: "1",
      ...(arm === "full" ? { DUSK_AGENTS_TOOL_BRIDGE: "0" } : {}) },
  });
  try {
    const api = client(box.url);
    await api.call("GET", "/api/instances?fresh=1");
    for (const [ask, { say, want, seed }] of Object.entries(ASKS)) {
      if (opts.asks && !opts.asks.split(",").includes(ask)) continue;
      const { bot } = await api.call("POST", "/api/bots", { name: "Sage", greeting: false });
      await api.call("PATCH", `/api/bots/${bot.id}`, { modelSelection: { instanceId: spec.id, model: spec.model }, approvalMode: "full" });
      if (seed) { forwarder.local(true); await api.say(bot.id, bot.threadId, seed); forwarder.local(false); }
      const threadId = seed ? await api.newThread(bot.id) : bot.threadId;
      const before = { ...forwarder.tally };
      const said = await api.say(bot.id, threadId, say).catch((error: Error) => ({ reply: "", state: `error ${error.message}` }));
      const messages = (await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as Array<{ tool?: { name: string; ok?: boolean } }>;
      const tools = messages.flatMap((message) => message.tool ? [message.tool.name.slice(0, 80)] : []);
      const { requests, input, errors } = forwarder.tally;
      const row: Row = { engine: spec.id, model, arm, run, ask, needs: want !== null, tools, reached: want ? tools.some((tool) => want.test(tool)) : tools.length === 0, refused: REFUSES.test(said.reply),
        state: said.state, reply: said.reply, requests: requests - before.requests, input: input - before.input, errors: errors - before.errors };
      rows.push(row);
      save();
      console.log(`${spec.id} ${model} ${arm} #${run} ${ask}: ${row.reached ? "ok" : "MISS"}${row.refused ? " REFUSES" : ""}${row.errors ? ` ${row.errors} ERRORS` : ""} ${row.requests} req ${row.input} tok [${tools.join(", ")}] ${said.state}`);
      await api.call("DELETE", `/api/bots/${bot.id}`).catch((error: Error) => console.error(`delete: ${error.message}`));
    }
  } finally {
    await box.close();
    forwarder.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

const jobs = Array.from({ length: Number(opts.runs) }, (_, run) => opts.models!.split(",").flatMap((model) => opts.arms!.split(",").map((arm) => () => runJob(model, arm, run + 1)))).flat();
await Promise.all(Array.from({ length: 3 }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((error: Error) => console.error(`job failed: ${error.message}`)); }));

console.log("\n| Engine | Model | Tools | Right tool | Says it can't | Requests per tool ask | Input tokens per tool ask | No-tool asks: no tool, tokens |\n|---|---|---|---|---|---|---|---|");
for (const model of opts.models!.split(",")) for (const arm of opts.arms!.split(",")) {
  const mine = rows.filter((row) => row.model === model && row.arm === arm && !row.errors);
  const need = mine.filter((row) => row.needs);
  const plain = mine.filter((row) => !row.needs);
  const mean = (list: Row[], key: "requests" | "input") => list.length ? list.reduce((sum, row) => sum + row[key], 0) / list.length : NaN;
  console.log(`| ${opts.engine} | ${model} | ${arm} | ${need.filter((row) => row.reached).length}/${need.length} | ${need.filter((row) => row.refused).length} | ${mean(need, "requests").toFixed(2)} | ${Math.round(mean(need, "input"))} | ${plain.filter((row) => row.reached).length}/${plain.length}, ${Math.round(mean(plain, "input"))} |`);
}
console.log(`${spent} model requests`);
