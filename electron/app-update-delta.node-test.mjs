import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { blockMap, blocksOf, chunker, MAP_LIMIT, parseMap } from "./app-update-blocks.mjs";
import { deltaDownload, NoDelta, updateDownload } from "./app-update-delta.mjs";
import { blocksSources, deltaBase } from "./app-update.mjs";

const sha = (value) => createHash("sha256").update(value).digest("hex");
const noWait = { wait: async () => {} };
const MB = 1024 * 1024;

/** the same bytes on every run: the block boundaries come from the content, so random data made the fetched share drift */
function randomBytes(n, seed = "delta") {
  const out = Buffer.alloc(n);
  for (let i = 0, at = 0; at < n; i++, at += 32) createHash("sha256").update(`${seed}:${randomBytes.used++}:${i}`).digest().copy(out, at, 0, Math.min(32, n - at));
  return out;
}
randomBytes.used = 0;

/** a 4 MB base and a target that differs the way two releases do: bytes inserted, replaced and dropped in places */
function pair() {
  const base = randomBytes(4 * MB);
  const target = Buffer.concat([base.subarray(0, MB), randomBytes(3000), base.subarray(MB, 2 * MB), randomBytes(40_000), base.subarray(2 * MB + 40_000, 3 * MB), base.subarray(3 * MB + 500)]);
  return { base, target };
}

function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), "dusk-delta-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/**
 * a network serving `files` (url -> bytes) that honours one Range like GitHub and dusk.bot; `log` keeps every request
 * and the bytes each sent. `rule(url, init)` may answer instead (a Response) or return null.
 */
function network(files, rule = () => null) {
  const log = [];
  const fetchImpl = async (url, init = {}) => {
    const ruled = await rule(url, init, log);
    if (ruled) { log.push({ url, range: init.headers?.range ?? null, sent: 0, status: ruled.status }); return ruled; }
    const body = files[url];
    if (!body) { log.push({ url, sent: 0, status: 404 }); return new Response("no", { status: 404 }); }
    const m = /^bytes=(\d+)-(\d*)$/.exec(init.headers?.range ?? "");
    if (!m) { log.push({ url, range: null, sent: body.length, status: 200 }); return new Response(body, { headers: { "content-length": String(body.length) } }); }
    const from = Number(m[1]), to = m[2] ? Math.min(Number(m[2]), body.length - 1) : body.length - 1;
    if (from >= body.length) return new Response(null, { status: 416 });
    log.push({ url, range: init.headers.range, sent: to - from + 1, status: 206 });
    return new Response(body.subarray(from, to + 1), { status: 206, headers: { "content-length": String(to - from + 1), "content-range": `bytes ${from}-${to}/${body.length}` } });
  };
  return { fetchImpl, log, sent: (match = () => true) => log.filter(match).reduce((n, e) => n + e.sent, 0) };
}

/** the release on the network: the target at two sources, its map at two, and where things go on disk */
async function release(t, { base, target } = pair()) {
  const dir = folder(t);
  writeFileSync(join(dir, "target.bin"), target);
  const mapText = await blockMap(join(dir, "target.bin"));
  rmSync(join(dir, "target.bin"));
  writeFileSync(join(dir, "base.bin"), base);
  const files = { "https://a.test/f": target, "https://b.test/f": target, "https://a.test/f.blocks": Buffer.from(mapText), "https://b.test/f.blocks": Buffer.from(mapText) };
  const options = { sources: ["https://a.test/f", "https://b.test/f"], file: join(dir, "new.bin"), sha256: sha(target), base: join(dir, "base.bin"),
    map: { sha256: sha(mapText), sources: ["https://a.test/f.blocks", "https://b.test/f.blocks"] }, ...noWait };
  return { dir, base, target, mapText, files, options };
}

