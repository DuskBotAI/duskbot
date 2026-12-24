// The real My Cloud home server with a synthetic Claude: the owner's bot sets a time wait with a follow-up in the owner's
// own chat. When it fires, the follow-up runs in that same chat and its answer lands there; no conversation is made for
// it, and the wait's answer to the bot names no other chat and no delay to pass on.
import { randomBytes } from "node:crypto";
import { type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, beforeAll, expect, it } from "vitest";
import { spawnWithSecrets } from "./cloud-home-start.ts";
import { cloudPairingSignature } from "./cloud-home.ts";
import { removeTempDir, waitForExit } from "./testing/cleanup.ts";
import { hostTimeout } from "./testing/host-timeout.ts";
import { freePortBlock } from "./testing/ports.ts";

const SERVER_DIR = dirname(fileURLToPath(import.meta.url));
const HOST = "dusk-t-5a6b7c8d9e0f.fly.dev";
const MACHINE_ID = "8d2f4b6a-1c3e-4a5b-9c7d-0e1f2a3b4c5d";
const EDGE = { host: HOST, "x-forwarded-for": "203.0.113.9", "x-forwarded-proto": "https", origin: `https://${HOST}` };
const secret = randomBytes(32).toString("base64url");
const SET = "I'll recheck the Lurka promo at the time you set and push it then.";
const FOLLOWED = "Rechecked the Lurka promo: 63 views, 1 like. Pushed it to the panels.";
let home = "", dataDir = "", base = "", log = "", owner = "";
let child: ChildProcess | undefined;

