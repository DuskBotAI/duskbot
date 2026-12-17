import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, decide, duration, run, settings } from "./uptime-check.mjs";

const MINUTE = 60_000;
const cfg = { fails: 2 };

test("reads targets with an expected body text", () => {
  const { targets } = settings({});
  assert.deepEqual(targets.find(item => item.name === "api"), { name: "api", url: "https://dusk.bot/v1/health", expect: "\"ok\":true" });
  assert.deepEqual(targets.find(item => item.name === "waitlist"), { name: "waitlist", url: "https://dusk.bot/", expect: null });
});

test("one down email after two misses, nothing while down, one back up email with the downtime", () => {
  const state = { targets: {} };
  const miss = [{ name: "api", url: "u", ok: false, detail: "http 502" }], hit = [{ name: "api", url: "u", ok: true, detail: "http 200" }];
  let t = 0;
  assert.equal(decide(state, miss, cfg, t).down.length, 0);
  assert.equal(decide(state, miss, cfg, t += MINUTE).down.length, 1);
  for (let n = 0; n < 24 * 60; n++) assert.equal(decide(state, miss, cfg, t += MINUTE).down.length, 0);
  const back = decide(state, hit, cfg, t += MINUTE);
  assert.equal(back.recovered.length, 1);
  assert.equal(duration(back.recovered[0].downFor), "1d 0h");
  assert.equal(decide(state, hit, cfg, t += MINUTE).recovered.length, 0);
  assert.equal(decide(state, miss, cfg, t += MINUTE).down.length, 0);
  assert.equal(decide(state, hit, cfg, t += MINUTE).recovered.length, 0);
});

test("a run mails once, keeps a failed mail for the next run, and stays quiet when this box is offline", async () => {
  const dir = mkdtempSync(join(tmpdir(), "uptime-"));
  try {
    const sent = [];
    let site = 503, brevo = 500, internet = true;
    const fetcher = async (url, init) => {
      if (url.includes("brevo")) { sent.push(JSON.parse(init.body)); return new Response("{}", { status: brevo }); }
      if (url.includes("cloudflare")) { if (!internet) throw new TypeError("fetch failed"); return new Response("ok"); }
      return new Response("{\"ok\":true}", { status: site });
    };
    const config = { ...settings({ DUSK_UPTIME_TARGETS: "api=https://x.test/v1/health=\"ok\":true", DUSK_UPTIME_TLS: "", DUSK_ALERT_TO: "owner@example.test", DUSK_BREVO_API_KEY: "k", DUSK_UPTIME_STATE: dir }) };
    let t = Date.parse("2026-11-12T10:00:00Z");
    const go = () => run(config, { fetcher, now: () => (t += MINUTE), pause: 0 });
    await go(); await go();
    assert.equal(sent.length, 1);
    assert.match(sent[0].subject, /^something's wrong: api is down$/);
    assert.doesNotMatch(sent[0].htmlContent + sent[0].textContent, /—/);
    brevo = 201;
    await go();
    assert.equal(sent.length, 2);
    internet = false;
    for (let n = 0; n < 5; n++) await go();
    assert.equal(sent.length, 2);
    internet = true; site = 200;
    await go();
    assert.equal(sent.length, 3);
    assert.match(sent[2].subject, /^back up: api$/);
    assert.match(sent[2].textContent, /was down for/);
    for (let n = 0; n < 30; n++) { site = n % 4 < 2 ? 503 : 200; await go(); }
    const refusedAttempts = 1;
    assert.equal(sent.length, 10 + refusedAttempts);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a network error gets one more try, an http error does not", async () => {
  const timeout = () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ETIMEDOUT" } }); };
  const replies = (...steps) => { let n = 0; const fetcher = async () => steps[n++](); return { fetcher, calls: () => n }; };
  const target = { name: "link", url: "https://link.example/healthz", expect: null };

  const blip = replies(timeout, () => new Response("ok"));
  assert.deepEqual(await check(target, blip.fetcher, 0), { ok: true, detail: "http 200" });
  assert.equal(blip.calls(), 2);

  const down = replies(timeout, timeout);
  assert.deepEqual(await check(target, down.fetcher, 0), { ok: false, detail: "etimedout" });

  const broken = replies(() => new Response("bad", { status: 502 }));
  assert.deepEqual(await check(target, broken.fetcher, 0), { ok: false, detail: "http 502" });
  assert.equal(broken.calls(), 1);
});
