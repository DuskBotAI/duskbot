// Photographs the native iPhone app (6.9 inch) and the watch app (46mm) for the App Store, against apps/native-test's
// fixture filled with store-sample.mjs. The simulators must run a Debug build, which takes the fixture's address as
// launch arguments; nothing real is reached.
//
//   node apps/ios-native/scripts/capture-store.mjs <DuskBot.app> [outDir]     (default docs/store/ios-native)
//
// STORE_ONLY=<regex> takes only the matching shots. Make the app with:
//   xcodebuild -project apps/ios-native/DuskBot.xcodeproj -scheme DuskBot -configuration Debug \
//     -destination 'platform=iOS Simulator,name=iPhone 18 Pro Max' -derivedDataPath <dir> build
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BOTS, ROOM } from "./store-sample.mjs";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const app = process.argv[2] && resolve(process.argv[2]);
const out = resolve(process.argv[3] ?? join(repo, "docs/store/ios-native"));
const only = process.env.STORE_ONLY ? new RegExp(process.env.STORE_ONLY) : null;
const watchApp = app && join(app, "Watch/DuskWatch.app");
if (!app || !existsSync(watchApp)) { console.error("usage: capture-store.mjs <DuskBot.app> [outDir] (a Debug simulator build with the watch app inside)"); process.exit(2); }

const PHONE = { name: "iPhone 18 Pro Max", bundle: "bot.dusk.mobile", size: [1320, 2868], dir: "6.9" };
const WATCH = { name: "Apple Watch Series 12 (46mm)", bundle: "bot.dusk.mobile.watchkitapp", size: [416, 496], dir: "watch-46mm" };
// a watch simulator ticks on the Mac's speakers
const SILENT = ["com.apple.corespeechd", "com.apple.audio.systemsoundserver-simd"].map((job) => `--disabledJob=${job}`);
const work = mkdtempSync(join(tmpdir(), "dusk-store-"));
const files = { replies: join(work, "replies.json"), calls: join(work, "calls.json"), engine: join(work, "engine.mjs"), hang: join(work, "hang"), dump: join(work, "waiting.json") };

