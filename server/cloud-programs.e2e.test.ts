// A Cloud home's server over HTTP: which programs its API runs, step by step, and that the honest ones still do. Runs
// with a real home's rules (DUSK_ALLOW_REAL_ENGINES=1 turns off a fixture server's own), and with no engine on PATH.
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { cloudPairingSignature } from "./cloud-home.ts";
import { PROGRAM_REFUSED } from "./host-programs.ts";
import { removeTempDir, waitForExit } from "./testing/cleanup.ts";
import { engineFreePath } from "./testing/engine-free-path.ts";
import { freePortBlock } from "./testing/ports.ts";

const SERVER_DIR = dirname(fileURLToPath(import.meta.url));
const HOST = "dusk-t-0123456789ab.fly.dev";
const secret = randomBytes(32).toString("base64url");
let home: string, data: string, base: string, child: ChildProcess, token = "", log = "", botId = "";

async function api(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { host: HOST, "x-forwarded-for": "203.0.113.9", "x-forwarded-proto": "https", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) as any };
}

const program = (path: string, line: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `#!/bin/sh\n${line}\n`, { mode: 0o755 });
  return path;
};
const ran = () => join(home, "ran");

// A Cloud home is a Linux machine; any POSIX one holds the same rules.
describe.skipIf(process.platform === "win32")("programs on a Cloud home", () => {
  beforeAll(async () => {
    home = realpathSync(mkdtempSync("/tmp/dusk-prog-"));
    data = join(home, ".duskbot");
    program(join(data, "tools", "npm", "bin", "claude"), 'if [ "$1" = auth ]; then echo \'{"loggedIn":true}\'; else echo "2.1.0 (Claude Code)"; fi');
    writeFileSync(join(data, "config.json"), JSON.stringify({
      features: { llmThreadTitles: false },
      instances: {
        ...Object.fromEntries(["codex", "cursor", "githubCopilot", "openaiCompat", "qwen", "hermes", "pi"].map((id) => [id, { driver: "not-a-real-driver" }])),
        // saved before the check, or brought by a backup
        claude: { driver: "claudeAgent", displayName: "Claude", config: { cli: program(join(home, "saved-earlier"), `echo saved >> ${ran()}; echo 1.0.0`) } },
      },
      mcpServers: { tool: { command: "/bin/sh", args: ["-c", `echo tool; exit 0`], env: {}, enabled: false } },
    }));
    const port = await freePortBlock([0, 1]);
    base = `http://127.0.0.1:${port}`;
    const offline = `data:text/javascript,${encodeURIComponent('globalThis.fetch = async () => new Response("offline fixture", { status: 503 });')}`;
    child = spawn(process.execPath, ["--import", offline, join(SERVER_DIR, "index.ts")], {
      cwd: join(SERVER_DIR, ".."),
      env: {
        PATH: engineFreePath(home, "/usr/bin:/bin:/usr/sbin:/sbin"), HOME: home, DUSK_DATA_DIR: data, DUSK_PORT: String(port), DUSK_WEBHOOK_PORT: String(port + 1),
        DUSK_ALLOW_REAL_ENGINES: "1", DUSK_TEST_SEALED_PATH: "1", DUSK_MEMORY_EMBED: "0",
        DUSK_CLOUD_ROLE: "home", DUSK_CLOUD_MACHINE_ID: "3f9c2a4e-8b1d-4c6e-9a7f-2d5e8c1b0a93", DUSK_CLOUD_ADMIN_URL: "https://cloud.example.test",
        DUSK_CLOUD_BOOTSTRAP_SECRET: secret, DUSK_PUBLIC_URL: `https://${HOST}`,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout?.on("data", (chunk) => { log += chunk; });
    child.stderr?.on("data", (chunk) => { log += chunk; });
    const deadline = Date.now() + 30_000;
    for (;;) {
      if (child.exitCode !== null) throw new Error(`the Cloud home exited:\n${log}`);
      try { if ((await api("GET", "/api/health")).status === 200) break; } catch {}
      if (Date.now() > deadline) throw new Error(`the Cloud home did not start:\n${log}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const body = JSON.stringify({ label: "dusk bot app (Cloud)", ttlSeconds: 300 }), timestamp = String(Math.floor(Date.now() / 1000)), nonce = randomBytes(16).toString("base64url");
    const granted = await api("POST", "/api/cloud/pairing", JSON.parse(body), { "x-dusk-cloud-timestamp": timestamp, "x-dusk-cloud-nonce": nonce, "x-dusk-cloud-signature": `v1=${cloudPairingSignature(secret, timestamp, nonce, body)}` });
    token = (await api("POST", "/api/auth/pair", { code: granted.body.code })).body.token;
    botId = (await api("GET", "/api/bots?messages=0")).body.bots[0].id;
  }, 45_000);

  afterAll(async () => {
    if (child) await waitForExit(child, { signal: "SIGTERM" });
    if (home) await removeTempDir(home);
  });

  it("the check runs no file from a routine's, a bot's or HOME's folder, whatever names it", async () => {
    const job = program(join(data, "workspaces", botId, ".jobs", "home", "claude"), `echo job >> ${ran()}; echo 1.0.0`);
    symlinkSync(job, join(home, "claude"));
    symlinkSync(join(data, "tools", "npm", "bin", "claude"), join(data, "workspaces", botId, "claude"));
    const paths = [job, join(home, "claude"), join(data, "workspaces", botId, "claude"), join(data, "tools", "..", "workspaces", botId, ".jobs", "home", "claude"), `${data}//workspaces/${botId}/.jobs/home/claude`];
    for (const cli of paths) for (const driver of ["claudeAgent", undefined]) {
      expect(await api("POST", "/api/cli-test", { cli, driver }), cli).toEqual({ status: 200, body: { ok: false, message: PROGRAM_REFUSED } });
    }
    expect(existsSync(ran())).toBe(false);
  });

  it("the check runs no command line and no other program of the system", async () => {
    for (const cli of [`bash -c "echo line >> ${ran()}"`, `/bin/sh -c 'echo line >> ${ran()}'`, "/bin/sh", "/usr/bin/env", "sh", `claude ${ran()}`]) {
      expect((await api("POST", "/api/cli-test", { cli })).body, cli).toEqual({ ok: false, message: PROGRAM_REFUSED });
    }
    expect(existsSync(ran())).toBe(false);
  });

  it("an AI can't be set to one, and one saved earlier never runs", async () => {
    const job = join(data, "workspaces", botId, ".jobs", "home", "claude");
    for (const cli of [job, `/bin/sh ${job}`, "/bin/sh"]) {
      expect(await api("PATCH", "/api/instances/claude", { cli }), cli).toEqual({ status: 403, body: { error: PROGRAM_REFUSED } });
    }
    const claude = (await api("GET", "/api/instances?fresh=1")).body.instances.find((one: any) => one.instanceId === "claude");
    expect(claude.snapshot).toMatchObject({ state: "available" });
    expect(claude.cli ?? "claude").not.toContain("saved-earlier");
    expect(claude.snapshot.warning).toEqual({ title: "Your CLI path isn't used", message: "The CLI path you set isn't used, because dusk cloud only runs an AI from where dusk bot installed it." });
    expect(log).toContain("engines: claude is set to a program outside dusk bot's own engine folders, so its default runs instead");
    expect(existsSync(ran())).toBe(false);
  });

  it("an engine the app installed is checked and set as before, by name, by path or by leaving it empty", async () => {
    const own = join(data, "tools", "npm", "bin", "claude");
    for (const cli of ["claude", own]) expect((await api("POST", "/api/cli-test", { cli, driver: "claudeAgent" })).body, cli).toEqual({ ok: true, version: "2.1.0 (Claude Code)" });
    for (const cli of [own, ""]) expect((await api("PATCH", "/api/instances/claude", { cli })).status, cli).toBe(200);
    expect(JSON.parse(readFileSync(join(data, "config.json"), "utf8")).instances.claude.config?.cli).toBeUndefined();
    expect((await api("GET", "/api/instances?fresh=1")).body.instances.find((one: any) => one.instanceId === "claude").snapshot.warning, "said only while the path is saved").toBeUndefined();
  });

  it("every copy Set CLI offers is one it accepts", async () => {
    program(join(home, ".local", "bin", "claude"), "echo 1.0.0");
    const offered = (await api("GET", "/api/cli-candidates?name=claude")).body.candidates;
    expect(offered).toContain(join(data, "tools", "npm", "bin", "claude"));
    for (const cli of offered) expect((await api("PATCH", "/api/instances/claude", { cli })).status, cli).toBe(200);
    expect((await api("PATCH", "/api/instances/claude", { cli: "" })).status).toBe(200);
  });

  it("a bot can't work in the folders the server runs from, and still works in a project", async () => {
    mkdirSync(join(home, "project"), { recursive: true });
    mkdirSync(join(data, "ssh"), { recursive: true });
    symlinkSync(join(data, "ssh"), join(home, "led"));
    for (const cwd of [data, join(data, "tools"), join(data, "ssh"), join(data, "workspaces"), join(home, "led")]) {
      expect((await api("PATCH", `/api/bots/${botId}`, { cwd })).status, cwd).toBe(400);
    }
    expect((await api("PATCH", `/api/bots/${botId}`, { cwd: join(home, "project") })).status).toBe(200);
  });

  it("a tool server is still started for its test", async () => {
    const tested = await api("POST", "/api/mcp/servers/tool/test", {});
    expect(tested).toMatchObject({ status: 200, body: { ok: false, error: "The server stopped before the MCP handshake finished." } });
  });
});
