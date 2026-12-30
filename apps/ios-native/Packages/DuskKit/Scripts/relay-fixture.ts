// A local relay for DuskKit's end-to-end relay test: an isolated harness fixture (scripts/control-dusk.ts), an in-process
// link service and the place's link agent (as scripts/mobile-sync-e2e.ts sets them up), and a fresh pairing whose only
// route is the relay. Prints one JSON line { harness, link, relayBase } and runs until SIGINT. Never touches link.dusk.bot.
//   node --import ./apps/ios-native/Packages/DuskKit/Scripts/register-ts.mjs --experimental-strip-types \
//     apps/ios-native/Packages/DuskKit/Scripts/relay-fixture.ts
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { sha256hex, x25519Pair } from "../../../../../electron/vps-link-protocol.mjs";
import { createPhoneHub, harnessSync } from "../../../../../apps/link-service/agent.mjs";
import { createLinkService } from "../../../../../apps/link-service/src/app.mjs";

const listen = (server: Server) => new Promise<number>((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port)));
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanups: Array<() => unknown> = [];
const stop = async (code: number) => {
  for (const cleanup of cleanups.reverse()) { try { await cleanup(); } catch { /* best effort */ } }
  process.exit(code);
};
process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));

const child = spawn(process.execPath, ["--experimental-strip-types", "scripts/control-dusk.ts", "launch"], { stdio: ["ignore", "pipe", "inherit"], env: process.env });
cleanups.push(() => child.kill("SIGINT"));
const harness = await new Promise<string>((resolve, reject) => {
  let text = "";
  child.stdout.on("data", (chunk: Buffer) => {
    text += chunk.toString();
    const match = /"url":\s*"(http:\/\/127\.0\.0\.1:\d+)"/.exec(text);
    if (match) resolve(match[1]);
  });
  child.once("exit", (code) => reject(new Error(`fixture exited ${code}`)));
});

const dir = mkdtempSync(join(tmpdir(), "duskkit-relay-"));
cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
const service = createLinkService({ base: "http://link.test", dataDir: join(dir, "data"), scriptPath: "apps/link-service/install.sh", agentPath: "apps/link-service/agent.mjs", trustProxy: false });
const relayServer = createServer((req, res) => void service.handler(req, res));
const relayBase = `http://127.0.0.1:${await listen(relayServer)}`;
cleanups.push(() => { relayServer.closeAllConnections(); relayServer.close(); service.close(); });
const tunnel = "duskkittst", vpsToken = randomBytes(32).toString("base64url");
service.store.tunnels.set(tunnel, { id: tunnel, createdAt: Date.now(), vpsVerifier: sha256hex(vpsToken), appVerifier: sha256hex(randomBytes(32).toString("base64url")), seenAt: null });
const port = Number(new URL(harness).port);
const hub = createPhoneHub({ base: relayBase, id: tunnel, token: vpsToken, keys: x25519Pair(), server: { host: "127.0.0.1", port }, sync: harnessSync({ host: "127.0.0.1", port }), log: () => {} });
void hub.run();
cleanups.push(() => hub.stop());

let link: string | null = null;
for (let attempt = 0; attempt < 50 && !link; attempt += 1) {
  const response = await fetch(`${harness}/api/mobile/pairing`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  const body = await response.json().catch(() => null) as { link?: string; payload?: { via?: Array<{ kind: string }> } } | null;
  if (response.ok && body?.link && body.payload?.via?.some((route) => route.kind === "relay")) link = body.link;
  else await sleep(300);
}
if (!link) { console.error("no relay pairing"); await stop(1); }
const bot = await fetch(`${harness}/api/bots`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Relay Probe" }) }).then((response) => response.json()) as { bot?: { id: string } };
process.stdout.write(`${JSON.stringify({ harness, link, relayBase, botId: bot.bot?.id ?? null })}\n`);
await new Promise(() => {});
