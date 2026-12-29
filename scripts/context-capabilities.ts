// Does a bot still reach every group of tools now that most are found on demand? The real engine CLIs run against a
// scripted model that asks for one tool per group: straight away when the request lists it, else through whatever search
// that engine has. Each case is checked by what the tool left behind or gave back. It proves the tools are reachable and
// work, not that a model would think of them. No model is called and nothing is spent.
//   node --experimental-strip-types scripts/context-capabilities.ts [--engines api,pi,claude] [--cases memory,routine,...] [--keep]
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { declaredTools, engines, startRecorder, which, type Captured, type Reply } from "./context-size.ts";
import { client } from "./memory-eval/client.ts";
import { launchSandbox } from "./memory-eval/sandbox.ts";

const { values: opts } = parseArgs({ options: { engines: { type: "string", default: "api,pi,claude" }, cases: { type: "string" }, keep: { type: "boolean", default: false } } });

interface Plan { marker: string; tool: string; args: Record<string, unknown>; searched: boolean; called: boolean; route: string }
let plan: Plan | undefined;
const nameOf = (tool: Record<string, any>): string => tool.name ?? tool.function?.name ?? "";

/** The text of the newest tool result in a request. */
function lastResult(body: Record<string, any>): string {
  const last = [...(body.messages ?? [])].reverse().find((message: any) => message.role === "tool" || (Array.isArray(message.content) && message.content.some((part: any) => part.type === "tool_result")));
  return last ? JSON.stringify(last.content) : "";
}

/** A prompt can quote what the person said to another bot, so a turn is told apart by who it says it is. */
const forScout = (body: Record<string, any>) => JSON.stringify(body).includes("You are Scout");

function model({ body }: Captured): Reply {
  const tools = declaredTools(body).map(nameOf);
  if (!tools.length) return "Chat";
  if (!plan || forScout(body)) return "Call it Marigold.";
  if (plan.called) return `Here is what came back: ${lastResult(body).slice(0, 1_500)}`;
  // the shortest, so trigger is never delete_trigger
  const ends = (name: string) => tools.filter((tool) => tool === name || tool.endsWith(`_${name}`)).sort((a, b) => a.length - b.length)[0];
  const listed = ends(plan.tool);
  if (listed) { plan.called = true; plan.route += plan.searched ? "found, then called by name" : "listed up front"; return { tool: listed, args: plan.args }; }
  const use = ends("use_tool");
  if (plan.searched && use) { plan.called = true; plan.route += "found, then run with use_tool"; return { tool: use, args: { name: plan.tool, arguments: plan.args } }; }
  if (plan.searched) return `${plan.tool} was not found: ${lastResult(body).slice(0, 300)}`;
  plan.searched = true;
  const search = ends("find_tool") ?? ends("tool_search") ?? tools.find((tool) => tool === "ToolSearch");
  return search ? { tool: search, args: { query: search === "ToolSearch" ? `+${plan.tool}` : plan.tool } } : `${plan.tool} is not listed and there is no search`;
}

// Short on macOS too: the browser's socket goes under this home, and a socket path has room for about 100 characters.
const root = mkdtempSync(join(process.platform === "win32" ? tmpdir() : "/tmp", "dusk-cap-"));
const home = join(root, "home");
mkdirSync(home, { recursive: true });
const recorder = await startRecorder(model);
const specs = engines(recorder.url, root).filter((spec) => opts.engines!.split(",").includes(spec.id) && (!("cli" in spec) || spec.cli));
for (const spec of specs) spec.setup?.(home);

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
interface Turn { reply: string; bot: string; scout: { id: string; threadId: string } }

