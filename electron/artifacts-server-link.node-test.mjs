import assert from "node:assert/strict";
import test from "node:test";
import { createArtifactsServerLink } from "./artifacts-server-link.mjs";

const GRANT = `dusk_ag_${"g".repeat(43)}`;

function fixture({ status, stuck = false, state = { status: "connected", account: { id: "acct-1" } }, grant = { origin: "https://dusk.test", grant: GRANT, account: "acct-1" } } = {}) {
  let clock = 1_000_000;
  const calls = [], grants = [];
  let held = status ?? { server: "srv_0123456789abcdef", linked: false, account: null, refused: false };
  const server = {
    key: "server:https://vps.test", kind: "server", label: "My VPS",
    call: async (method, route, body) => {
      calls.push({ method, route, body });
      if (method === "GET") return { ok: true, status: 200, body: held };
      if (!stuck) held = { ...held, linked: true, account: body.account };
      return { ok: true, status: 200, body: { ...held, working: true } };
    },
  };
  const cloud = { key: "cloud:https://cloud.test", kind: "cloud", label: "My Cloud", call: async () => { throw new Error("a Cloud home is never linked this way"); } };
  const link = createArtifactsServerLink({
    places: () => [cloud, server],
    account: () => ({ state: () => state, artifactsServerGrant: async (key, name) => { grants.push({ key, name }); return grant; } }),
    now: () => clock, timers: false, enabled: true,
  });
  return { link, calls, grants, tick: (ms) => { clock += ms; } };
}

test("links an unlinked own server with a grant for the key it keeps, and never a Cloud", async () => {
  const f = fixture();
  assert.deepEqual(await f.link.pass(), { linked: 1 });
  assert.deepEqual(f.grants, [{ key: "srv_0123456789abcdef", name: "My VPS" }]);
  assert.deepEqual(f.calls.at(-1), { method: "PUT", route: "/api/artifacts/link", body: { origin: "https://dusk.test", grant: GRANT, account: "acct-1" } });
  // linked to this account now: the next pass only asks
  assert.deepEqual(await f.link.pass(), { linked: 0 });
  assert.equal(f.grants.length, 1);
});

test("a server linked to this account is left alone; one linked to another account follows this one", async () => {
  const mine = fixture({ status: { server: "srv_0123456789abcdef", linked: true, account: "acct-1", refused: false } });
  assert.deepEqual(await mine.link.pass(), { linked: 0 });
  assert.equal(mine.grants.length, 0);
  const other = fixture({ status: { server: "srv_0123456789abcdef", linked: true, account: "acct-2", refused: false } });
  assert.deepEqual(await other.link.pass(), { linked: 1 });
});

test("signed out, or artifacts off at the account service: nothing is linked", async () => {
  const out = fixture({ state: { status: "signed-out" } });
  assert.deepEqual(await out.link.pass(), { linked: 0 });
  assert.equal(out.calls.length, 0);
  const off = fixture({ grant: null });
  assert.deepEqual(await off.link.pass(), { linked: 0 });
  assert.ok(!off.calls.some((c) => c.method === "PUT"));
});

test("a server whose link does not hold is linked again at most hourly, unless the person asks", async () => {
  const f = fixture({ stuck: true });
  await f.link.pass();
  assert.equal(f.grants.length, 1);
  f.tick(60_000);
  await f.link.pass();
  assert.equal(f.grants.length, 1);
  await f.link.now();
  assert.equal(f.grants.length, 2);
  f.tick(60 * 60_000);
  await f.link.pass();
  assert.equal(f.grants.length, 3);
});

test("a new sign-in passes at once; the same one again does nothing", async () => {
  const f = fixture();
  f.link.accountChanged("acct-1");
  await new Promise((resolve) => setImmediate(resolve));
  await f.link.pass();
  assert.equal(f.grants.length, 1);
  const calls = f.calls.length;
  f.link.accountChanged("acct-1");
  assert.equal(f.calls.length, calls);
});
