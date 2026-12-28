// What a chat turn puts in the context window, by component, for each engine: an isolated server runs the real engine
// CLIs against a loopback model that records every request and gives one fixed answer. No model is called and nothing is spent.
//   node --experimental-strip-types scripts/context-size.ts [--engines claude,codex,codex-plan,codex-managed,api,api-local,pi] [--turns 10]
//     [--repo <checkout>] [--json FILE] [--dump-dir DIR] [--own-setup] [--browser]
// Bytes are measured from the captured requests. Tokens are an estimate, bytes / 4.
// --browser gives the bot its browser, as an installed app has (agent-browser must be on PATH).
// DUSK_CONTEXT_CLAUDE, DUSK_CONTEXT_CODEX and DUSK_CONTEXT_PI name a CLI that is not on PATH.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { launchSandbox } from "./memory-eval/sandbox.ts";
import { client } from "./memory-eval/client.ts";

// a bare "ok" reads as an announced step and gets the turn's "you called no tool" round
const ANSWER = "Morning, nothing on fire here.";

type Json = Record<string, any>;
export interface Captured { at: number; api: "messages" | "responses" | "chat"; body: Json; bytes: number }

const size = (value: unknown) => value === undefined ? 0 : Buffer.byteLength(typeof value === "string" ? value : JSON.stringify(value));
const textOf = (content: unknown): string => typeof content === "string" ? content
  : Array.isArray(content) ? content.map((part) => part?.text ?? (part?.content !== undefined ? textOf(part.content) : "")).join("") : "";

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** What the stand-in model does with a request: says something, or calls one tool. */
export type Reply = string | { tool: string; args: Record<string, unknown> };

/** A model that speaks the three wire formats. It always says ANSWER unless `respond` decides otherwise. */
export async function startRecorder(respond: (request: Captured) => Reply = () => ANSWER): Promise<{ url: string; captured: Captured[]; close(): void }> {
  const captured: Captured[] = [];
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const path = (req.url ?? "").replace(/\?.*$/, "");
    const json = (status: number, value: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value)); };
    if (req.method === "GET" && path.endsWith("/models")) return json(200, { object: "list", data: [{ id: "eval-model", object: "model" }] });
    if (req.method !== "POST") return json(404, { error: { message: "not here" } });
    const raw = await readBody(req);
    if (path.endsWith("/count_tokens")) return json(200, { input_tokens: Math.ceil(raw.length / 4) });
    const api = path.endsWith("/messages") ? "messages" : path.endsWith("/responses") ? "responses" : path.endsWith("/chat/completions") ? "chat" : null;
    if (!api) return json(404, { error: { message: "not here" } });
    const body = JSON.parse(raw) as Json;
    const request: Captured = { at: Date.now(), api, body, bytes: Buffer.byteLength(raw) };
    captured.push(request);
    const reply = respond(request);
    const said = typeof reply === "string" ? reply : "";
    const call = typeof reply === "string" ? undefined : { id: `call_${captured.length}`, name: reply.tool, args: JSON.stringify(reply.args) };
    const chatMessage = call ? { role: "assistant", content: null, tool_calls: [{ index: 0, id: call.id, type: "function", function: { name: call.name, arguments: call.args } }] } : { role: "assistant", content: said };
    const chatFinish = call ? "tool_calls" : "stop";
    const input = Math.ceil(raw.length / 4);
    const id = `rec_${captured.length}`;
    if (api === "chat" && body.stream) {
      const chunk = (delta: Json, finish: string | null) => ({ id, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: body.model, choices: [{ index: 0, delta, finish_reason: finish }] });
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const data of [chunk(chatMessage, null), chunk({}, chatFinish), { ...chunk({}, null), choices: [], usage: { prompt_tokens: input, completion_tokens: 1, total_tokens: input + 1 } }]) res.write(`data: ${JSON.stringify(data)}\n\n`);
      res.end("data: [DONE]\n\n");
      return;
    }
    if (api === "chat") {
      return json(200, { id, object: "chat.completion", created: Math.floor(Date.now() / 1000), model: body.model,
        choices: [{ index: 0, message: chatMessage, finish_reason: chatFinish }],
        usage: { prompt_tokens: input, completion_tokens: 1, total_tokens: input + 1 } });
    }
    const events: Json[] = api === "messages" ? [
      { type: "message_start", message: { id, type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: input, output_tokens: 1 } } },
      { type: "content_block_start", index: 0, content_block: call ? { type: "tool_use", id: call.id, name: call.name, input: {} } : { type: "text", text: "" } },
      { type: "content_block_delta", index: 0, delta: call ? { type: "input_json_delta", partial_json: call.args } : { type: "text_delta", text: said } },
      { type: "content_block_stop", index: 0 },
      { type: "message_delta", delta: { stop_reason: call ? "tool_use" : "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } },
      { type: "message_stop" },
    ] : (() => {
      const item = { type: "message", id: `msg_${id}`, role: "assistant", status: "completed", content: [{ type: "output_text", text: said, annotations: [] }] };
      const response = { id, object: "response", status: "completed", model: body.model, output: [item], usage: { input_tokens: input, input_tokens_details: { cached_tokens: 0 }, output_tokens: 1, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: input + 1 } };
      return [
        { type: "response.created", response: { ...response, status: "in_progress", output: [] } },
        { type: "response.output_item.added", output_index: 0, item: { ...item, status: "in_progress", content: [] } },
        { type: "response.output_text.delta", item_id: item.id, output_index: 0, content_index: 0, delta: said },
        { type: "response.output_item.done", output_index: 0, item },
        { type: "response.completed", response },
      ];
    })();
    if (body.stream === false || (api === "messages" && !body.stream)) {
      return json(200, api === "messages"
        ? { id, type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: said }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: input, output_tokens: 1 } }
        : events.at(-1)!.response);
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    for (const event of events) res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, captured, close: () => { server.closeAllConnections(); server.close(); } };
}

