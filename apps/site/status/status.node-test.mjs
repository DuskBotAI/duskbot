// node --test apps/site/status/status.node-test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import * as parse from './parse.js';
import { createPoller, HOSTS } from './poller.js';
import { createStatus } from './index.js';
import { SOURCES, SERVICES, byId } from './catalog.js';
import { stateOf, days, numbers, covered, span, touches, MIN, DAY } from './compute.js';
import { serviceBody, hubBody, answer, sentence, badge, rss, depth } from './render.js';
import { botArt } from './art.mjs';

const NOW = Date.UTC(2026, 11, 28, 12), quiet = { warn() {}, error() {}, log() {} }, iso = (t) => new Date(t).toISOString();
const claude = byId.get('claude'), names = { app: 'claude.ai', api: 'Claude API (api.anthropic.com)', code: 'Claude Code', cowork: 'Claude Cowork', console: 'Claude Console (platform.claude.com)' };
const summary = (bad = {}, incidents = []) => JSON.stringify({ page: { updated_at: 'x' }, status: { indicator: 'none' }, incidents, components: [...Object.entries(names).map(([k, name]) => ({ id: k, name, status: bad[k] || 'operational' })), { id: 'g', name: 'a group', group: true, status: 'operational' }] });
const notice = (o = {}) => ({ id: 'n1', name: 'Elevated errors', status: 'investigating', created_at: iso(NOW - 20 * MIN), impact: 'major', components: [{ name: 'claude.ai' }], incident_updates: [{ status: 'investigating', body: 'We are looking.', created_at: iso(NOW - 20 * MIN) }], ...o });
const answerOf = (map) => async (url) => {
  const u = new URL(url), hit = map[u.hostname + u.pathname] ?? map[u.hostname];
  if (hit === undefined || hit === 'dead') throw new TypeError('fetch failed');
  if (hit instanceof Response) return hit.clone();
  return new Response(hit, { status: 200, headers: { 'content-type': /^\s*</.test(hit) ? 'application/xml' : 'application/json' } });
};
const make = (map, more = {}) => createPoller({ fetch: answerOf(map), now: () => more.now?.() ?? NOW, log: quiet, ...more, ...(more.now ? { now: more.now } : {}) });
const LIST = 'status.claude.com/api/v2/incidents.json', SUM = 'status.claude.com/api/v2/summary.json';
const none = JSON.stringify({ incidents: [] });

test('up: every part operational', async () => {
  const p = make({ [SUM]: summary(), [LIST]: none });
  assert.equal(await p.check('claude'), true);
  const v = p.view(claude);
  assert.equal(v.state, 'up'); assert.deepEqual(v.others, []);
  assert.equal(answer(claude, v).join(' '), 'no. claude is up.');
});

test('degraded: the main part has a partial outage; a side part alone never says so', async () => {
  const p = make({ [SUM]: summary({ app: 'partial_outage' }, [notice()]), [LIST]: none });
  await p.check('claude');
  assert.equal(p.view(claude).state, 'degraded');
  assert.equal(p.view(claude).open.length, 1);
  assert.match(answer(claude, p.view(claude)).join(' '), /^partly\./);
  const side = make({ [SUM]: summary({ code: 'major_outage' }), [LIST]: none });
  await side.check('claude');
  assert.equal(side.view(claude).state, 'up');
  assert.deepEqual(side.view(claude).others, ['code']);
  assert.match(sentence(claude, { ...side.view(claude), reads: true }), /trouble with claude code/);
  assert.equal(side.view(byId.get('claude-code')).state, 'down');
});

test('down: the main part has a major outage', async () => {
  const p = make({ [SUM]: summary({ app: 'major_outage' }), [LIST]: none });
  await p.check('claude');
  assert.equal(p.view(claude).state, 'down');
  assert.equal(answer(claude, p.view(claude)).join(' '), 'yes. claude is down.');
});

