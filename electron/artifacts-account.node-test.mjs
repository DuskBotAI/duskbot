import assert from "node:assert/strict";
import test from "node:test";
import { artifactsServerGrant, artifactsToken } from "./artifacts-account.mjs";

const GRANT = `dusk_ag_${"g".repeat(43)}`;
const TOKEN = `dusk_ar_payload.${"s".repeat(86)}`;
const notFound = async () => { throw Object.assign(new Error("not found"), { status: 404 }); };

test("a server's grant: asked for this sign-in's account only, and checked", async () => {
  const asked = [];
  const post = async (route, body) => { asked.push({ route, body }); return { cloudContractVersion: 1, grant: GRANT, account: "acct-1" }; };
  assert.deepEqual(await artifactsServerGrant(post, "https://dusk.test", "acct-1", "srv_0123456789abcdef", "My VPS"), { origin: "https://dusk.test", grant: GRANT, account: "acct-1" });
  assert.deepEqual(asked, [{ route: "services/artifacts/server", body: { server: "srv_0123456789abcdef", name: "My VPS" } }]);
  await assert.rejects(artifactsServerGrant(post, "https://dusk.test", "acct-2", "srv_0123456789abcdef", "x"), /Invalid/);
  await assert.rejects(artifactsServerGrant(async () => ({ cloudContractVersion: 1, grant: "nope", account: "acct-1" }), "https://dusk.test", "acct-1", "srv_0123456789abcdef", "x"), /Invalid/);
  assert.equal(await artifactsServerGrant(null, "https://dusk.test", "acct-1", "srv_0123456789abcdef", "x"), null);
  assert.equal(await artifactsServerGrant(notFound, "https://dusk.test", "acct-1", "srv_0123456789abcdef", "x"), null);
});

test("this sign-in's token: https only, loopback only beside a loopback account service", async () => {
  const answer = (url) => async () => ({ cloudContractVersion: 1, url, token: TOKEN, expiresAt: 5 });
  assert.deepEqual(await artifactsToken(answer("https://artifacts.test/x"), "https://dusk.test"), { url: "https://artifacts.test", token: TOKEN, expiresAt: 5 });
  await assert.rejects(artifactsToken(answer("http://artifacts.localhost"), "https://dusk.test"), /Invalid/);
  assert.deepEqual(await artifactsToken(answer("http://artifacts.localhost:5410"), "http://127.0.0.1:8790"), { url: "http://artifacts.localhost:5410", token: TOKEN, expiresAt: 5 });
  assert.equal(await artifactsToken(notFound, "https://dusk.test"), null);
  assert.equal(await artifactsToken(null, "https://dusk.test"), null);
});
