import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { removeTempDir, waitForExit } from "./testing/cleanup.ts";
import { startControlPlaneStub, type ControlPlaneStub } from "./testing/control-plane-stub.ts";
import { PasswordStore } from "./passwords.ts";
import { openSse } from "./testing/sse.ts";
import { workerPort } from "./testing/worker-port.ts";

const SERVER_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(SERVER_DIR, "..");
const PORT = workerPort(34000, 5000);
const HOST = "agentada.test";

let home: string;
let child: ChildProcess;
let stub: ControlPlaneStub;
let stderr = "";

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: any;
}

/** A remote browser: a foreign Host and a forwarded address, like a proxy or tunnel hands us. */
function call(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; from?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const req = httpRequest(
      {
        hostname: "127.0.0.1",
        port: PORT,
        path,
        method: init.method ?? (payload ? "POST" : "GET"),
        headers: {
          host: HOST,
          "x-forwarded-for": init.from ?? "203.0.113.7",
          "x-forwarded-proto": "https",
          ...(payload ? { "content-type": "application/json" } : {}),
          ...init.headers,
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          let body: unknown = raw;
          try {
            body = JSON.parse(raw);
          } catch {
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body });
        });
      },
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const cookieOf = (reply: Reply): string => {
  const raw = reply.headers["set-cookie"];
  const first = Array.isArray(raw) ? raw[0] : raw;
  return (first ?? "").split(";")[0];
};

async function signIn(email: string): Promise<string> {
  expect((await call("/api/auth/email/start", { body: { email } })).status).toBe(200);
  const reply = await call("/api/auth/email/verify", { body: { email, code: stub.otp } });
  expect(reply.status).toBe(200);
  return cookieOf(reply);
}

async function openEvents(cookie: string) {
  const stream = await openSse(`http://127.0.0.1:${PORT}/api/events`, {
    "x-forwarded-for": "203.0.113.7", "x-forwarded-proto": "https", cookie,
  });
  await stream.until((frame) => frame.kind === "hello");
  return stream;
}

