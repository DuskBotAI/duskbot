// quitting with a webrtc link open hung the app. node-datachannel's peers must be closed (ndc.cleanup) before node
// tears down, so the link's close is bounded and the quit waits for it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { closeThenRelease } from "./vps-link-rtc.mjs";

test("a link close that hangs still releases the peers within its bound", async () => {
  let released = 0;
  const close = closeThenRelease(() => new Promise(() => {}), () => { released += 1; }, 20);
  const started = Date.now();
  await close();
  assert.equal(released, 1);
  assert.ok(Date.now() - started < 1000);
});

test("the peers are released after a close that finishes, and only once for repeated calls", async () => {
  const order = [];
  const close = closeThenRelease(async () => { order.push("close"); }, () => order.push("release"), 5000);
  await Promise.all([close(), close()]);
  await close();
  assert.deepEqual(order, ["close", "release"]);
});

test("a close that throws still releases the peers", async () => {
  let released = false;
  await closeThenRelease(() => { throw new Error("gone"); }, () => { released = true; }, 5000)();
  assert.equal(released, true);
});

test("the quit waits for the link's close inside its bounded cleanup", () => {
  const main = readFileSync(new URL("./main.mjs", import.meta.url), "utf8");
  const quit = main.slice(main.indexOf('app.on("before-quit"'), main.indexOf("function releaseDesktopDataDirLease"));
  assert.doesNotMatch(quit, /void vpsLink\.close\(\)/);
  const cleanup = quit.slice(quit.indexOf("const ownedHelperCleanup"), quit.indexOf("const cleanup ="));
  assert.match(cleanup, /vpsLink\.close\(\)/);
  assert.match(cleanup, /CUA_STOP_TIMEOUT_MS/);
  const link = readFileSync(new URL("./vps-link-main.mjs", import.meta.url), "utf8");
  assert.match(link, /link\.close = closeThenRelease\(/);
});
