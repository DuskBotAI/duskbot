import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { exitWithoutNodeTeardown } from "./native-exit.mjs";

function fakeProcess(exitCode) {
  const proc = new EventEmitter();
  proc.exitCode = exitCode;
  proc.exits = [];
  proc.exited = new Promise((resolve) => { proc.reallyExit = (code) => { proc.exits.push(code); resolve(code); }; });
  return proc;
}

function fakeSession({ flush = async () => {} } = {}) {
  const one = { flushed: 0, cookieFlushes: 0 };
  one.flushStorageData = () => { one.flushed += 1; };
  one.cookies = { flushStore: async () => { one.cookieFlushes += 1; await flush(); } };
  return one;
}

function appWith(...sessions) {
  const app = new EventEmitter();
  return { app, created: () => { for (const one of sessions) app.emit("session-created", one); } };
}

function quit(app) {
  let prevented = false;
  app.emit("will-quit", { preventDefault: () => { prevented = true; } });
  return prevented;
}

test("will-quit flushes every session the app created, emits exit, then exits without node's teardown", async () => {
  const shown = fakeSession();
  const closedWindowPartition = fakeSession();
  const { app, created } = appWith(shown, closedWindowPartition);
  const proc = fakeProcess(undefined);
  const order = [];
  proc.on("exit", (code) => order.push(`exit ${code} after ${shown.cookieFlushes + closedWindowPartition.cookieFlushes} flushes`));
  exitWithoutNodeTeardown({ app, needed: () => true, proc });
  created();

  assert.equal(quit(app), true);
  assert.equal(await proc.exited, 0);
  assert.deepEqual(order, ["exit 0 after 2 flushes"]);
  assert.equal(shown.flushed, 1);
  assert.equal(closedWindowPartition.flushed, 1);
});

test("a quit that does not need it is left to electron's own shutdown", () => {
  const one = fakeSession();
  const { app, created } = appWith(one);
  const proc = fakeProcess(undefined);
  exitWithoutNodeTeardown({ app, needed: () => false, proc });
  created();

  assert.equal(quit(app), false);
  assert.equal(one.flushed, 0);
  assert.deepEqual(proc.exits, []);
});

test("the exit code set on process is kept", async () => {
  const { app, created } = appWith(fakeSession());
  const proc = fakeProcess(3);
  exitWithoutNodeTeardown({ app, needed: () => true, proc });
  created();
  quit(app);
  assert.equal(await proc.exited, 3);
});

test("a session that never finishes flushing does not hold the quit", async () => {
  const { app, created } = appWith(fakeSession({ flush: () => new Promise(() => {}) }));
  const proc = fakeProcess(undefined);
  const lines = [];
  exitWithoutNodeTeardown({ app, needed: () => true, proc, flushTimeoutMs: 20, log: (line) => lines.push(line) });
  created();
  quit(app);
  assert.equal(await proc.exited, 0);
  assert.deepEqual(lines, ["quit: session storage did not flush in time"]);
});

test("a failed flush is logged and the quit still ends the process", async () => {
  const { app, created } = appWith(fakeSession({ flush: async () => { throw new Error("disk full"); } }));
  const proc = fakeProcess(undefined);
  const lines = [];
  exitWithoutNodeTeardown({ app, needed: () => true, proc, log: (line) => lines.push(line) });
  created();
  quit(app);
  assert.equal(await proc.exited, 0);
  assert.deepEqual(lines, ["quit: session storage flush failed (disk full)"]);
});

test("a second will-quit during the flush is held too, so electron's own shutdown never runs, and flushes nothing more", async () => {
  const one = fakeSession();
  const { app, created } = appWith(one);
  const proc = fakeProcess(undefined);
  let asked = 0;
  exitWithoutNodeTeardown({ app, needed: () => { asked += 1; return asked === 1; }, proc });
  created();
  quit(app);
  assert.equal(quit(app), true);
  await proc.exited;
  assert.equal(one.flushed, 1);
  assert.deepEqual(proc.exits, [0]);
});
