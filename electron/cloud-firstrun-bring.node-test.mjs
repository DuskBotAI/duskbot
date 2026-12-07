import assert from "node:assert/strict";
import { test } from "node:test";
import { botsFor, findsFrom, installCloudFirstRunBring } from "./cloud-firstrun-bring.mjs";

const bot = (name, extra = {}) => ({ name, title: "", description: "", instructions: "x", memories: ["a"], userFacts: ["b"], skills: [{ name: "s" }], routines: [], apps: [], ...extra });
const LOOK = { apps: [
  { source: "openclaw", app: "OpenClaw", where: "~/.openclaw", channels: ["telegram"], unreadable: ["~/.openclaw/broken.json"], bots: [bot("Scout", { channelRef: "openclaw:/Users/me/.openclaw" }), bot("Ledger")] },
  { source: "claudeCode", app: "Claude Code", where: "~/.claude", channels: [], unreadable: [], bots: [bot("Reviewer")] },
] };
const DETECTION = {
  skills: [{ name: "a", source: "claudeCode" }, { name: "b", source: "cursor" }], tools: [{ name: "t", source: "claudeCode" }],
  memory: [{ source: "claudeCode", files: 1, notes: 9 }], activity: { openclaw: 1000, claudeCode: 2000 }, usage: { claudeCode: 6 },
};

test("finds are one per app, by name and count, a tool with its own agents counted once", () => {
  const finds = findsFrom({ look: LOOK, detection: DETECTION });
  assert.deepEqual(finds.map((find) => find.id), ["bots:openclaw", "bots:claude-code", "setup:cursor"]);
  const claude = finds[1];
  assert.equal(claude.source, "claudeCode");
  assert.deepEqual(claude.amount, { notes: 9, skills: 2, tools: 1, bots: 1, memories: 2, routines: 0 });
  assert.equal(finds[0].amount.bots, 2);
  assert.doesNotMatch(JSON.stringify(finds), /\.openclaw|Users|broken|telegram/);
});

test("nothing found is no finds", () => {
  assert.deepEqual(findsFrom({ look: null, detection: null }), []);
});

test("bots handed to the page carry no folder, unreadable file or chat app link", () => {
  const apps = botsFor(LOOK, ["bots:openclaw"]);
  assert.equal(apps.length, 1);
  assert.deepEqual(apps[0].bots.map((one) => one.name), ["Scout", "Ledger"]);
  assert.doesNotMatch(JSON.stringify(apps), /\.openclaw|Users|broken|telegram|channelRef/);
});

function harness({ page = true, acceptFails = false } = {}) {
  const handlers = new Map();
  const calls = [];
  const accepted = [];
  const localRequest = async (route, init = {}) => {
    calls.push({ route, method: init.method ?? "GET", body: init.body ? JSON.parse(init.body) : undefined });
    const body = route === "/api/setup-import/bots" ? LOOK : route === "/api/setup-import" && !init.method ? DETECTION
      : route === "/api/bots?messages=0" ? { bots: [{ id: "first" }, { id: "chief", chiefOfStaff: true }] }
        : { skills: { added: ["a", "b"], skipped: [] }, tools: { added: ["t"], skipped: [] }, memory: { added: 9 } };
    return new Response(JSON.stringify(body), { status: 200 });
  };
  installCloudFirstRunBring({ ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) }, cloudPage: () => page, localRequest,
    accept: async (from) => { if (acceptFails) throw new Error("nothing to move"); accepted.push(from); } });
  return { invoke: (channel, ...args) => handlers.get(channel)({}, ...args), calls, accepted };
}

test("only My Cloud's page may ask", async () => {
  const { invoke, calls } = harness({ page: false });
  await assert.rejects(async () => invoke("cloud-bring:finds"), /only available/);
  await assert.rejects(async () => invoke("cloud-bring:bring", { ids: ["setup:cursor"], move: true }), /only available/);
  assert.equal(calls.length, 0);
});

test("bringing: the tools' things into this computer first, then the move's yes, and the chosen apps' bots back", async () => {
  const { invoke, calls, accepted } = harness();
  const result = await invoke("cloud-bring:bring", { ids: ["bots:claude-code", "bots:openclaw", "../etc", "setup:nope"], move: true });
  const post = calls.find((call) => call.method === "POST");
  assert.deepEqual(post.body, { skills: true, tools: true, sources: ["claudeCode"], memory: true, memoryBot: "chief" });
  assert.deepEqual(accepted, ["prompt"]);
  assert.equal(result.moved, true);
  assert.deepEqual(result.apps.map((app) => app.app), ["OpenClaw", "Claude Code"]);
  assert.deepEqual(result.setup, { skills: 2, tools: 1, notes: 9, failed: false });
});

test("no move unless asked, and a refused move is said, not thrown", async () => {
  const quiet = harness();
  assert.equal((await quiet.invoke("cloud-bring:bring", { ids: ["bots:openclaw"], move: false })).moved, false);
  assert.deepEqual(quiet.accepted, []);
  assert.equal(quiet.calls.some((call) => call.method === "POST"), false);
  const refused = harness({ acceptFails: true });
  assert.equal((await refused.invoke("cloud-bring:bring", { ids: ["setup:cursor"], move: true })).moved, false);
});
