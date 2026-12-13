// The repo's real artifacts service (apps/artifacts/server/main.ts) on a free loopback port for the artifacts e2e: an
// in-memory store (no MONGODB_URI), dev sign-in on, and a throwaway Ed25519 key pair whose public half it trusts, so
// this script mints the bot token the account service would. Nothing is read from ~/.config/duskbot.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { closeSync, mkdtempSync, openSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { botKeys } from "../../apps/artifacts/server/test-harness.ts";

export interface LocalArtifacts {
  /** where Node reaches it (artifacts.localhost resolves to ::1 for Node, and the service listens on 127.0.0.1) */
  url: string;
  /** the shell origin a browser opens, and the one card links carry */
  publicUrl: string;
  logPath: string;
  /** a desktop bot token for this account, as the account service mints it */
  token(accountId: string): string;
  /** POST /auth/dev-sign-in: makes the account, as a first web sign-in would */
  signIn(accountId: string): Promise<void>;
  /** the bot read route: what is stored now */
  read(token: string, id: string): Promise<{ status: number; body: { artifact?: { id: string; title: string; kind: string; format: string; head: number; url: string }; version?: number; content?: string; message?: string } }>;
  list(token: string): Promise<Array<{ id: string; title: string; kind: string; head: number }>>;
  close(keep?: boolean): Promise<void>;
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

/** `vite build` of apps/artifacts/web into its dist folder, which main.ts serves */
export function buildWeb(repo: string): void {
  const built = spawnSync(join(repo, "node_modules", ".bin", "vite"), ["build", "--config", join(repo, "apps", "artifacts", "web", "vite.config.ts")], { cwd: repo, encoding: "utf8" });
  if (built.status !== 0) throw new Error(`building the artifacts web app failed:\n${(built.stderr || built.stdout).slice(-2_000)}`);
}

export async function startLocalArtifacts(repo: string): Promise<LocalArtifacts> {
  const port = await freePort();
  const keys = botKeys("art-e2e");
  const root = mkdtempSync(join(tmpdir(), "dusk-artifacts-e2e-service-"));
  const logPath = join(root, "service.log");
  const log = openSync(logPath, "a", 0o600);
  const child: ChildProcess = spawn(process.execPath, [join(repo, "apps", "artifacts", "server", "main.ts")], {
    cwd: repo,
    stdio: ["ignore", log, log],
    env: { PATH: process.env.PATH, HOME: root, TMPDIR: root, DUSK_ARTIFACTS_PORT: String(port), DUSK_ARTIFACTS_DATA: join(root, "data"),
      DUSK_ARTIFACTS_DEV_SIGN_IN: "1", DUSK_ARTIFACTS_VERIFY_KEYS: keys.env, DUSK_ENVIRONMENT: "development" },
  });
  closeSync(log);
  const url = `http://127.0.0.1:${port}`, publicUrl = `http://artifacts.localhost:${port}`;
  const stop = async () => {
    if (child.exitCode !== null) return;
    child.kill("SIGTERM");
    await new Promise((done) => { child.once("exit", done); setTimeout(done, 6_000); });
  };
  const deadline = Date.now() + 30_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`the artifacts service exited (${child.exitCode}); see ${logPath}`);
    const health = await fetch(`${url}/v1/health`, { signal: AbortSignal.timeout(1_000) }).then((r) => r.ok ? r.json() : null).catch(() => null) as { ok?: boolean; store?: string } | null;
    if (health?.ok) {
      if (health.store !== "memory") { await stop(); throw new Error(`expected the in-memory store, got ${health.store}`); }
      break;
    }
    if (Date.now() > deadline) { await stop(); throw new Error(`the artifacts service did not start; see ${logPath}`); }
    await new Promise((r) => setTimeout(r, 200));
  }
  const bot = (token: string) => ({ authorization: `Bearer ${token}`, accept: "application/json" });
  return {
    url, publicUrl, logPath,
    token: (accountId) => keys.token(accountId),
    async signIn(accountId) {
      const res = await fetch(`${url}/auth/dev-sign-in`, { method: "POST", headers: { "content-type": "application/json", host: new URL(publicUrl).host },
        body: JSON.stringify({ id: accountId, email: `${accountId}@qa.dusk.test`, name: "E2E person" }) });
      if (!res.ok) throw new Error(`dev sign-in answered ${res.status}`);
    },
    async read(token, id) {
      const res = await fetch(`${url}/v1/bot/artifacts/${id}`, { headers: bot(token) });
      return { status: res.status, body: await res.json().catch(() => ({})) };
    },
    async list(token) {
      const res = await fetch(`${url}/v1/bot/artifacts`, { headers: bot(token) });
      if (!res.ok) throw new Error(`listing artifacts answered ${res.status}`);
      return ((await res.json()) as { artifacts: Array<{ id: string; title: string; kind: string; head: number }> }).artifacts;
    },
    async close(keep = false) {
      await stop();
      if (!keep) rmSync(root, { recursive: true, force: true });
    },
  };
}
