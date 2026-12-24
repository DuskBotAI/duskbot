import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { heldUntilReleased } from "./held-until-released.mjs";

test("values delivered before the release wait and then apply in order; later ones apply at once", () => {
  const applied = [];
  const states = heldUntilReleased((value) => applied.push(value));
  states.deliver("restoring");
  states.deliver("connected");
  assert.deepEqual(applied, []);
  states.release();
  assert.deepEqual(applied, ["restoring", "connected"]);
  states.deliver("signed-out");
  assert.deepEqual(applied, ["restoring", "connected", "signed-out"]);
  states.release();
  assert.deepEqual(applied, ["restoring", "connected", "signed-out"]);
});

test("a launch restores the Cloud account while the local server starts, and applies its states only once the server is up", () => {
  const main = readFileSync(new URL("./main.mjs", import.meta.url), "utf8");
  const launch = main.indexOf("app.whenReady().then");
  const restore = main.indexOf("cloudAccountStarted = ensureCloudAccount().start()", launch);
  const serverWait = main.indexOf("const startup = startPackagedAlongsideVps", launch);
  const serverMark = main.indexOf('startupTrace.mark(serverReady ? "server" : "server-failed")', launch);
  const release = main.indexOf("accountStates.release()", launch);
  assert.ok(launch > 0 && restore > launch && serverWait > restore, "the restore starts before the server is awaited");
  assert.ok(release > serverMark, "account states apply after the server is up");
  assert.equal(main.indexOf("cloudAccountStarted = ensureCloudAccount().start()", restore + 1), -1, "the restore starts once");
  assert.match(main, /onState: state => accountStates\.deliver\(state\)/);
});
