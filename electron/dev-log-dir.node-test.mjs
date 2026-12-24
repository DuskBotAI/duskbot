import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { desktopLogDir } from "./dev-log-dir.mjs";

// expected paths through join: windows writes them with backslashes
const logs = "/Users/p/Library/Logs/duskbot", home = "/Users/p";

test("a dev or test run never writes into the installed app's logs folder; the installed app keeps it", () => {
  assert.equal(desktopLogDir({ packaged: true, logs, env: { DUSK_LOG_DIR: "/x" }, home }), logs, "the installed app ignores the dev overrides");
  assert.equal(desktopLogDir({ packaged: false, logs, env: { DUSK_LOG_DIR: "/t/logs", DUSK_DATA_DIR: "/t/data" }, home }), "/t/logs");
  assert.equal(desktopLogDir({ packaged: false, logs, env: { DUSK_DATA_DIR: "/t/data" }, userDataDir: "/t/ud", home }), join("/t/data/logs"));
  assert.equal(desktopLogDir({ packaged: false, logs, env: { HOME: home }, userDataDir: "/t/ud", home }), join("/t/ud/logs"));
  assert.equal(desktopLogDir({ packaged: false, logs, env: { HOME: "/tmp/run/home" }, home }), join("/tmp/run/home/.duskbot/logs"), "a temp HOME's own");
  assert.equal(desktopLogDir({ packaged: false, logs, env: { HOME: home }, home }), join("/Users/p/Library/Logs/duskbot-dev"), "the person's own dev app: beside it");
  for (const env of [{}, { HOME: home }, { HOME: "/tmp/h" }, { DUSK_DATA_DIR: "/d" }]) assert.notEqual(desktopLogDir({ packaged: false, logs, env, home }), logs, JSON.stringify(env));
});
