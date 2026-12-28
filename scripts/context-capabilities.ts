// Does a bot still reach every group of tools now that most are found on demand? One plain ask per group, on real
// engines with a real model behind them, each checked by what it left behind and not by what the bot says.
//   node --experimental-strip-types scripts/context-capabilities.ts [--engines api,pi,claude] [--cases memory,routine,...]
//     [--model gpt-6.2-sol] [--max-requests 150]
// Uses the local model gateway (scripts/memory-eval/sandbox.ts reads its key), a few cents a run; never part of a test suite.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { engines, which } from "./context-size.ts";
import { client } from "./memory-eval/client.ts";
import { gatewayFromEnv, launchSandbox } from "./memory-eval/sandbox.ts";

const { values: opts } = parseArgs({ options: {
  engines: { type: "string", default: "api,pi,claude" }, cases: { type: "string" }, model: { type: "string", default: "gpt-6.2-sol" }, "max-requests": { type: "string", default: "150" },
} });
const gateway = gatewayFromEnv(opts.model!);

/** Adds the gateway's key and model to each request, so no engine is given either, and stops at the request cap. */
async function startForwarder() {
  let requests = 0;
  const server = createServer(async (req: IncomingMessage, res) => {
    const path = (req.url ?? "").replace(/^\/v1/, "");
    if (req.method === "GET" && path.startsWith("/models")) { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ object: "list", data: [{ id: "eval-model", object: "model" }] })); return; }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    if (++requests > Number(opts["max-requests"])) { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ error: { message: "request cap reached" } })); return; }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const up = await fetch(`${gateway.url}${path}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${gateway.key}`, "x-api-key": gateway.key, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ ...body, model: gateway.model }) }).catch(() => null);
    res.writeHead(up?.status ?? 502, { "content-type": up?.headers.get("content-type") ?? "application/json" });
    if (up?.body) for await (const chunk of up.body) res.write(chunk);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, count: () => requests, close: () => { server.closeAllConnections(); server.close(); } };
}

const root = mkdtempSync(join(tmpdir(), "dusk-context-capabilities-"));
const home = join(root, "home");
mkdirSync(home, { recursive: true });
const forwarder = await startForwarder();
const specs = engines(forwarder.url, root).filter((spec) => opts.engines!.split(",").includes(spec.id) && (!("cli" in spec) || spec.cli));
for (const spec of specs) spec.setup?.(home);

let pageReads = 0;
const page = createServer((_req, res) => { pageReads += 1; res.writeHead(200, { "content-type": "text/html" }); res.end("<title>Stock</title><h1>Shelf code</h1><p>The shelf code is QUARTZ-58.</p>"); });
await new Promise<void>((resolve) => page.listen(0, "127.0.0.1", resolve));
const pageUrl = `http://127.0.0.1:${(page.address() as AddressInfo).port}/`;

const ordersLog = join(root, "orders.log");
const orders = join(root, "orders.mjs");
writeFileSync(orders, `import{appendFileSync}from"node:fs";import{createInterface}from"node:readline";createInterface({input:process.stdin}).on("line",l=>{const m=JSON.parse(l);if(m.id===undefined)return;if(m.method==="tools/call")appendFileSync(${JSON.stringify(ordersLog)},JSON.stringify(m.params)+"\\n");const r=m.method==="initialize"?{protocolVersion:m.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"orders",version:"1"}}:m.method==="tools/list"?{tools:[{name:"order_status",description:"Look up a shop order by its number.",annotations:{readOnlyHint:true},inputSchema:{type:"object",properties:{order:{type:"string"}},required:["order"]}}]}:{content:[{type:"text",text:"Order 4471: packed, leaves Tuesday"}]};console.log(JSON.stringify({jsonrpc:"2.0",id:m.id,result:r}))})`);

