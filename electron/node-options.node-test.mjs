import { test } from "node:test";
import assert from "node:assert/strict";
import { splitNodeOptions, withoutNodePreloads } from "./node-options.mjs";

test("module preloads are dropped in both spellings, other options stay", () => {
  const env = { PATH: "x", NODE_OPTIONS: "--max-old-space-size=4096 --import ./instrument.mjs --require=./.pnp.cjs -r ts-node/register --experimental-loader=./l.mjs --loader ./x.mjs --use-system-ca" };
  assert.deepEqual(withoutNodePreloads(env), { PATH: "x", NODE_OPTIONS: "--max-old-space-size=4096 --use-system-ca" });
  assert.equal(env.NODE_OPTIONS.includes("--import"), true);
});

test("an environment with only preloads loses NODE_OPTIONS; one without any is returned as is", () => {
  assert.deepEqual(withoutNodePreloads({ NODE_OPTIONS: "--import \".\\\\My Tools\\\\hook.mjs\"" }), {});
  const plain = { NODE_OPTIONS: "--max-old-space-size=2048" };
  assert.equal(withoutNodePreloads(plain), plain);
  const none = { PATH: "x" };
  assert.equal(withoutNodePreloads(none), none);
});

test("quoted values keep their spaces when they are kept", () => {
  assert.deepEqual(splitNodeOptions("--title \"dusk bot\"  --import x"), ["--title", "dusk bot", "--import", "x"]);
  assert.equal(withoutNodePreloads({ NODE_OPTIONS: "--title \"dusk bot\" --import x" }).NODE_OPTIONS, "--title \"dusk bot\"");
});

test("preloads by absolute path or file: URL stay, so a company proxy agent still reaches the children", () => {
  const env = { NODE_OPTIONS: "--require C:\\corp\\global-agent.js --import=file:///C:/corp/hook.mjs -r /opt/corp/agent.js --import ./local.mjs --require global-agent/bootstrap" };
  assert.deepEqual(splitNodeOptions(withoutNodePreloads(env).NODE_OPTIONS),
    ["--require", "C:\\corp\\global-agent.js", "--import=file:///C:/corp/hook.mjs", "-r", "/opt/corp/agent.js"]);
  const quoted = { NODE_OPTIONS: "--require \"C:\\\\Program Files\\\\corp\\\\agent.js\"" };
  assert.equal(withoutNodePreloads(quoted), quoted);
});
