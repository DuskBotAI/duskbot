// the cloud relay on a network where the better ways already failed: it joins their second try instead of waiting for
// each one to time out in turn, and it is never dialled while a way that has not failed here can still connect
import assert from "node:assert/strict";
import test from "node:test";

import { orderedConnect } from "./vps-link-direct.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref());

/** a way whose behaviour the test changes between dials: { ms, ok } */
function way(name, log, behave) {
  return { name, behave, connect: async () => {
    const { ms, ok } = behave;
    log.push(name);
    await wait(ms);
    if (!ok) throw Object.assign(new Error(`${name} blocked`), { code: "ETIMEDOUT" });
    return { name, close() { log.push(`closed ${name}`); } };
  } };
}

/** ssh and 443 fail at once on the first dial, so this network remembers them as failed */
async function blockedNetwork(extra = []) {
  const log = [];
  const ssh = way("ssh", log, { ms: 0, ok: false }), wss = way("wss", log, { ms: 0, ok: false }), cloud = way("cloud", log, { ms: 50, ok: true });
  const connect = orderedConnect([ssh, wss, ...extra.map((one) => way(one.name, log, one.behave)), cloud], { network: () => "jio" });
  assert.equal((await connect()).via, "cloud");
  log.length = 0;
  return { connect, log, ssh, wss, cloud };
}

const timed = async (promise) => {
  const at = performance.now();
  const link = await Promise.race([promise, sleep(10_000).then(() => ({ via: "nothing in 10 s" }))]);
  return { link, ms: Math.round(performance.now() - at) };
};

test("ssh and 443 failed here and now hang: the cloud relay connects within a few seconds", async (t) => {
  const { connect, log, ssh, wss } = await blockedNetwork();
  ssh.behave.ms = 20_000;
  wss.behave.ms = 15_000;
  const { link, ms } = await timed(connect());
  t.diagnostic(`time to connect: ${ms} ms`);
  assert.equal(link.via, "cloud");
  assert.ok(ms < 6000, `took ${ms} ms`);
  assert.deepEqual(log.filter((one) => !one.startsWith("closed")), ["ssh", "wss", "cloud"], "the failed ways are tried again, together");
});

test("a failed way that fails again at once lets the cloud relay start at once", async () => {
  const { connect, ssh, wss } = await blockedNetwork();
  ssh.behave.ms = 10;
  wss.behave.ms = 10;
  const { link, ms } = await timed(connect());
  assert.equal(link.via, "cloud");
  assert.ok(ms < 500, `took ${ms} ms`);
});

test("a fresh way connects while the failed ones hang: the cloud relay is not dialled", async () => {
  const log = [];
  const ssh = way("ssh", log, { ms: 0, ok: false }), wss = way("wss", log, { ms: 0, ok: false }), cf = way("cf", log, { ms: 0, ok: true }), cloud = way("cloud", log, { ms: 0, ok: true });
  let network = "jio";
  const connect = orderedConnect([ssh, wss, cf, cloud], { network: () => network });
  assert.equal((await connect()).via, "cf");
  ssh.behave.ms = 20_000;
  wss.behave.ms = 15_000;
  cf.behave.ms = 2000;
  log.length = 0;
  assert.equal((await connect()).via, "cf");
  assert.deepEqual(log, ["cf"], "ssh and 443 wait their turn after the fresh way; the cloud relay is never dialled");
  network = "home";
  ssh.behave.ms = 3000;
  ssh.behave.ok = false;
  wss.behave.ms = 3000;
  wss.behave.ok = false;
  log.length = 0;
  assert.equal((await connect()).via, "cf");
  assert.ok(!log.includes("cloud"));
});

test("a failed way that is back connects inside the cloud relay's head start: the cloud relay is not dialled", async () => {
  const { connect, log, ssh } = await blockedNetwork();
  ssh.behave.ok = true;
  ssh.behave.ms = 300;
  assert.equal((await connect()).via, "ssh");
  await sleep(2000);
  assert.ok(!log.includes("cloud"));
});

test("the cloud relay connects first but a better way follows within the grace: the better one wins, the cloud link is closed", async () => {
  const { connect, log, ssh } = await blockedNetwork();
  ssh.behave.ok = true;
  ssh.behave.ms = 2500;
  assert.equal((await connect()).via, "ssh");
  await sleep(50);
  assert.ok(log.includes("cloud") && log.includes("closed cloud"));
});

test("better() never dials the cloud relay, even on a network where everything above it failed", async () => {
  const { connect, log } = await blockedNetwork();
  assert.equal(await connect.better("cloud"), null);
  assert.deepEqual(log, ["ssh", "wss"]);
});