test("the chunker cuts the same bytes the same way however they arrive, and an insert moves only the cuts around it", async (t) => {
  const { base } = pair();
  const whole = chunker().push(base).concat(chunker().end());
  const cutter = chunker(), pieces = [];
  for (let at = 0; at < base.length; at += 7777) pieces.push(...cutter.push(base.subarray(at, at + 7777)));
  pieces.push(...cutter.end());
  const hex = (blocks) => blocks.map((b) => `${b.length}:${b.hash.toString("hex")}`);
  const once = chunker(), all = [...once.push(base), ...once.end()];
  assert.deepEqual(hex(pieces), hex(all));
  assert.ok(whole.length > 30 && all.every((b, i) => i === all.length - 1 || (b.length >= 16 * 1024 && b.length <= 256 * 1024)));

  const moved = Buffer.concat([base.subarray(0, 1_000_000), Buffer.from("a few new bytes"), base.subarray(1_000_000)]);
  const after = chunker(), cut = [...after.push(moved), ...after.end()];
  const before = new Set(all.map((b) => b.hash.toString("hex")));
  const changed = cut.filter((b) => !before.has(b.hash.toString("hex")));
  assert.ok(changed.length <= 2, `an insert changed ${changed.length} blocks`);

  const dir = folder(t);
  writeFileSync(join(dir, "f"), base);
  const read = await blocksOf(join(dir, "f"));
  assert.equal(read.sha256, sha(base));
  assert.deepEqual(hex(read.blocks), hex(all));
  assert.equal(await blockMap(join(dir, "f")), await blockMap(join(dir, "f")));
});

test("a block map is refused when anything in it is off", async (t) => {
  const dir = folder(t);
  writeFileSync(join(dir, "f"), randomBytes(MB));
  const text = await blockMap(join(dir, "f")), good = JSON.parse(text);
  assert.ok(parseMap(text, sha(readFileSync(join(dir, "f")))));
  const bad = (change) => JSON.stringify({ ...good, ...change });
  const cases = {
    "another file": [text, "0".repeat(64)],
    "not json": ["{", undefined],
    "too long": [`${text}${" ".repeat(MAP_LIMIT)}`, undefined],
    "another kind": [bad({ kind: "x" }), undefined],
    "another version": [bad({ v: 2 }), undefined],
    "tiny blocks": [bad({ min: 1, avg: 2, max: 4 }), undefined],
    "huge blocks": [bad({ max: 64 * MB }), undefined],
    "avg not a power of two": [bad({ avg: 60_000 }), undefined],
    "lengths that miss the size": [bad({ size: good.size + 1 }), undefined],
    "a block longer than max": [bad({ lengths: [good.size], hashes: Buffer.alloc(32).toString("base64") }), undefined],
    "a short block before the last": [bad({ lengths: [10, ...good.lengths.slice(1), good.lengths[0] - 10] }), undefined],
    "a hash short": [bad({ hashes: good.hashes.slice(0, -8) }), undefined],
    "a negative length": [bad({ lengths: good.lengths.map((n, i) => (i === 0 ? -n : n)) }), undefined],
    "more blocks than the size allows": [bad({ lengths: Array(100_000).fill(1) }), undefined],
    "a size beyond any installer": [bad({ size: 2 ** 60 }), undefined],
  };
  for (const [name, [input, expect]] of Object.entries(cases)) assert.equal(parseMap(input, expect), null, name);
});

test("a delta rebuilds the exact file from the base and a few ranges", async (t) => {
  const r = await release(t);
  const net = network(r.files);
  const seen = [];
  const got = await deltaDownload({ ...r.options, fetchImpl: net.fetchImpl, onProgress: (f) => seen.push(f) });
  assert.deepEqual(readFileSync(r.options.file), r.target);
  assert.equal(existsSync(`${r.options.file}.part`), false);
  const ranges = net.sent((e) => e.range);
  assert.equal(got.fetched, ranges);
  assert.ok(ranges < r.target.length / 5, `fetched ${ranges} of ${r.target.length}`);
  assert.ok(got.copied + got.fetched === r.target.length);
  assert.ok(net.log.filter((e) => e.range).every((e) => /^bytes=\d+-\d+$/.test(e.range)));
  assert.equal(seen.at(-1), 1);
  assert.ok(seen.every((f, i) => i === 0 || f >= seen[i - 1]));
});

