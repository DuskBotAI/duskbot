#!/usr/bin/env node
// Stress fixture for the native apps: its own isolated control-dusk launch (own port, temp data, reply counter),
// so a 1000+ message seed never eats the shared fixture's scripted replies.
//   node apps/native-test/stress-seed.mjs start [--turns 520] | seed-extra | stop | status | get <path>
// State and logs live in apps/native-test/shots/ (gitignored): .stress-fixture.json holds a fixture-only token.
import { spawn, execFileSync } from "node:child_process";
import { chmodSync, closeSync, existsSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const stateFile = process.env.STRESS_STATE ?? join(here, "shots", ".stress-fixture.json");
const logFile = stateFile.replace(/\.json$/, ".log");
const replyState = stateFile.replace(/\.json$/, ".replies");
const replyFile = stateFile.replace(/\.json$/, ".reply.md");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const isLauncher = (pid) => { try { return execFileSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" }).includes("control-dusk"); } catch { return false; } };
const readState = () => { try { return JSON.parse(readFileSync(stateFile, "utf8")); } catch { return null; } };

const code = (n) => "```swift\n" + Array.from({ length: n }, (_, i) => `let value${i} = compute(input: ${i}, scale: ${i * 3}) // a fairly long line that should scroll sideways rather than wrap ${"x".repeat(i % 40)}`).join("\n") + "\n```";
const table = "| Name | Plan | Seats | Spend this month | Notes |\n|---|---|---|---|---|\n" + Array.from({ length: 12 }, (_, i) => `| Team ${i} | Pro | ${i * 3} | $${(i * 137.5).toFixed(2)} | ${"renewal due soon ".repeat(i % 3 + 1)}|`).join("\n");
const longWord = "https://example.invalid/" + "a".repeat(400) + "?q=" + "b".repeat(200);
const essay = (n) => Array.from({ length: n }, (_, i) => `Paragraph ${i + 1}. The quick brown fox keeps jumping over the lazy dog while the build runs, and the logs scroll past faster than anyone can read them, which is exactly why we summarise them here in plain words.`).join("\n\n");
const unicode = "Emoji and scripts: 👩🏽‍💻🧑🏻‍🚀👨‍👩‍👧‍👦🏳️‍🌈 ‏مرحبا بالعالم‏ שלום עולם 你好世界 こんにちは 안녕하세요 Ελληνικά Z̴̡̛̛a̷̢l̶g̸o̵ ﷽ 𝕳𝖊𝖑𝖑𝖔 🇮🇳🇯🇵";

const REPLY_KINDS = [
  (i) => `Short reply ${i}.`,
  (i) => `Here is the plan **${i}**:\n\n1. one\n2. two\n3. three\n\n${code(6)}`,
  (i) => essay(6) + `\n\n(${i})`,
  (i) => `Big code block ${i}:\n\n${code(60)}`,
  (i) => `Table ${i}:\n\n${table}`,
  (i) => `Long unbroken token ${i}: ${longWord}`,
  (i) => `${unicode} (${i})`,
  (i) => `> quoted ${i}\n> second line\n\n- [ ] task\n- [x] done\n\n### Heading\n\nInline \`code\` and a [link](https://example.invalid) and ~~strike~~.`,
];
const USER_KINDS = [
  (i) => `msg ${i}`,
  (i) => `Can you look at this ${i}? ` + "Very long user message. ".repeat(80),
  (i) => `${unicode} ${i}`,
  (i) => "```\n" + Array.from({ length: 30 }, (_, k) => `line ${k} ${"=".repeat(k)}`).join("\n") + `\n\`\`\` (${i})`,
  (i) => longWord + ` ${i}`,
];

const STREAM_REPLY = `Streaming stress reply.\n\n${essay(18)}\n\n${code(40)}\n\n${table}\n\nDone.`;

function launch() {
  const env = { ...process.env };
  delete env.npm_lifecycle_event;
  const turns = Number(arg("--turns") ?? 520);
  const replies = Array.from({ length: turns + 40 }, (_, i) => REPLY_KINDS[i % REPLY_KINDS.length](i));
  Object.assign(env, {
    FAKE_CLAUDE_STREAM_CADENCE: process.env.STRESS_CADENCE ?? "60:20",
    FAKE_CLAUDE_REPLIES: JSON.stringify(replies),
    FAKE_CLAUDE_REPLY_STATE: replyState,
    FAKE_CLAUDE_REPLY_FILE: replyFile,
  });
  writeFileSync(replyState, "0");
  rmSync(replyFile, { force: true });
  rmSync(logFile, { force: true });
  const out = openSync(logFile, "a");
  const child = spawn(process.execPath, ["--experimental-strip-types", "scripts/control-dusk.ts", "launch"], { cwd: root, env, detached: true, stdio: ["ignore", out, out] });
  closeSync(out);
  child.unref();
  return child.pid;
}

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; }

async function waitForUrl(pid) {
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    if (!alive(pid)) throw new Error(`stress fixture exited early; see ${logFile}`);
    try { const info = JSON.parse(readFileSync(logFile, "utf8")); if (typeof info.url === "string") return info; } catch {}
    await sleep(300);
  }
  throw new Error("stress fixture did not start in 120 s");
}

const makeApi = (url, token) => async (method, path, body, raw) => {
  for (let attempt = 0; ; attempt++) {
    const headers = token ? { authorization: `Bearer ${token}` } : {};
    let payload;
    if (raw) { headers["content-type"] = raw.mime; payload = raw.bytes; }
    else if (body !== undefined) { headers["content-type"] = "application/json"; payload = JSON.stringify(body); }
    let res;
    const init = { method, headers };
    if (payload !== undefined) init.body = payload;
    try { res = await fetch(`${url}${path}`, init); }
    catch (e) { if (attempt < 5) { console.error(`retry ${method} ${path}: ${e.cause?.code ?? e.message}`); await sleep(500); continue; } throw e; }
    const json = await res.json().catch(() => null);
    if (res.status === 409 && json?.code === "desktop_only" && attempt < 60) { await sleep(500); continue; }
    if (res.status >= 400) throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(json)?.slice(0, 300)}`);
    return json;
  }
};

// minimal png encoder: w x h gradient, so images have real pixels and sizes
function png(w, h, seed = 0) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { const o = y * (w * 3 + 1); for (let x = 0; x < w; x++) { rows[o + 1 + x * 3] = (x * 255 / w + seed) & 255; rows[o + 2 + x * 3] = (y * 255 / h) & 255; rows[o + 3 + x * 3] = (seed * 40) & 255; } }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function waitIdle(api, botId, expected, timeoutMs = 60_000) {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const list = await api("GET", "/api/bots?messages=1");
    const mine = list.bots.find((b) => b.id === botId);
    if (mine && !mine.busy && (expected == null || (mine.messageCount ?? mine.messages?.length ?? 0) >= 0)) return mine;
    if (Date.now() > until) throw new Error(`bot ${botId} stayed busy`);
    await sleep(120);
  }
}

async function send(api, botId, text) {
  await api("POST", `/api/bots/${encodeURIComponent(botId)}/messages`, { text });
  await sleep(150);
  await waitIdle(api, botId);
}

async function seed(api, turns) {
  const { WELCOME_VERSION } = await import(join(root, "electron/onboarding-record.mjs"));
  await api("PATCH", "/api/config", { onboarding: { completedAt: new Date().toISOString(), version: WELCOME_VERSION, hintsSeen: [] }, language: "en" });
  const out = { bots: {} };
  const mk = async (name, color, section) => {
    const { bot } = await api("POST", "/api/bots", { name, color });
    if (section) await api("PATCH", `/api/bots/${encodeURIComponent(bot.id)}`, { section });
    out.bots[name] = bot.id;
    return bot.id;
  };
  // attachments chat first, so it is ready early
  const have = new Set((await api("GET", "/api/bots?messages=0")).bots.map((b) => b.name));
  if (!have.has("Attachments")) await seedAttachments(api, await mk("Attachments", "teal", "Stress"));
  for (const [name, color, section] of [["Empty", "pink", "Stress"], ["A bot with an extraordinarily long name that will not fit in any row or title bar at all 🤖🤖🤖", "pink", "Stress"], ...Array.from({ length: 30 }, (_, i) => [`Filler ${String(i).padStart(2, "0")}`, ["pink", "orange", "teal", "brown", "purple", "green"][i % 6], i % 2 ? "Overflow" : ""])]) {
    if (!have.has(name)) await mk(name, color, section);
  }
  const long = await mk("Marathon", "purple", "Stress");
  const t0 = Date.now();
  for (let i = 0; i < turns; i++) {
    await send(api, long, USER_KINDS[i % USER_KINDS.length](i));
    if (i % 50 === 0) console.error(`marathon ${i}/${turns} ${(Date.now() - t0) / 1000 | 0}s`);
  }
  await mk("Stream", "orange", "Stress");
  return out;
}

async function seedAttachments(api, att) {
  const imgs = [[1, 1], [4000, 300], [300, 4000], [2400, 2400], [64, 64]];
  for (const [i, [w, h]] of imgs.entries()) {
    const up = await api("POST", `/api/attachments?uploadId=${randomUUID()}`, undefined, { mime: "image/png", bytes: png(w, h, i) });
    await send(api, att, `Image ${w}x${h}\n\n<attached-image path="${esc(up.path)}" name="${esc(`img-${w}x${h}.png`)}" />`);
  }
  const multi = [];
  for (let i = 0; i < 6; i++) multi.push(await api("POST", `/api/attachments?uploadId=${randomUUID()}`, undefined, { mime: "image/png", bytes: png(800, 600, i + 7) }));
  await send(api, att, "Six images\n\n" + multi.map((u, i) => `<attached-image path="${esc(u.path)}" name="six-${i}.png" />`).join("\n"));
  const files = [
    ["notes.txt", "text/plain", Buffer.from(essay(40))],
    ["A very long file name that keeps going and going past any sane width for a chip in a chat bubble final-v2 (copy 3).pdf", "application/pdf", Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF")],
    ["data.csv", "text/csv", Buffer.from("a,b,c\n".repeat(2000))],
    ["résumé 📄 日本語.md", "text/markdown", Buffer.from("# hi\n")],
  ];
  for (const [name, mime, bytes] of files) {
    const up = await api("POST", `/api/files?name=${encodeURIComponent(name)}&uploadId=${randomUUID()}`, undefined, { mime, bytes });
    await send(api, att, `File ${name}\n\n<attached-file path="${esc(up.path)}" name="${esc(name)}" />`);
  }
}

async function start() {
  const existing = readState();
  if (existing && alive(existing.pid) && isLauncher(existing.pid)) { console.error(`already running (pid ${existing.pid})`); process.exit(1); }
  const pid = launch();
  try {
    const info = await waitForUrl(pid);
    const port = new URL(info.url).port;
    const ios = `http://127.0.0.1:${port}`;
    const api = makeApi(info.url);
    const pairing = await api("POST", "/api/mobile/pairing", { companion: [{ url: ios, kind: "lan", priority: 30 }] });
    const red = await api("POST", "/api/mobile/redeem", { secret: pairing.payload.grant.secret, attemptId: randomUUID(), device: { name: "Stress iPhone", platform: "ios", app: "0.1", install: randomUUID() } });
    const state = { pid, port: Number(port), url: info.url, dataDir: info.dataDir, logPath: info.logPath, startedAt: new Date().toISOString(), ios: { url: ios, token: red.token } };
    writeFileSync(stateFile, JSON.stringify(state, null, 2)); chmodSync(stateFile, 0o600);
    const seeded = await seed(api, Number(arg("--turns") ?? 520));
    Object.assign(state, seeded, { seededAt: new Date().toISOString() });
    writeFileSync(stateFile, JSON.stringify(state, null, 2));
    console.log(JSON.stringify({ ...state, ios: { url: ios, token: "(in state file)" } }, null, 2));
  } catch (e) { console.error(e.stack ?? e.message); process.exitCode = 1; }
}

