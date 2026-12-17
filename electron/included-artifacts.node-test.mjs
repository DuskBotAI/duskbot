import assert from "node:assert/strict";
import test from "node:test";
import { artifactsEnabled, createDesktopIncludedArtifacts, createIncludedArtifactsSync } from "./included-artifacts.mjs";

const signedIn = (deviceId = "dev-1") => ({ status: "connected", deviceId });

function fixture(answers) {
  let clock = 1_000_000;
  const sent = [], timers = [];
  const sync = createIncludedArtifactsSync({
    fetchAccess: async () => { const next = answers.shift(); if (next instanceof Error) throw next; return next ?? null; },
    send: (access, note) => sent.push(note ? { access, ...note } : { access }),
    failed: () => sent.push({ failed: true }),
    now: () => clock,
    setTimer: (fn, ms) => { const timer = { fn, ms }; timers.push(timer); return timer; },
    clearTimer: timer => { const at = timers.indexOf(timer); if (at >= 0) timers.splice(at, 1); },
  });
  return { sync, sent, timers, tick: ms => { clock += ms; } };
}

test("hands a signed-in desktop's token to the server and fetches a new one ten minutes before it ends", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }, { url: "https://artifacts.test", token: "t2", expiresAt: 1_000_000 + 7_200_000 }]);
  await f.sync.onState(signedIn());
  assert.deepEqual(f.sent, [{ access: { url: "https://artifacts.test", token: "t1" } }]);
  assert.equal(f.timers.length, 1);
  assert.equal(f.timers[0].ms, 3_600_000 - 600_000);
  await f.sync.onState(signedIn());
  assert.equal(f.sent.length, 1);
  const renew = f.timers.shift();
  renew.fn();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.sent.at(-1), { access: { url: "https://artifacts.test", token: "t2" } });
});

test("a sign-out clears the server's token and stops renewing", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }]);
  await f.sync.onState(signedIn());
  await f.sync.onState({ status: "signed-out" });
  assert.deepEqual(f.sent.at(-1), { access: null });
  assert.equal(f.timers.length, 0);
});

test("artifacts off at the account service: the server is told they aren't offered, and asked again only every five minutes", async () => {
  const f = fixture([null, { url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }]);
  await f.sync.onState(signedIn());
  assert.deepEqual(f.sent, [{ access: null, offered: false }]);
  await f.sync.onState(signedIn());
  assert.equal(f.sent.length, 1);
  assert.equal(f.timers.length, 1);
  assert.equal(f.timers[0].ms, 5 * 60_000);
  // production turned artifacts on meanwhile: the running app picks it up without a restart
  f.timers.shift().fn();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.sent.at(-1), { access: { url: "https://artifacts.test", token: "t1" } });
});

test("the server's own ask (no token, or Try again) is always answered, and reaches the account service at most every ten seconds", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }, { url: "https://artifacts.test", token: "t2", expiresAt: 1_000_000 + 3_600_000 }]);
  assert.equal(f.sync.receive({ type: "something-else" }), false);
  assert.equal(f.sync.receive({ type: "duskbot:artifacts-refresh" }), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.sent, [{ access: null }]);
  await f.sync.onState(signedIn());
  f.sync.receive({ type: "duskbot:artifacts-refresh" });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.sent.at(-1), { access: { url: "https://artifacts.test", token: "t1" } });
  f.tick(10_000);
  f.sync.receive({ type: "duskbot:artifacts-refresh" });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.sent.at(-1), { access: { url: "https://artifacts.test", token: "t2" } });
});

const settle = () => new Promise(resolve => setImmediate(resolve));

test("signed in, token ran out and the account service can't be reached: the server hears 'failed' at once, never null", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }, new Error("offline"), new Error("offline")]);
  await f.sync.onState(signedIn());
  f.tick(8 * 3_600_000);
  f.sync.receive({ type: "duskbot:artifacts-refresh" });
  await settle();
  assert.deepEqual(f.sent.at(-1), { failed: true });
  // asked again within ten seconds: still not null
  f.sync.receive({ type: "duskbot:artifacts-refresh" });
  await settle();
  assert.deepEqual(f.sent.at(-1), { failed: true });
  assert.equal(f.sent.some(m => "access" in m && m.access === null), false);
});

