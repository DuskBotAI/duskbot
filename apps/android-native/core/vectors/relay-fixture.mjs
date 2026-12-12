// An isolated harness fixture reachable only through a local link service and the place's link agent, for the Kotlin
// relay test (RelayLiveTest). Writes { link, code, linkBase, botId } to the file named by the first argument and runs
// until SIGINT or SIGTERM. Run from the repo root: node apps/android-native/core/vectors/relay-fixture.mjs <out.json>
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { sha256hex, x25519Pair } from "../../../../electron/vps-link-protocol.mjs";
import { createPhoneHub, harnessSync } from "../../../link-service/agent.mjs";
import { createLinkService } from "../../../link-service/src/app.mjs";

const out = process.argv[2];
if (!out) throw new Error("usage: relay-fixture.mjs <out.json>");
const cleanups = [];
const stop = async () => { for (const cleanup of cleanups.reverse()) { try { await cleanup(); } catch {} } process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
const listen = (server) => new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const child = spawn(process.execPath, ["--experimental-strip-types", "scripts/control-dusk.ts", "launch"], {
  stdio: ["ignore", "pipe", "inherit"],
  env: { ...process.env, FAKE_CLAUDE_STREAM_CADENCE: "6:40", FAKE_CLAUDE_REPLIES: JSON.stringify(["Hello from the fixture, streamed in small pieces."]) },
});
cleanups.push(() => child.kill("SIGINT"));
const harness = await new Promise((resolve, reject) => {
  let text = "";
  child.stdout.on("data", (chunk) => { text += chunk; const m = /"url":\s*"(http:\/\/127\.0\.0\.1:\d+)"/.exec(text); if (m) resolve(m[1]); });
  child.once("exit", (code) => reject(new Error(`fixture exited ${code}`)));
});
const owner = async (method, path, body) => {
  const init = { method, headers: {} };
  if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const response = await fetch(`${harness}${path}`, init);
  return { status: response.status, body: await response.json().catch(() => null) };
};

const dir = mkdtempSync(join(tmpdir(), "dusk-android-relay-"));
cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
const service = createLinkService({ base: "http://link.test", dataDir: join(dir, "data"), scriptPath: "apps/link-service/install.sh", agentPath: "apps/link-service/agent.mjs", trustProxy: false });
const relayServer = createServer((req, res) => void service.handler(req, res));
const linkBase = `http://127.0.0.1:${await listen(relayServer)}`;
cleanups.push(() => { relayServer.closeAllConnections(); relayServer.close(); service.close(); });
const tunnel = "androidtst", vpsToken = randomBytes(32).toString("base64url");
service.store.tunnels.set(tunnel, { id: tunnel, createdAt: Date.now(), vpsVerifier: sha256hex(vpsToken), appVerifier: sha256hex(randomBytes(32).toString("base64url")), seenAt: null });
const port = Number(new URL(harness).port);
const hub = createPhoneHub({ base: linkBase, id: tunnel, token: vpsToken, keys: x25519Pair(), server: { host: "127.0.0.1", port }, sync: harnessSync({ host: "127.0.0.1", port }), log: () => {} });
void hub.run();
cleanups.push(() => hub.stop());

const bot = await owner("POST", "/api/bots", { name: "Relay probe" });
let pairing = null;
for (let attempt = 0; attempt < 40; attempt += 1) {
  pairing = await owner("POST", "/api/mobile/pairing", {});
  if (pairing.status === 200 && pairing.body.payload.via.some((one) => one.kind === "relay")) break;
  await sleep(300);
}
if (pairing?.status !== 200) throw new Error(`pairing ${pairing?.status}`);
writeFileSync(out, JSON.stringify({ link: pairing.body.link, code: pairing.body.code, linkBase, harness, botId: bot.body?.bot?.id ?? null }));
console.log(`ready ${out}`);
setInterval(() => {}, 1 << 30);