async function api(method: string, path: string, body?: unknown) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...EDGE, ...(owner ? { authorization: `Bearer ${owner}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) as any };
}

async function adminPairing(): Promise<string> {
  const body = JSON.stringify({ label: "dusk bot app (Cloud)", ttlSeconds: 300 });
  const timestamp = String(Math.floor(Date.now() / 1000)), nonce = randomBytes(16).toString("base64url");
  const response = await fetch(`${base}/api/cloud/pairing`, { method: "POST", headers: {
    host: HOST, "x-forwarded-for": "203.0.113.9", "x-forwarded-proto": "https", "content-type": "application/json",
    "x-dusk-cloud-timestamp": timestamp, "x-dusk-cloud-nonce": nonce, "x-dusk-cloud-signature": `v1=${cloudPairingSignature(secret, timestamp, nonce, body)}`,
  }, body });
  const granted = await response.json() as { code: string };
  return (await api("POST", "/api/auth/pair", { code: granted.code })).body.token;
}

const file = (name: string) => join(home, name);
const lines = (name: string) => existsSync(file(name)) ? readFileSync(file(name), "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), "dusk-cloud-wait-"));
  dataDir = join(home, ".duskbot");
  mkdirSync(dataDir, { recursive: true });
  const claude = file("claude-cli.mjs");
  writeFileSync(claude, `#!/usr/bin/env node
if (process.argv[2] === "auth") { console.log(JSON.stringify({ loggedIn: true, email: "person@example.test" })); process.exit(0); }
process.env.FAKE_CLAUDE_VERSION = "2.1.284";
if (process.argv[2] !== "--version") {
  process.env.FAKE_CLAUDE_REPLIES = ${JSON.stringify(JSON.stringify([SET, FOLLOWED]))};
  process.env.FAKE_CLAUDE_REPLY_STATE = ${JSON.stringify(file("replies.state"))};
  process.env.FAKE_CLAUDE_TOOL_CALLS_FILE = ${JSON.stringify(file("tool-calls.json"))};
  process.env.FAKE_CLAUDE_TOOL_RESULTS = ${JSON.stringify(file("results.jsonl"))};
  process.env.FAKE_CLAUDE_PROMPTS = ${JSON.stringify(file("prompts.jsonl"))};
}
await import(${JSON.stringify(pathToFileURL(join(SERVER_DIR, "testing", "fake-claude-cli.ts")).href)});
`, { mode: 0o755 });
  writeFileSync(join(dataDir, "config.json"), JSON.stringify({
    features: { llmThreadTitles: false },
    instances: {
      ...Object.fromEntries(["codex", "cursor", "githubCopilot", "openaiCompat", "qwen", "hermes", "pi"].map((id) => [id, { driver: "not-a-real-driver" }])),
      claude: { driver: "claudeAgent", displayName: "Claude", config: { cli: claude } },
    },
  }));
  const port = await freePortBlock([0, 1]);
  base = `http://127.0.0.1:${port}`;
  const offline = `data:text/javascript,${encodeURIComponent('const real = globalThis.fetch; globalThis.fetch = async (url, init) => String(url).startsWith("http://127.0.0.1:") ? real(url, init) : new Response("offline fixture", { status: 503 });')}`;
  child = spawnWithSecrets(process.execPath, ["--import", offline, join(SERVER_DIR, "index.ts")], {
    PATH: process.env.PATH, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
    HOME: home, USERPROFILE: home, DUSK_DATA_DIR: dataDir, DUSK_PORT: String(port), DUSK_WEBHOOK_PORT: String(port + 1),
    DUSK_CLOUD_ROLE: "home", DUSK_CLOUD_MACHINE_ID: MACHINE_ID, DUSK_CLOUD_ADMIN_URL: "https://cloud.example.test",
    DUSK_PUBLIC_URL: `https://${HOST}`, DUSK_CLOUD_VOICE_URL: "https://cloud.example.test/api/cloud/services/voice/v1",
    DUSK_CLOUD_SECRETS_FD: "3",
  }, { DUSK_CLOUD_BOOTSTRAP_SECRET: secret, DUSK_CLOUD_VOICE_TOKEN: `box_omb_${randomBytes(32).toString("base64url")}` }, undefined, true);
  for (const stream of [child.stdout, child.stderr]) stream?.on("data", (chunk) => { log += chunk; });
  const deadline = Date.now() + 20_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`the Cloud home exited:\n${log}`);
    try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {}
    if (Date.now() > deadline) throw new Error(`the Cloud home did not start:\n${log}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  owner = await adminPairing();
}, hostTimeout(40_000));

afterAll(async () => {
  if (child) await waitForExit(child, { signal: "SIGTERM" });
  if (home) await removeTempDir(home);
});

it("on My Cloud, a wait the bot set comes back in the owner's chat that set it, does the follow-up there and makes no chat", async () => {
  const bot = (await api("POST", "/api/bots", { name: "Smm", modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } })).body.bot as { id: string; threadId: string };
  const at = new Date(Date.now() + 8_000).toISOString();
  writeFileSync(file("tool-calls.json"), JSON.stringify([{ server: "agents", name: "wait_until", input: { label: "Lurka promo recheck", kind: "time", at, follow_up: "Recheck the Lurka promo's views and likes, then push it to the panels." } }]));
  expect((await api("POST", `/api/bots/${bot.id}/messages`, { text: "check on the lurka promo again shortly", threadId: bot.threadId })).status).toBe(202);
  const said = async () => ((await api("GET", `/api/threads/${bot.threadId}/messages?limit=100`)).body.messages as Array<{ role: string; kind: string; text?: string }>)
    .filter((row) => row.role === "bot" && row.kind === "text").map((row) => row.text);
  await expect.poll(said, { timeout: hostTimeout(20_000) }).toContain(SET);
  // the follow-up run must not set another wait
  rmSync(file("tool-calls.json"));

  const wait = lines("results.jsonl").find((call) => call.name === "wait_until");
  expect(wait, log.slice(-3000)).toMatchObject({ ok: true });
  const answer = JSON.stringify(wait.content);
  expect(answer).toContain("Then you come back in this chat, with this conversation, and do what you wrote in follow_up.");
  expect(answer).not.toMatch(/results chat|separate|minutes late|tell the person that too|My Cloud/i);

  await expect.poll(said, { timeout: hostTimeout(45_000) }).toContain(FOLLOWED);
  const prompts = lines("prompts.jsonl").map((prompt) => JSON.stringify(prompt));
  expect(prompts.some((prompt) => prompt.includes("[Wait finished: Lurka promo recheck] Recheck the Lurka promo")), prompts.join("\n").slice(-2000)).toBe(true);
  const tasks = ((await api("GET", "/api/bots")).body.bots as Array<{ id: string; tasks: Array<{ threadId: string; title: string }> }>).find((one) => one.id === bot.id)!.tasks;
  expect(tasks.map((task) => task.threadId), JSON.stringify(tasks)).toEqual([bot.threadId]);
  expect(tasks.map((task) => task.title).join(" ")).not.toMatch(/Lurka|Results/);
}, hostTimeout(120_000));
