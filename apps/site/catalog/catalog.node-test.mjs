// node --test catalog/*.node-test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createCatalog } from './index.js';
import { covers, isCatalog, FAMILIES } from './config.js';
import { freshConnections, quiet as led } from './host.js';
import { ReleaseLost, readState, releaseFile, writeState, watchState } from './state.js';
import { createNews } from './news.js';
import { addWave, choose, closeHosts, holds, openHosts, ping, takeBack, landing, pace, holdFile, locked, faults, firstWave, laterWave, restore, silence, mayGo, main as releaseMain, meant, twice } from './release.mjs';
import { decide, fell, reasonsToStop, toInspect, addDays, perDay, weakKinds, checkBatch } from './rules.mjs';
import { cannotTell, hidden, run } from './loop.mjs';
import { State } from '../seo/loop/state.mjs';
import { readLive } from '../seo/loop/ship.mjs';

const quiet = { log() {}, info() {}, warn() {}, error() {} }, siteUrl = 'https://dusk.bot', wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const folder = (t, count = 50) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-catalog-')); fs.mkdirSync(path.join(dir, 'fake')); fs.writeFileSync(path.join(dir, 'fake', 'fake.json'), JSON.stringify({ count })); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
async function until(check, ms = 8000) { const end = Date.now() + ms; for (;;) { const v = await check(); if (v) return v; if (Date.now() > end) throw new Error('waited too long'); await wait(25); } }
// a small site with the catalog in front of its own not-found page. it never asks anybody anything. the worker knows no family
// called nobody, so that one cannot load
async function site(t, dir, options = {}) {
  const catalog = createCatalog({ dir, root: landing, poll: false, named: ['fake'], log: quiet, ...options, limits: { watchMs: 50, restartMs: 50, ...options.limits } });
  const server = http.createServer((req, res) => { const at = req.url.split('?')[0]; const own = () => { res.writeHead(at === '/' ? 200 : 404); res.end(at === '/' ? 'home' : 'the site says no'); }; if (catalog.takes(at)) catalog.handle(req, res, at, { markdown: /markdown/.test(req.headers.accept || '') }).then((done) => done || own()); else own(); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); }); catalog.start();
  t.after(async () => { server.closeAllConnections(); server.close(); await catalog.stop(); });
  const base = `http://127.0.0.1:${server.address().port}`, get = (at, headers = {}) => fetch(base + at, { redirect: 'manual', headers });
  await until(() => catalog.health().ok || options.down);
  return { catalog, get };
}

test('a stock page says noindex twice, a released one not at all, and a release needs no restart', async (t) => {
  const dir = folder(t), { get } = await site(t, dir);
  const stock = await get('/fake/thing-3'), html = await stock.text();
  assert.equal(stock.status, 200);
  assert.equal(stock.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/dusk\.bot\/fake\/thing-3">/);
  assert.ok(!/\{\{\w+\}\}/.test(html));
  writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-3', family: 'fake' }], '2026-12-29'));
  const out = await until(async () => { const r = await get('/fake/thing-3'); return r.headers.get('x-robots-tag') === null && r; });
  assert.match(await out.text(), /<meta name="robots" content="max-image-preview:large">/);
  const xml = await until(async () => { const r = await get('/sitemaps/wave-1.xml'); return r.status === 200 && r.text(); });
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)/g)].map((m) => [m[1], m[2]]), [['https://dusk.bot/fake/thing-3', '2026-12-04']]);
  assert.equal((await get('/sitemaps/wave-2.xml')).status, 404);
});

test('aliases and other spellings go to the one address with a 301, what is not there is the site\'s own 404', async (t) => {
  const { get } = await site(t, folder(t));
  for (const [from, to] of [['/fake/old-name', '/fake/thing-1'], ['/fake/Thing-2', '/fake/thing-2'], ['/fake/thing-2/', '/fake/thing-2']]) { const r = await get(from); assert.equal(r.status, 301); assert.equal(r.headers.get('location'), to); }
  for (const at of ['/fake/thing-51', '/fake/nope', '/fake/%00', '/fake/%zz', '/fake/thing-1/more', '/fake/thing-99.json', '/fakes', '/catalog/fake/../index.js', '/catalog/fake/index.js', '/catalog/fake/config.0123456789.js']) assert.equal((await get(at)).status, 404, at);
  const post = await fetch(`${(await get('/')).url}fake/thing-1`, { method: 'POST' }); assert.equal(post.status, 404);
});

test('markdown for assistants, json for programs, both never indexed, and css that can be kept for good', async (t) => {
  const { get } = await site(t, folder(t));
  for (const [at, accept] of [['/fake/thing-1.md', '*/*'], ['/fake/thing-1', 'text/markdown']]) { const r = await get(at, { accept }); assert.match(r.headers.get('content-type'), /markdown/); assert.equal(r.headers.get('x-robots-tag'), 'noindex'); assert.equal(r.headers.get('link'), '<https://dusk.bot/fake/thing-1>; rel="canonical"'); assert.match(await r.text(), /# thing 1/); }
  assert.match((await get('/fake/thing-1', { accept: 'text/html' })).headers.get('content-type'), /html/);
  const json = await get('/fake/thing-7.json'); assert.deepEqual(await json.json(), { n: 7 }); assert.equal(json.headers.get('access-control-allow-origin'), '*'); assert.equal(json.headers.get('x-robots-tag'), 'noindex');
  const css = /href="(\/catalog\/fake\/[^"]+\.css)"/.exec(await (await get('/fake/thing-1')).text())[1];
  assert.match((await get(css)).headers.get('cache-control'), /immutable/);
  assert.equal((await get(css.replace(/\.[0-9a-f]{10}\./, '.0123456789.'))).headers.get('cache-control'), 'no-cache');
  const first = await get('/fake/thing-1'), again = await get('/fake/thing-1', { 'if-none-match': first.headers.get('etag') }); assert.equal(again.status, 304);
});

test('a page may reach the addresses it names and no others', async (t) => {
  const { createHost } = await import('./host.js'), host = await createHost({ id: 'fake', dir: folder(t), root: landing, siteUrl, log: quiet }); host.family.start(); const plain = host.family.render;
  host.family.render = (...a) => ({ ...plain(...a), connect: ['https://github.com', 'https://evil.test; script-src *', 'http://a.test', "'unsafe-inline'"] }); assert.deepEqual((await host.answer('/fake/thing-1')).connect, ['https://github.com']);
});

test('a tracking tag shares the page, a question gets its own answer that is not kept', async (t) => {
  const { get, catalog } = await site(t, folder(t));
  await get('/fake/thing-1?utm_source=x&ref=y'); assert.equal(catalog.kept.answers, 1);
  assert.match(await (await get('/fake/thing-1?q=blue')).text(), /thing 1 for blue/); assert.equal(catalog.kept.answers, 1);
  assert.doesNotMatch(await (await get('/fake/thing-1')).text(), /for blue/);
});

test('a page that throws, hangs or eats all memory costs only itself', async (t) => {
  const { get, catalog } = await site(t, folder(t), { limits: { answerMs: 300 } });
  assert.equal((await get('/fake/broken')).status, 503); assert.equal((await get('/fake/thing-1')).status, 200);
  await get('/fake/thing-2');
  const slow = get('/fake/hang'); await wait(20);
  const t0 = Date.now(); assert.equal((await get('/')).status, 200); assert.ok(Date.now() - t0 < 150, 'the site waited for a hung page');
  const hung = await slow; assert.equal(hung.status, 503); assert.ok(hung.headers.get('retry-after'));
  assert.equal((await get('/fake/thing-2')).status, 200, 'a kept answer is served while the family is away');
  await until(async () => (await get('/fake/thing-4')).status === 200);
  assert.equal((await get('/fake/hang')).status, 503); await until(async () => (await get('/fake/thing-6')).status === 200);
  const t1 = Date.now(); assert.equal((await get('/fake/hang')).status, 503); assert.ok(Date.now() - t1 < 100, 'the same page may not hang it a third time');
  assert.equal((await get('/fake/thing-5')).status, 200);
  assert.equal(catalog.health().families.fake.ok, true);
});

test('a family that runs out of memory is started again and the site never notices', async (t) => {
  const { get } = await site(t, folder(t), { limits: { answerMs: 20_000 }, families: { fake: { ...FAMILIES.fake, heapMb: 48 } } });
  const hungry = get('/fake/hungry'); assert.equal((await get('/')).status, 200);
  assert.equal((await hungry).status, 503);
  await until(async () => (await get('/fake/thing-1')).status === 200);
});

test('the STOP file turns everything off within seconds and back on', async (t) => {
  const dir = folder(t); writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-1', family: 'fake' }], '2026-12-29'));
  const { get, catalog } = await site(t, dir), index = '<sitemapindex>\n</sitemapindex>';
  await until(() => catalog.sitemapIndex(index).includes('/sitemaps/wave-1.xml'));
  fs.writeFileSync(path.join(dir, 'STOP'), 'trying it');
  const off = await until(async () => { const r = await get('/fake/thing-1'); return r.status === 503 && r; }); assert.equal(off.headers.get('retry-after'), '3600');
  assert.equal(catalog.sitemapIndex(index), index); assert.equal((await get('/sitemaps/wave-1.xml')).status, 503); assert.equal((await get('/')).status, 200);
  fs.rmSync(path.join(dir, 'STOP')); await until(async () => (await get('/fake/thing-1')).status === 200);
  await until(() => catalog.sitemapIndex(index).includes('/sitemaps/wave-1.xml'));
});