test("every way a delta can't be used falls back to the whole download, which still checks the sha256", async (t) => {
  const run = async (name, setup) => {
    const r = await release(t);
    const s = await setup(r);
    const net = network(r.files, s.rule);
    const logs = [];
    let dropped = false;
    await updateDownload({ ...r.options, ...s.options, fetchImpl: net.fetchImpl, log: (line) => logs.push(line), dropBase: () => { dropped = true; } });
    assert.deepEqual(readFileSync(r.options.file), r.target, name);
    const fellBack = logs.find((line) => line.startsWith("app update: no delta"));
    assert.ok(fellBack?.includes(`(${s.why})`), `${name}: ${logs.join(" | ")}`);
    assert.equal(dropped, s.why === "disk_full", name);
    rmSync(r.options.file, { force: true });
  };
  await run("no base", async () => ({ options: { base: "/nowhere/base.bin" }, why: "no_base" }));
  await run("no map", async (r) => { delete r.files["https://a.test/f.blocks"]; delete r.files["https://b.test/f.blocks"]; return { why: "no_map" }; });
  await run("a map SHA256SUMS does not vouch for", async (r) => ({ options: { map: { ...r.options.map, sha256: "0".repeat(64) } }, why: "no_map" }));
  await run("a map for another file", async (r) => {
    const other = r.mapText.replace(sha(r.target), sha("another file"));
    r.files["https://a.test/f.blocks"] = r.files["https://b.test/f.blocks"] = Buffer.from(other);
    return { options: { map: { ...r.options.map, sha256: sha(other) } }, why: "no_map" };
  });
  await run("sources that ignore Range", async () => ({ rule: (url, init) => (init.headers?.range && !url.endsWith(".blocks") ? new Response("whole file instead", { status: 200 }) : null), why: "no_range" }));
  await run("a base with nothing in common", async (r) => { writeFileSync(r.options.base, randomBytes(4 * MB)); return { why: "no_gain" }; });
  await run("sources that send other bytes", async (r) => ({ rule: (url, init) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers?.range ?? "");
    if (!m || url.endsWith(".blocks")) return null;
    const n = Number(m[2]) - Number(m[1]) + 1;
    return new Response(randomBytes(n), { status: 206, headers: { "content-range": `bytes ${m[1]}-${m[2]}/${r.target.length}` } });
  }, why: "bad_source" }));
  await run("a network that is down for ranges", async () => ({ rule: (url, init) => { if (init.headers?.range && !url.endsWith(".blocks") && /bytes=\d+-\d+$/.test(init.headers.range)) throw new TypeError("fetch failed"); return null; }, why: "network" }));
  await run("a .part that is not the file", async (r) => { writeFileSync(`${r.options.file}.part`, randomBytes(r.target.length)); return { why: "checksum" }; });
  let failedOnce = false;
  await run("a full disk", async () => ({ rule: (url, init) => {
    if (!failedOnce && init.headers?.range && /bytes=\d+-\d+$/.test(init.headers.range)) { failedOnce = true; throw Object.assign(new Error("no space left"), { code: "ENOSPC" }); }
    return null;
  }, why: "disk_full" }));
});

test("a base that changed under the delta is not trusted", async (t) => {
  const r = await release(t);
  const net = network(r.files, (url, init) => {
    if (init.headers?.range) writeFileSync(r.options.base, randomBytes(4 * MB));
    return null;
  });
  await assert.rejects(deltaDownload({ ...r.options, fetchImpl: net.fetchImpl }), (error) => error instanceof NoDelta && error.code === "base_changed");
  const part = readFileSync(`${r.options.file}.part`);
  assert.deepEqual(part, r.target.subarray(0, part.length));
});