// one long streamed reply for the next turn of any bot: `stream-on`, then send from the app; `stream-off` restores
function streamOn() { writeFileSync(replyFile, process.argv[3] === "huge" ? STREAM_REPLY + "\n\n" + essay(60) : STREAM_REPLY); console.log(replyFile); }
function streamOff() { rmSync(replyFile, { force: true }); }

async function stop() {
  const s = readState();
  if (!s) { console.log("not running"); return; }
  if (alive(s.pid) && isLauncher(s.pid)) {
    process.kill(s.pid, "SIGINT");
    const until = Date.now() + 20_000;
    while (alive(s.pid) && Date.now() < until) await sleep(200);
  }
  for (const f of [stateFile, replyState, replyFile]) rmSync(f, { force: true });
  console.log(alive(s.pid) ? `pid ${s.pid} still alive` : `stopped pid ${s.pid}`);
}

async function status() {
  const s = readState();
  if (!s) { console.log(JSON.stringify({ running: false })); process.exitCode = 1; return; }
  const running = alive(s.pid) && isLauncher(s.pid);
  const healthy = running && await fetch(`${s.url}/api/auth/session`, { headers: { authorization: `Bearer ${s.ios.token}` } }).then((r) => r.ok).catch(() => false);
  console.log(JSON.stringify({ running, healthy, pid: s.pid, url: s.url, seededAt: s.seededAt ?? null }));
}

function get(path) {
  const s = readState();
  if (!s) { console.error("not running"); process.exit(1); }
  const v = path.split(".").reduce((o, k) => o?.[k], s);
  if (v === undefined) { console.error(`no field ${path}`); process.exit(1); }
  console.log(typeof v === "string" ? v : JSON.stringify(v));
}

const cmd = process.argv[2];
async function resume() {
  const s = readState();
  const seeded = await seed(makeApi(s.url), Number(arg("--turns") ?? 520));
  Object.assign(s, { bots: { ...s.bots, ...seeded.bots }, seededAt: new Date().toISOString() });
  writeFileSync(stateFile, JSON.stringify(s, null, 2));
  console.log("seeded", Object.keys(s.bots).length, "bots");
}
const commands = { start, resume, stop, status, get: () => get(process.argv[3]), "stream-on": streamOn, "stream-off": streamOff };
if (!commands[cmd]) { console.error("usage: stress-seed.mjs start [--turns N] | stop | status | get <path> | stream-on [huge] | stream-off"); process.exit(2); }
if (existsSync(dirname(stateFile))) await commands[cmd](); else { console.error(`missing ${dirname(stateFile)}`); process.exit(1); }