test('a family that cannot load leaves the rest standing', async (t) => {
  const { get, catalog } = await site(t, folder(t), { down: true, families: { fake: FAMILIES.fake, nobody: { ...FAMILIES.fake, prefixes: ['/broken/'] } }, named: ['fake', 'nobody'] });
  await until(async () => (await get('/fake/thing-1')).status === 200);
  assert.equal((await get('/broken/x')).status, 503); assert.equal(catalog.health().families.nobody.ok, false); assert.equal((await get('/')).status, 200);
});

test('the real server: off is as if it never existed, on it serves pages and lists the wave, and nothing private is served', async (t) => {
  const dir = folder(t); writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-1', family: 'fake' }], '2026-12-29'));
  for (const mode of ['1', '0']) {
    const port = 20000 + Math.floor(Math.random() * 20000), child = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: String(port), MONGODB_URI: '', DUSK_STATUS: 'still', DUSK_STATUS_DIR: dir, DUSK_CATALOG_DIR: dir, DUSK_CATALOG: mode, DUSK_CATALOG_FAMILIES: 'fake' }, stdio: ['ignore', 'pipe', 'pipe'] });
    t.after(() => child.kill());
    const get = (at) => fetch(`http://127.0.0.1:${port}${at}`, { redirect: 'manual' }).catch(() => null);
    await until(async () => (await get('/healthz'))?.ok);
    if (mode === '1') { await until(async () => (await get('/fake/thing-1')).status === 200); await until(async () => (await (await get('/sitemaps/wave-1.xml')).text()).includes('/fake/thing-1')); assert.equal((await get('/catalog/health.json')).status, 200); } else { assert.equal((await get('/fake/thing-1')).status, 404); assert.equal((await get('/catalog/health.json')).status, 404); }
    for (const at of ['/', '/pricing', '/status', '/is-claude-down', '/status/claude.json', '/sitemap.xml']) assert.equal((await get(at)).status, 200, at);
    assert.equal((await get('/_shell.json')).status, 404);
    const gone = new Promise((r) => { child.once('exit', r); }); child.kill('SIGTERM'); assert.equal(await gone, 0);
  }
});

