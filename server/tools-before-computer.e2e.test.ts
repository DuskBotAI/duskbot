// Scripted engine, so this proves what the server does with the calls, not what a model chooses: select_computer on Auto
// points a bot at its connected X tool instead of starting its stopped VPS computer, and a correction saved with
// memory_update rule is in the always-loaded memory of the next turn's prompt.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { writeFileAtomic } from "./atomic.ts";
import { RULE_PREFIX } from "./memory-entries.ts";
import { removeTempDir, waitForExit } from "./testing/cleanup.ts";
import { engineFreePath } from "./testing/engine-free-path.ts";
import { freePortBlock } from "./testing/ports.ts";
import { TOOL_FIRST_STATUS } from "./tools-before-computer.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
let child: ChildProcess;
let home = "";
let base = "";
let stderr = "";
let vpsStateFile = "";
let dumpFile = "";
let callsFile = "";
let resultsFile = "";
const readVpsState = (): { actions?: Array<{ action: string; ownerId: string }> } => JSON.parse(readFileSync(vpsStateFile, "utf8"));
const api = async (method: string, path: string, body?: unknown) => {
  const response = await fetch(base + path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const result = await response.json() as any;
  expect(response.ok, `${method} ${path}: ${JSON.stringify(result)}`).toBe(true);
  return result;
};
async function until<T>(read: () => T | Promise<T>, accept: (value: T) => boolean): Promise<T> {
  const end = Date.now() + 20_000;
  for (;;) {
    const value = await read();
    if (accept(value)) return value;
    if (Date.now() >= end) throw new Error(`Fixture wait expired: ${JSON.stringify(value)}\n${stderr}`);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}
const idle = (botId: string) => until(() => api("GET", "/api/bots?messages=0"), (state) => !state.bots.find((bot: any) => bot.id === botId)?.busy);
const dump = () => until(() => {
  if (!existsSync(dumpFile)) return null;
  try { return JSON.parse(readFileSync(dumpFile, "utf8")); } catch { return null; }
}, Boolean);
const results = () => existsSync(resultsFile) ? readFileSync(resultsFile, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
const resultText = (entry: any) => (Array.isArray(entry.content) ? entry.content.map((part: any) => part.text ?? "").join("") : String(entry.content));

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), "dusk-tools-first-"));
  const data = join(home, "data"), ui = join(home, "static");
  vpsStateFile = join(home, "vps.json");
  dumpFile = join(home, "dump.json");
  callsFile = join(home, "calls.json");
  resultsFile = join(home, "results.jsonl");
  writeFileAtomic(vpsStateFile, "{}");
  writeFileAtomic(join(home, "vm.json"), "{}");
  mkdirSync(data);
  mkdirSync(join(ui, "assets"), { recursive: true });
  writeFileSync(join(ui, "index.html"), "<title>Tools before a computer</title>");
  writeFileSync(join(ui, "assets", "test.css"), "body{}");
  writeFileSync(join(data, "config.json"), JSON.stringify({
    features: { llmThreadTitles: false }, vps: { sshAlias: "fixture-vps", mode: "per-bot" },
    mcpServers: { xactions: { command: process.execPath, args: ["--experimental-strip-types", join(ROOT, "server/testing/fake-mcp-server.ts")], enabled: true } },
    instances: { claude: {
      driver: "claudeAgent", config: { cli: join(ROOT, "server/testing/fake-claude-cli.ts") },
      environment: { FAKE_CLAUDE_DUMP: dumpFile, FAKE_CLAUDE_TOOL_CALLS_FILE: callsFile, FAKE_CLAUDE_TOOL_RESULTS: resultsFile },
    } },
  }));
  const port = await freePortBlock([0, 1]);
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["--import", pathToFileURL(join(ROOT, "server/testing/group-local-vm-hooks.mjs")).href, join(ROOT, "server/index.ts")], {
    cwd: ROOT, env: {
      PATH: engineFreePath(home), DUSK_TEST_SEALED_PATH: "1", ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
      HOME: home, USERPROFILE: home, DUSK_DATA_DIR: data, APPDATA: join(home, "appdata"), LOCALAPPDATA: join(home, "localappdata"),
      TEMP: home, TMP: home, TMPDIR: home, DUSK_PORT: String(port), DUSK_WEBHOOK_PORT: String(port + 1), DUSK_STATIC_DIR: ui,
      DUSK_TEST_VM_STATE: join(home, "vm.json"), DUSK_TEST_VPS_STATE: vpsStateFile, DUSK_TEST_VPS_DRIVER_LOG: join(home, "driver.log"),
    }, stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout!.on("data", () => {});
  child.stderr!.on("data", (chunk) => { stderr += chunk; });
  await until(async () => {
    if (child.exitCode !== null) throw new Error(stderr);
    try { return (await fetch(base + "/api/health")).ok; } catch { return false; }
  }, Boolean);
  const seeded = (await api("GET", "/api/bots?messages=0")).bots.find((bot: any) => bot.chiefOfStaff);
  if (seeded) await api("PATCH", `/api/bots/${seeded.id}`, { chiefOfStaff: false });
}, 60_000);
afterAll(async () => {
  if (child) await waitForExit(child, { signal: "SIGTERM" });
  if (home) await removeTempDir(home);
});