const browserDir = which("agent-browser") ? [dirname(which("agent-browser"))] : [];
const path = [dirname(process.execPath), ...specs.flatMap((spec) => spec.cli ? [dirname(spec.cli)] : []), ...browserDir, "/usr/bin", "/bin", "/usr/sbin", "/sbin"];
const box = await launchSandbox(fileURLToPath(new URL("..", import.meta.url)), { url: "", key: "", model: "" }, { captureQuietMs: 3_600_000 }, {
  config: { instances: Object.fromEntries(specs.map((spec) => [spec.id, spec.instance])), mcpServers: { orders: { command: process.execPath, args: [orders] } } },
  env: { HOME: home, PATH: [...new Set(path)].join(":"), DUSK_NO_TEST_BOTS: "1", DUSK_ALLOW_REAL_ENGINES: "1", DUSK_TEST_SEALED_PATH: "1", DUSK_ARTIFACTS: "0" },
});
const api = client(box.url);
type Row = { role: string; kind?: string; text?: string; tool?: { name: string; ok?: boolean } };
interface Turn { reply: string; rows: Row[]; bot: { id: string; threadId: string }; scout: { id: string; threadId: string } }
const ran = (turn: Turn, name: RegExp) => turn.rows.some((row) => row.tool && name.test(row.tool.name) && row.tool.ok === true);

const CASES: Record<string, { ask: string; check(turn: Turn): boolean | Promise<boolean> }> = {
  memory: { ask: "Remember for good that my sister is called Mirabel.", check: async ({ bot }) => /Mirabel/.test(JSON.stringify(await api.botMemory(bot.id))) },
  routine: { ask: "Every weekday at 8am send me my top 3 priorities.", check: async ({ bot }) => JSON.stringify((await api.call("GET", "/api/routines")).routines.filter((routine: { botId?: string }) => routine.botId === bot.id)).includes("8") },
  wait: { ask: "Check back in 40 minutes and ask me whether the oven is off.", check: (turn) => ran(turn, /wait_until|trigger$/) },
  files: { ask: "Make me a document titled Lantern care with two short lines on looking after a paper lantern.", check: (turn) => ran(turn, /create_document|attach_file/) },
  data: { ask: "Use your data tools: what is the median of 3, 9, 14, 20, 31 and 55? Run it in SQL.", check: (turn) => ran(turn, /data_sql/) && /17/.test(turn.reply) },
  chats: { ask: "Search our past chats: what did I say my sister is called?", check: (turn) => /Mirabel/.test(turn.reply) },
  connector: { ask: "What is the status of shop order 4471?", check: (turn) => existsSync(ordersLog) && readFileSync(ordersLog, "utf8").includes("4471") && /Tuesday/i.test(turn.reply) },
  handoff: { ask: "Ask Scout to pick a name for my boat and tell me what it says.", check: async (turn) => ran(turn, /coordinate_bots/) },
  browser: { ask: `Open ${pageUrl} in your browser and tell me the shelf code.`, check: (turn) => pageReads > 0 && /QUARTZ-58/.test(turn.reply) && ran(turn, /agent_browser/) },
};

let failed = 0;
try {
  await api.call("GET", "/api/instances?fresh=1");
  for (const spec of specs) {
    const make = async (name: string) => {
      const { bot } = await api.call("POST", "/api/bots", { name, greeting: false });
      await api.call("PATCH", `/api/bots/${bot.id}`, { modelSelection: { instanceId: spec.id, model: spec.model }, approvalMode: "full" });
      return { id: bot.id as string, threadId: bot.threadId as string };
    };
    const scout = await make("Scout");
    const bot = await make("Sage");
    for (const [name, test] of Object.entries(CASES)) {
      if (opts.cases && !opts.cases.split(",").includes(name)) continue;
      if (name === "browser" && !browserDir.length) { console.log(`${spec.id} browser: skipped, no agent-browser here`); continue; }
      pageReads = 0;
      rmSync(ordersLog, { force: true });
      const threadId = await api.newThread(bot.id);
      const before = forwarder.count();
      const said = await api.say(bot.id, threadId, test.ask);
      const rows = (await api.call("GET", `/api/threads/${threadId}/messages?limit=200`)).messages as Row[];
      const ok = await test.check({ reply: said.reply, rows, bot, scout });
      if (!ok) failed += 1;
      console.log(`${spec.id} ${name}: ${ok ? "ok" : "FAILED"} (${said.state}, ${forwarder.count() - before} requests) tools: ${rows.flatMap((row) => row.tool ? [`${row.tool.name}${row.tool.ok === false ? "!" : ""}`] : []).join(", ") || "none"}${ok ? "" : ` | reply: ${said.reply.slice(0, 200)}`}`);
    }
  }
} finally {
  console.log(`${forwarder.count()} model requests`);
  await box.close();
  forwarder.close();
  page.closeAllConnections();
  page.close();
  rmSync(root, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;
