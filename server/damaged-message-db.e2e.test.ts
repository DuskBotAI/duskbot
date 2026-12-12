// Real server: a messages.db that is no database at all must not stop it from starting, every time.
import { spawn, type ChildProcess } from "node:child_process";
import { closeSync, openSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { launchVerificationServer, verificationServerEnvironment } from "../scripts/control-dusk.ts";
import { waitForExit } from "./testing/cleanup.ts";

it("starts on a damaged messages.db, keeps the damaged file, and chats work after", async () => {
  const fixture = await launchVerificationServer();
  const { dataDir, url, logPath } = fixture.info;
  let server: ChildProcess | undefined;
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(url + path, { method, headers: { "content-type": "application/json", origin: url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(30_000) });
    return { status: response.status, body: await response.json() as any };
  };
  try {
    await waitForExit(fixture.child, { signal: "SIGTERM" });
    writeFileSync(join(dataDir, "messages.db"), "not a database ".repeat(500));
    const log = openSync(logPath, "a", 0o600);
    server = spawn(process.execPath, ["--experimental-strip-types", fileURLToPath(new URL("./index.ts", import.meta.url))], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: verificationServerEnvironment({}, dataDir, Number(new URL(url).port)), stdio: ["ignore", log, log],
    });
    closeSync(log);
    await expect.poll(async () => {
      try { return (await fetch(url + "/api/health", { signal: AbortSignal.timeout(1_000) })).ok; } catch { return false; }
    }, { timeout: 30_000 }).toBe(true);
    expect(server.exitCode).toBeNull();
    expect(readdirSync(dataDir).filter((name) => /^messages\.db\.damaged-\d+$/.test(name))).toHaveLength(1);
    const feed = await api("GET", "/api/notifications");
    expect(JSON.stringify(feed.body)).toContain("Your chats were repaired");
    const bots = await api("GET", "/api/bots");
    expect(bots.status).toBe(200);
    const bot = bots.body.bots[0];
    const sent = await api("POST", `/api/bots/${bot.id}/messages`, { threadId: bot.threadId, text: "still here?" });
    expect([200, 201, 202]).toContain(sent.status);
  } finally {
    if (server) await waitForExit(server, { signal: "SIGTERM" });
    await fixture.close();
  }
}, 120_000);