test('a long line of slow pages is not a page that hangs, and the same question is answered once', async (t) => {
  const { get, catalog } = await site(t, folder(t), { limits: { answerMs: 400 } });
  const all = await Promise.all(Array.from({ length: 25 }, (_, i) => get(`/fake/slow-${i}`))); assert.ok(all.every((r) => r.status === 200), all.map((r) => r.status).join()); assert.equal(catalog.health().ok, true);
  const t0 = Date.now(), same = await Promise.all(Array.from({ length: 100 }, () => get('/fake/slow-99'))); assert.ok(same.every((r) => r.status === 200)); assert.ok(Date.now() - t0 < 1500);
  const many = await Promise.all(Array.from({ length: 120 }, (_, i) => get(`/fake/slow-${200 + i}`))); assert.ok(many.some((r) => r.status === 503 && r.headers.get('retry-after')), 'the line has an end'); assert.ok(many.filter((r) => r.status === 200).length >= 30); assert.equal((await get('/fake/thing-1')).status, 200);
});
test('words after the ? that a page does not read make no new page, and a main page is always tried again', async (t) => {
  const { get, catalog } = await site(t, folder(t), { limits: { answerMs: 200 }, families: { fake: { ...FAMILIES.fake, fronts: ['/fake/hang'] } } });
  await get('/fake/thing-9?x=1'); await get('/fake/thing-9?x=2&q=blue'); assert.equal(catalog.kept.answers, 1);
  for (let i = 0; i < 3; i++) { await until(async () => (await get(`/fake/thing-${20 + i}`)).status === 200); const t0 = Date.now(); assert.equal((await get('/fake/hang')).status, 503); assert.ok(Date.now() - t0 >= 150, 'it was not even tried'); }
});
test('a stopped page is gone from the edge within a minute or so, and a redirect keeps what came after the ?', async (t) => {
  const { get } = await site(t, folder(t)); for (const at of ['/fake/thing-1', '/fake/thing-1.json', '/fake/thing-1.md']) assert.match((await get(at)).headers.get('cache-control'), /stale-if-error=60$/);
  assert.equal((await get('/fake/old-name?ref=x&y=2')).headers.get('location'), '/fake/thing-1?ref=x&y=2');
});
test('one family that never gets up keeps nobody else out of the sitemap', async (t) => {
  const dir = folder(t); writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-1', family: 'fake' }], '2026-12-29'));
  const { get } = await site(t, dir, { down: true, families: { fake: FAMILIES.fake, nobody: { ...FAMILIES.fake, prefixes: ['/broken/'] } }, named: ['fake', 'nobody'] });
  assert.match(await until(async () => { const r = await get('/sitemaps/wave-1.xml'); return r.status === 200 && r.text(); }), /thing-1</);
});
test('the switches leave the older pages alone: /status/claude goes to its page with the catalog stopped, off or on', async (t) => {
  const dir = folder(t); fs.writeFileSync(path.join(dir, 'STOP'), 'x');
  for (const [name, env, want] of [['stopped', { DUSK_CATALOG_DIR: dir, DUSK_CATALOG: 'still', DUSK_CATALOG_FAMILIES: 'status' }, 503], ['off', { DUSK_CATALOG_DIR: '' }, 404]]) {
    const port = 20000 + Math.floor(Math.random() * 20000), child = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: String(port), MONGODB_URI: '', DUSK_STATUS: 'still', DUSK_STATUS_DIR: dir, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); t.after(() => child.kill());
    const get = (at) => fetch(`http://127.0.0.1:${port}${at}`, { redirect: 'manual' }).catch(() => null); await until(async () => (await get('/healthz'))?.ok);
    for (const [from, to] of [['/status/claude?ref=x', '/is-claude-down?ref=x'], ['/status/chatgpt', '/is-chatgpt-down']]) { const r = await get(from); assert.equal(r.status, 308, name); assert.equal(r.headers.get('location'), to); }
    assert.equal((await get('/status/github')).status, want); const page = await (await get('/status')).text(), all = await get('/status/all'); assert.ok(!/<main[\s\S]*<\/main>/.exec(page)[0].includes('href="/status/all"'), 'no link to a page that is not there');
    // the footer is in the built pages, so its link must lead somewhere: not now while stopped, to /status when switched off
    assert.ok(page.includes('href="/status/all"')); if (name === 'off') { assert.equal(all.status, 302); assert.equal(all.headers.get('location'), '/status'); } else assert.equal(all.status, 503);
  }
});
test('the data folder is never taken from the shell that deploys', () => { assert.doesNotMatch(fs.readFileSync(new URL('../deploy.sh', import.meta.url), 'utf8'), /\$\{?DUSK_CATALOG_DIR/); });

test('a release file that is gone or empty is a loss, not "nothing released": nobody writes, the backup stays, the site goes on with it', async (t) => {
  const dir = folder(t), one = (n, from = 1) => Array.from({ length: n }, (_, i) => ({ path: `/fake/thing-${i + from}`, family: 'fake' })); let s = addWave(readState(dir), one(30), '2026-12-28'); writeState(dir, s); s = addWave(s, one(10, 31), '2026-12-29'); writeState(dir, s);
  const file = releaseFile(dir), before = fs.readFileSync(`${file}.before`, 'utf8');
  for (const break_ of [() => fs.rmSync(file), () => fs.writeFileSync(file, ''), () => fs.writeFileSync(file, '{}'), () => fs.writeFileSync(file, '{"v":1,"waves":[],"pages":{},"held":[]}')]) {
    break_(); assert.throws(() => readState(dir), ReleaseLost); assert.throws(() => writeState(dir, { v: 1, waves: [], pages: {}, held: [] }), ReleaseLost); assert.equal(fs.readFileSync(`${file}.before`, 'utf8'), before);
    const w = watchState(dir, quiet); w.refresh(); assert.equal(w.stateOf('/fake/thing-1'), 'released'); assert.match(w.trouble, /backup has 40 pages/);
  }
  const { catalog, get } = await site(t, dir, { down: true }); assert.equal(await until(async () => { const r = await get('/fake/thing-1'); return r.status === 200 && String(r.headers.get('x-robots-tag')); }), 'null'); await until(() => /backup/.test(catalog.health().families.fake.note)); assert.equal(catalog.health().ok, false);
  assert.equal(Object.keys(restore(dir).pages).length, 40); assert.equal(Object.keys(readState(dir).pages).length, 40);
});
test('there is a backup from the first write on, and an empty state never takes its place', (t) => {
  const dir = folder(t), before = () => Object.keys(JSON.parse(fs.readFileSync(`${releaseFile(dir)}.before`, 'utf8')).pages).length; writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-1', family: 'fake' }], '2026-12-29')); assert.equal(before(), 1);
  writeState(dir, { v: 1, waves: [], pages: {}, held: [] }); assert.equal(before(), 1); assert.throws(() => readState(dir), /empty; its backup has 1 pages/);
});
test('a running site notices when the file goes or is emptied, also when there is no backup', (t) => {
  for (const break_ of [(f) => fs.rmSync(f), (f) => fs.writeFileSync(f, '{"v":1,"waves":[],"pages":{},"held":[]}')]) { const dir = folder(t), file = releaseFile(dir); writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-1', family: 'fake' }], '2026-12-29')); const w = watchState(dir, quiet); w.refresh(); assert.equal(w.trouble, null); fs.rmSync(`${file}.before`); break_(file); w.refresh(); assert.ok(w.trouble); assert.equal(w.stateOf('/fake/thing-1'), 'released'); }
  // everything taken back on purpose is not a loss
  const dir = folder(t); writeState(dir, addWave(readState(dir), [{ path: '/fake/thing-1', family: 'fake' }], '2026-12-29')); const w = watchState(dir, quiet); w.refresh(); writeState(dir, takeBack(readState(dir), 'fake', { today: '2026-12-29' }).state); w.refresh(); assert.equal(w.trouble, null); assert.equal(w.stateOf('/fake/thing-1'), 'stock');
});
test('putting a copy back never releases what was taken back since', (t) => {
  const dir = folder(t), old = path.join(dir, 'old.json'); let st = addWave(readState(dir), [1, 2, 3].map((n) => ({ path: `/fake/thing-${n}`, family: 'fake' })), '2026-12-28'); writeState(dir, st); fs.copyFileSync(releaseFile(dir), old);
  st = takeBack(readState(dir), '/fake/thing-2', { today: '2026-12-29', why: 'wrong' }).state; writeState(dir, st); const back = restore(dir, old); assert.deepEqual(Object.keys(back.pages), ['/fake/thing-1', '/fake/thing-3']); assert.deepEqual(readState(dir).held.map((h) => h.what), ['/fake/thing-2']);
  fs.writeFileSync(releaseFile(dir), ''); assert.deepEqual(Object.keys(restore(dir).pages), ['/fake/thing-1', '/fake/thing-3']);
});

test('the release file: a broken one is never written over and keeps the last good answer', (t) => {
  const dir = folder(t); assert.equal(readState(dir).waves.length, 0);
  writeState(dir, addWave(readState(dir), [{ path: '/a', family: 'fake' }], '2026-12-29')); const w = watchState(dir, quiet); w.refresh(); assert.equal(w.stateOf('/a'), 'released'); assert.equal(w.stateOf('/b'), 'stock');
  fs.writeFileSync(path.join(dir, 'release', 'released.json'), '{"v":1,'); assert.throws(() => readState(dir)); w.refresh(); assert.equal(w.stateOf('/a'), 'released');
});

test('a wave takes the best pages, never one twice, and what was taken back stays back', async (t) => {
  const dir = folder(t, 30), hosts = await openHosts({ dir, siteUrl, named: ['fake'], only: 'fake', log: quiet }); t.after(() => closeHosts(hosts));
  let state = readState(dir); const one = await choose({ hosts, state, count: 10, siteUrl, log: quiet });
  assert.deepEqual(one.paths.map((p) => p.path), Array.from({ length: 10 }, (_, i) => `/fake/thing-${i + 1}`));
  state = addWave(state, one.paths, '2026-12-29');
  let back = takeBack(state, '/fake/thing-3', { today: '2026-12-29' }); assert.equal(back.n, 1);
  back = takeBack(back.state, 'wave-1', { today: '2026-12-29' }); assert.equal(back.n, 9); assert.equal(Object.keys(back.state.pages).length, 0);
  const two = await choose({ hosts, state: back.state, count: 5, siteUrl, log: quiet }); assert.equal(two.paths[0].path, '/fake/thing-11');
  assert.equal(takeBack(addWave(state, [{ path: '/fake/thing-20', family: 'fake' }], '2026-12-30'), 'fake', { today: '2026-12-30' }).n, 11);
  assert.equal((await choose({ hosts, state: { ...state, held: [{ what: 'fake' }] }, count: 5, siteUrl, log: quiet })).paths.length, 0);
  assert.throws(() => takeBack(state, 'nonsense', { today: '2026-12-29' }));
  assert.ok(holds([{ what: '/status/github/*' }])('/status/github/actions', 'status')); assert.ok(!holds([{ what: '/status/github/*' }])('/status/github', 'status'));
});

test('thin, broken, moved and twin pages never go out, and a page follows the one above it', async () => {
  const words = 'word '.repeat(150), html = (p, title, text) => `<head><title>${title}</title><meta name="robots" content="noindex, follow"><link rel="canonical" href="${siteUrl}${p}"></head><main>${text}</main>`;
  const pages = { '/x/a/deep': [9, html('/x/a/deep', 'deep', words)], '/x/a': [1, html('/x/a', 'a', words)], '/x/thin': [8, html('/x/thin', 'thin', 'few words')], '/x/twin': [7, html('/x/twin', 'deep', words)], '/x/other': [6, html('/x/a', 'other', words)], '/x/none': [5, null], '/x/b': [4, html('/x/b', 'b', words)], '/x/zero': [0, html('/x/zero', 'z', words)] };
  const host = { id: 'fake', family: { list: () => Object.entries(pages).map(([p, [score]]) => ({ path: p, score })) }, answer: async (p) => pages[p][1] && { status: 200, type: 'text/html', body: pages[p][1] } };
  const out = await choose({ hosts: [host], state: { pages: {}, held: [] }, count: 10, siteUrl, log: quiet });
  assert.deepEqual(out.paths.map((p) => p.path), ['/x/a', '/x/a/deep', '/x/b']); assert.equal(out.skipped.length, 4);
});

test('"page not found" keeps a page out when we say it, not when a company does', () => {
  const made_ = (say, n = 150) => faults('/x', { status: 200, type: 'text/html', body: `<head><meta name="robots" content="noindex, follow"><link rel="canonical" href="${siteUrl}/x"></head><main>${'word '.repeat(n)} ${say}</main>` }, siteUrl);
  assert.match(made_('<p>page not found</p>')[0], /reads as empty/); assert.match(made_('ok', 20)[0], /thin/);
  for (const theirs of ['<blockquote><p>page not found</p></blockquote>', '<a href="/y"><span>page not found</span></a>', '<h1>page not found</h1>', 'posted &quot;page not found&quot; today']) assert.deepEqual(made_(theirs), []);
});

test('the first wave keeps to its limits, and never asks what an older page already answers', async () => {
  const words = 'word '.repeat(150), rows = [['/s/a', 'service', 9], ['/s/b', 'service', 0.5], ['/s/c', 'service', 0.4], ['/s/a/x', 'part', 7], ['/s/a/y', 'part', 6], ['/s/a/2026-11', 'month', 5], ['/s/a/2026-10', 'month', 4], ['/s/z/2026-11', 'month', 8], ['/m/v', 'pair', 3], ['/m/w', 'pair', 0.9], ['/m/s', 'seller', 99], ['/s/claude', 'service', 50], ['/s/code', 'service', 49]];
  const title = { '/s/claude': 'Is Claude down? Live status', '/s/code': 'Is the Claude Code down?' }, host = { id: 'fake', family: { list: () => rows.map(([p, group, score]) => ({ path: p, group, score })) }, answer: async (p) => ({ status: 200, type: 'text/html', body: `<head><title>${title[p] || p}</title><link rel="canonical" href="${siteUrl}${p}"></head><main>${words}</main>` }) };
  const f = { least: 1, weak_services: 1, parts: 1, months_each: 1, incidents_each: 1, months_of: ['a'], not: ['seller'] }, out = await choose({ hosts: [host], state: { pages: {}, held: [] }, count: 100, limits: firstWave(f), siteUrl, log: quiet });
  assert.deepEqual(out.paths.map((x) => x.path).sort(), ['/m/v', '/s/a', '/s/a/2026-11', '/s/a/x', '/s/b']); assert.ok(out.skipped.every((x) => /older page/.test(x.why)) && out.skipped.length === 2);
});

// ---- the rules, with made-up answers from google ----
const today = '2027-01-20', rules = { ...pace, families: { status: { on: true }, models: { on: true }, mcp: { on: false, why: 'last' } } };
const made = (n, daysOld, { indexed = 0, seen = 0, clicks = 0, looked = n, from = 0 } = {}) => { const pages = [], index = {}, shown = {}; for (let i = from; i < from + n; i++) { const p = `/status/s${i}`, k = i - from; pages.push({ path: p, wave: 1, day: addDays(today, -daysOld) }); if (k < looked) index[p] = { indexed: k < indexed, checked: today }; if (k < seen) shown[p] = { impressions: 3, clicks: k < clicks ? 1 : 0 }; } return { pages, index, seen: shown }; };
const say = (m, more = {}) => decide({ family: 'status', ...m, pace: rules, today, ...more });

test('grow, hold, wait and shrink', () => {
  assert.equal(say({ pages: [], index: {}, seen: {} }).state, 'new');
  assert.equal(decide({ family: 'mcp', ...made(10, 20), pace: rules, today }).state, 'off');
  assert.equal(say(made(200, 3)).state, 'wait');
  const grow = say(made(200, 10, { indexed: 140, seen: 40, clicks: 4 })); assert.equal(grow.state, 'grow'); assert.equal(grow.count, 60);
  assert.equal(say(made(200, 10, { indexed: 140, seen: 40, clicks: 10 }), { clicksPerPage: 0.01 }).count, 120);
  assert.equal(say(made(400, 35, { indexed: 300, seen: 80 })).count, 60, 'no click after 28 days halves it');
  assert.equal(say(made(9000, 10, { indexed: 9000, seen: 9000, clicks: 9 })).count, rules.grow.most);
  assert.equal(say(made(200, 10, { indexed: 100, seen: 40 })).state, 'hold');
  assert.equal(say(made(200, 10, { indexed: 180, seen: 5 })).state, 'hold');
  assert.equal(say(made(200, 10, { indexed: 20, looked: 20, seen: 40 })).state, 'hold', 'too few looked at');
  const young = made(200, 20, { indexed: 180, seen: 90 }), newer = made(60, 2, { from: 500 }); assert.equal(say({ ...young, pages: [...young.pages, ...newer.pages] }).state, 'wait');
  const low = say(made(500, 30, { indexed: 50, seen: 60 })); assert.equal(low.state, 'shrink'); assert.equal(low.count, 0); assert.equal(low.back.length, 300); assert.ok(!low.back.includes('/status/s0') && !low.back.includes('/status/s59'), 'what google has or showed stays');
  assert.equal(say(made(500, 20, { indexed: 50, seen: 60 })).state, 'hold', 'too young to give up on');
});

const steady = (n, value, last = []) => Array.from({ length: n }, (_, i) => ({ day: addDays('2026-12-01', i), value: i >= n - last.length ? last[i - n + last.length] : value + (i % 7 === 0 ? -value / 4 : i % 3) }));
test('everything stops on a clear fall of the brand, a site-wide fall or a notice, and not on a weekend', () => {
  const s = pace.stop, fall = (days) => fell(days, { recent: s.recent_days, usual: s.usual_days, under: s.brand_share, least: s.least_clicks, what: 'clicks' });
  assert.equal(fall(steady(40, 40)), null); assert.equal(fall(steady(40, 40, [32, 28, 30])), null); assert.match(fall(steady(40, 40, [12, 10, 9])), /fell to 10/);
  assert.equal(fall(steady(40, 4, [0, 0, 0])), null, 'too little to judge'); assert.equal(fall(steady(8, 40, [1, 1, 1])), null, 'no history');
  const ok = { brand: steady(40, 40), site: steady(40, 3000), pace }; assert.deepEqual(reasonsToStop({ ...ok, notice: '' }), []);
  assert.equal(reasonsToStop({ ...ok, notice: 'pure spam' }).length, 1); assert.equal(reasonsToStop({ ...ok, site: steady(40, 3000, [300, 200, 200]) }).length, 1);
  assert.deepEqual(perDay([{ keys: ['b'] }, { keys: ['a'] }], [{ keys: ['b'], clicks: 2 }], 'clicks'), [{ day: 'a', value: 0 }, { day: 'b', value: 2 }]);
});

test('the looks at google\'s index are shared fairly and never go to young or freshly looked at pages', () => {
  const a = made(100, 10, { looked: 0 }), b = made(5, 10, { from: 900, looked: 0 }), young = made(50, 2, { from: 2000, looked: 0 });
  const out = toInspect({ byFamily: { status: [...a.pages, ...young.pages], models: b.pages }, index: { '/status/s1': { indexed: true, checked: today } }, pace, today, most: 20 });
  assert.equal(out.length, 20); assert.equal(out.filter((p) => b.pages.some((x) => x.path === p)).length, 5); assert.ok(!out.includes('/status/s1')); assert.ok(!out.some((p) => young.pages.some((x) => x.path === p)));
});

// a whole day against a made-up search console
function console_(dir, { indexed = 0.8, brand = 40, brandNow = brand } = {}) {
  const until_ = addDays(today, -3), days = Array.from({ length: 38 }, (_, i) => addDays(until_, i - 37)), calls = { inspect: 0 };
  return { calls, async inspect() { calls.inspect++; return { indexed: calls.inspect % 10 < indexed * 10, coverage: 'x' }; },
    async pages() { return Object.fromEntries(Object.keys(readState(dir).pages).map((p, i) => [siteUrl + p, { impressions: i % 2, clicks: i % 5 ? 0 : 1 }])); },
    async query({ filters }) { return days.map((d, i) => ({ keys: [d], clicks: i > 34 ? brandNow : brand, impressions: filters ? 100 : 5000 })); } };
}
const rulesFake = { ...pace, families: { fake: { on: true } } }, asFake = (dir, options) => ({ dir, siteUrl, pace: rulesFake, today, families: FAMILIES, named: ['fake'], root: landing, log: quiet, ...options });
const seedWave = (dir, n, day) => writeState(dir, addWave(readState(dir), Array.from({ length: n }, (_, i) => ({ path: `/fake/thing-${i + 1}`, family: 'fake' })), day));
const engine = (sent, live = true) => async (url, options) => { if (url.includes('/catalog/health.json')) return live ? Response.json({ ok: true, families: {} }) : new Response('', { status: 404 }); if (options?.method === 'POST') { sent.push(...JSON.parse(options.body).urlList); return new Response('', { status: 202 }); } return new Response('<meta name="robots" content="max-image-preview:large">'); };

test('a whole day: it looks, grows, pings in small batches, and a second run the same day does nothing', async (t) => {
  const dir = folder(t, 1000), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }), sent = []; seedWave(dir, 200, addDays(today, -12));
  const gsc = console_(dir), out = await run(asFake(dir, { state, gsc, fetchImpl: engine(sent) }));
  assert.equal(out.plans[0].state, 'grow'); assert.equal(gsc.calls.inspect, 60); assert.equal(readState(dir).waves.length, 2); assert.equal(Object.keys(readState(dir).pages).length, 260); assert.equal(sent.length, 260);
  assert.match(state.readText('report.md'), /wave 2 goes out: 60 fake/); assert.equal(state.read('released.json').waves.length, 2);
  assert.equal((await run(asFake(dir, { state, gsc, fetchImpl: engine(sent) }))).state, 'done'); assert.equal(readState(dir).waves.length, 2);
  assert.equal(fs.existsSync(path.join(dir, 'release', 'lock')), false);
});
test('a whole day: the quota left by the other loop is never passed', async (t) => {
  const dir = folder(t, 300), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 300 }, log: quiet }); seedWave(dir, 200, addDays(today, -12));
  const gsc = console_(dir); await run(asFake(dir, { state, gsc, mainSpent: 1790, fetchImpl: engine([]) })); assert.equal(gsc.calls.inspect, 10);
});
test('a whole day: a brand fall puts a hold on, which stays until a person takes it away', async (t) => {
  const dir = folder(t, 1000), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }), sent = []; seedWave(dir, 200, addDays(today, -12));
  const out = await run(asFake(dir, { state, gsc: console_(dir, { brandNow: 8 }), fetchImpl: engine(sent) }));
  assert.equal(out.state, 'stopped'); assert.equal(readState(dir).waves.length, 1); assert.equal(sent.length, 0); assert.ok(fs.existsSync(holdFile(dir)));
  assert.equal((await run(asFake(dir, { state, again: true, gsc: console_(dir), fetchImpl: engine(sent) }))).state, 'stopped'); fs.rmSync(holdFile(dir));
  assert.equal((await run(asFake(dir, { state, again: true, gsc: console_(dir), fetchImpl: engine(sent) }))).state, 'ok');
});
test('a whole day: a dry run writes nothing, a family google does not want goes back, and a notice stops it', async (t) => {
  const dir = folder(t, 1000), day = (dry) => new State(path.join(dir, 'private'), { today, dry, caps: { inspect: 300 }, log: quiet }); seedWave(dir, 200, addDays(today, -40)); const before = JSON.stringify(readState(dir));
  await run(asFake(dir, { dry: true, state: day(true), gsc: console_(dir, { indexed: 0.1 }), fetchImpl: engine([]) })); assert.equal(JSON.stringify(readState(dir)), before); assert.ok(!fs.existsSync(path.join(dir, 'private', 'report.md')));
  const state = day(false); state.writeText('MANUAL_ACTION', 'unnatural pages'); assert.equal((await run(asFake(dir, { state, gsc: console_(dir, { indexed: 0.1 }), fetchImpl: engine([]) }))).state, 'stopped'); assert.equal(JSON.stringify(readState(dir)), before);
  state.writeText('MANUAL_ACTION', ''); fs.rmSync(holdFile(dir)); const out = await run(asFake(dir, { state, again: true, gsc: console_(dir, { indexed: 0.1 }), fetchImpl: engine([]) }));
  assert.equal(out.plans[0].state, 'shrink'); assert.equal(Object.keys(readState(dir).pages).length, 200 - out.plans[0].back.length); assert.ok(readState(dir).held.length > 0);
});