test("an interrupted delta resumes from its .part, and the whole download resumes from it too", async (t) => {
  const r = await release(t);
  let drop = true;
  const cutAfter = (body, n) => new ReadableStream({ start(c) { c.enqueue(new Uint8Array(body.subarray(0, n))); setTimeout(() => c.error(new TypeError("terminated")), 5); } });
  const net = network(r.files, (url, init) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(init.headers?.range ?? "");
    if (!drop || !m || url.endsWith(".blocks") || Number(m[2]) - Number(m[1]) < 30_000) return null;
    drop = false;
    const body = r.target.subarray(Number(m[1]), Number(m[2]) + 1);
    return new Response(cutAfter(body, 20_000), { status: 206, headers: { "content-range": `bytes ${m[1]}-${m[2]}/${r.target.length}` } });
  });
  await assert.rejects(deltaDownload({ ...r.options, fetchImpl: net.fetchImpl, tries: 1 }), (error) => error instanceof NoDelta && error.code === "network");
  const part = readFileSync(`${r.options.file}.part`);
  assert.ok(part.length > 0);
  assert.deepEqual(part, r.target.subarray(0, part.length));
  const again = await deltaDownload({ ...r.options, fetchImpl: net.fetchImpl });
  assert.deepEqual(readFileSync(r.options.file), r.target);
  assert.ok(again.fetched + again.copied < r.target.length, "the second run did not redo the first's blocks");
  assert.ok(net.sent((e) => e.range) < r.target.length / 8);

  const s = await release(t);
  writeFileSync(`${s.options.file}.part`, s.target.subarray(0, 1_500_000));
  const whole = network(s.files);
  await updateDownload({ ...s.options, base: null, fetchImpl: whole.fetchImpl });
  assert.deepEqual(readFileSync(s.options.file), s.target);
  assert.equal(whole.log.find((e) => e.url === "https://a.test/f").range, "bytes=1500000-");
});

test("a source that fails a range gives way to the other, and a stalled range is given up", async (t) => {
  const r = await release(t);
  const net = network(r.files, (url, init) => (url === "https://a.test/f" && init.headers?.range ? new Response("busy", { status: 503 }) : null));
  const retries = [];
  await deltaDownload({ ...r.options, fetchImpl: net.fetchImpl, onRetry: (error) => retries.push(error.code) });
  assert.deepEqual(readFileSync(r.options.file), r.target);
  assert.ok(retries.includes("http_503"));

  const s = await release(t);
  let stalled = false;
  const quiet = network(s.files, (url, init) => {
    if (stalled || !init.headers?.range || url.endsWith(".blocks")) return null;
    stalled = true;
    return new Response(new ReadableStream({ start() {} }), { status: 206, headers: { "content-range": `bytes ${/=(\d+)-(\d+)/.exec(init.headers.range).slice(1).join("-")}/${s.target.length}` } });
  });
  const codes = [];
  await deltaDownload({ ...s.options, fetchImpl: quiet.fetchImpl, stallMs: 30, onRetry: (error) => codes.push(error.code) });
  assert.deepEqual(readFileSync(s.options.file), s.target);
  assert.deepEqual(codes, ["stalled"]);
});

test("the base is the newest other version of the asset in the folder, else a file given", (t) => {
  const dir = folder(t);
  for (const name of ["DuskBot-0.2.9-setup.exe", "DuskBot-0.2.10-setup.exe", "DuskBot-0.2.12-setup.exe", "DuskBot-0.2.10-setup.exe.part", "DuskBot-0.2.11-arm64.zip", "installing.json"]) writeFileSync(join(dir, name), "x");
  assert.equal(deltaBase(dir, "DuskBot-0.2.12-setup.exe", "0.2.12"), join(dir, "DuskBot-0.2.10-setup.exe"));
  assert.equal(deltaBase(dir, "DuskBot-0.2.12-x64.zip", "0.2.12"), null);
  writeFileSync(join(dir, "running.AppImage"), "x");
  assert.equal(deltaBase(dir, "DuskBot-0.2.12-x86_64.AppImage", "0.2.12", ["/nowhere", join(dir, "running.AppImage")]), join(dir, "running.AppImage"));
  assert.equal(deltaBase(join(dir, "missing"), "DuskBot-0.2.12-setup.exe", "0.2.12"), null);
  assert.deepEqual(blocksSources("0.2.12", "DuskBot-0.2.12-setup.exe.blocks"), [
    "https://dusk.bot/releases/0.2.12/DuskBot-0.2.12-setup.exe.blocks",
    "https://github.com/DuskBotAI/duskbot-releases/releases/download/v0.2.12/DuskBot-0.2.12-setup.exe.blocks",
  ]);
});
