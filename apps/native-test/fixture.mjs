#!/usr/bin/env node
// Isolated dusk bot fixture for the native phone apps: seeded data plus ready phone tokens.
//   node apps/native-test/fixture.mjs start | stop | status | pairing | get <path>
import { spawn } from "node:child_process";
import { chmodSync, closeSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const stateFile = join(here, ".fixture.json");
const logFile = join(here, ".fixture.log");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const isLauncher = (pid) => {
  try { return execFileSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" }).includes("control-dusk"); } catch { return false; }
};
const readState = () => { try { return JSON.parse(readFileSync(stateFile, "utf8")); } catch { return null; } };

// first N replies are consumed by the seeded history, the rest are the rich streaming replies a test sees
const SEED_REPLIES = [
  "Morning! Three things need you today: the **launch note** draft, two invoices to approve, and a reply to Priya about Thursday.",
  "Drafted the launch note. It leads with the new phone app and stays under 150 words. Want me to send it to the team channel?",
  "Build is green again. The flaky test was a race in the upload retry; I pinned the timer and added a regression test.",
  "This month's spend is $1,284, up 6% on October. Most of it is the design tools renewal; nothing looks off.",
  "Inbox is down to 4. I archived the newsletters and flagged one from the bank that looks like it needs you.",
  "Booked the dentist for Tuesday at 9:30 and added it to your calendar with a 30 minute reminder.",
  "Sent. I also added the demo link to the invite so nobody has to ask for it.",
  "Found 3 flats under budget near the station. The second one has the balcony you wanted.",
];
const RICH = (n) => [
  `Here is the plan for **Friday**, in order.\n\nFirst, freeze the build on Thursday evening and run the full test pass. Nothing new lands after that, so the demo shows exactly what ships.\n\n1. **9:00** post the launch note to the team channel\n2. **10:00** demo, then the phone app goes live in both stores\n3. **Afternoon** watch sign-ups and crash reports\n\nThe check I would run before the demo:\n\n\`\`\`bash\npnpm test --run\npnpm build:phone\ngit tag v0.${n}.0\n\`\`\`\n\nIf any of those fail, tell me and I will **hold the launch** and move the demo to Monday. Want me to block the calendars now?`,
  `Three things stood out this week:\n\n- **Sign-ups** are up 18% on last week\n- The onboarding drop-off moved from step two to **step four**\n- Pairing tickets halved after the new code screen\n\nStep four is where people leave, and most of them never opened the camera. A tiny change would test that:\n\n\`\`\`ts\nconst showCameraHint = step === 4 && !cameraOpened;\nif (showCameraHint) track("onboarding.camera_hint");\n\`\`\`\n\nI would ship that behind a flag first, then compare the two groups for a week. Say the word and I will open the pull request.`,
  `Short answer: **yes**, and it is safe to run twice.\n\nThe import is idempotent because every row carries its own id. Re-running it:\n\n- skips rows it has already written\n- updates rows whose \`updatedAt\` is newer\n- never deletes anything\n\n\`\`\`sh\nnode scripts/import.mjs --dry-run\nnode scripts/import.mjs\n\`\`\`\n\nThe dry run prints a count per table, so you can compare it with the real run afterwards. I can set it on a nightly schedule if you like.`,
  `Done. Here is what changed:\n\n1. Renamed the **Drafts** folder to **Archive**\n2. Moved 14 old threads into it\n3. Left the pinned ones where they were\n\nOne thing to know: the two threads from last week were still running, so I left them alone and will move them once they finish.\n\n\`\`\`json\n{ "moved": 14, "skipped": 2, "pinned": 3 }\n\`\`\`\n\nNothing was deleted, so you can drag any of them back.`,
  `Good catch, that is a real bug. The cause is a **race** between the upload finishing and the send button enabling.\n\nWhat happens today:\n\n- the upload resolves after the text is already queued\n- the queue reads the attachment list once, before the upload lands\n- the message goes out without the file\n\nThe fix reads the list at send time:\n\n\`\`\`ts\nasync function send(text: string) {\n  const files = await uploads.settled();\n  return api.post("/messages", { text, files });\n}\n\`\`\`\n\nI added a regression test that sends before the upload ends. It fails on the old code and passes now.`,
  `Here is a quick summary of the options, from cheapest to most flexible:\n\n- **Local only**: free, fastest, but nothing syncs\n- **Relay**: small monthly cost, works anywhere, end to end sealed\n- **Direct**: free on the same network, falls back to the relay\n\nFor most people the default is right. If you travel a lot, pick the relay and forget about it.\n\nIf you want numbers, I can price each one for your usage.`,
];
// enough that a long test session never runs out and falls back to the engine's one-line default
const REPLIES = [...SEED_REPLIES, ...Array.from({ length: 400 }, (_, i) => RICH(i)[i % 6])];

const FOLDERS = ["Work", "Home"];
// [name, color, folder, first message, optional follow-up]
const CHATS = [
  ["Nova", "pink", "Work", "What needs my attention today?", null],
  ["Quill", "orange", "Work", "Draft a short note to the team about Friday's launch", "Send it, and add the demo link"],
  ["Rivet", "teal", "Work", "Check the build logs and tell me what broke", null],
  ["Tally", "brown", "Home", "Summarise this month's spend", null],
  ["Echo", "purple", "Home", "Clean up my inbox", "Book the dentist for next week too"],
  ["Basil", "green", "", "Find flats under 2,000 near the station", null],
];

// prod is read-only for tests: pushes go nowhere unless a local relay is named
function localPushRelay(value) {
  // control-dusk.ts only forwards http://127.0.0.1:<port>, and an unset relay falls back to production, so "off" is a dead local port
  if (!value || value === "off") return "http://127.0.0.1:9";
  const host = new URL(value).hostname;
  if (!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(value)) {
    throw new Error(`DUSK_PUSH_RELAY must be http://127.0.0.1:<port> in tests, got ${host}`);
  }
  return value;
}

function launch() {
  const env = { ...process.env };
  delete env.npm_lifecycle_event;
  Object.assign(env, {
    // a real model's pace: thinks 1.5 to 4.5 s, then writes about 130 characters a second
    FAKE_CLAUDE_THINK_MS: process.env.FAKE_CLAUDE_THINK_MS ?? "1500:4500",
    FAKE_CLAUDE_STREAM_CADENCE: "6:45",
    FAKE_CLAUDE_REPLIES: JSON.stringify(REPLIES),
    FAKE_CLAUDE_REPLY_STATE: join(here, ".fixture-replies"),
    DUSK_PUSH_RELAY: localPushRelay(process.env.DUSK_PUSH_RELAY),
  });
  writeFileSync(env.FAKE_CLAUDE_REPLY_STATE, "0");
  rmSync(logFile, { force: true });
  const out = openSync(logFile, "a");
  const child = spawn(process.execPath, ["--experimental-strip-types", "scripts/control-dusk.ts", "launch"], {
    cwd: root, env, detached: true, stdio: ["ignore", out, out],
  });
  closeSync(out);
  child.unref();
  return child.pid;
}

async function waitForUrl(pid) {
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    if (!alive(pid)) throw new Error(`fixture exited before printing its URL; see ${logFile}`);
    try {
      const info = JSON.parse(readFileSync(logFile, "utf8"));
      if (typeof info.url === "string") return info;
    } catch {}
    await sleep(300);
  }
  throw new Error(`fixture did not print its URL within 120 s; see ${logFile}`);
}

const makeApi = (url, token) => async (method, path, body, ok = true) => {
  for (let attempt = 0; ; attempt++) {
    const out = await request(url, token, method, path, body);
    if (out.status === 409 && out.json?.code === "desktop_only" && attempt < 60) { await sleep(500); continue; }
    if (ok && out.status >= 400) throw new Error(`${method} ${path}: ${out.status} ${JSON.stringify(out.json)}`);
    return out.json;
  }
};

const request = async (url, token, method, path, body) => {
  const res = await fetch(`${url}${path}`, {
    method,
    headers: { ...(body === undefined ? {} : { "content-type": "application/json" }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
};

const routes = (ios, android) => [
  { url: ios, kind: "lan", priority: 30 },
  { url: android, kind: "lan", priority: 31 },
];

async function pair(api, companion) {
  const pairing = await api("POST", "/api/mobile/pairing", { companion });
  return { link: pairing.link, secret: pairing.payload.grant.secret, expiresAt: pairing.expiresAt };
}

async function redeem(api, secret, name, platform) {
  const r = await api("POST", "/api/mobile/redeem", {
    secret, attemptId: randomUUID(),
    device: { name, platform, app: "0.1", install: randomUUID() },
  });
  return r.token;
}

async function seed(api) {
  const { WELCOME_VERSION } = await import(pathToFileURL(join(root, "electron/onboarding-record.mjs")).href);
  await api("PATCH", "/api/config", { onboarding: { completedAt: new Date().toISOString(), version: WELCOME_VERSION, hintsSeen: [] }, language: "en" });
  const bots = [];
  for (const [name, color, section, first, second] of CHATS) {
    const { bot } = await api("POST", "/api/bots", { name, color });
    if (section) await api("PATCH", `/api/bots/${encodeURIComponent(bot.id)}`, { section });
    let expected = 0;
    for (const text of [first, second].filter(Boolean)) {
      await api("POST", `/api/bots/${encodeURIComponent(bot.id)}/messages`, { text });
      expected += 2;
      const until = Date.now() + 30_000;
      for (;;) {
        const list = await api("GET", "/api/bots?messages=20");
        const mine = list.bots.find((b) => b.id === bot.id);
        // the bot's greeting counts as a message too, so the turn is done only once its reply is the newest row
        // (a turn's hidden digest row comes after it)
        const last = mine?.messages?.findLast((m) => m.kind !== "digest");
        if (mine && !mine.busy && (mine.messages?.length ?? 0) >= expected && last?.role === "bot" && last?.kind === "text") break;
        if (Date.now() > until) throw new Error(`seeding ${name} timed out (busy ${mine?.busy}, newest ${last?.role}/${last?.kind})`);
        await sleep(250);
      }
    }
    bots.push({ id: bot.id, name, section, threadId: bot.threadId ?? null, turns: expected / 2 });
  }
  await api("PATCH", "/api/bots/" + encodeURIComponent(bots[1].id), { pinned: true }).catch(() => {});
  return bots;
}

async function start() {
  const existing = readState();
  if (existing && alive(existing.pid) && isLauncher(existing.pid)) {
    console.error(`already running (pid ${existing.pid}); run stop first`);
    process.exit(1);
  }
  rmSync(stateFile, { force: true });
  const pid = launch();
  try {
    const info = await waitForUrl(pid);
    const url = info.url;
    const port = new URL(url).port;
    const ios = `http://127.0.0.1:${port}`;
    const android = `http://10.0.2.2:${port}`;
    const api = makeApi(url);
    const bots = await seed(api);
    const iosToken = await redeem(api, (await pair(api, routes(ios, android))).secret, "Sim iPhone", "ios");
    const androidToken = await redeem(api, (await pair(api, routes(ios, android))).secret, "Emulator Pixel", "android");
    const pairing = await pair(api, routes(ios, android));
    const state = {
      pid, port: Number(port), url, dataDir: info.dataDir, logPath: info.logPath, startedAt: new Date().toISOString(),
      ios: { url: ios, token: iosToken },
      android: { url: android, token: androidToken },
      folders: FOLDERS,
      bots,
      pairing: { ...pairing, ios, android, note: "single use; run `fixture.mjs pairing` for a fresh one" },
    };
    writeFileSync(stateFile, JSON.stringify(state, null, 2));
    chmodSync(stateFile, 0o600);
    console.log(JSON.stringify(state, null, 2));
  } catch (error) {
    await stop(pid, true);
    console.error(error.message);
    process.exit(1);
  }
}

async function stop(pidArg, quiet = false) {
  const state = readState();
  const pid = pidArg ?? state?.pid;
  if (!pid) { if (!quiet) console.log("not running"); return; }
  if (alive(pid) && isLauncher(pid)) {
    process.kill(pid, "SIGINT");
    const until = Date.now() + 20_000;
    while (alive(pid) && Date.now() < until) await sleep(200);
    if (alive(pid)) { process.kill(pid, "SIGTERM"); await sleep(1000); }
  }
  rmSync(stateFile, { force: true });
  rmSync(join(here, ".fixture-replies"), { force: true });
  if (!quiet) console.log(alive(pid) ? `pid ${pid} still alive` : `stopped pid ${pid}`);
}

async function status() {
  const state = readState();
  if (!state) { console.log(JSON.stringify({ running: false })); process.exitCode = 1; return; }
  const running = alive(state.pid) && isLauncher(state.pid);
  let healthy = false;
  if (running) healthy = await fetch(`${state.url}/api/auth/session`, { headers: { authorization: `Bearer ${state.ios.token}` } }).then((r) => r.ok).catch(() => false);
  console.log(JSON.stringify({ running, healthy, pid: state.pid, ios: state.ios.url, android: state.android.url }));
  if (!running || !healthy) process.exitCode = 1;
}

async function freshPairing() {
  const state = readState();
  if (!state) throw new Error("not running");
  const api = makeApi(state.url);
  state.pairing = { ...(await pair(api, routes(state.ios.url, state.android.url))), ios: state.ios.url, android: state.android.url, note: state.pairing.note };
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
  console.log(JSON.stringify(state.pairing, null, 2));
}

function get(path) {
  const state = readState();
  if (!state) { console.error("fixture not running; run start"); process.exit(1); }
  const value = path.split(".").reduce((v, k) => v?.[k], state);
  if (value === undefined) { console.error(`no field ${path}`); process.exit(1); }
  console.log(typeof value === "string" ? value : JSON.stringify(value));
}

const [cmd, arg] = process.argv.slice(2);
const commands = { start, stop: () => stop(), status, pairing: freshPairing, get: () => get(arg) };
if (!commands[cmd]) { console.error("usage: fixture.mjs start | stop | status | pairing | get <path>"); process.exit(2); }
await commands[cmd]();