test("a held token or refusal is only ever replayed to the sign-in it belongs to", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "tA", expiresAt: 1_000_000 + 3_600_000 }, new Error("offline")]);
  await f.sync.onState(signedIn("dev-A"));
  // account B signs in; its fetch fails: A's token must not reach the server
  await f.sync.onState(signedIn("dev-B"));
  f.sent.length = 0;
  f.sync.receive({ type: "duskbot:artifacts-refresh" });
  await settle();
  f.sync.serverStarted();
  assert.equal(f.sent.some(m => m.access?.token === "tA"), false);
  assert.deepEqual(f.sent, [{ failed: true }]);
});

test("a restarted server is told again that artifacts aren't offered", async () => {
  const f = fixture([null]);
  await f.sync.onState(signedIn());
  f.sync.serverStarted();
  assert.deepEqual(f.sent, [{ access: null, offered: false }, { access: null, offered: false }]);
});

test("after a sleep past the renewal, waking renews at once", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }, { url: "https://artifacts.test", token: "t2", expiresAt: 1_000_000 + 9_000_000 }]);
  await f.sync.onState(signedIn());
  f.sync.resumed();
  assert.equal(f.sent.length, 1);
  f.tick(8 * 3_600_000);
  f.sync.resumed();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.sent.at(-1), { access: { url: "https://artifacts.test", token: "t2" } });
});

test("offline: tries again in a minute", async () => {
  const f = fixture([new Error("offline")]);
  await f.sync.onState(signedIn());
  assert.deepEqual(f.sent, []);
  assert.equal(f.timers[0].ms, 60_000);
});

test("a restarted server gets the held token again while it is still good", async () => {
  const f = fixture([{ url: "https://artifacts.test", token: "t1", expiresAt: 1_000_000 + 3_600_000 }]);
  await f.sync.onState(signedIn());
  f.sync.serverStarted();
  assert.equal(f.sent.length, 2);
  f.tick(3_700_000);
  f.sync.serverStarted();
  assert.equal(f.sent.length, 2);
});

test("Artifacts are on unless DUSK_ARTIFACTS is 0", () => {
  assert.equal(artifactsEnabled({}), true);
  assert.equal(artifactsEnabled({ DUSK_ARTIFACTS: "0" }), false);
  assert.equal(artifactsEnabled({ DUSK_ARTIFACTS: "1" }), true);
});

test("Artifacts off: the desktop sync never asks for a token or messages the server", async () => {
  let asked = 0, posted = 0;
  const sync = createDesktopIncludedArtifacts({
    account: () => ({ artifactsAccess: async () => { asked += 1; return { url: "https://artifacts.dusk.bot", token: "t", expiresAt: Date.now() + 3_600_000 }; } }),
    server: () => ({ postMessage: () => { posted += 1; } }), log: () => {}, enabled: false,
  });
  await sync.onState(signedIn());
  sync.serverStarted();
  assert.deepEqual([asked, posted, sync.url()], [0, 0, null]);
});

test("Artifacts on: the desktop sync hands the signed-in token to the server", async () => {
  const posted = [];
  const sync = createDesktopIncludedArtifacts({
    account: () => ({ artifactsAccess: async () => ({ url: "https://artifacts.dusk.bot", token: "t", expiresAt: Date.now() + 3_600_000 }) }),
    server: () => ({ postMessage: (message) => posted.push(message) }), log: () => {}, enabled: true,
  });
  await sync.onState(signedIn());
  sync.close();
  assert.deepEqual(posted, [{ type: "duskbot:included-artifacts", access: { url: "https://artifacts.dusk.bot", token: "t" } }]);
  assert.equal(sync.url(), "https://artifacts.dusk.bot");
});