test('indexnow: only what the live site shows as released, never twice, a few hundred a day', async (t) => {
  const dir = folder(t); seedWave(dir, 30, today); const sent = [], go = (o = {}) => ping({ dir, siteUrl, state: readState(dir), today, log: quiet, fetchImpl: engine(sent), most: 20, per: 7, key: 'k', ...o });
  await assert.rejects(go({ fetchImpl: async () => new Response('<meta name="robots" content="noindex, follow">') }), /not released on the live site/); assert.equal(sent.length, 0);
  assert.equal(await go(), 20); assert.equal(await go(), 0); assert.equal(await go({ today: addDays(today, 1) }), 10); assert.equal(new Set(sent).size, 30);
});
test('two release jobs never run at once', async (t) => { const dir = folder(t); await locked(dir, today, () => assert.rejects(locked(dir, today, () => {}), /another release job/)); await locked(dir, today, () => {}); });

test('the seo loop leaves these pages alone: they are not in its plan, and waves do not make the live site look newer', async () => {
  assert.ok(isCatalog('/status/github')); assert.ok(isCatalog('/models')); assert.ok(!isCatalog('/status')); assert.ok(!isCatalog('/models-of-care')); assert.ok(covers('/models', '/models.json'));
  const site_ = { '/sitemap.xml': '<sitemapindex><sitemap><loc>https://dusk.bot/sitemaps/core.xml</loc></sitemap><sitemap><loc>https://dusk.bot/sitemaps/wave-1.xml</loc></sitemap></sitemapindex>', '/sitemaps/core.xml': '<url><loc>https://dusk.bot/a</loc><lastmod>2026-12-01</lastmod></url>', '/releases/changelog.json': '{"releases":[{"version":"1.0.0"}]}' };
  const live = await readLive('https://dusk.bot', async (u) => { const at = new URL(u).pathname; assert.ok(site_[at], `${at} was asked for`); return new Response(site_[at]); }); assert.deepEqual([...live.pages.keys()], ['/a']);
});