const simctl = (...args) => execFileSync("xcrun", ["simctl", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const quiet = (work) => { try { return work(); } catch { return null; } };
const fixture = (verb) => execFileSync(process.execPath, [join(repo, "apps/native-test/fixture.mjs"), verb], {
  encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 24,
  env: { ...process.env, FAKE_CLAUDE_MARKER_REPLIES: files.replies, FAKE_CLAUDE_TOOL_CALLS_FILE: files.calls, FAKE_CLAUDE_THINK_MS: "100:300", FAKE_CLAUDE_EXIT_AFTER_TURN: "1" },
});

async function until(what, test, ms = 40_000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(250)) { const value = await test(); if (value) return value; }
  throw new Error(`timed out: ${what}`);
}

function client(url) {
  return async (method, path, body) => {
    const res = await fetch(url + path, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res.json().catch(() => ({}));
  };
}

async function seed(state) {
  const api = client(state.url);
  // the fake engine, except that the next turn never finishes once the hang file exists
  writeFileSync(files.engine, `#!/usr/bin/env node
import { existsSync, rmSync } from "node:fs";
if (process.argv.includes("--permission-prompt-tool") && existsSync(${JSON.stringify(files.hang)})) {
  rmSync(${JSON.stringify(files.hang)});
  process.env.FAKE_CLAUDE_MODE = "hang";
  process.env.FAKE_CLAUDE_DUMP = ${JSON.stringify(files.dump)};
}
await import(${JSON.stringify(pathToFileURL(join(repo, "server/testing/fake-claude-cli.ts")).href)});
`, { mode: 0o700 });
  await api("PATCH", "/api/instances/claude", { cli: files.engine });
  // the fixture's own bots go first, so no name clashes; its lead can only go once Nova leads
  const own = (await api("GET", "/api/bots")).bots;
  const remove = (bot) => api("DELETE", `/api/bots/${encodeURIComponent(bot.id)}`);
  for (const bot of own) if (!bot.chiefOfStaff) await remove(bot);
  const bots = {};
  for (const one of BOTS) {
    const { bot } = await api("POST", "/api/bots", { name: one.name });
    await api("PATCH", `/api/bots/${encodeURIComponent(bot.id)}`, { color: one.color, mascotBody: one.body, ...(one.pinned ? { pinned: true } : {}), ...(one.lead ? { chiefOfStaff: true } : {}) });
    bots[one.name] = bot;
    const messages = async () => (await api("GET", `/api/threads/${encodeURIComponent(bot.threadId)}/messages?limit=100`)).messages;
    for (const [ask, reply] of one.turns) {
      await api("POST", `/api/bots/${encodeURIComponent(bot.id)}/messages`, { text: ask });
      await until(`${one.name} answers`, async () => (await messages()).some((message) => message.role === "bot" && message.text === reply));
    }
    await until(`${one.name} is idle`, async () => !(await api("GET", "/api/bots")).bots.find((row) => row.id === bot.id)?.busy);
    await api("POST", `/api/bots/${encodeURIComponent(bot.id)}/read`, { threadId: bot.threadId });
  }

  for (const bot of own) if (bot.chiefOfStaff) await remove(bot);

  const memberIds = ROOM.members.map((name) => bots[name].id);
  const made = await api("POST", "/api/groups", { name: ROOM.name, memberIds });
  const room = made.group ?? made;
  for (const [ask, reply] of ROOM.turns) {
    await api("POST", `/api/groups/${encodeURIComponent(room.id)}/messages`, { text: ask, threadId: room.threadId, sendId: randomUUID(), mode: "chat" });
    await until("the room answers", async () => (await api("GET", `/api/threads/${encodeURIComponent(room.threadId)}/messages?limit=100`)).messages.some((message) => message.role === "bot" && message.text === reply));
  }
  await api("POST", `/api/groups/${encodeURIComponent(room.id)}/read`, {});

  // the app names a place after the device its link was made for
  const { payload } = await api("POST", "/api/mobile/pairing", { companion: [{ url: state.ios.url, kind: "lan", priority: 30 }] });
  const { token } = await api("POST", "/api/mobile/redeem", { secret: payload.grant.secret, attemptId: randomUUID(), device: { name: "My Mac", platform: "ios", app: "2.0", install: randomUUID() } });
  return { api, bots, room, token };
}

/** Leaves the bot in the middle of a turn that waits for the person's Allow or Deny: the engine hangs, and the
 *  question goes over its own permission socket. */
async function holdForApproval({ api, bots }) {
  const { name, waiting } = BOTS.find((bot) => bot.waiting);
  const bot = bots[name];
  await api("PATCH", `/api/bots/${encodeURIComponent(bot.id)}/tasks/${encodeURIComponent(bot.threadId)}`, { approvalMode: "ask" });
  writeFileSync(files.hang, "");
  await api("POST", `/api/bots/${encodeURIComponent(bot.id)}/messages`, { text: waiting.ask });
  const launch = await until("the waiting turn starts", () => quiet(() => JSON.parse(readFileSync(files.dump, "utf8"))));
  const socket = connect(launch.mcpConfig.mcpServers.dusk.args.at(-1));
  await new Promise((done, fail) => socket.once("connect", done).once("error", fail));
  socket.write(`${JSON.stringify({ t: "ask", id: randomUUID(), tool: waiting.tool, input: waiting.input })}\n`);
  await until("the approval shows", async () => (await api("GET", "/api/bots")).bots.find((row) => row.id === bot.id)?.activity === "waiting-on-you");
  return socket;
}

function device(name) {
  const all = Object.values(JSON.parse(simctl("list", "devices", "available", "-j")).devices).flat().filter((one) => one.name === name);
  if (!all.length) throw new Error(`no simulator named ${name}`);
  return all[0];
}

function pngSize(file) {
  const head = readFileSync(file);
  return [head.readUInt32BE(16), head.readUInt32BE(20)];
}

const state = await (async () => {
  // the first marker found in a prompt wins, and a room's prompt also holds the lines before it: newest first
  const replies = Object.fromEntries([...[...ROOM.turns].reverse(), ...BOTS.flatMap((bot) => bot.turns)]);
  writeFileSync(files.replies, JSON.stringify(replies));
  writeFileSync(files.calls, "[]");
  return JSON.parse(fixture("start"));
})();
const booted = [];
let socket;
function cleanUp() {
  socket?.destroy();
  quiet(() => fixture("stop"));
  for (const udid of booted) quiet(() => simctl("shutdown", udid));
  rmSync(work, { recursive: true, force: true });
}
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => { cleanUp(); process.exit(130); });
try {
  const seeded = await seed(state);
  socket = await holdForApproval(seeded);

  // one simulator at a time: two booted ones push a busy Mac into swap
  const boot = (kind, build) => {
    const { udid, state: was } = device(kind.name);
    if (was !== "Booted") { simctl("boot", udid, ...SILENT); booted.push(udid); }
    simctl("bootstatus", udid, "-b");
    simctl("install", udid, build);
    quiet(() => simctl("privacy", udid, "grant", "microphone", kind.bundle));
    mkdirSync(join(out, kind.dir), { recursive: true });
    return { ...kind, udid };
  };
  const shutDown = ({ udid }) => { if (booted.includes(udid)) simctl("shutdown", udid); };
  const connection = ["-duskURL", state.ios.url, "-duskToken", seeded.token, "-duskAIAllowed", "YES"];
  const shoot = async (target, name, { args = [], link, dark = false, wait = 6000 }) => {
    if (only && !only.test(name)) return;
    quiet(() => simctl("terminate", target.udid, target.bundle));
    if (target.dir === PHONE.dir) simctl("ui", target.udid, "appearance", dark ? "dark" : "light");
    simctl("launch", target.udid, target.bundle, ...connection, ...args);
    await sleep(wait);
    if (link) { simctl("openurl", target.udid, link); await sleep(4000); }
    const file = join(out, target.dir, `${name}.png`);
    simctl("io", target.udid, "screenshot", "--type=png", "--mask=ignored", file);
    // App Store Connect refuses an alpha channel, which simctl always writes and JPEG cannot hold
    const flat = join(work, "flat.jpg");
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "best", file, "--out", flat], { stdio: "ignore" });
    execFileSync("sips", ["-s", "format", "png", flat, "--out", file], { stdio: "ignore" });
    const size = pngSize(file);
    if (String(size) !== String(target.size)) throw new Error(`${file} is ${size.join(" x ")}, the App Store wants ${target.size.join(" x ")}`);
    console.log(file);
  };
  const chat = (name) => `duskbot://open?bot=${encodeURIComponent(seeded.bots[name].id)}`;

  const phone = boot(PHONE, app);
  simctl("status_bar", phone.udid, "override", "--batteryState", "charged", "--batteryLevel", "100", "--wifiBars", "3", "--cellularBars", "4", "--dataNetwork", "wifi");
  // simctl's openurl asks "Open in dusk bot?" first unless this approval is saved
  simctl("spawn", phone.udid, "defaults", "write", "com.apple.launchservices.schemeapproval", "com.apple.CoreSimulator.CoreSimulatorBridge-->duskbot", phone.bundle);
  await shoot(phone, "01-chats", {});
  await shoot(phone, "02-chat", { link: chat("Nova") });
  await shoot(phone, "03-plan", { link: chat("Pip") });
  await shoot(phone, "04-room", { link: `duskbot://open?thread=${encodeURIComponent(seeded.room.threadId)}` });
  await shoot(phone, "05-chats-dark", { dark: true });
  // a call and a watch talk add turns to Nova's chat, so they come after the lists and chats
  await shoot(phone, "06-call", { args: ["-duskVoiceCall", "Nova", "-duskVoiceSay", "Morning! What needs me today?"], link: chat("Nova"), wait: 5000 });

  simctl("status_bar", phone.udid, "clear");
  simctl("ui", phone.udid, "appearance", "light");
  shutDown(phone);

  const watch = boot(WATCH, watchApp);
  await shoot(watch, "01-bots", { args: ["-duskWatchList", "YES", "-duskWatchSilent", "YES"], wait: 10_000 });
  // the watch listens first and shows a waiting question once it stops hearing anything
  await shoot(watch, "02-approve", { args: ["-duskWatchBot", "Echo", "-duskWatchSilent", "YES"], wait: 30_000 });
  await shoot(watch, "03-talk", { args: ["-duskWatchBot", "Nova", "-duskWatchSay", "Morning! What needs me today?", "-duskWatchSilent", "YES"], wait: 12_000 });
} finally {
  cleanUp();
}
