import assert from "node:assert/strict";
import { test } from "node:test";

import { answerHarnessProxy } from "./harness-proxy.mjs";

const answering = (resolveProxy) => (proc, raw) => answerHarnessProxy(proc, raw, { defaultSession: { resolveProxy } });

function child() {
  const sent = [];
  let arrived;
  const next = new Promise((resolve) => { arrived = resolve; });
  return { sent, next, postMessage(message) { sent.push(message); arrived(message); } };
}

test("answers the harness with Chromium's resolution for the origin only", async () => {
  const asked = [];
  const receive = answering(async (url) => { asked.push(url); return "PROXY proxy.corp:8080; DIRECT"; });
  const proc = child();
  assert.equal(receive(proc, { type: "duskbot:resolve-proxy", requestId: "r1", url: "https://models.dev/api.json?x=1" }), true);
  assert.deepEqual(await proc.next, { type: "duskbot:resolve-proxy-result", requestId: "r1", rule: "PROXY proxy.corp:8080; DIRECT" });
  assert.deepEqual(asked, ["https://models.dev/"]);
});

test("answers null without asking for a url that is not http(s), and when resolving fails", async () => {
  const asked = [];
  const receive = answering(async (url) => { asked.push(url); throw new Error("not ready"); });
  for (const [url, requestId] of [["file:///etc/passwd", "a"], ["not a url", "b"], ["https://models.dev/", "c"]]) {
    const proc = child();
    assert.equal(receive(proc, { type: "duskbot:resolve-proxy", requestId, url }), true);
    assert.deepEqual(await proc.next, { type: "duskbot:resolve-proxy-result", requestId, rule: null });
  }
  assert.deepEqual(asked, ["https://models.dev/"]);
});

test("leaves other messages to other handlers and ignores one without an id", () => {
  const receive = answering(() => "DIRECT");
  const proc = child();
  assert.equal(receive(proc, { type: "duskbot:companion-endpoints", requestId: "x" }), false);
  assert.equal(receive(proc, null), false);
  assert.equal(receive(proc, { type: "duskbot:resolve-proxy", url: "https://models.dev/" }), true);
  assert.deepEqual(proc.sent, []);
});