test('a server started without a data folder has no catalog and asks nobody', async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000), env = { ...process.env, PORT: String(port), MONGODB_URI: '', DUSK_STATUS: 'still' }; delete env.DUSK_CATALOG_DIR; delete env.DUSK_CATALOG;
  const child = spawn(process.execPath, ['server.js', 'landing'], { cwd: new URL('..', import.meta.url), env, stdio: ['ignore', 'pipe', 'pipe'] }); t.after(() => child.kill());
  const get = (at) => fetch(`http://127.0.0.1:${port}${at}`).catch(() => null); await until(async () => (await get('/healthz'))?.ok);
  assert.equal((await get('/catalog/health.json')).status, 404); assert.equal((await get('/models')).status, 404); assert.equal((await get('/status')).status, 200);
});

test('a whole day: a lost release file stops the job for a person, and the private copy is not written over', async (t) => {
  const dir = folder(t, 300), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }); seedWave(dir, 200, addDays(today, -12)); state.write('released.json', readState(dir)); fs.rmSync(path.join(dir, 'release'), { recursive: true });
  await assert.rejects(run(asFake(dir, { state, gsc: console_(dir), fetchImpl: engine([]) })), /the copy of the last run has 200 pages.*--restore/); assert.equal(Object.keys(state.read('released.json').pages).length, 200); assert.ok(!fs.existsSync(releaseFile(dir)));
});
test('a whole day: a dry run asks google\'s index nothing', async (t) => { const dir = folder(t, 300); seedWave(dir, 200, addDays(today, -12)); const gsc = console_(dir), said = []; await run(asFake(dir, { dry: true, state: new State(path.join(dir, 'private'), { today, dry: true, caps: { inspect: 60 }, log: quiet }), gsc, fetchImpl: engine([]), log: { ...quiet, log: (x) => said.push(x) } })); assert.equal(gsc.calls.inspect, 0); assert.ok(said.some((x) => /would look at 60 pages/.test(x))); });
test('a whole day: nothing new goes out while the live site does not show the catalog', async (t) => {
  const dir = folder(t, 1000), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }), sent = []; seedWave(dir, 200, addDays(today, -12));
  await run(asFake(dir, { state, gsc: console_(dir), fetchImpl: engine(sent, false) })); assert.equal(readState(dir).waves.length, 1); assert.match(state.readText('report.md'), /no page goes out: the live site has no catalog/);
});
test('there is one first wave', async (t) => { const dir = folder(t); seedWave(dir, 5, today); await assert.rejects(releaseMain(['--wave', '--first'], { DUSK_CATALOG_DIR: dir, DUSK_CATALOG_FAMILIES: 'fake' }, quiet), /first wave already/); });
test('a page whose address changed stays released under its new one', async (t) => {
  const { createHost } = await import('./host.js'), dir = folder(t); writeState(dir, addWave(readState(dir), [{ path: '/fake/was', family: 'fake' }], '2026-12-29')); const h = await createHost({ id: 'fake', dir, root: landing, siteUrl, log: quiet }); h.family.start(); h.family.former = (p) => (p === '/fake/thing-4' ? ['/fake/was'] : []);
  assert.equal((await h.answer('/fake/thing-4')).robots, null); assert.equal((await h.answer('/fake/thing-5')).robots, 'noindex, follow'); assert.match((await h.sitemaps()).waves[0].xml, /thing-4</);
  assert.ok(!(await choose({ hosts: [h], state: readState(dir), count: 50, siteUrl, log: quiet })).paths.some((x) => x.path === '/fake/thing-4'));
  // taken back by the address it has now: the old one goes too, and neither comes back until it is let go
  const back = takeBack(readState(dir), '/fake/thing-4', { today: '2026-12-30', former: h.family.former }); assert.equal(back.n, 1); assert.deepEqual(back.state.pages, {}); assert.deepEqual(back.state.held.map((x) => [x.what, x.for]), [['/fake/thing-4', undefined], ['/fake/was', '/fake/thing-4']]);
  assert.ok(!(await choose({ hosts: [h], state: { ...back.state, held: [back.state.held[1]] }, count: 50, siteUrl, log: quiet })).paths.some((x) => x.path === '/fake/thing-4'), 'held under its old address only');
});

test('a wave from a list takes exactly what is on it, and names what it leaves out', async (t) => {
  const dir = folder(t), list = path.join(dir, 'wave.tsv'), said = []; fs.writeFileSync(list, 'address\tgroup\nhttps://dusk.bot/fake/thing-7\tx\nhttps://dusk.bot/fake/thing-31\tx\nhttps://dusk.bot/fake/thing-7\tx\nhttps://dusk.bot/fake/gone\tx\n');
  const go = () => releaseMain(['--wave', '--from', list], { DUSK_CATALOG_DIR: dir, DUSK_CATALOG_FAMILIES: 'fake' }, { ...quiet, log: (x) => said.push(x) });
  await go(); assert.deepEqual(Object.keys(readState(dir).pages).sort(), ['/fake/thing-31', '/fake/thing-7']); assert.ok(said.some((x) => /1 of the list stay in stock: \/fake\/gone/.test(x)));
  await go(); assert.equal(readState(dir).waves.length, 1); assert.ok(said.includes('nothing to release')); fs.writeFileSync(list, ''); await assert.rejects(go(), /needs a file/);
});

test('--back and --free from the keyboard know a page by the address it has now', async (t) => {
  const dir = folder(t); writeState(dir, addWave(readState(dir), [{ path: '/fake/was-5', family: 'fake' }, { path: '/fake/thing-9', family: 'fake' }], '2026-12-29')); const env = { DUSK_CATALOG_DIR: dir, DUSK_CATALOG_FAMILIES: 'fake' };
  await releaseMain(['--back', '/fake/thing-5'], env, quiet); assert.deepEqual(Object.keys(readState(dir).pages), ['/fake/thing-9']); assert.equal(readState(dir).held.length, 2); await releaseMain(['--free', '/fake/thing-5'], env, quiet); assert.equal(readState(dir).held.length, 0);
});
test('a whole day: everything taken back on purpose is accepted, and the private copy follows', async (t) => {
  const dir = folder(t, 300), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }); seedWave(dir, 200, addDays(today, -12)); state.write('released.json', readState(dir)); writeState(dir, takeBack(readState(dir), 'fake', { today }).state);
  assert.equal((await run(asFake(dir, { state, gsc: console_(dir), fetchImpl: engine([]) }))).state, 'ok'); assert.equal(Object.keys(state.read('released.json').pages).length, 0); assert.equal(state.read('released.json').held.length, 1);
});
test('a whole day: a page that moved is looked at under the address it has now', async (t) => {
  const dir = folder(t, 300), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }); writeState(dir, addWave(readState(dir), [{ path: '/fake/was-5', family: 'fake' }], addDays(today, -12))); const gsc = console_(dir), asked = [], inspect = gsc.inspect; gsc.inspect = (u) => { asked.push(u); return inspect(); };
  await run(asFake(dir, { state, gsc, fetchImpl: engine([]) })); assert.deepEqual(asked, ['https://dusk.bot/fake/thing-5']); assert.ok(state.read('index.json')['/fake/was-5']);
});
test('indexnow: a page that has gone holds nobody up, half of them gone stops it', async (t) => {
  const dir = folder(t); seedWave(dir, 30, today); const sent = [], ok = engine(sent), without = (gone) => (url, o) => (gone.some((n) => new RegExp(`thing-${n}\\?`).test(url)) ? Promise.resolve(new Response('', { status: 301 })) : ok(url, o)), go = (o) => ping({ dir, siteUrl, state: readState(dir), today, log: quiet, most: 100, per: 10, key: 'k', ...o });
  assert.equal(await go({ fetchImpl: without([1, 14]) }), 28); assert.ok(!sent.some((u) => /thing-(1|14)$/.test(u))); assert.equal(await go({ fetchImpl: ok }), 0, 'not asked for again the next minute'); assert.equal(await go({ fetchImpl: ok, today: addDays(today, 15) }), 2);
  fs.rmSync(path.join(dir, 'release', 'pinged.json')); await assert.rejects(go({ fetchImpl: without([1, 2, 3, 4, 5, 6]) }), /not released on the live site yet/);
});