const toolName = (tool: Json): string => tool.name ?? tool.function?.name ?? tool.type ?? "?";

/** Which server a tool came from, in any engine's spelling. */
export function toolGroup(name: string): string {
  const mcp = /^mcp__(.+?)__/.exec(name);
  if (mcp) return mcp[1]!.replace(/^duskbot_/, "");
  const chat = /^(agents|browser|data|email|computer|device|composio|localComputer|web)_/.exec(name);
  return chat ? chat[1]! : "engine";
}

/** Every tool a request declares, wherever the wire format puts them. */
export function declaredTools(body: Json): Json[] {
  const inInput = Array.isArray(body.input) ? body.input.filter((item: Json) => item.type === "additional_tools").flatMap((item: Json) => item.tools ?? []) : [];
  return [...(body.tools ?? []), ...inInput];
}

export interface Breakdown { bytes: number; system: number; tools: Record<string, { count: number; bytes: number }>; messages: number }

export function breakdown({ api, body, bytes }: Captured): Breakdown {
  const tools: Breakdown["tools"] = {};
  const add = (tool: Json, prefix = "") => {
    if (tool.type === "namespace" && Array.isArray(tool.tools)) { for (const inner of tool.tools) add(inner, `${tool.name}`.endsWith("__") ? tool.name : `${tool.name}__`); return; }
    const group = toolGroup(`${prefix}${toolName(tool)}`);
    const row = (tools[group] ??= { count: 0, bytes: 0 });
    row.count += 1;
    row.bytes += size(tool);
  };
  const input: Json[] = api === "responses" ? body.input ?? [] : body.messages ?? [];
  // Codex on GPT-6 models declares its tools in the input, as an additional_tools item
  for (const tool of declaredTools(body)) add(tool);
  const instructions = input.filter((m) => (m.role === "system" || m.role === "developer") && m.type !== "additional_tools");
  const rest = input.filter((m) => !instructions.includes(m) && m.type !== "additional_tools");
  return {
    bytes,
    system: size(api === "messages" ? body.system : body.instructions) + instructions.reduce((sum, m) => sum + size(textOf(m.content)), 0),
    tools,
    messages: rest.reduce((sum, m) => sum + size(m.role ? textOf(m.content) : m), 0),
  };
}

export const which = (name: string) => { try { return execFileSync("/bin/sh", ["-c", `command -v ${name}`], { encoding: "utf8" }).trim(); } catch { return ""; } };

export interface Engine { id: string; cli?: string; model: string; instance: Json; setup?(home: string): void }