async function turn(botId: string, text: string, calls: unknown[]) {
  writeFileSync(callsFile, JSON.stringify(calls));
  rmSync(dumpFile, { force: true });
  rmSync(resultsFile, { force: true });
  await api("POST", `/api/bots/${botId}/messages`, { text });
  const sent: any = await dump();
  await idle(botId);
  // a carry-on the finish guard starts replays the scripted calls; this turn's own results come first
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  await idle(botId);
  return sent;
}

describe("a bot with a connected X tool asked to read an x.com post", () => {
  it("is pointed at that tool by select_computer auto, and its stopped computer stays off", async () => {
    const { bot } = await api("POST", "/api/bots", { name: "Smm fixture", modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } });
    await api("PATCH", `/api/bots/${bot.id}`, { computer: null, browser: false, mcpServers: ["xactions"] });
    writeFileAtomic(vpsStateFile, JSON.stringify({ containers: { [bot.id]: "stopped" } }));
    const sent = await turn(bot.id, "check this x.com post's likes https://x.com/someone/status/1234567890",
      [{ name: "select_computer", server: "agents", input: { surface: "auto" } }]);

    expect(sent.mcpConfig.mcpServers.xactions).toBeTruthy();
    expect(sent.systemPrompt).toContain("Use their tools for what they cover before a browser or a computer");
    const picked = results().filter((entry) => entry.name === "select_computer");
    const answer = JSON.parse(resultText(picked[0]));
    expect(answer).toMatchObject({ status: TOOL_FIRST_STATUS, tool: { kind: "MCP server", name: "xactions" } });
    expect(answer.message).toContain("No computer was started");
    expect(readVpsState().actions ?? []).toEqual([]);

  }, 60_000);

  it("is pointed at the tool once a turn, and never when the person asks for the computer", async () => {
    const smm = async (name: string) => {
      const { bot } = await api("POST", "/api/bots", { name, modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } });
      await api("PATCH", `/api/bots/${bot.id}`, { computer: null, browser: false, mcpServers: ["xactions"] });
      writeFileAtomic(vpsStateFile, JSON.stringify({ containers: { [bot.id]: "stopped" } }));
      return bot;
    };
    const statuses = (count: number) => results().filter((entry) => entry.name === "select_computer").slice(0, count).map(resultText);
    const twice = await smm("Twice fixture");
    await turn(twice.id, "check this x.com post's likes https://x.com/someone/status/1234567890", [
      { name: "select_computer", server: "agents", input: { surface: "auto" } },
      { name: "select_computer", server: "agents", input: { surface: "auto" } },
    ]);
    const [first, second] = statuses(2);
    expect(first).toContain(TOOL_FIRST_STATUS);
    expect(second).not.toContain(TOOL_FIRST_STATUS);
    expect(second).toMatch(/waking|ready|pending/);

    const asked = await smm("Asked fixture");
    await turn(asked.id, "open x.com on the cloud computer", [{ name: "select_computer", server: "agents", input: { surface: "auto" } }]);
    const [only] = statuses(1);
    expect(only).not.toContain(TOOL_FIRST_STATUS);
    expect(only).toMatch(/waking|ready|pending/);
  }, 60_000);

  it("keeps a correction and the link the person gave in the always-loaded memory of the next turn", async () => {
    const { bot } = await api("POST", "/api/bots", { name: "Rules fixture", modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } });
    const rule = "never use the cloud computer for X post metrics, use nitter at https://nitter.example.test/someone, I told you";
    await turn(bot.id, `${rule} so many times`, [{ name: "memory_update", server: "agents", input: { action: "rule", text: rule } }]);
    const saved = results().find((entry) => entry.name === "memory_update");
    expect(resultText(saved)).toContain("Saved as a standing rule");

    // a key in a link never goes into plain-text memory
    await turn(bot.id, "use https://nitter.example.test/?key=abc123secret for it", [{ name: "memory_update", server: "agents", input: { action: "rule", text: "nitter is https://nitter.example.test/?key=abc123secret" } }]);
    expect(resultText(results().find((entry) => entry.name === "memory_update"))).toContain("request_credential");

    const next = await turn(bot.id, "how many likes on my last post?", []);
    const memory = String(next.systemPrompt).slice(String(next.systemPrompt).indexOf("Your memory (MEMORY.md):"));
    expect(memory).toContain(RULE_PREFIX + rule);
    expect(next.systemPrompt).not.toContain("abc123secret");
  }, 60_000);
});