beforeAll(async () => {
  stub = await startControlPlaneStub();
  home = mkdtempSync(join(tmpdir(), "dusk-email-signin-"));
  const staticDir = join(home, "static");
  mkdirSync(join(home, ".duskbot"), { recursive: true });
  mkdirSync(join(staticDir, "assets"), { recursive: true });
  writeFileSync(join(staticDir, "index.html"), "<!doctype html><title>Served UI</title>");
  writeFileSync(join(home, ".duskbot", "config.json"), JSON.stringify({
    instances: { fixture: { driver: "email-signin-test-shadow" } },
    signIn: { admins: ["her@example.test", "@agentada.test"], members: ["staff@example.test"] },
  }));
  const passwords = new PasswordStore(join(home, ".duskbot"));
  await passwords.set("her@example.test", "a fixture password");
  await passwords.set("staff@example.test", "a fixture password");
  await passwords.set("removed@example.test", "a fixture password");
  child = spawn(process.execPath, [join(SERVER_DIR, "index.ts")], {
    cwd: ROOT,
    env: {
      ...(process.env.PATH ? { PATH: process.env.PATH } : {}),
      ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
      HOME: home,
      USERPROFILE: home,
      DUSK_PORT: String(PORT),
      DUSK_WEBHOOK_PORT: String(PORT + 1),
      DUSK_STATIC_DIR: staticDir,
      DUSK_PUBLIC_URL: `https://${HOST}`,
      DUSK_ENVIRONMENT_LABEL: "agentada",
      DUSK_BROWSER_CONNECTION: join(home, "browser-test-connection.json"),
      DUSK_CONTROL_PLANE_URL: stub.url,
      DUSK_LOOPBACK_TRUST: "service",
      DUSK_SSE_HEARTBEAT_MS: "50",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr?.on("data", (chunk) => (stderr += String(chunk)));
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if (res.ok) return;
    } catch {
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`server did not start:\n${stderr}`);
}, 30_000);

afterAll(async () => {
  await waitForExit(child, { signal: "SIGTERM" });
  await stub.close();
  await removeTempDir(home);
});


const login = (email = "her@example.test", password = "a fixture password", from?: string) => call("/api/auth/password", { body: { email, password, label: "Fixture browser" }, from });

describe("local password sign-in on a real isolated server", () => {
  it("advertises passwords and issues a secure local admin session without contacting the email service", async () => {
    expect((await call("/.well-known/duskbot/environment")).body.capabilities.passwordSignIn).toBe(true);
    const right = await login("HER@EXAMPLE.TEST");
    expect(right.status).toBe(200);
    expect(right.body.session).toMatchObject({ email: "her@example.test", scopes: ["admin", "client"] });
    expect(String(right.headers["set-cookie"])).toMatch(/HttpOnly/);
    expect(String(right.headers["set-cookie"])).toMatch(/Secure/);
    expect(String(right.headers["set-cookie"])).toMatch(/SameSite=Lax/);
    expect(JSON.stringify(right.body)).not.toMatch(/passwordVersion|salt|hash|fixture password/);
    const config = await call("/api/config", { headers: { cookie: cookieOf(right) } });
    expect(config.status).toBe(200);
    expect(stub.calls).toHaveLength(0);
  });

  it("uses identical refusals for wrong, unknown and disallowed credentials, and rejects form posts", async () => {
    const wrong = await login("her@example.test", "the wrong password");
    const unknown = await login("unknown@example.test");
    const removed = await login("removed@example.test");
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body); expect(removed.body).toEqual(wrong.body);
    expect(cookieOf(wrong)).toBe("");
    const form = await call("/api/auth/password", { body: { email: "her@example.test", password: "a fixture password" }, headers: { "content-type": "text/plain" } });
    expect(form.status).toBe(415);
  });

  it("members keep chat-only access and share lockout with pairing and email methods", async () => {
    const member = await login("staff@example.test");
    expect(member.body.session.scopes).toEqual(["client"]);
    expect((await call("/api/config", { method: "PUT", body: { language: "en" }, headers: { cookie: cookieOf(member) } })).status).toBe(403);
    let last = 0;
    for (let i = 0; i < 12; i++) { last = (await login("unknown@example.test", "a wrong password", "198.51.100.42")).status; if (last === 429) break; }
    expect(last).toBe(429);
    expect((await login("her@example.test", "a fixture password", "198.51.100.42")).status).toBe(429);
    expect((await call("/api/auth/email/start", { body: { email: "her@example.test" }, from: "198.51.100.42" })).status).toBe(429);
    expect((await call("/api/auth/pair", { body: { code: "BAD-CODE" }, from: "198.51.100.42" })).status).toBe(429);
    expect((await login("her@example.test", "a fixture password", "198.51.100.43")).status).toBe(200);
  });

  it("reset ends password and email sessions, live streams and stream tickets; pairing remains available", async () => {
    const first = await login(); const cookie = cookieOf(first);
    const emailCookie = await signIn("her@example.test");
    const stream = await openEvents(cookie);
    try {
      const ticket = await call("/api/auth/stream-ticket", { body: {}, headers: { cookie } });
      expect(ticket.status).toBe(200);
      const pairing = await call("/api/auth/pairing", { body: {}, headers: { cookie } });
      const paired = await call("/api/auth/pair", { body: { code: pairing.body.code, cookie: true } });
      expect(paired.status).toBe(200);
      await new PasswordStore(join(home, ".duskbot")).set("her@example.test", "the replacement password");
      await expect(stream.until(() => false, 2_500)).rejects.toThrow("SSE stream closed");
      expect((await call("/api/bots", { headers: { cookie } })).status).toBe(401);
      expect((await call("/api/bots", { headers: { cookie: emailCookie } })).status).toBe(401);
      expect((await call(`/api/events?ticket=${ticket.body.ticket}`)).status).toBe(401);
      expect((await call("/api/bots", { headers: { cookie: cookieOf(paired) } })).status).toBe(200);
      expect((await login()).status).toBe(401);
      expect((await login("her@example.test", "the replacement password")).status).toBe(200);
    } finally { stream.close(); }
  });

  it("removing access revokes sessions and restoring access does not revive their cookies", async () => {
    const member = cookieOf(await login("staff@example.test"));
    const stream = await openEvents(member);
    const file = join(home, ".duskbot", "config.json");
    const config = JSON.parse(readFileSync(file, "utf8"));
    try {
      writeFileSync(file, JSON.stringify({ ...config, signIn: { ...config.signIn, members: [] } }));
      await expect(stream.until(() => false, 2500)).rejects.toThrow("SSE stream closed");
      expect((await login("staff@example.test")).status).toBe(401);
      writeFileSync(file, JSON.stringify(config));
      expect((await call("/api/bots", { headers: { cookie: member } })).status).toBe(401);
    } finally { stream.close(); writeFileSync(file, JSON.stringify(config)); }
  });
  it("does not offer password login when no local passwords are configured", async () => {
    const directory = join(home, ".duskbot", "passwords");
    renameSync(directory, directory + "-held");
    try {
      expect((await call("/.well-known/duskbot/environment")).body.capabilities.passwordSignIn).toBeUndefined();
      expect((await login()).status).toBe(404);
    } finally { renameSync(directory + "-held", directory); }
  });

});