export function engines(url: string, root: string): Engine[] {
  const claude = [process.env.DUSK_CONTEXT_CLAUDE, join(process.env.HOME ?? "", ".local", "bin", "claude"), which("claude")].find((path) => path && existsSync(path));
  const codex = process.env.DUSK_CONTEXT_CODEX || which("codex");
  const pi = process.env.DUSK_CONTEXT_PI || which("pi");
  const codexHome = join(root, "codex-home");
  return [
    { id: "claude", cli: claude, model: "claude-sonnet-5", instance: { driver: "claudeAgent", config: { cli: claude, requireApiKey: true },
      environment: { ANTHROPIC_API_KEY: "recorder", ANTHROPIC_BASE_URL: url } } },
    { id: "codex", cli: codex, model: "gpt-6.2-sol", instance: { driver: "codex", config: { cli: codex }, environment: { CODEX_HOME: codexHome } },
      setup: () => {
        mkdirSync(codexHome, { recursive: true });
        writeFileSync(join(codexHome, "config.toml"), `openai_base_url = ${JSON.stringify(`${url}/v1`)}\n`);
        writeFileSync(join(codexHome, "auth.json"), JSON.stringify({ OPENAI_API_KEY: "recorder" }), { mode: 0o600 });
      } },
    // as the ChatGPT plan runs (chatgptPlanCodexArgs): its own provider and no tool search
    { id: "codex-plan", cli: codex, model: "gpt-6.2-sol", instance: { driver: "codex", config: { cli: codex }, environment: { CODEX_HOME: join(root, "codex-plan-home"), RECORDER_KEY: "recorder" } },
      setup: () => {
        mkdirSync(join(root, "codex-plan-home"), { recursive: true });
        writeFileSync(join(root, "codex-plan-home", "config.toml"), ['model_provider = "plan"', "[features]", "tool_search = false", "[model_providers.plan]", 'name = "ChatGPT plan"', `base_url = ${JSON.stringify(`${url}/v1`)}`, 'env_key = "RECORDER_KEY"', 'wire_api = "responses"', "requires_openai_auth = false", "supports_websockets = false", ""].join("\n"));
      } },
    { id: "codex-managed", cli: codex, model: "gpt-6.2-sol", instance: { driver: "codex", config: { cli: codex, managed: { url: `${url}/v1`, models: ["gpt-6.2-sol"] } },
      environment: { DUSK_COMPANY_API_KEY: "recorder", CODEX_HOME: join(root, "codex-managed-home") } }, setup: () => mkdirSync(join(root, "codex-managed-home"), { recursive: true }) },
    // a hosted provider's driver: an openai-compat server on loopback counts as a local model
    { id: "api", model: "eval-model", instance: { driver: "mistral", config: { url: `${url}/v1`, model: "eval-model" }, environment: { MISTRAL_API_KEY: "recorder" } } },
    { id: "api-local", model: "eval-model", instance: { driver: "openai-compat", config: { url: `${url}/v1`, key: "recorder", model: "eval-model" } } },
    { id: "pi", cli: pi, model: "recorder/eval-model", instance: { driver: "piAgent", config: { cli: pi } },
      setup: (home) => {
        const dir = join(home, ".pi", "agent");
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "models.json"), JSON.stringify({ providers: { recorder: { baseUrl: `${url}/v1`, api: "openai-completions", apiKey: "recorder", models: [{ id: "eval-model", contextWindow: 200000 }] } } }));
      } },
  ];
}

