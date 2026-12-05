import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const main = readFileSync(new URL("./main.mjs", import.meta.url), "utf8");
const link = readFileSync(new URL("./vps-link-main.mjs", import.meta.url), "utf8");

test("the quit waits for the link's close inside its bounded cleanup", () => {
  const quit = main.slice(main.indexOf('app.on("before-quit"'), main.indexOf("function releaseDesktopDataDirLease"));
  assert.doesNotMatch(quit, /void vpsLink\.close\(\)/);
  const cleanup = quit.slice(quit.indexOf("const ownedHelperCleanup"), quit.indexOf("const cleanup ="));
  assert.match(cleanup, /vpsLink\.close\(\)/);
  assert.match(cleanup, /CUA_STOP_TIMEOUT_MS/);
});

test("node-datachannel's leftover peers and channels are never torn down by node at quit", () => {
  assert.match(main, /exitWithoutNodeTeardown\(\{ app, needed: \(\) => vpsLink\.triedDirect\(\)/);
  // ndc.cleanup() crashes in DataChannelWrapper::CloseAll on channels a failed attempt already closed (0.33.6)
  assert.doesNotMatch(link, /\.cleanup\(/);
});