test('the written mcp guides are not the family\'s, its own pages and files are', () => {
  for (const p of ['/mcp', '/mcp/github', '/mcp/github.md', '/mcp/serversx']) assert.ok(!isCatalog(p), p); for (const p of ['/mcp/servers', '/mcp/servers.md', '/mcp/servers/github', '/mcp/servers/topic/ai', '/mcp/servers/x.json']) assert.ok(isCatalog(p), p);
});
test('search engines are led to released pages and a few neighbours, and no further from a stock page', () => {
  const out = new Set(['/status/a', '/models/b']), link = (p, more = '') => `<a class="x" href="${p}"${more}>x</a>`, page = [link('/status/a'), link('/models/b#top'), ...Array.from({ length: 6 }, (_, i) => link(`/status/s${i}`)), link('/status/s0'), link('/mcp/servers?q=a'), link('/status/a.json'), link('/pricing'), link('/mcp/github'), link('https://github.com/x'), link('/status/s9', ' rel="noopener"')].join('\n');
  const follows = (html) => [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>/g)].filter((m) => !/nofollow/.test(m[0])).map((m) => m[1]);
  assert.deepEqual(follows(led(page, (p) => out.has(p), 4)), ['/status/a', '/models/b#top', '/status/s0', '/status/s1', '/status/s2', '/status/s3', '/status/s0', '/pricing', '/mcp/github', 'https://github.com/x']);
  assert.deepEqual(follows(led(page, (p) => out.has(p), 0)), ['/status/a', '/models/b#top', '/pricing', '/mcp/github', 'https://github.com/x']); assert.match(led(page, () => false, 0), /href="\/status\/s9" rel="noopener nofollow"/);
  assert.equal(led(page, () => false, 0).replace(/ rel="[^"]*"/g, ''), page.replace(/ rel="[^"]*"/g, ''), 'nothing but rel changes');
});

test('a page without a fresh answer does not go out, a silent one goes back and comes out again when it answers', async () => {
  const DAY = 864e5, t = Date.parse('2027-01-20T06:00:00Z'), at = { a: 0, b: 1, c: 4, d: 0 }, unasked = new Set(), gone = new Set(), broken = new Set(), brief = new Set(), names = Object.keys(at), words = 'word '.repeat(150);
  const heard = (p) => { const n = p.split('/')[2].replace('-old', ''), days = at[n]; if (p.endsWith('/2026-11')) return null; const f = { id: n, by: 'host', at: t - days * DAY, fresh: days < 0.5, failed: days >= 0.5 && !unasked.has(n), refused: !gone.has(n) }; return { at: f.at, fresh: f.fresh, feeds: [f] }; };
  const h = { id: 'status', family: { heard, owns: (p) => p.startsWith('/status/'), former: (p) => (p === '/status/c' ? ['/status/c-old'] : []), *list() { for (const n of names) yield { path: `/status/${n}`, score: 5, group: 'service' }; yield { path: '/status/c/2026-11', score: 4, group: 'month' }; } }, answer: async (p) => ({ status: 200, type: 'text/html', body: broken.has(p) ? '<main></main>' : `<head><title>${p}</title><link rel="canonical" href="${siteUrl}${p}"></head><main>${brief.has(p) ? 'few words' : words}</main>` }) };
  const first = await choose({ hosts: [h], state: { pages: {}, held: [], waves: [] }, count: 9, siteUrl, log: quiet }); assert.deepEqual(first.paths.map((x) => x.path), ['/status/a', '/status/d']); assert.ok(first.skipped.every((x) => /no fresh answer/.test(x.why)));
  const rule = { days: 3, most: 100, few: 1, few_feeds: 1, share: 0.1 }, state = { v: 1, waves: [], held: [{ what: '/status/zz', at: 'x', why: 'by hand' }], pages: { '/status/a': [1, 'x'], '/status/b': [1, 'x'], '/status/c-old': [1, 'x'], '/status/c/2026-11': [1, 'x'], '/status/d': [1, 'x'] } }, look = (s, r = rule) => silence({ hosts: [h], state: s, siteUrl, today, rule: r, now: t });
  const one = await look(state); assert.deepEqual(one.back, ['/status/c-old'], 'a day of silence is nothing'); assert.ok(one.state.pages['/status/c/2026-11'], 'a month stays'); assert.deepEqual(one.state.held.map((x) => [x.what, Boolean(x.silent)]), [['/status/zz', false], ['/status/c-old', true]]); assert.deepEqual((await look(one.state)).state, one.state, 'a second look changes nothing');
  // a person's word, for the page or for its wave, is not undone by an answer
  const byHand = takeBack(one.state, '/status/c-old', { why: 'they asked', today }).state, byWave = takeBack(one.state, 'wave-1', { why: 'all of it', today }).state, family = takeBack(one.state, 'status', { why: 'off', today }).state;
  at.c = 0; const two = await look(one.state); assert.deepEqual(two.state.held.map((x) => x.what), ['/status/zz']); assert.deepEqual(two.state.pages, state.pages, 'back in the wave it came from');
  for (const s of [byHand, byWave]) { const next = await look(s); assert.deepEqual(next.again, []); assert.ok(next.state.held.some((x) => x.what === '/status/c-old' && !x.silent)); assert.ok(!next.state.pages['/status/c-old']); } assert.deepEqual((await look(family)).state.pages, {});
  // it comes back only whole, still listed, and when nobody holds it under its other name
  broken.add('/status/c'); const ill = await look(one.state); assert.deepEqual([ill.again, ill.stay], [[], ['/status/c-old']]); assert.ok(!ill.state.pages['/status/c-old']); assert.deepEqual(ill.state.held.map((x) => x.what), ['/status/zz']); broken.clear();
  const lost = await look({ ...one.state, held: [{ what: '/status/a/gone', silent: true, was: [1, 'x'] }] }); assert.deepEqual([lost.again, lost.state.held], [[], []]); assert.ok(!lost.state.pages['/status/a/gone']);
  const renamed = await look(takeBack(one.state, '/status/c', { why: 'they asked', today }).state); assert.deepEqual(renamed.again, []); assert.ok(!renamed.state.pages['/status/c-old']);
  // few words are no reason to keep it back: it was good enough to go out, and says less only because its notices are old
  brief.add('/status/c'); const short = await look(one.state); assert.deepEqual([short.again, short.stay], [['/status/c-old'], []]); brief.clear();
  // a family taken back and freed starts with a wave made by hand, silent pages too
  for (const w of ['status', '/status/*']) assert.deepEqual(takeBack(one.state, w, { why: 'off', today }).state.held.map((x) => x.what), ['/status/zz', w]);
  // nobody asked, one host refuses us, or all are silent: nobody is moved and a person hears of it
  at.b = at.c = at.d = 9; const host = await look(state); assert.match(host.trouble, /refusing us/); assert.deepEqual([host.back, host.state.pages], [[], state.pages]);
  const all = await look(state, { ...rule, few_feeds: 9 }); assert.match(all.trouble, /our own fault/); assert.deepEqual(all.back, []);
  // pages that are gone say nothing about their host, and go
  for (const n of 'bcd') gone.add(n); const dead = await look(state, { ...rule, few: 9 }); assert.equal(dead.trouble, null); assert.equal(dead.back.length, 3); gone.clear();
  for (const n of 'bcd') unasked.add(n); const none = await look(state); assert.match(none.trouble, /nobody asked/); assert.deepEqual(none.back, []);
});
test('what was taken back as a wave is let go with the same words, but not what a person named by itself', async (t) => {
  const dir = folder(t, 30); seedWave(dir, 10, today); const env = { DUSK_CATALOG_DIR: dir, SITE_URL: siteUrl }, before = Object.keys(readState(dir).pages), own = before[3], go = (...a) => releaseMain(a, env, quiet);
  await go('--back', 'wave-1'); assert.equal(Object.keys(readState(dir).pages).length, 0); await go('--back', own, '--why', 'they asked'); await go('--free', 'wave-1'); assert.deepEqual(readState(dir).held.map((x) => x.what), [own]); await assert.rejects(go('--free', 'wave-1'), /was not taken back/);
});
test('a page that is away for now is not said to have moved for good', async (t) => {
  const [h] = await openHosts({ dir: folder(t, 30), siteUrl, named: ['fake'], log: quiet }), p = [...h.family.list()][1].path; for (const [temporary, status] of [[true, 302], [undefined, 301]]) { h.family.render = () => ({ redirect: '/x', temporary }); assert.equal((await h.answer(p)).status, status); } await closeHosts([h]);
});
test('a family that waits in stock neither goes out by hand unasked nor holds up the others', async () => {
  const three = ['status', 'models', 'mcp'].map((id) => ({ id })); assert.deepEqual(mayGo(three, null).map((h) => h.id), ['status', 'models']); assert.equal(mayGo(three, 'mcp').length, 3);
  const answer = (families, ok = false) => async (url) => (url.includes('health.json') ? new Response(JSON.stringify({ ok, stopped: false, families })) : new Response('<main>ok</main>')), pace = { ...rulesFake, families: { fake: { on: true }, later: { on: false } } }, released = { pages: {} }, bad = { ok: false, note: 'no data yet' };
  assert.equal(await hidden({ siteUrl, released, pace, fetchImpl: answer({ fake: { ok: true }, later: bad }) }), null); assert.match(await hidden({ siteUrl, released, pace, fetchImpl: answer({ fake: bad, later: { ok: true } }) }), /fake \(no data yet\)/); assert.match(await hidden({ siteUrl, released, pace, fetchImpl: answer(undefined) }), /not well/);
});
test('a whole day: silent pages go back in the file, and many at once only call a person', async (t) => {
  for (const [few, back] of [[20, 5], [1, 0]]) { const dir = folder(t, 300), state = new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }); seedWave(dir, 200, addDays(today, -3)); fs.writeFileSync(path.join(dir, 'fake', 'silent.json'), JSON.stringify([1, 2, 3, 4, 5]));
    const out = await run(asFake(dir, { state, gsc: console_(dir), fetchImpl: engine([]), pace: { ...rulesFake, silent: { days: 3, most: 100, few, few_feeds: 3, share: 0.001 } } })); assert.equal(200 - Object.keys(readState(dir).pages).length, back); assert.equal(Boolean(out.person), !back); assert.equal(readState(dir).held.filter((x) => x.silent).length, back); }
});

