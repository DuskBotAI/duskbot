import assert from "node:assert/strict";
import { createHash, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";

import { createPolicyGuard, POLICY_SOURCES } from "./app-update.mjs";
import { createUpdateNotice } from "./update-notice.mjs";

function setup(answer, extra = {}) {
  const notes = [], opened = [];
  let saved = null;
  const notice = createUpdateNotice({
    request: async () => new Response(JSON.stringify(answer), { status: 200 }),
    notify: note => notes.push(note),
    open: url => opened.push(url),
    memory: { read: () => saved, write: value => { saved = value; } },
    ...extra,
  });
  return { notice, notes, opened };
}

const { privateKey } = generateKeyPairSync("ed25519");
const keys = [{ kid: "test-desk", x: createPublicKey(privateKey).export({ format: "jwk" }).x }];
function policyDoc(policy) {
  const body = JSON.stringify(policy);
  const head = `r1.test-desk.${Buffer.from(JSON.stringify({ v: 1, kind: "update-policy", name: "update-policy", version: String(policy.serial), sha256: createHash("sha256").update(body).digest("hex"), signedAt: 1 })).toString("base64url")}`;
  return JSON.stringify({ body, signature: `${head}.${sign(null, Buffer.from(head), privateKey).toString("base64url")}` });
}

test("a newer release is told once, and clicking opens the download page", async () => {
  const { notice, notes, opened } = setup({ current: "0.1.141", install: "desktop", available: true, latest: "0.1.150", releaseUrl: "https://dusk.bot/download" });
  assert.equal(await notice.check(), "0.1.150");
  assert.equal(await notice.check(), null);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].title, "dusk bot 0.1.150 is available");
  notes[0].click();
  assert.deepEqual(opened, ["https://dusk.bot/download"]);
});

test("nothing is told for an up-to-date app, another install kind or a link off dusk.bot", async () => {
  for (const answer of [
    { install: "desktop", available: false },
    { install: "docker", available: true, latest: "0.1.150", releaseUrl: "https://dusk.bot/download" },
    { install: "desktop", available: true, latest: "0.1.150", releaseUrl: "https://evil.example/download" },
  ]) {
    const { notice, notes } = setup(answer);
    assert.equal(await notice.check(), null);
    assert.equal(notes.length, 0);
  }
});

test("a failing server is logged, never thrown", async () => {
  const lines = [];
  const notice = createUpdateNotice({ request: async () => { throw new Error("down"); }, notify: () => assert.fail(), open: () => {}, memory: { read: () => null, write: () => {} }, log: line => lines.push(line) });
  assert.equal(await notice.check(), null);
  assert.match(lines[0], /down/);
});

test("a release the signed policy holds back from this install is not told, and is told once the rollout reaches it", async () => {
  const routes = new Map([[POLICY_SOURCES[1], policyDoc({ serial: 1, floor: null, blocked: [], rollout: { "0.1.150": 20 } })]]);
  const fetchImpl = async url => routes.has(url) ? new Response(routes.get(url), { status: 200 }) : new Response("no", { status: 404 });
  const answer = { current: "0.1.141", install: "desktop", available: true, latest: "0.1.150", releaseUrl: "https://dusk.bot/download" };
  const lines = [];
  const outside = setup(answer, { held: createPolicyGuard({ fetchImpl, keys, bucket: () => 80 }).held, log: line => lines.push(line) });
  assert.equal(await outside.notice.check(), null);
  assert.equal(await outside.notice.check(), null);
  assert.equal(outside.notes.length, 0);
  assert.equal(outside.opened.length, 0);
  assert.deepEqual(lines, ["update notice: 0.1.150 is held back (rollout)"]);
  const inside = setup(answer, { held: createPolicyGuard({ fetchImpl, keys, bucket: () => 5 }).held });
  assert.equal(await inside.notice.check(), "0.1.150");
  routes.set(POLICY_SOURCES[1], policyDoc({ serial: 2, floor: null, blocked: [] }));
  assert.equal(await outside.notice.check(), "0.1.150");
  assert.equal(outside.notes.length, 1);
});

test("a paused or blocked release is not told, and a policy no source gives holds nothing back", async () => {
  const answer = { current: "0.1.141", install: "desktop", available: true, latest: "0.1.150", releaseUrl: "https://dusk.bot/download" };
  for (const policy of [{ serial: 3, floor: null, blocked: [], paused: true }, { serial: 3, floor: null, blocked: ["0.1.150"] }]) {
    const fetchImpl = async url => url === POLICY_SOURCES[0] ? new Response(policyDoc(policy), { status: 200 }) : new Response("no", { status: 404 });
    const { notice, notes } = setup(answer, { held: createPolicyGuard({ fetchImpl, keys, bucket: () => 0 }).held });
    assert.equal(await notice.check(), null);
    assert.equal(notes.length, 0);
  }
  const offline = setup(answer, { held: createPolicyGuard({ fetchImpl: async () => { throw new Error("offline"); }, keys, bucket: () => 99 }).held });
  assert.equal(await offline.notice.check(), "0.1.150");
});
