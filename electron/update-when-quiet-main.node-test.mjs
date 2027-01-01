import assert from "node:assert/strict";
import test from "node:test";

import { quietNow } from "./app-update.mjs";
import { ownServerFailure, quietSignals } from "./update-when-quiet-main.mjs";

const page = (url) => ({ isDestroyed: () => false, isVisible: () => true, isMinimized: () => false, webContents: { getURL: () => url } });
const powerMonitor = { getSystemIdleTime: () => 0, getSystemIdleState: () => "active", on() {} };
const unreachable = async () => { throw new Error("no server"); };

function world({ url, remote = null }) {
  const win = page(url), failurePages = new WeakSet([win]);
  const failure = ownServerFailure({ ending: () => false, failurePages, remote: () => remote });
  const signals = quietSignals({ focused: () => true, powerMonitor, window: () => win, lastInput: () => Date.now(), local: unreachable, place: () => null,
    cloudFetch: unreachable, asleep: () => true, busy: () => null, serverFailed: () => failure.shown(win) });
  return { failure, signals };
}

test("a failed own server with the window on another place waits for the person to step away", async () => {
  const { failure, signals } = world({ url: "https://cloud.dusk.bot/", remote: { id: "my-cloud" } });
  failure.gaveUp();
  assert.equal(await quietNow(signals), false);
});

test("a failed own server whose failure page is on screen installs at once", async () => {
  const { failure, signals } = world({ url: "data:text/html,failed" });
  assert.equal(await quietNow(signals), false, "the page alone, before the server gave up, is not enough");
  failure.gaveUp();
  assert.equal(await quietNow(signals), true);
  failure.recovered();
  assert.equal(await quietNow(signals), false);
});

test("a server that gives up while the app quits is not a failure", () => {
  const win = page("data:text/html,failed");
  const failure = ownServerFailure({ ending: () => true, failurePages: new WeakSet([win]), remote: () => null });
  assert.equal(failure.gaveUp(), false);
  assert.equal(failure.shown(win), false);
});