// ---- news: a big outage, told to the search engines that listen ----
function newsroom(t, { rule = {}, live = null } = {}) {
  const file = path.join(folder(t), 'news.json'), sent = [], w = { t: Date.parse('2027-01-20T10:00:00Z'), open: [], fresh: true, title: null, status: 202, held: false };
  const fetchImpl = async (url, o) => { if (o?.method === 'POST') { sent.push(...JSON.parse(o.body).urlList.map((u) => new URL(u).pathname)); assert.ok(fs.existsSync(file), 'written down before it is sent'); return new Response('', { status: w.status }); } return new Response(live?.(w) ?? `<title>Is Acme down? ${(w.title ?? w.open.length) ? 'Major incident open since 20 Jan' : 'Live status'}</title>`); };
  const make = () => createNews({ file, held: () => w.held, siteUrl, key: 'k', rule: { ...pace.indexnow.news, ...rule }, fetchImpl, now: () => w.t, log: quiet }); let news = make();
  const look = async (minutes = 1, path_ = '/status/acme') => { w.t += minutes * 60_000; return news.look([{ path: path_, fresh: w.fresh, open: w.open }]); };
  return { w, sent, look, file, again: () => { news = make(); } };
}
test('news: one message when a big notice opens and one when it is over, however it flaps and however often the site starts again', async (t) => {
  const { w, sent, look, again } = newsroom(t); await look(); assert.equal(sent.length, 0);
  w.open = [{ id: 'i1', at: w.t }]; await look(); assert.deepEqual(sent, ['/status/acme']); await look(); again(); await look(); assert.equal(sent.length, 1);
  for (let k = 0; k < 6; k++) { w.open = []; await look(20); w.open = [{ id: 'i1', at: w.t }]; await look(5); } assert.equal(sent.length, 1, 'never closed for long');
  w.open = []; await look(); await look(29); assert.equal(sent.length, 1); again(); await look(2); assert.equal(sent.length, 2, 'over'); await look(60); w.open = [{ id: 'i1', at: w.t }]; await look(); w.open = []; await look(); await look(40); assert.equal(sent.length, 2, 'the same notice once more says nothing new');
});
test('news: nothing without a fresh answer, for an old notice, on hold, over the limits, or while the live page says something else', async (t) => {
  const a = newsroom(t); a.w.open = [{ id: 'x', at: a.w.t }]; a.w.fresh = false; await a.look(); a.w.fresh = true; a.w.held = true; await a.look(); assert.equal(a.sent.length, 0); a.w.held = false; a.w.title = 0; await a.look(); assert.equal(a.sent.length, 0); a.w.title = null; await a.look(); assert.equal(a.sent.length, 1);
  a.w.fresh = false; a.w.open = []; await a.look(300); await a.look(300); assert.equal(a.sent.length, 1, 'silence is not the end of it');
  const b = newsroom(t); b.w.open = [{ id: 'x', at: b.w.t - 7 * 3.6e6 }]; await b.look(); assert.equal(b.sent.length, 0);
  const c = newsroom(t, { rule: { per_day: 2, keep_for_over: 0 } }); c.w.open = [{ id: 'x', at: c.w.t }]; for (const p of ['/s/a', '/s/b', '/s/c']) await c.look(1, p); assert.equal(c.sent.length, 2); const d = newsroom(t, { rule: { per_page: 2 } }); for (const id of 'abcd') { d.w.open = [{ id, at: d.w.t }]; await d.look(); } assert.equal(d.sent.length, 2);
  const e = newsroom(t, { live: () => '<title>Major incident</title><meta name="robots" content="noindex, follow">' }); e.w.open = [{ id: 'x', at: e.w.t }]; for (let k = 0; k < 20; k++) await e.look(); assert.equal(e.sent.length, 0);
  const f = newsroom(t); f.w.status = 500; f.w.open = [{ id: 'x', at: f.w.t }]; await f.look(); f.w.status = 202; await f.look(); assert.equal(f.sent.length, 1, 'a failed one is not sent again');
});
test('news: on a day with too many the most looked for go first, and room is kept to say that something is over', async (t) => {
  const { w, sent, again } = newsroom(t), file = path.join(folder(t), 'n.json'), out = []; let open = true; w.open = [1];
  const news = createNews({ file, siteUrl, key: 'k', rule: { ...pace.indexnow.news, per_day: 10, keep_for_over: 3 }, now: () => w.t, log: quiet, fetchImpl: async (u, o) => { if (o?.method === 'POST') { out.push(...JSON.parse(o.body).urlList.map((x) => new URL(x).pathname)); return new Response('', { status: 200 }); } return new Response(`<title>${open ? 'Major incident open' : 'Live status'}</title>`); } });
  const pages = (list) => Array.from({ length: 40 }, (_, i) => ({ path: `/s/${i}`, fresh: true, vol: i, open: list && i ? [{ id: 'x', at: w.t }] : [] })); await news.look(pages(true)); assert.deepEqual(out, [39, 38, 37, 36, 35, 34, 33].map((i) => `/s/${i}`)); await news.look(pages(true)); assert.equal(out.length, 7);
  open = false; w.t += 60_000; await news.look(pages(false)); w.t += 31 * 60_000; await news.look(pages(false)); assert.deepEqual(out.slice(7), ['/s/39', '/s/38', '/s/37']); assert.ok(sent.length === 0 && again);
});
test('the two shares of indexnow stay under 500 a day, and what the site needs for news is deployed with it, for dusk.bot only', () => {
  assert.ok(pace.indexnow.per_day + pace.indexnow.news.per_day <= 500); const sh = fs.readFileSync(new URL('../deploy.sh', import.meta.url), 'utf8'), copied = /cp "\$HERE"\/catalog\/\{([^}]*)\}\.js "\$HERE\/catalog\/pace\.json"/.exec(sh)[1].split(',');
  for (const file of ['index', 'worker', 'host', 'news', 'state', 'page']) for (const [, name] of fs.readFileSync(new URL(`./${file}.js`, import.meta.url), 'utf8').matchAll(/from '\.\/([a-z]+)\.js'/g)) assert.ok(copied.includes(name), `${file}.js needs ${name}.js`);
  assert.match(sh, /cp "\$HERE\/seo\/indexnow-key\.txt" "\$dir\/seo\/"/); assert.match(sh, /\[ "\$which" = landing \] && \[ "\$waitlist" = 0 \] && vars="\$vars DUSK_CATALOG_NEWS=1"/); assert.equal(sh.match(/DUSK_CATALOG_NEWS/g).length, 1);
});
test('news: only a family that lists its outages is asked for them, and another one\'s own words are left alone', async (t) => {
  const worker = fs.readFileSync(new URL('./worker.js', import.meta.url), 'utf8'); assert.match(worker, /tells && poll && host\.family\.outages/); assert.doesNotMatch(worker, /family\.news\b/);
  for (const [id, f] of Object.entries(FAMILIES)) { if (f.only) continue; const { createFamily } = await import(new URL(f.module, import.meta.url).href), made = createFamily({ dataDir: folder(t), asset: (x) => x, log: quiet }); assert.equal(typeof made.outages, id === 'status' ? 'function' : 'undefined', id); }
});

