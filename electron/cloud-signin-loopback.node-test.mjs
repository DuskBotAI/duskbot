import assert from "node:assert/strict";
import { request } from "node:http";
import test from "node:test";
import { DESKTOP_HOP_PATH, openSignInLoopback } from "./cloud-signin-loopback.mjs";

const CODE = "ABCDE-FGHJK", GRANT = "g".repeat(43);
function get(port, path, { method = "GET", host = `127.0.0.1:${port}` } = {}) {
  return new Promise((resolve, reject) => {
    request({ host: "127.0.0.1", port, path, method, headers: { host } }, res => { res.resume(); res.on("end", () => resolve({ status: res.statusCode, location: res.headers.location, referrer: res.headers["referrer-policy"] })); }).on("error", reject).end();
  });
}

test("answers only its own path, code and grant from 127.0.0.1, with the address accept gives", async () => {
  const seen = [];
  const hop = await openSignInLoopback({ path: DESKTOP_HOP_PATH, ttlMs: 60_000, accept: async asked => { seen.push(asked); return asked.code === CODE ? "https://example.test/cloud/desktop?code=ABCDE-FGHJK&signed=1" : null; } });
  try {
    const at = `${DESKTOP_HOP_PATH}?code=${CODE}&grant=${GRANT}`;
    assert.equal((await get(hop.port, at, { method: "POST" })).status, 404);
    assert.equal((await get(hop.port, `/other?code=${CODE}&grant=${GRANT}`)).status, 404);
    assert.equal((await get(hop.port, at, { host: `localhost:${hop.port}` })).status, 404);
    assert.equal((await get(hop.port, `${DESKTOP_HOP_PATH}?code=nope&grant=${GRANT}`)).status, 404);
    assert.equal((await get(hop.port, `${DESKTOP_HOP_PATH}?code=${CODE}&grant=short`)).status, 404);
    assert.equal(seen.length, 0);
    assert.equal((await get(hop.port, `${DESKTOP_HOP_PATH}?code=ZZZZZ-ZZZZZ&grant=${GRANT}`)).status, 404);
    const ok = await get(hop.port, at);
    assert.deepEqual(ok, { status: 302, location: "https://example.test/cloud/desktop?code=ABCDE-FGHJK&signed=1", referrer: "no-referrer" });
    assert.deepEqual(seen, [{ code: "ZZZZZ-ZZZZZ", grant: GRANT }, { code: CODE, grant: GRANT }]);
  } finally { hop.close(); }
});

test("never redirects to anything but a web address, and is gone after close or its time", async () => {
  const hop = await openSignInLoopback({ path: DESKTOP_HOP_PATH, ttlMs: 60_000, accept: async () => "javascript:alert(1)" });
  assert.equal((await get(hop.port, `${DESKTOP_HOP_PATH}?code=${CODE}&grant=${GRANT}`)).status, 404);
  hop.close();
  await assert.rejects(get(hop.port, `${DESKTOP_HOP_PATH}?code=${CODE}&grant=${GRANT}`));
  const brief = await openSignInLoopback({ path: DESKTOP_HOP_PATH, ttlMs: 20, accept: async () => null });
  await new Promise(resolve => setTimeout(resolve, 80));
  await assert.rejects(get(brief.port, `${DESKTOP_HOP_PATH}?code=${CODE}&grant=${GRANT}`));
});