test('one of codex\'s five surfaces down is partly, three are down', () => {
  const codex = byId.get('codex'), src = (n) => ({ checkedAt: NOW, incidents: [], from: null, parts: codex.parts.map((x, i) => ({ id: `${i}`, name: x.feed[0], state: i < n ? 'down' : 'up' })) });
  assert.equal(stateOf(codex, src(1), NOW).state, 'degraded');
  assert.equal(stateOf(codex, src(3), NOW).state, 'down');
});

test('never answered: nothing on the page or in the data says up', () => {
  const p = make({}), art = { bots: botArt(SERVICES) }, all = Object.fromEntries(SERVICES.map((s) => [s.id, p.view(s)]));
  for (const s of SERVICES) {
    const html = serviceBody(art, s, all[s.id], p.sourceFor(s), { now: NOW, since: null, all });
    assert.ok(all[s.id].parts.every((x) => x.state === 'unknown'), s.id); assert.match(html, /can&#39;t tell<\/b> yet|can't tell<\/b> yet/); assert.doesNotMatch(html, /<em>(?:mostly )?up<\/em>/);
  }
  const hub = hubBody(art, all, { now: NOW, since: null, sourceFor: p.sourceFor, checkedAt: null });
  assert.match(hub, /can&#39;t tell/); assert.doesNotMatch(hub, /no notice in 90 days/);
});

test('stale: after five quiet minutes the page stops saying up and says when it last knew', async () => {
  let t = NOW; const map = { [SUM]: summary(), [LIST]: none }, p = createPoller({ fetch: (u) => answerOf(map)(u), now: () => t, log: quiet });
  await p.check('claude');
  map[SUM] = 'dead'; t += 4 * MIN;
  assert.equal(await p.check('claude'), false);
  assert.equal(p.view(claude).state, 'up');
  t += 2 * MIN;
  const v = p.view(claude);
  assert.deepEqual([v.state, v.last, v.stale], ['unknown', 'up', true]);
  assert.match(answer(claude, v).join(' '), /can't tell/);
  assert.match(sentence(claude, v, false), /last got an answer .* 12:00 utc on 28 december 2026.*claude was up/);
  assert.equal(v.checkedAt, NOW);
  p.sources.claude.incidents.push({ id: 'o', title: 'Open one', url: 'https://status.claude.com', at: NOW, end: null, impact: 'major', stage: 'investigating', parts: ['claude.ai'], kind: 'incident', updates: [] });
  assert.doesNotMatch(hubBody({ bots: botArt(SERVICES) }, Object.fromEntries(SERVICES.map((s) => [s.id, p.view(s)])), { now: t, since: NOW, sourceFor: p.sourceFor, checkedAt: NOW }), /notice open now/);
});

test('a broken feed, a web page or an error keeps the last good answer', async () => {
  const map = { [SUM]: summary({ app: 'major_outage' }), [LIST]: none }, p = createPoller({ fetch: (u) => answerOf(map)(u), now: () => NOW, log: quiet });
  await p.check('claude');
  for (const bad of ['{"components": [', '[]', '{"status":{},"components":[]}', '<!doctype html><html><body>hi</body></html>', new Response('<html>moved</html>', { headers: { 'content-type': 'text/html' } }), new Response('', { status: 503 }), new Response('x'.repeat(5 * 1024 * 1024), { headers: { 'content-type': 'application/json' } })]) {
    map[SUM] = bad;
    assert.equal(await p.check('claude'), false);
    assert.equal(p.view(claude).state, 'down');
  }
});

test('html and hostile words from a feed come out as plain text', async () => {
  const evil = notice({ id: '"><img src=x>', name: '<img src=x onerror=alert(1)>Trouble "quoted" & more', shortlink: 'javascript:alert(1)', incident_updates: [{ status: 'investigating', created_at: iso(NOW - MIN), body: 'a <script>alert(1)</script><b>bold</b> word &lt;i&gt; \u202e end' }] });
  const p = make({ [SUM]: summary({ app: 'major_outage' }, [evil]), [LIST]: JSON.stringify({ incidents: [evil] }) });
  await p.check('claude');
  const v = p.view(claude), art = { bots: botArt(SERVICES) }, all = Object.fromEntries(SERVICES.map((s) => [s.id, p.view(s)]));
  const html = serviceBody(art, claude, v, p.sourceFor(claude), { now: NOW, since: NOW, all });
  assert.doesNotMatch(html, /<script|<img|onerror|javascript:|\u202e/i);
  assert.match(html, /trouble &quot;quoted&quot; &amp; more/);
  assert.match(html, /&lt;i&gt;|&amp;lt;i&amp;gt;/);
  assert.match(html, /href="https:\/\/status\.claude\.com\/incidents\//);
  const xml = rss([{ s: claude, i: v.open[0] }], { title: 't', path: '/x', page: '/y' });
  assert.doesNotMatch(xml, /<script|<img/);
  assert.doesNotMatch(hubBody(art, all, { now: NOW, since: NOW, sourceFor: p.sourceFor, checkedAt: NOW }), /<script|<img src=x/);
});

test('only the listed hosts are ever asked, over https and without following a redirect', async () => {
  const asked = [];
  const p = createPoller({ now: () => NOW, log: quiet, fetch: async (url, o) => { asked.push([url, o.redirect]); throw new TypeError('no'); } });
  for (const id of Object.keys(SOURCES)) await p.check(id);
  assert.ok(asked.length >= 11);
  for (const [url, redirect] of asked) { const u = new URL(url); assert.equal(u.protocol, 'https:'); assert.ok(HOSTS.has(u.hostname)); assert.equal(redirect, 'error'); }
});

test('a tag is sent back, a 304 counts as an answer, and one service page or fifty cost the same requests', async () => {
  let n = 0, t = NOW; const seen = [];
  const p = createPoller({ log: quiet, now: () => t, fetch: async (url, o) => { n++; seen.push(o.headers['if-none-match']); return o.headers['if-none-match'] ? new Response(null, { status: 304 }) : new Response(url.endsWith('summary.json') ? summary() : none, { headers: { etag: '"a"', 'content-type': 'application/json' } }); } });
  await p.check('claude'); t += MIN; await p.check('claude');
  assert.equal(n, 3); assert.equal(seen.at(-1), '"a"');
  assert.equal(p.sources.claude.checkedAt, t);
  for (let i = 0; i < 50; i++) p.view(claude);
  assert.equal(n, 3);
});

test('history is kept on disk, survives a restart, and a damaged file is put aside', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-status-')), map = { [SUM]: summary({ app: 'major_outage' }, [notice()]), [LIST]: none };
  const p = createPoller({ dir, now: () => NOW, log: quiet, fetch: answerOf(map) });
  await p.check('claude'); await p.save(true);
  const again = createPoller({ dir, now: () => NOW + MIN, log: quiet, fetch: answerOf({}) });
  again.load();
  assert.equal(again.view(claude).state, 'down'); assert.equal(again.since, NOW);
  // the notice leaves the page without a word: it counts as closed when we last saw it
  const later = createPoller({ dir, now: () => NOW + 3 * MIN, log: quiet, fetch: answerOf({ [SUM]: summary(), [LIST]: none }) });
  later.load(); await later.check('claude');
  assert.equal(later.sources.claude.incidents[0].end, NOW);
  assert.ok(later.changes.some((c) => c.service === 'claude' && c.from === 'down' && c.to === 'up'));
  fs.writeFileSync(path.join(dir, 'ai-status.json'), '{"v":1,"sour');
  const fresh = createPoller({ dir, now: () => NOW, log: quiet, fetch: answerOf({}) });
  fresh.load();
  assert.equal(fresh.view(claude).state, 'unknown');
  assert.ok(fs.existsSync(path.join(dir, 'ai-status.json.bad')));
  fs.rmSync(dir, { recursive: true });
});

test('the feeds of the others', () => {
  const item = (slug, extra = '') => `<item><title>[Grok: ${slug}] Images fail</title><link>https://status.x.ai/${slug}/ps_1</link><guid isPermaLink="false">ps_1</guid><description><![CDATA[<h3>Status: INVESTIGATING</h3><p>Severity: outage</p>${extra}<div><p><strong>Sat, 26 Dec 2026 00:39:06 GMT</strong></p><h3>Investigating</h3><p>Looking.</p></div>]]></description><pubDate>Fri, 25 Dec 2026 23:24:04 GMT</pubDate></item>`;
  const x = parse.xaiRss(`<?xml version="1.0"?><rss version="2.0"><channel>${item('grok-com')}${item('ios-app')}</channel></rss>`, 'status.x.ai');
  assert.equal(x.incidents.length, 1); assert.deepEqual(x.incidents[0].parts, ['grok-com', 'ios-app']); assert.equal(x.incidents[0].end, null);
  assert.equal(stateOf(byId.get('grok'), { ...x, parts: null, checkedAt: NOW }, NOW).state, 'down');
  assert.equal(stateOf(byId.get('cursor'), { ...x, parts: null, checkedAt: NOW }, NOW).state, 'quiet');
  const ds = parse.deepseekFeeds('<rss><channel><item><title>DeepSeek API 部分中断（DeepSeek API Partially Unavailable）</title><link>https://status.deepseek.com/incidents/1</link><description>&lt;p&gt;&lt;strong&gt;Status:&lt;/strong&gt; Investigating&lt;/p&gt;&lt;p&gt;调查中\n\nWe are looking.&lt;/p&gt;&lt;p&gt;&lt;strong&gt;Affected components:&lt;/strong&gt; DeepSeek V4 Pro API服务(API Service), 对话服务(Chatservice)&lt;/p&gt;</description><guid>urn:1</guid><pubDate>Mon, 28 Dec 2026 14:50:00 +0800</pubDate></item></channel></rss>', null, 'status.deepseek.com').incidents[0];
  assert.equal(ds.title, 'DeepSeek API Partially Unavailable'); assert.deepEqual(ds.parts, ['api', 'chat']); assert.equal(ds.end, null); assert.equal(ds.updates[0].text, 'We are looking.');
  const or = parse.openrouterRss('<rss><channel><item><title>Sign-in failures on openrouter.ai</title><link>https://status.openrouter.ai/ab</link><pubDate>Fri, 01 Jan 2027 00:10:00 +0000</pubDate><category>incident</category><description>&lt;p&gt;&lt;small&gt;Jan 1, 00:10 UTC&lt;/small&gt;&lt;br&gt;&lt;strong&gt;Resolved&lt;/strong&gt; - Fixed. &lt;/p&gt;&lt;p&gt;&lt;small&gt;Dec 31, 23:40 UTC&lt;/small&gt;&lt;br&gt;&lt;strong&gt;Investigating&lt;/strong&gt; - Looking. &lt;/p&gt;</description></item></channel></rss>', 'status.openrouter.ai').incidents[0];
  assert.equal((or.end - or.at) / MIN, 30); assert.deepEqual(touches(byId.get('openrouter'), or), ['router']);
  const g = parse.googleIncidents(JSON.stringify([{ id: 'a', begin: iso(NOW - DAY), external_desc: '**Summary:**\nErrors in Gemini. More words.', affected_products: [{ title: 'Gemini' }], status_impact: 'SERVICE_DISRUPTION', updates: [] }, { id: 'b', begin: iso(NOW - 2 * DAY), affected_products: [{ title: 'Gmail' }] }]), 'www.google.com', 'https://www.google.com/x/', ['Gemini']);
  assert.equal(g.incidents.length, 1); assert.equal(g.incidents[0].title, 'Errors in Gemini'); assert.equal(g.from, NOW - 2 * DAY);
  assert.equal(parse.ulidTime('01MA8FJX2WRMQ34T4AB3ATABZZ'), Date.parse('2026-12-20T01:03:17.084Z'));
  for (const bad of ['<html><rss>', 'plain', '<rss><channel><item>', '']) assert.throws(() => parse.xaiRss(bad, 'status.x.ai'), parse.FeedError);
});

test('days and numbers: overlaps count once, days before the record stay unknown', () => {
  assert.equal(covered([[0, 10 * MIN], [5 * MIN, 20 * MIN], [30 * MIN, 40 * MIN]]), 30);
  const inc = (id, ago, min, parts) => ({ id, title: 't', at: NOW - ago * DAY, end: NOW - ago * DAY + min * MIN, impact: 'major', parts, kind: 'incident', updates: [] });
  const list = [inc('a', 1, 30, ['claude.ai']), inc('b', 1, 45, ['claude.ai']), inc('c', 3, 600, ['Claude Code'])], d = days(claude, list, NOW - 10 * DAY, NOW), n = numbers(claude, list, NOW - 10 * DAY, NOW);
  assert.equal(d.length, 90); assert.equal(d.filter((x) => x.known).length, 11);
  assert.deepEqual([d[88].main, d[88].n, depth(d[88])], [45, 2, 3]);
  assert.equal(depth(d.find((x) => x.rest)), 1); assert.equal(depth(d[0]), -1);
  assert.deepEqual([n.main.count, n.main.days, n.main.typical, n.main.longest, n.rest.count], [2, 1, 37.5, 45, 1]);
  assert.deepEqual([span(5), span(95), span(600), span(3 * 1440)], ['5 min', '1 h 35 min', '10 h', '3 days']);
});

test('the pages, the data and the badge over http; the static page stands in when the live one cannot be made', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-status-site-')); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const at of ['/status', ...SERVICES.map((s) => s.path)]) { fs.mkdirSync(path.join(root, at), { recursive: true }); fs.writeFileSync(path.join(root, at, 'index.html'), '<title>T</title><meta name="description" content="d"><main id="main"><!--st--><p>static</p><!--/st--></main>'); }
  fs.writeFileSync(path.join(root, '_status.json'), JSON.stringify({ bots: botArt(SERVICES) }));
  const live = createStatus({ root, now: () => NOW, log: quiet, fetch: answerOf({ [SUM]: summary({ app: 'major_outage' }), [LIST]: none }) });
  await live.poller.check('claude');
  const server = http.createServer((req, res) => { const p = req.url.split('?')[0]; if (!live.handle(req, res, p, { ip: req.headers['x-ip'] || 'a', markdown: req.headers.accept === 'text/markdown' })) { res.writeHead(404); res.end('static site'); } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => { server.closeAllConnections(); server.close(); });
  const get = (p, o) => fetch(`http://127.0.0.1:${server.address().port}${p}`, o);
  const page = await get('/is-claude-down'), html = await page.text();
  assert.match(html, /<b>yes\.<\/b> claude is down\./); assert.doesNotMatch(html, /static/);
  assert.match(page.headers.get('cache-control'), /s-maxage=20/); assert.equal(page.headers.get('access-control-allow-origin'), null);
  assert.equal((await get('/is-claude-down', { headers: { 'if-none-match': page.headers.get('etag') } })).status, 304);
  const md = await get('/is-claude-down', { headers: { accept: 'text/markdown' } });
  assert.match(md.headers.get('content-type'), /markdown/); assert.match(await md.text(), /\*\*yes\.\*\* claude is down\./);
  const j = await get('/status/claude.json'), data = await j.json();
  assert.equal(j.headers.get('access-control-allow-origin'), '*'); assert.equal(data.state, 'down'); assert.equal(data.parts[0].main, true);
  assert.equal((await (await get('/status.json')).json()).services.length, SERVICES.length);
  assert.match(await (await get('/status/claude.svg')).text(), /^<svg[^>]*aria-label="claude: down"/);
  assert.match(await (await get('/status.xml')).text(), /^<\?xml/);
  for (const p of ['/status/nobody.json', '/status/..%2fx.json', '/status.svg', '/is-nobody-down', '/_status.json']) assert.equal((await get(p)).status, 404, p);
  assert.equal((await get('/status/claude.json', { method: 'POST' })).status, 404);
  assert.equal((await get('/status/claude.json', { method: 'OPTIONS' })).status, 204);
  let last; for (let i = 0; i < 121; i++) last = await get('/status.json', { headers: { 'x-ip': 'b' } });
  assert.equal(last.status, 429); assert.equal(last.headers.get('retry-after'), '60');
  assert.equal((await get('/is-claude-down', { headers: { 'x-ip': 'b' } })).status, 200);
  fs.writeFileSync(path.join(root, '_status.json'), '{broken');
  fs.utimesSync(path.join(root, '_status.json'), 1, 1);
  assert.equal(await (await get('/is-grok-down')).text(), 'static site');
});

test('every service: words, parts and addresses hold together', () => {
  const paths = new Set(), said = new Set();
  for (const s of SERVICES) {
    assert.ok(s.title.length >= 30 && s.title.length <= 65, `${s.id} title ${s.title.length}`); assert.ok(s.description.length >= 70 && s.description.length <= 160, `${s.id} description ${s.description.length}`);
    assert.ok(s.source.every((x) => SOURCES[x])); assert.ok(s.parts.some((p) => p.core)); assert.ok(!s.fallback || s.parts.some((p) => p.id === s.fallback));
    assert.equal(new URL(s.official).protocol, 'https:');
    for (const a of [s.path, ...s.aliases]) { assert.ok(!paths.has(a), a); paths.add(a); }
    const text = [...s.trouble, ...s.fine, ...s.about.map((a) => a.md), ...s.faq.map((q) => q.a)];
    for (const x of text) { assert.ok(!said.has(x), x); said.add(x); assert.doesNotMatch(x, /[\u2014\u2013\u2019]/); }
  }
});

test('the badge says its state in words, not only colour', () => {
  const v = (state) => ({ state, others: [], parts: [], open: [] });
  for (const [state, say] of [['up', 'up'], ['degraded', 'having trouble'], ['down', 'down'], ['unknown', 'no word']]) assert.match(badge(claude, v(state)), new RegExp(`aria-label="claude: ${say}"`));
});

const script = (file) => { const box = vm.createContext({ setTimeout, setInterval }); vm.runInContext(fs.readFileSync(new URL(`../public/landing/tools/${file}`, import.meta.url), 'utf8'), box); return box; };
test('usage reset: five hours from the last time that clock showed it, and the next weekly day', () => {
  const { duskReset: r } = script('usage-reset.js'), now = new Date(2026, 11, 28, 1, 30);
  assert.equal(r.lastTime('23:10', now).getDate(), 27); assert.equal(r.lastTime('01:00', now).getDate(), 28); assert.equal(r.lastTime('nope', now), null);
  assert.equal(r.nextWeekly('1', '09:00', now).getDate(), 28); assert.equal(r.nextWeekly('1', '01:00', now).getDate(), 4); assert.equal(r.nextWeekly('', '09:00', now), null);
  assert.deepEqual([r.left(5 * 36e5), r.left(61e3), r.left(26 * 36e5)], ['5 h', '2 min', '1 day 2 h']);
});
test('token counter: near the vendors\' rules for english, more for code and chinese, nothing for nothing', () => {
  const { duskTokens: n } = script('token-counter.js'), prose = 'the quick answer is that most people never need to count tokens at all, because the app does it for them. '.repeat(20);
  const e = n(prose); assert.ok(Math.abs(e.families.gpt.about - prose.length / 4) / (prose.length / 4) < 0.25);
  assert.ok(e.families.claude.about > e.families.older.about && e.families.older.about > e.families.gpt.about);
  const code = 'const a = { b: [1, 2, 3], c: (x) => x?.d ?? 0 };\n'.repeat(30); assert.ok(code.length / n(code).families.gpt.about < 4); assert.equal(n(code).code, true);
  assert.ok(n('这是一个用来测试的简单句子').families.gpt.about >= 7);
  assert.equal(Object.keys(n('').families).length, 0);
});