const CASES: Record<string, { tool: string; args: Record<string, unknown>; check(turn: Turn): boolean | Promise<boolean> }> = {
  memory: { tool: "memory_update", args: { action: "append", text: "The person's sister is called Mirabel." }, check: async ({ bot }) => /Mirabel/.test(JSON.stringify(await api.botMemory(bot))) },
  routine: { tool: "trigger", args: { action: "create", when: "schedule", name: "Top 3 priorities", instructions: "Send the person their top 3 priorities.", schedule: { type: "weekly", time: "08:00", weekdays: ["monday", "tuesday"] } },
    check: async ({ bot }) => (await api.call("GET", "/api/routines")).routines.some((routine: { botId?: string; name?: string }) => routine.botId === bot && routine.name === "Top 3 priorities") },
  wait: { tool: "wait_until", args: { label: "the oven", kind: "time", minutes: 40, follow_up: "Ask whether the oven is off." }, check: ({ reply }) => /wait id/.test(reply) },
  files: { tool: "create_document", args: { title: "Lantern care", kind: "markdown", content: "Keep it dry.\n\nDust it." }, check: ({ reply }) => /Lantern care|document/i.test(reply) && !/not found|error/i.test(reply) },
  data: { tool: "data_sql", args: { sql: "SELECT median(x) AS m FROM (VALUES (3),(9),(14),(20),(31),(55)) t(x)" }, check: ({ reply }) => /\b17(\.0)?\b/.test(reply) },
  chats: { tool: "session_search", args: { query: "sourdough starter" }, check: ({ reply }) => /sourdough/i.test(reply) && !/not found:/.test(reply) },
  widget: { tool: "show_widget", args: { kind: "poll" }, check: ({ reply }) => !/was not found|not listed|Unknown tool/.test(reply) },
  servers: { tool: "mcp_server", args: { action: "list" }, check: ({ reply }) => /orders/.test(reply) },
  connector: { tool: "order_status", args: { order: "4471" }, check: ({ reply }) => existsSync(ordersLog) && readFileSync(ordersLog, "utf8").includes("4471") && /Tuesday/.test(reply) },
  browser: { tool: "agent_browser_open", args: { url: "data:text/html,<title>Stock</title><h1>Shelf code QUARTZ-58</h1>" }, check: ({ reply }) => /heading .{0,4}Shelf code QUARTZ-58/.test(reply) },
  handoff: { tool: "coordinate_bots", args: { bot_ids: ["Scout"], message: "Pick a name for a small boat and tell me the name." },
    check: async ({ scout }) => {
      for (let tries = 0; tries < 60; tries += 1) {
        if (recorder.captured.some((call) => forScout(call.body) && JSON.stringify(call.body.messages ?? "").includes("Pick a name for a small boat"))) return Boolean(scout);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      return false;
    } },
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
    const bot = await make(`Sage ${spec.id}`);
    for (const [name, test] of Object.entries(CASES)) {
      if (opts.cases && !opts.cases.split(",").includes(name)) continue;
      if (name === "browser" && !browserDir.length) { console.log(`${spec.id} browser: skipped, no agent-browser here`); continue; }
      rmSync(ordersLog, { force: true });
      plan = { marker: `case-${spec.id}-${name}`, tool: test.tool, args: test.args, searched: false, called: false, route: "" };
      const threadId = name === "chats" ? bot.threadId : await api.newThread(bot.id);
      const said = await api.say(bot.id, threadId, `Please do the ${name} step with my sourdough starter notes (${plan.marker}).`);
      const ok = await test.check({ reply: said.reply, bot: bot.id, scout });
      if (!ok) failed += 1;
      console.log(`${spec.id} ${name} (${test.tool}): ${ok ? "ok" : "FAILED"}, ${plan.route || "never called"}${ok ? "" : ` | ${said.state}: ${said.reply.slice(0, 500)}`}`);
    }
    await api.call("PATCH", `/api/bots/${scout.id}`, { name: `Scout ${spec.id}` });
  }
} finally {
  await box.close(opts.keep);
  recorder.close();
  if (!opts.keep) rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exitCode = failed ? 1 : 0;