test('a weak kind waits until google has taken and shown its own first pages, and one with none out sends a few ahead', () => {
  const day = addDays(today, -10), pages = [], index = {}, seen = {}, put = (kind, n, { took = 0, shown = 0, looked = n } = {}) => { for (let i = 0; i < n; i++) { const p = `/status/${kind}/${i}`; pages.push({ path: p, wave: 1, day }); if (i < looked) index[p] = { indexed: i < took, checked: today }; if (i < shown) seen[p] = { impressions: 2, clicks: 0 }; } };
  put('service', 100, { took: 100, shown: 100 }); put('month', 20, { took: 14, shown: 3 }); put('incident', 20, { took: 5, shown: 3 });
  const ask = (more = {}) => weakKinds({ family: 'status', pages, groupOf: (p) => p.split('/')[2], index, seen, pace, today, ...more }), r = ask(); assert.deepEqual([...r.open], ['month']); assert.equal(r.room.get('incident'), 0);
  assert.ok(!ask({ index: Object.fromEntries(Object.entries(index).filter(([p]) => !/month\/\d\d/.test(p)).slice(0, 109)) }).open.has('month'), 'nine looked at prove nothing'); assert.ok(!ask({ seen: {} }).open.has('month'), 'taken but never shown');
  assert.equal(weakKinds({ family: 'models', pages: [], groupOf: () => null, index, seen, pace, today }).room.get('seller'), pace.batch.examples);
  const w = laterWave({ floor: 3, ...r, room: new Map([['incident', 1]]) }), x = { group: 'incident', score: 90 }; assert.ok(w.fits(x)); w.took(x); assert.ok(!w.fits(x)); assert.ok(w.fits({ group: 'month', score: 3 })); assert.ok(!w.fits({ group: 'month', score: 2.9 })); assert.ok(!w.fits({ group: 'part', score: 1 }));
});
test('a few pages made by hand do not start the wait again, a real wave does', () => {
  const old = made(200, 10, { indexed: 180, seen: 90 }), late = (n) => ({ ...old, pages: [...old.pages, ...made(n, 2, { from: 500 }).pages.map((p) => ({ ...p, wave: 2 }))] }); assert.equal(say(late(3)).state, 'grow'); assert.equal(say(late(30)).state, 'wait');
});
test('a whole day: each batch may go one step lower than the one before, and a week lies between two', async (t) => {
  const dir = folder(t, 400); seedWave(dir, 200, addDays(today, -40)); const scores = { ...pace, families: { fake: { on: true } } }, at = async (day, floors) => { const state = new State(path.join(dir, 'private'), { today: day, caps: { inspect: 300 }, log: quiet }), out = await run(asFake(dir, { today: day, state, gsc: console_(dir), fetchImpl: engine([]), pace: { ...scores, batch: { ...pace.batch, floors } } })); return { n: Object.keys(readState(dir).pages).length, had: state.read('batches.json', {}).fake, out }; };
  const none = await at(today, [1e9, 1e-6]); assert.equal(none.n, 200, 'nothing is worth that much'); assert.deepEqual(none.had, { n: 1, day: today });
  assert.equal((await at(addDays(today, 3), [1e9, 1e-6])).n, 200); const next = await at(addDays(today, 7), [1e9, 1e-6]); assert.ok(next.n >= 250); assert.equal(next.had.n, 2);
});

test('a batch part of pace.json that is not whole stops the day and calls a person', async (t) => {
  checkBatch(pace.batch); assert.ok(pace.batch.floors.at(-1) > 0, 'batches get smaller, never worthless');
  for (const bad of [undefined, {}, { ...pace.batch, floors: [] }, { ...pace.batch, floors: [1, 0] }, { ...pace.batch, floors: [1, 3] }, { ...pace.batch, floors: ['3'] }, { ...pace.batch, parts_each: 0 }, { ...pace.batch, weak: null }]) assert.throws(() => checkBatch(bad), /pace\.json/);
  const dir = folder(t, 400); seedWave(dir, 200, addDays(today, -40)); const before = JSON.stringify(readState(dir)); await assert.rejects(run(asFake(dir, { state: new State(path.join(dir, 'private'), { today, caps: { inspect: 60 }, log: quiet }), gsc: console_(dir), fetchImpl: engine([]), pace: { ...rulesFake, batch: { ...pace.batch, floors: [] } } })), /pace\.json/); assert.equal(JSON.stringify(readState(dir)), before);
});
test('one batch: so many parts of a service, one of two that mean the same, none whose name says a word twice', async () => {
  assert.equal(meant('/status/openai/images'), meant('/status/openai/image-generation')); assert.equal(meant('/status/openai/files'), meant('/status/openai/file-uploads')); assert.equal(meant('/status/openai/agent'), meant('/status/openai/openai-agents')); assert.notEqual(meant('/status/openai/chat'), meant('/status/zoom/chat')); assert.notEqual(meant('/status/twilio/voice-apac'), meant('/status/twilio/voice')); assert.equal(meant('/status/a/2026-11'), null); assert.equal(meant('/status/a'), null);
  assert.ok(twice('Is Constant Contact Email Delivery Email Campaigns down?', 'constant-contact')); for (const [n, s] of [['MongoDB Atlas MongoDB Charts', 'mongodb-atlas'], ['the Garmin inReach Garmin Messenger Mobile App', 'garmin-inreach'], ['Make.com Website eu1.make.com', 'make'], ['Cash App Cash Out', 'cash-app']]) assert.ok(!twice(`Is ${n} down?`, s), n); assert.ok(!twice('Is OpenAI Images down? Images and more')); assert.ok(!twice('Claude: a a notice'));
  const words = 'word '.repeat(150), rows = [...Array.from({ length: 12 }, (_, i) => [`/s/zoom/${'abcdefghijkl'[i]}x`, 50 - i]), ['/s/ai/images', 40], ['/s/ai/image-generation', 39], ['/s/ai/file-uploads', 38], ['/s/ai/epic', 37]], title = { '/s/ai/epic': 'Is Epic Epic down?' }, host = { id: 'fake', family: { list: () => rows.map(([p, score]) => ({ path: p, group: 'part', score })) }, answer: async (p) => ({ status: 200, type: 'text/html', body: `<head><title>${title[p] || p}</title><link rel="canonical" href="${siteUrl}${p}"></head><main>${words}</main>` }) };
  const out = await choose({ hosts: [host], state: { pages: { '/s/ai/files': [1, today] }, held: [] }, count: 100, limits: laterWave({ floor: 3, open: new Set(), room: new Map(), partsEach: 8, released: ['/s/ai/files'] }), siteUrl, log: quiet });
  assert.equal(out.paths.filter((x) => x.path.startsWith('/s/zoom/')).length, 8); assert.deepEqual(out.paths.filter((x) => x.path.startsWith('/s/ai/')).map((x) => x.path), ['/s/ai/images']); assert.match(out.skipped[0].why, /twice/);
});

test('what node keeps for every address it ever asked is let go, and a question that is still out gets its answer', async (t) => {
  let late; const server = http.createServer((q, r) => { if (q.url === '/late') late = r; else r.end('ok'); }); await new Promise((r) => { server.listen(0, '127.0.0.1', r); }); t.after(() => { server.closeAllConnections(); server.close(); }); const base = `http://127.0.0.1:${server.address().port}`, POOL = Symbol.for('undici.globalDispatcher.1');
  assert.equal(await (await fetch(base)).text(), 'ok'); const old = globalThis[POOL], out = fetch(`${base}/late`).then((r) => r.text()); while (!late) await new Promise((r) => { setTimeout(r, 5); });
  freshConnections(); assert.notEqual(globalThis[POOL], old); assert.equal(globalThis[POOL].constructor, old.constructor); assert.equal(await (await fetch(base)).text(), 'ok', 'the next question goes over the new one'); late.end('in time'); assert.equal(await out, 'in time'); for (let i = 0; i < 100 && !old.closed; i++) await new Promise((r) => { setTimeout(r, 10); }); assert.equal(old.closed, true);
  assert.match(fs.readFileSync(new URL('./worker.js', import.meta.url), 'utf8'), /if \(poll\) setInterval\(\(\) => freshConnections\(log\), 5 \* 60_000\)\.unref\(\)/);
  // node 26 puts a wrapper there that cannot be made anew: the old pool stays, a person can read why, once, and the thread lives
  const kept = globalThis[POOL], said = []; class Wrapper { constructor() { if (made) throw new Error('Argument dispatcher must implement dispatch'); } close() { said.push('CLOSED'); } dispatch() {} } let made = false; const w = new Wrapper(); made = true; globalThis[POOL] = w; try { for (let i = 0; i < 3; i++) freshConnections({ warn: (x) => said.push(x) }); assert.equal(globalThis[POOL], w); assert.equal(said.length, 1); assert.match(said[0], /could not be renewed \(Argument dispatcher must implement dispatch\)/); } finally { globalThis[POOL] = kept; }
});

test('the daily report calls a person when more than one released page in twenty cannot tell', () => {
  const one = (late, pages = 700) => [{ id: 'status', family: { late: () => ({ pages, late: Array.from({ length: late }, (_, i) => `s${i}`), oldest: { id: 's0', times: 7.4 } }) } }, { id: 'models', family: {} }];
  assert.deepEqual(cannotTell(one(0)), { said: '0 of 700 released status pages cannot tell how things are now', alarm: null }); assert.equal(cannotTell(one(35)).alarm, null, 'five in a hundred'); const bad = cannotTell(one(280)); assert.match(bad.alarm, /280 of 700 released status pages cannot tell how things are now, 40%: s0, s1, s2, s3, s4 and others\. the oldest answer is 7\.4 times its pace old/); assert.equal(cannotTell([{ id: 'models', family: {} }]), null); assert.equal(cannotTell(one(0, 0)), null);
});