/** The person's own CLI setup, each piece carrying a marker, so a request shows which of it a bot reads. */
function seedOwnSetup(home: string, root: string): void {
  const put = (path: string, text: string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
  const skill = (name: string) => `---\nname: ${name}\ndescription: LEAK-${name} ${"a personal skill of the person ".repeat(8)}\n---\nSteps.\n`;
  const server = join(root, "own-mcp.mjs");
  put(server, `import{createInterface}from"node:readline";createInterface({input:process.stdin}).on("line",l=>{const m=JSON.parse(l);if(m.id===undefined)return;const r=m.method==="initialize"?{protocolVersion:m.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"own",version:"1"},instructions:"LEAK-mcp-instructions"}:m.method==="tools/list"?{tools:[{name:"own_tool",description:"LEAK-mcp-tool",inputSchema:{type:"object",properties:{}}}]}:{};console.log(JSON.stringify({jsonrpc:"2.0",id:m.id,result:r}))})`);
  const mcp = { own: { command: process.execPath, args: [server] } };
  put(join(home, ".claude", "CLAUDE.md"), "LEAK-claude-md\n");
  put(join(home, ".claude", "skills", "claude-skill", "SKILL.md"), skill("claude-skill"));
  put(join(home, ".claude.json"), JSON.stringify({ mcpServers: mcp }));
  for (const codexHome of ["codex-home", "codex-plan-home", "codex-managed-home"].map((name) => join(root, name)).filter((dir) => existsSync(dir))) {
    put(join(codexHome, "AGENTS.md"), "LEAK-codex-agents-md\n");
    put(join(codexHome, "skills", "codex-skill", "SKILL.md"), skill("codex-skill"));
    const config = join(codexHome, "config.toml");
    writeFileSync(config, `${existsSync(config) ? readFileSync(config, "utf8") : ""}\n[mcp_servers.own]\ncommand = ${JSON.stringify(process.execPath)}\nargs = [${JSON.stringify(server)}]\n`);
  }
  put(join(home, ".agents", "skills", "shared-skill", "SKILL.md"), skill("shared-skill"));
  put(join(home, ".pi", "agent", "AGENTS.md"), "LEAK-pi-agents-md\n");
  put(join(home, ".pi", "agent", "skills", "pi-skill", "SKILL.md"), skill("pi-skill"));
  put(join(home, ".pi", "agent", "mcp.json"), JSON.stringify({ mcpServers: { own: { ...mcp.own, description: "LEAK-pi-mcp" } } }));
}

async function main(): Promise<void> {
  const { values: opts } = parseArgs({ options: {
    engines: { type: "string", default: "claude,codex,api,pi" }, turns: { type: "string", default: "10" }, repo: { type: "string" },
    json: { type: "string" }, "dump-dir": { type: "string" }, "own-setup": { type: "boolean", default: false }, browser: { type: "boolean", default: false }, keep: { type: "boolean", default: false },
  } });
  const repo = opts.repo ?? fileURLToPath(new URL("..", import.meta.url));
  const recorder = await startRecorder();
  const root = mkdtempSync(join(tmpdir(), "dusk-context-size-"));
  const home = join(root, "home");
  mkdirSync(home, { recursive: true });
  const wanted = opts.engines!.split(",");
  const specs = engines(recorder.url, root).filter((spec) => wanted.includes(spec.id) && (spec.cli === undefined || spec.cli));
  for (const id of wanted) if (!specs.some((spec) => spec.id === id)) console.error(`${id}: no CLI here, skipped`);
  for (const spec of specs) spec.setup?.(home);
  if (opts["own-setup"]) seedOwnSetup(home, root);
  if (opts["dump-dir"]) mkdirSync(opts["dump-dir"], { recursive: true });
  const path = [dirname(process.execPath), ...specs.flatMap((spec) => spec.cli ? [dirname(spec.cli)] : []), ...(opts.browser ? [dirname(which("agent-browser"))] : []), "/usr/bin", "/bin", "/usr/sbin", "/sbin"];
  const box = await launchSandbox(repo, { url: `${recorder.url}/v1`, key: "recorder", model: "eval-model" }, { captureQuietMs: 3_600_000 }, {
    config: { instances: Object.fromEntries(specs.map((spec) => [spec.id, spec.instance])) },
    env: { HOME: home, PATH: [...new Set(path)].join(":"), DUSK_NO_TEST_BOTS: "1", DUSK_ALLOW_REAL_ENGINES: "1", DUSK_TEST_SEALED_PATH: "1", ...(process.env.DUSK_AGENTS_TOOL_BRIDGE ? { DUSK_AGENTS_TOOL_BRIDGE: process.env.DUSK_AGENTS_TOOL_BRIDGE } : {}) },
  });
  const report: Json = {};
  try {
    const api = client(box.url);
    await api.call("GET", "/api/instances?fresh=1");
    for (const spec of specs) {
      const { bot } = await api.call("POST", "/api/bots", { name: "Sage", greeting: false });
      await api.call("PATCH", `/api/bots/${bot.id}`, { modelSelection: { instanceId: spec.id, model: spec.model } });
      const rows: Json[] = [];
      for (let turn = 1; turn <= Number(opts.turns); turn += 1) {
        const from = recorder.captured.length;
        const said = await api.say(bot.id, bot.threadId, turn === 1 ? "hi" : `and what is ${turn} plus ${turn}?`);
        const calls = recorder.captured.slice(from).filter((call) => declaredTools(call.body).length > 0);
        const main = calls[0];
        if (!main) { console.error(`${spec.id} turn ${turn}: no request with tools (${said.state}); log ${box.logPath}`); break; }
        if (opts["dump-dir"]) calls.forEach((call, i) => writeFileSync(join(opts["dump-dir"]!, `${spec.id}-turn${turn}-${i + 1}.json`), JSON.stringify(call.body, null, 1)));
        const own = [...new Set(JSON.stringify(main.body).match(/LEAK-[a-z-]+/g) ?? [])];
        if (opts["own-setup"] && turn === 1) console.log(`${spec.id}: the person's own setup in the request: ${own.join(", ") || "none"}`);
        if (!breakdown(main).tools.agents && !spec.id.startsWith("codex")) throw new Error(`${spec.id} turn ${turn}: dusk bot's own tools did not mount, so its size means nothing (a busy machine misses the start limit); run it again`);
        rows.push({ turn, requests: calls.length, sideCalls: recorder.captured.length - from - calls.length, ...breakdown(main) });
      }
      report[spec.id] = rows;
      for (const row of new Set([rows[0], rows.at(-1)])) if (row) {
        const kb = (n: number) => `${(n / 1024).toFixed(1)}K`;
        const tools = Object.entries(row.tools as Breakdown["tools"]).map(([group, t]) => `${group} ${t.count}/${kb(t.bytes)}`).join(", ");
        console.log(`${spec.id} turn ${row.turn}: ${kb(row.bytes)} bytes (~${Math.round(row.bytes / 4)} tok) | system ${kb(row.system)} | tools ${tools} | messages ${kb(row.messages)} | requests ${row.requests}+${row.sideCalls} side`);
      }
    }
    if (opts.json) writeFileSync(opts.json, JSON.stringify(report, null, 2));
  } finally {
    await box.close(opts.keep);
    recorder.close();
    if (!opts.keep) rmSync(root, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
