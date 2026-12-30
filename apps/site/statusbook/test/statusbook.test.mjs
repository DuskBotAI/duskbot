import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KINDS, historyPage, oneNotice, begun } from '../formats.js';
import { createBook, BUDGET, MIN, DAY } from '../book.js';
import { stateOf, dayFacts, record, covered, isWork, loudest } from '../facts.js';
import { planOf } from '../plan.js';
import { createFamily } from '../index.js';
import * as W from '../words.js';

const NOW = Date.parse('2026-12-29T06:00:00Z'), H = 3.6e6, at = (h) => new Date(NOW - h * H).toISOString();
const LONG = 'the storage layer in one region ran out of room after a routine change, and requests that needed it failed until the change was taken back and the queues were empty again. people saw errors when they saved.';
const upd = (status, h, body, parts = []) => ({ status, body, created_at: at(h), display_at: at(h), affected_components: parts.map((code) => ({ code, name: code })) });
const inc = (id, from, to, x = {}) => ({ id, name: `Trouble ${id}`, status: to === null ? 'investigating' : 'resolved', impact: 'major', created_at: at(from), resolved_at: to === null ? null : at(to), updated_at: at(to ?? from), incident_updates: [...(to === null ? [] : [upd('resolved', to, 'It is fixed.', x.parts)]), upd('identified', from - 0.2, LONG, x.parts), upd('investigating', from, 'We are looking into it.', x.parts)], ...x });
const PARTS = [['p1', 'Website'], ['p2', 'API'], ['p3', 'Sign <b>in</b>']];
const summary = (state = {}, incidents = [], planned = []) => JSON.stringify({ page: { id: 'x', name: 'Acme' }, status: { indicator: 'none' }, components: PARTS.map(([id, name]) => ({ id, name, status: state[id] || 'operational', group: false })), incidents, scheduled_maintenances: planned });
const list = (incidents) => JSON.stringify({ page: { id: 'x' }, incidents });
const REG = { sources: { acme: { id: 'acme', k: 'statuspage', h: 'status.acme.test', t: 1 }, calm: { id: 'calm', k: 'statuspage', h: 'status.calm.test' }, big: { id: 'big', k: 'google', h: 'www.big.test', x: '/' } },
  services: [{ id: 'acme', name: 'Acme', src: 'acme', cat: 'work', site: 'acme.test', url: 'https://status.acme.test', vol: 5000 }, { id: 'calm', name: 'Calm', src: 'calm', cat: 'work', site: 'calm.test', url: 'https://status.calm.test', vol: 100 }, { id: 'big-mail', name: 'Big Mail', src: 'big', only: ['big-mail'], vendor: 'big', cat: 'work', site: 'mail.big.test', url: 'https://www.big.test/', vol: 900 }] };
const INCS = [inc('i1', 30, 29, { parts: ['p2'] }), inc('i2', 100, 97, { parts: ['p2', 'p1'] }), inc('i3', 200, 199.5, { parts: ['p2'] }), inc('i4', 300, 298, { parts: ['p1'] }), inc('i5', 400, 399, { parts: ['p1'], name: 'Slow <script>alert(1)</script> pages \u2014 again' }), inc('i6', 420, 419, { parts: ['p1'] })];
const good = (now = summary()) => ({ 'https://status.acme.test/api/v2/summary.json': now, 'https://status.acme.test/api/v2/incidents.json': list(INCS), 'https://status.calm.test/api/v2/summary.json': summary(), 'https://status.calm.test/api/v2/incidents.json': list([]), 'https://www.big.test/incidents.json': JSON.stringify([{ id: 'g1', begin: at(900), end: at(890), external_desc: 'Mail is late', status_impact: 'SERVICE_DISRUPTION', affected_products: [{ title: 'Big Mail' }], updates: [{ when: at(899), text: LONG }] }, { id: 'g2', begin: at(500), end: at(499), external_desc: 'Maps broke', status_impact: 'SERVICE_OUTAGE', affected_products: [{ title: 'Big Maps' }], updates: [] }]) });
function net(answers) { const log = []; const f = async (url, { headers }) => { log.push({ url, headers }); const a = answers[url]; if (a === undefined) return new Response('', { status: 404 }); if (typeof a === 'function') return a(headers); return new Response(a, { status: 200, headers: { etag: `"${a.length}"` } }); }; f.log = log; f.answers = answers; return f; }
const quiet = { log() {}, info() {}, warn() {}, error() {} };
async function family(answers, { now = () => NOW } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), ask = net(answers), f = createFamily({ dataDir: path.join(dir, 'c', 'status'), registry: REG, fetch: ask, now, log: quiet });
  await f.start({ poll: false }); for (const id of Object.keys(REG.sources)) await f.book.check(id, { list: true }); return { f, ask, dir };
}
const text = (o) => o.body.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

test('statuspage: parts, open notices, planned work, and a changed shape is an error, never good news', () => {
  const s = { h: 'status.acme.test' }, r = KINDS.statuspage.now(summary({ p2: 'major_outage' }, [inc('a', 1, null)], [{ id: 'm', name: 'Upgrade', status: 'scheduled', scheduled_for: at(-24), scheduled_until: at(-26), created_at: at(5), incident_updates: [] }]), s);
  assert.deepEqual(r.parts.map((p) => p.state), ['up', 'down', 'up']); assert.equal(r.parts[2].name, 'Sign in'); assert.equal(r.open.length, 1); assert.equal(r.open[0].end, null); assert.equal(r.planned[0].m, 1);
  assert.throws(() => KINDS.statuspage.now('{"page":{}}', s)); assert.throws(() => KINDS.statuspage.now('<html>', s));
  assert.throws(() => KINDS.statuspage.list(JSON.stringify({ incidents: [{ a: 1 }, { b: 2 }, { c: 3 }] }), s), /changed/);
  assert.equal(KINDS.statuspage.list(list(INCS), s).full, true);
});
test('the neighbours of a page that is out are the other pages that are out, in a ring, so each of them is linked', async () => {
  const ids = Array.from({ length: 30 }, (_, i) => `s${String(i).padStart(2, '0')}`), reg = { sources: { acme: REG.sources.acme }, services: ids.map((id, i) => ({ id, name: id, src: 'acme', cat: 'work', site: `${id}.test`, url: 'https://status.acme.test', vol: 1000 - i })) }, open = new Set(ids.filter((_, i) => i % 3 === 2).map((id) => `/status/${id}`));
  const f = createFamily({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), registry: reg, now: () => NOW, log: quiet, state: (p) => (open.has(p) ? 'released' : 'stock'), fetch: net(good()) }); await f.start({ poll: false }); await f.book.check('acme', { list: true });
  const inbound = new Map([...open].map((p) => [p, 0])); for (const p of open) { const near = /<section class="wrap sb-near"[\s\S]*?<\/section>/.exec(f.render(p).body)[0], links = [...near.matchAll(/href="(\/status\/s\d\d)"/g)].map((m) => m[1]); assert.equal(new Set(links).size, 6); for (const l of links) { assert.ok(open.has(l), `${p} leads to ${l}`); inbound.set(l, inbound.get(l) + 1); } }
  assert.ok(Math.min(...inbound.values()) >= 3, JSON.stringify([...inbound]));
});
test('statuspage: a report written days later does not make the outage longer, and links stay on the company\'s own host', () => {
  const i = inc('z', 100, 99, { resolved_at: null, updated_at: at(1) }); i.status = 'postmortem'; i.incident_updates.unshift(upd('postmortem', 1, 'What we learned.'));
  const [r] = KINDS.statuspage.list(list([{ ...i, shortlink: 'https://evil.test/x' }]), { h: 'status.acme.test' }).incidents;
  assert.equal(r.end, Date.parse(at(99))); assert.match(r.url, /^https:\/\/status\.acme\.test\/incidents\/z$/);
});
test('history page: times with their zone, months, and no maintenance', () => {
  const day = (d) => `<var data-var='date'>${d}</var>`, t = (h) => `<var data-var='time'>${h}</var>`;
  const r = historyPage(JSON.stringify({ page_status: { page: { created_at: '2020-01-01T00:00:00Z', url: 'https://acme.test' } }, months: [{ name: 'December', year: 2026, incidents: [{ code: 'q1', name: 'Late', message: 'x', impact: 'minor', timestamp: `Dec ${day(31)}, ${t('23:30')} - Jan ${day(1)}, ${t('00:15')} PST` }, { code: 'q2', name: 'Work', message: '', impact: 'maintenance', timestamp: `Dec ${day(2)}, ${t('01:00')} UTC` }, { code: 'q3', name: 'Odd zone', message: '', impact: 'minor', timestamp: `Dec ${day(2)}, ${t('01:00')} XYZ` }] }] }), 'status.acme.test');
  assert.equal(r.incidents.length, 1); assert.equal(new Date(r.incidents[0].at).toISOString(), '2027-01-01T07:30:00.000Z'); assert.equal((r.incidents[0].end - r.incidents[0].at) / MIN, 45); assert.deepEqual(r.months, ['2026-12']);
});
test('instatus, status.io, better stack and plain feeds', () => {
  const inst = KINDS.instatus.now(JSON.stringify({ components: [{ id: 'c1', name: 'App', status: 'OPERATIONAL', group: null }, { id: 'c2', name: 'Api', status: 'MAJOROUTAGE' }] })); assert.deepEqual(inst.parts.map((p) => p.state), ['up', 'down']);
  const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><id>tag:x,2005:Incident/cabc12345</id><published>2026-12-22T23:31:38Z</published><updated>2026-12-23T05:42:35Z</updated><link rel="alternate" type="text/html" href="https://status.i.test/incident/cabc12345"/><title>Delays</title><content type="html"><![CDATA[<p><strong>Type:</strong> Incident</p><p><strong>Affected Components:</strong> Api</p><p><small>Dec <var data-var='date'> 23</var>, <var data-var='time'>05:42:35</var> GMT+0</small><br /><strong>Resolved</strong> - Fixed..</p><p><small>Dec <var data-var='date'> 22</var>, <var data-var='time'>23:31:38</var> GMT+0</small><br /><strong>Investigating</strong> - Looking..</p>]]></content></entry></feed>`;
  const [i] = KINDS.instatus.list(atom, { h: 'status.i.test' }, inst.parts).incidents; assert.deepEqual(i.p, ['c2']); assert.equal(new Date(i.end).toISOString(), '2026-12-23T05:42:35.000Z'); assert.equal(i.up.length, 2);
  assert.throws(() => KINDS.rss.now('<html><body>hello</body></html>', { h: 'x.test', x: 'https://x.test/f' }));
  const io = KINDS.statusio.now(JSON.stringify({ result: { status: [{ id: 'a', name: 'Web', status_code: 100 }, { id: 'b', name: 'Git', status_code: 500 }], incidents: [], maintenance: {} } }), { h: 'x', x: 'y' }); assert.deepEqual(io.parts.map((p) => p.state), ['up', 'down']);
});
test('a hostile feed is read as words and in little time', () => {
  const t = performance.now(); const evil = `<rss><channel>${'<item><title>x'.repeat(30_000)}</channel></rss>`; try { KINDS.rss.now(evil, { h: 'x.test', x: 'https://x.test/f' }); } catch {} assert.ok(performance.now() - t < 1500);
});

test('the answer: small trouble is not an outage, a fix is not the end, and an old answer is no answer', () => {
  const s = {}, part = (state, i) => ({ id: `p${i}`, name: `part ${i}`, state }), d = (states, l = []) => ({ parts: states.map(part), inc: l, planned: [] }), see = (x, okAt = NOW) => stateOf(s, x, { okAt, now: NOW, staleAfter: 5 * MIN }), open = (x) => ({ id: 'o', title: 'o', at: NOW - H, end: null, impact: 'minor', stage: '', p: null, up: [[NOW - H, '', 'x']], ...x });
  assert.equal(see(d(['up', 'up', 'up', 'up'])).state, 'up'); assert.equal(see(d(['degraded', 'up', 'up', 'up'])).state, 'mostly'); assert.equal(see(d(['degraded', 'down', 'up', 'up'])).state, 'degraded'); assert.equal(see(d(['down', 'down'])).state, 'down');
  assert.equal(see(d(['up', 'up'], [open()])).state, 'mostly'); assert.equal(see(d(['up', 'up'], [open({ stage: 'watching the fix' })])).state, 'watching');
  assert.equal(see(d(['up', 'up'], [open({ at: NOW - 40 * DAY, up: [[NOW - 30 * DAY, '', 'x']] })])).state, 'up', 'a notice nobody closed for a month says nothing about now');
  assert.equal(see(d(['up']), NOW - 6 * MIN).state, 'unknown'); assert.equal(see(d(['up']), NOW - 6 * MIN).last, 'up'); assert.equal(see(d(['up']), 0).state, 'unknown');
  const lists = { parts: null, inc: [], planned: [] }; assert.equal(see(lists).state, 'quiet', 'a list of problems can never say up');
});
test('days: overlapping notices count once, and a day without a list is not a good day', () => {
  assert.equal(covered([[0, 60 * MIN], [30 * MIN, 90 * MIN]]), 90); const a = Date.parse('2026-12-10T00:00:00Z');
  assert.equal(dayFacts([], a + 2 * DAY, NOW, a).m, null); assert.equal(dayFacts([], 0, NOW, a).m, 0);
  const r = record([{ id: 'x', at: a + H, end: a + 3 * H, up: [], impact: 'major' }], a, NOW); assert.equal(r.known, 20); assert.equal(r.touched, 1); assert.equal(r.typical, 120);
});

test('the budget: conditional requests, the long list only when something moved, and errors wait longer each time', async () => {
  let t = NOW; const answers = good(), { f, ask } = await family(answers, { now: () => t }); const first = ask.log.length; assert.equal(first, 5);
  assert.ok(ask.log.every((x) => x.headers['user-agent'] === 'ai-status-reader/1.0'));
  answers['https://status.acme.test/api/v2/summary.json'] = (h) => { assert.ok(h['if-none-match']); return new Response(null, { status: 304 }); };
  t += 5 * MIN; await f.book.check('acme'); assert.equal(ask.log.length, first + 1, 'nothing moved: one small request');
  answers['https://status.acme.test/api/v2/summary.json'] = summary({ p1: 'major_outage' }); t += 15 * MIN; await f.book.check('acme'); assert.equal(ask.log.length, first + 3, 'it moved: the list too');
  answers['https://status.acme.test/api/v2/summary.json'] = () => new Response('', { status: 429, headers: { 'retry-after': '900' } }); await f.book.check('acme'); const m = f.book.meta.get('acme'); assert.equal(m.fails, 1); assert.equal(m.retry, 900_000); assert.match(m.error, /429/);
  assert.deepEqual(BUDGET.every, [6 * MIN, 40 * MIN, 480 * MIN]); assert.deepEqual([BUDGET.openEvery, BUDGET.openEveryElse, BUDGET.openTop], [5 * MIN, 30 * MIN, 500]); assert.ok(BUDGET.atOnce <= 6); await f.stop();
});
test('the rhythm: said as it is, faster with trouble, and an answer older than twice its time says nothing', async () => {
  let t = NOW; const answers = good(), { f } = await family(answers, { now: () => t }), see = (p) => text(f.render(p));
  assert.match(see('/status/acme'), /every 6 minutes/); assert.match(see('/status/all'), /with an open notice, or that is down, is read every 5 minutes, every 30 minutes, or every 4 hours when hardly anybody looks for it/); assert.match(see('/status/calm'), /every 16 hours, more often while a notice is open\. we do not test/, 'hidden, and hardly looked for'); assert.doesNotMatch(see('/status/calm'), /every minute/);
  t += 15 * 60 * MIN; assert.match(see('/status/calm'), /no\. calm is up/); assert.match(see('/status/calm'), /, 15 h ago/); assert.match(see('/status/acme'), /we can't tell right now/);
  t += 61 * MIN; assert.match(see('/status/calm'), /no\. calm is up/); t += 8 * 60 * MIN; assert.match(see('/status/calm'), /we can't tell right now/, 'after a day');
  answers['https://status.calm.test/api/v2/summary.json'] = summary({ p1: 'major_outage' }, [inc('c1', 1, null)]); await f.book.check('calm'); assert.equal(f.book.every('calm'), 240 * MIN); assert.match(see('/status/calm'), /every 4 hours/); assert.equal(JSON.parse(f.files('/status/calm.json').body).read_every_minutes, 240); await f.stop();
});
test('opening a page whose answer is due asks again, once, and not without end; before that it asks nothing', async () => {
  let t = NOW; const { f, ask } = await family(good(), { now: () => t }); f.book.start(); t += 20 * MIN; assert.doesNotMatch(f.render('/status/calm').body, /data-asked/); t += 17 * 60 * MIN; const n = ask.log.length; const o = f.render('/status/calm'); assert.match(o.body, /data-asked/); assert.match(text(o), /asking again now/); assert.ok(o.cacheSeconds <= 5);
  await new Promise((r) => { setTimeout(r, 700); }); const calm = () => ask.log.slice(n).filter((x) => x.url.includes('calm')).length; assert.equal(calm(), 1); assert.doesNotMatch(f.render('/status/calm').body, /data-asked/); await f.stop();
});
// a poller on many made-up feeds of one provider and one of another, with the starts of its requests written down
async function polled({ answer, ms = 1200, feeds = 40, before = () => {} }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), hits = []; let open = 0, most = 0;
  const sources = { ...Object.fromEntries(Array.from({ length: feeds }, (_, i) => [`s${i}`, { k: 'statuspage', h: `status.s${i}.test` }])), other: { k: 'betterstack', h: 'status.other.test' } };
  const b = createBook({ dir, sources, log: quiet, budget: { gap: 50 }, fetch: async (url) => { const host = new URL(url).hostname, ours = !host.includes('other'); hits.push({ at: performance.now(), host }); if (ours) most = Math.max(most, ++open); await new Promise((r) => { setTimeout(r, 30); }); if (ours) open--; return answer(url); } });
  before(b); b.start(); await new Promise((r) => { setTimeout(r, ms); }); const slowed = b.slowed(); await b.stop(); return { hits, most, slowed };
}
test('never more than the budget a second, long lists included, however many answers are out', async () => {
  assert.equal(BUDGET.gap, 1000); const { hits, most } = await polled({ answer: (url) => new Response(url.includes('incidents') ? list([]) : summary()) });
  assert.ok(hits.length >= 8, `${hits.length}`); assert.ok(most <= BUDGET.lanes.statuspage); for (let i = 1; i < hits.length; i++) assert.ok(hits[i].at - hits[i - 1].at >= 45, `${hits[i].at - hits[i - 1].at} ms apart`);
});
test('one 429, or three companies that turn us away, rest the whole provider and nobody else, and a page that was always closed rests nobody', async () => {
  for (const [status, asked] of [[429, 1], [403, 3]]) { const { hits, slowed } = await polled({ answer: (url) => new Response('', { status: url.includes('other') ? 500 : status }) }); assert.equal(hits.filter((h) => !h.host.includes('other')).length, asked); assert.equal(hits.filter((h) => h.host.includes('other')).length, 1); assert.deepEqual(slowed, ['statuspage']); }
  const { hits, slowed } = await polled({ answer: () => new Response('', { status: 403 }), before: (b) => { for (const m of b.meta.values()) m.error = 'answered 403'; } }); assert.ok(hits.length > 5); assert.deepEqual(slowed, []);
});
test('a notice that leaves the list is closed, a failing feed keeps the last answer, a list that empties is not believed', async () => {
  let t = NOW; const answers = good(summary({ p1: 'major_outage' }, [inc('live', 1, null, { parts: ['p1'] })])), { f } = await family(answers, { now: () => t });
  assert.equal(f.book.get('acme').inc.find((i) => i.id === 'live').end, null);
  answers['https://status.acme.test/api/v2/summary.json'] = summary(); t += 5 * MIN; await f.book.check('acme'); const i = f.book.get('acme').inc.find((x) => x.id === 'live'); assert.ok(i.end !== null && i.guess);
  answers['https://status.acme.test/api/v2/incidents.json'] = list([]); t += 2 * DAY; const n = f.book.get('acme').inc.length; await f.book.check('acme', { list: true }); assert.equal(f.book.get('acme').inc.length, n); assert.match(f.book.meta.get('acme').listError, /empty/);
  answers['https://status.acme.test/api/v2/summary.json'] = () => { throw new Error('gone'); }; await f.book.check('acme'); t += 13 * MIN; const o = f.render('/status/acme'); assert.match(text(o), /we can't tell right now/); assert.match(text(o), /we last got an answer/); assert.doesNotMatch(text(o), /no\. acme is up/); await f.stop();
});
test('what is kept survives a restart, and broken files do not stop the start', async () => {
  const { f, dir } = await family(good()); await f.book.save(true); await f.stop(); fs.writeFileSync(path.join(dir, 'c', 'status', 's', 'calm.json'), '{"v":1');
  const g = createFamily({ dataDir: path.join(dir, 'c', 'status'), registry: REG, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody may be asked'); } }); await g.start({ poll: false }); assert.match(text(g.render('/status/acme')), /no\. acme is up/); assert.ok(g.render('/status/calm')); await g.stop();
});

test('pages only for what has something to say', async () => {
  const { f } = await family(good()); const all = [...f.list()], paths = all.map((x) => x.path); assert.equal(new Set(paths).size, paths.length);
  assert.ok(paths.includes('/status/acme') && paths.includes('/status/acme/api') && paths.includes('/status/acme/website')); assert.ok(!paths.some((p) => p.includes('sign')), 'a part no notice names has no page');
  assert.ok(!paths.some((p) => p.startsWith('/status/calm/'))); assert.ok(all.every((x) => x.score >= 0 && x.updatedAt && x.family === 'status'));
  for (const x of all) { const o = f.render(x.path), page = `${o.title} ${o.description} ${o.body}`; assert.ok(o.title.length > 15 && o.title.length < 90, o.title); assert.ok(o.description.length > 60 && o.description.length <= 165, o.description); assert.doesNotMatch(page, /undefined|NaN|\u2014|<script>|style="| on[a-z]+="/); }
  assert.equal(f.render('/status/acme/nothing'), null); assert.equal(f.render('/status/acme/2020-01'), null); assert.equal(f.render('/status/nobody'), null); assert.ok(!f.owns('/status/nobody') && f.owns('/status/acme/api') && f.owns('/status/all')); await f.stop();
});
test('a service that is one part of a company page sees only its own notices', async () => {
  const { f } = await family(good()); const o = text(f.render('/status/big-mail')); assert.match(o, /no open notice for big mail/); assert.match(o, /mail is late/); assert.doesNotMatch(o, /maps broke/); assert.doesNotMatch(o, /big mail is up/); await f.stop();
});
test('words of a feed are never code, on any page or file', async () => {
  const { f } = await family(good()); const at_ = [...f.list()].map((x) => x.path).filter((p) => p.includes('slow')); for (const p of ['/status/acme', ...at_]) assert.doesNotMatch(f.render(p).body, /<script|alert\(1\)<\/script/);
  assert.doesNotMatch(f.files('/status/acme.xml').body, /<script/); const j = JSON.parse(f.files('/status/acme.json').body); assert.equal(j.state, 'up'); assert.equal(j.last_90_days.notices, 6);
  assert.match(f.files('/status/acme.svg').body, /^<svg/); assert.match(f.files('/status/acme.ics').body, /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/); assert.equal(f.files('/status/nobody.json'), null); assert.ok(JSON.parse(f.files('/status/all.json').body).services.length === 3); await f.stop();
});
test('a group has a page, and only a group that exists', async () => {
  const { f } = await family(good()); const o = f.render('/status/all/work'); assert.match(text(o), /nothing big in all 3/); assert.ok(f.owns('/status/all/work') && !f.owns('/status/all/nonsense')); assert.equal(f.render('/status/all/games'), null); assert.ok(![...f.list()].some((x) => x.group === 'group'), 'three services are no group'); await f.stop();
});
test('two rivals get a page when both lists say something, at one address', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), answers = { ...good(), 'https://status.calm.test/api/v2/incidents.json': list([inc('c1', 40, 39), inc('c2', 2400, 2399)]) };
  const f = createFamily({ dataDir: dir, registry: REG, rivals: [['calm', 'acme'], ['acme', 'calm'], ['acme', 'nobody']], fetch: net(answers), now: () => NOW, log: quiet }); await f.start({ poll: false }); for (const id of ['acme', 'calm']) await f.book.check(id, { list: true });
  // acme's own list only reaches back 18 days, which is too little to compare
  assert.ok(![...f.list()].some((x) => x.group === 'pair')); f.book.get('acme').made = NOW - 200 * DAY; f.book.put('acme', f.book.get('acme')); await f.stop();
  const g = createFamily({ dataDir: dir, registry: REG, rivals: [['calm', 'acme']], now: () => NOW, log: quiet }); await f.book.save(true); await g.start({ poll: false });
  assert.deepEqual([...g.list()].filter((x) => x.group === 'pair').map((x) => x.path), ['/status/acme-vs-calm']); const o = text(g.render('/status/acme-vs-calm')); assert.match(o, /calm, lately/); assert.match(o, /acme had a notice on 6 of the last 90 days, calm on 1/); assert.deepEqual(g.render('/status/calm-vs-acme'), { redirect: '/status/acme-vs-calm' }); assert.ok(!g.owns('/status/acme-vs-nobody')); await g.stop();
});
test('the older pages keep their address', async () => {
  const f = createFamily({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), log: quiet, now: () => NOW }); assert.deepEqual(f.render('/status/claude'), { redirect: '/is-claude-down' }); assert.ok(![...f.list()].some((x) => x.path === '/status/claude')); await f.stop();
});
test('sentences', () => {
  // words written after it was closed are not steps on the way
  assert.doesNotMatch(W.incidentText({ low: 'acme', vendor: 'acme' }, { at: NOW - 6 * H, end: NOW - 5 * H, up: [[NOW - H, 'watching the fix', 'x'], [NOW - 5 * H, 'resolved', 'x'], [NOW - 5.5 * H, 'cause found', 'x']], p: null, impact: 'minor' }, { names: new Map(), longer: 0, sized: 0, sameDay: 1, now: NOW }).join(' '), /fix was in/);
  assert.equal(W.small('[Resolved] Slow Pages'), 'slow pages'); assert.equal(W.small('Resolved: slow pages'), 'slow pages'); assert.equal(W.small('Resolved'), 'resolved'); assert.equal(W.small('Resolver is slow'), 'resolver is slow');
  assert.match(W.incidentText({ low: 'acme', vendor: 'acme' }, { at: NOW - 90 * DAY, end: null, up: [[NOW - 89 * DAY, '', 'x']], p: null, impact: null }, { names: new Map(), longer: 0, sized: 0, sameDay: 1, now: NOW })[0], /never closed it/);
  assert.equal(W.its('atlassian'), "atlassian's"); assert.equal(W.its('epic games'), "epic games'"); assert.equal(W.span(75), '1 h 15 min'); assert.equal(W.span(0.2), '1 min'); assert.equal(W.list(['a', 'b', 'c']), 'a, b and c'); assert.equal(W.some(['a', 'b', 'c', 'd', 'e']), 'a, b and 3 more'); assert.equal(W.small('  SLOW Pages.  '), 'slow pages');
  const v = { state: 'mostly', checkedAt: NOW, parts: [{ id: 'a', name: 'Api', state: 'down' }, { id: 'b', name: 'Web', state: 'up' }, { id: 'c', name: 'App', state: 'up' }, { id: 'd', name: 'Db', state: 'up' }], open: [] }; assert.deepEqual(W.answer('acme', v), ['mostly up.', 'api has trouble.']);
});
test('the list of services: every one has a feed, a name and a kind we can read, and no address twice', () => {
  const r = JSON.parse(fs.readFileSync(new URL('../services.json', import.meta.url), 'utf8')); assert.ok(r.services.length >= 1000); assert.equal(new Set(r.services.map((s) => s.id)).size, r.services.length);
  for (const s of r.services) { assert.ok(r.sources[s.src], s.id); assert.ok(KINDS[r.sources[s.src].k], s.id); assert.match(s.id, /^[a-z0-9-]{1,40}$/); assert.ok(!['all', 'compare'].includes(s.id)); assert.ok(s.name && s.cat && s.site && s.url.startsWith('https://'), s.id); for (const u of Object.values(KINDS[r.sources[s.src].k].urls(r.sources[s.src]))) assert.match(u, /^https:\/\/[a-z0-9.-]+\//); }
  const t = (n) => Object.values(r.sources).filter((x) => x.t === n).length; assert.ok(t(1) <= 150 && t(2) <= 500);
});
test('names: the service once, no address in it, an article where people use one', () => {
  const s = { name: 'Box', low: 'box' }, n = (p, all = [p]) => W.fullName(s, p, all), twins = [{ name: 'Sign', group: 'Box Web' }, { name: 'Sign', group: 'Box Api' }];
  assert.equal(n({ name: 'API (api.box.com)' }), 'the Box API'); assert.equal(n(twins[0], twins), 'Box Web Sign'); assert.equal(n({ name: 'Box - Uploads' }), 'Box Uploads'); assert.equal(n({ name: '\u{1f4b8} Transfers' }), 'Box Transfers'); assert.equal(W.fullName({ ...s, names: { X: 'the Box thing' } }, { name: 'X' }, []), 'the Box thing');
});
test('a notice about a part with a service of its own has one page', () => {
  const d = { parts: [{ id: 'a', name: 'Login', group: 'Fort', state: 'up' }, { id: 'b', name: 'Shop', state: 'up' }, { id: 'c', name: 'Web', state: 'up' }], inc: ['1', '2', '3'].map((id, k) => ({ id, title: `Trouble ${id}`, at: NOW - (k + 1) * DAY, end: NOW - (k + 1) * DAY + 3 * H, impact: 'major', p: ['a'], up: [[NOW, 'resolved', LONG], [NOW - 1, '', LONG]] })), planned: [], full: true };
  const all = [{ id: 'epic', name: 'Epic', vol: 9e5 }, { id: 'fort', name: 'Fort', only: ['group:Fort'], vol: 5 }], [epic, fort] = all.map((s) => planOf(s, d, NOW, all));
  assert.equal(fort.bySlug.size, 3); assert.equal(epic.bySlug.size, 0); assert.equal([...epic.incidents.values()][0].owner, 'fort'); assert.equal(epic.parts.size, 0);
});
test('plan: parts that always fail together get one page', () => {
  const i = (id, p, h) => ({ id, title: id, at: NOW - h * H, end: NOW - h * H + H, impact: 'minor', p, up: [] }), d = { parts: ['a', 'b', 'c', 'd'].map((x) => ({ id: x, name: `part ${x}`, state: 'up' })), inc: [i('1', ['a', 'b'], 5), i('2', ['a', 'b'], 50), i('3', ['a', 'b'], 90), i('4', ['c'], 100)], planned: [], full: true };
  const p = planOf({ id: 'x' }, d, NOW); assert.equal(p.parts.size, 1); assert.ok(p.spare.has('part-b') && !p.partById.has('b'), 'the other one answers at its address, and nobody links to it');
});

test('part names as a person would say them, and which ones nobody types', async () => {
  const { saidName, typed } = await import('../words.js'); for (const [s, p, want] of [['Claude', 'Claude API (api.anthropic.com)', 'the Claude API'], ['Zoom', 'Zoom Phone', 'Zoom Phone'], ['Vercel', 'Dashboard Dashboard', 'the Vercel Dashboard'], ['Monzo', '\u{1F4B8} Outbound Bank Transfers', 'Monzo Outbound Bank Transfers'], ['Jira', 'Automation for Jira', 'Automation for Jira'], ['GitHub', 'Actions', 'GitHub Actions']]) assert.equal(saidName(s, p), want);
  for (const [s, p] of [['1Password', 'USA/Global Sign in'], ['Turnitin', 'UK Feedback Studio Access'], ['ID.me', 'KBA-replacement Policies'], ['Toast', 'Mobile Dining Solutions (MDS)'], ['PowerSchool', 'HOST02'], ['Snowflake', 'AWS - US West (Oregon) Applications']]) assert.equal(typed(s, p), false, p); for (const [s, p] of [['GitHub', 'Actions'], ['Asana', 'US App'], ['Fortnite', 'Item Shop']]) assert.ok(typed(s, p));
});

test('an address lives on when the company changes a title or the name of a part, after a restart too', async () => {
  let t = NOW; const answers = good(), one = await family(answers, { now: () => t }), dir = path.join(one.dir, 'c', 'status'), make = () => createFamily({ dataDir: dir, registry: REG, siteData: null, fetch: async () => new Response(null, { status: 304 }), now: () => t, log: quiet }); await one.f.book.save(true); await one.f.stop();
  const f = make(); await f.start({ poll: true }); const list = () => [...f.list()].map((x) => x.path).filter((p) => p.startsWith('/status/acme/'));
  const notice = list().find((p) => p.includes('trouble-i2')), part = '/status/acme/website'; assert.ok(notice && list().includes(part), list().join());
  const d = f.book.get('acme'); assert.ok(f.book.take('acme', { parts: d.parts.map((p) => (p.name === 'Website' ? { ...p, name: 'Front Door' } : p)), inc: [{ ...d.inc.find((i) => i.id === 'i2'), title: 'Sign in was slow' }] }, (t += 5 * MIN)));
  const now2 = notice.replace('trouble-i2', 'sign-in-was-slow'), check = (g) => { assert.deepEqual(g.render(notice), { redirect: now2 }); assert.deepEqual(g.render(part), { redirect: '/status/acme/front-door' }); assert.match(g.render(now2).title, /Sign in was slow/); assert.deepEqual(g.former(now2), [notice]); assert.deepEqual(g.former('/status/acme/front-door'), [part]); assert.equal(g.render('/status/acme/never-was'), null); assert.equal(g.render('/status/acme/constructor'), null); };
  check(f); await f.stop(); const g = make(); await g.start({ poll: false }); check(g);
  // one that has no page at all any more leads to the service
  g.book.get('acme').inc = g.book.get('acme').inc.filter((i) => i.id !== 'i2'); assert.deepEqual(g.render(notice), { redirect: '/status/acme', temporary: true }); await g.stop();
});
test('the feeds the older pages read are taken from their file and never asked for; when they are turned away, everybody rests', async () => {
  let t = Date.now(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), asked = [], file = path.join(dir, 'ai-status.json'), reg = { sources: { claude: { k: 'statuspage', h: 'status.claude.com', t: 1 }, acme: { k: 'statuspage', h: 'status.acme.test', t: 1 } }, services: [{ id: 'claude', name: 'Claude', src: 'claude', cat: 'ai', site: 'claude.ai', url: 'https://status.claude.com', vol: 9000, legacy: 'claude' }, { ...REG.services[0] }] };
  const old = (error = null) => fs.writeFileSync(file, JSON.stringify({ v: 1, sources: { claude: { checkedAt: (t += 1000), error, parts: [{ id: 'c1', name: 'claude.ai', state: 'up' }, { id: 'c2', name: 'Claude API', state: 'down' }, { id: 'c3', name: 'Claude Code', state: 'up' }], incidents: [{ id: 'n1', title: 'API trouble', url: 'https://stspg.io/x', at: t - 3600e3, end: null, impact: 'major', stage: 'fix in, watching it', parts: ['Claude API'], kind: 'incident', updates: [{ at: t - 1800e3, stage: 'fix in, watching it', text: 'We put a fix in.' }] }] } } }));
  old(); const f = createFamily({ dataDir: path.join(dir, 'c', 'status'), siteData: dir, registry: reg, now: () => t, log: quiet, budget: { gap: 20 }, fetch: async (u) => { asked.push(u); return new Response(summary()); } });
  await f.start({ poll: true }); await new Promise((r) => { setTimeout(r, 700); }); assert.ok(asked.some((u) => u.includes('acme'))); assert.ok(!asked.some((u) => u.includes('claude')), 'claude was asked twice');
  const d = f.book.get('claude'); assert.equal(d.parts.find((p) => p.id === 'c2').state, 'down'); assert.deepEqual([d.inc[0].p, d.inc[0].stage, d.inc[0].up[0][1]], [['c2'], 'watching the fix', 'watching the fix']); assert.equal(f.book.every('claude'), 10 * MIN); assert.equal(f.book.want('claude'), false);
  await new Promise((r) => { setTimeout(r, 20); }); old('answered 429'); f.mirror(); assert.deepEqual(f.book.slowed(), ['statuspage']); const n = asked.length; f.book.meta.get('acme').next = 1; await new Promise((r) => { setTimeout(r, 400); }); assert.equal(asked.length, n, 'nobody at that provider is asked'); await f.stop();
});
test('an open notice: every 5 minutes for the well known, every 30 for the others, and a small trouble changes nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), b = createBook({ dir, sources: { a: { k: 'statuspage', h: 'a.test', t: 2 }, z: { k: 'statuspage', h: 'z.test', t: 3 } }, top: new Set(['a']), log: quiet });
  assert.deepEqual([b.every('a'), b.every('z')], [40 * MIN, 480 * MIN]); for (const id of ['a', 'z']) b.meta.get(id).hot = true; assert.deepEqual([b.every('a'), b.every('z')], [5 * MIN, 30 * MIN]);
  const { f } = await family(good(summary({ p1: 'partial_outage' }))); assert.equal(f.book.meta.get('acme').hot, false); await f.stop();
});
test('the plan fits: what the released feeds want is well under what may be asked, at statuspage too, and the hidden ones fit beside them', () => {
  // counted on 30 december: 560 released feeds at statuspage (112 of the first kind without a notice, 370 of the second, 40 others, 38 with a notice open); 2,748 hidden ones, 290 with one
  const a = (n, every) => (n * MIN) / every, [x, y, z] = BUDGET.every, led = a(112, x) + a(370, y) + a(40, z) + a(38, BUDGET.openEvery), rest = a(2458, BUDGET.hiddenEvery) + a(290, BUDGET.hiddenOpen) + 3308 / 1440, others = 12.4;
  // one answer in four takes 4 to 9 seconds, 4.1 on the average from one question to the next
  const room = (BUDGET.lanes.statuspage * 60) / 4.1; assert.ok(led + rest < room * 0.85, `${(led + rest).toFixed(1)} of ${room.toFixed(1)} a minute`); assert.ok(led + rest + others < (MIN / BUDGET.gap) * 0.98, 'one question a second in all'); assert.ok(BUDGET.gap >= 1000 && BUDGET.atOnce <= 6 && BUDGET.lanes.statuspage < BUDGET.atOnce);
});
// a clock that runs by itself: the real queue, companies that answer after a while, and time that passes 200 times as fast, as a test machine may be slow and busy
async function queue({ sources, lead, late = () => 200, hours, visit = () => {}, budget = {}, start = {} }) {
  const X = 200, t0 = Date.now(), base = NOW, clockNow = () => base + (Date.now() - t0) * X, asked = [], open = new Map(), most = {}; let running = 0;
  const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, lead, now: clockNow, log: quiet, budget: { gap: 1000 / X, tick: 1, timeout: 9000, ...budget }, fetch: async (u) => { const id = new URL(u).hostname.split('.')[0]; asked.push([clockNow(), id]); running++; most.n = Math.max(most.n || 0, running); await new Promise((r) => { setTimeout(r, late(id) / X); }); running--; return new Response(summary(), { status: 200 }); } });
  for (const [id, h] of Object.entries(start)) Object.assign(b.meta.get(id), { okAt: base - h * H, triedAt: base - h * H, listAt: base }); b.start(); const worst = new Map(); while (clockNow() < base + hours * H) { visit(b, clockNow()); await new Promise((r) => { setTimeout(r, 4); }); for (const id of Object.keys(sources)) worst.set(id, Math.max(worst.get(id) || 0, clockNow() - (b.meta.get(id).okAt || base))); } await b.stop(); return { b, asked, worst, open, most: most.n };
}
test('crawlers that open hidden pages all day never push a released feed back, and a slow company does not hold up the others', { timeout: 60_000 }, async () => {
  const sources = {}, start = {}; for (let i = 0; i < 12; i++) { sources[`led${i}`] = { k: 'statuspage', h: `led${i}.test`, t: 1 }; start[`led${i}`] = 0; } for (let i = 0; i < 300; i++) { sources[`hid${i}`] = { k: 'statuspage', h: `hid${i}.test` }; start[`hid${i}`] = 30; }
  let n = 0; const { worst, asked, b, most } = await queue({ sources, start, lead: (id) => id.startsWith('led'), hours: 1, late: (id) => (id === 'led3' ? 8000 : 2000), visit: (book) => { for (let k = 0; k < 5; k++) book.want(`hid${n++ % 300}`); } });
  for (let i = 0; i < 12; i++) assert.ok(worst.get(`led${i}`) < 2.5 * 6 * MIN, `led${i} was ${Math.round(worst.get(`led${i}`) / MIN)} minutes old`); assert.ok(new Set(asked.map(([, id]) => id).filter((id) => id.startsWith('hid'))).size > 100, 'and the hidden ones get what is left'); assert.ok(most <= 4); assert.equal(b.every('hid5'), 16 * 60 * MIN);
});
test('a visit brings a feed forward only when it is due, and only so many a minute', () => {
  let t = NOW; const sources = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`s${i}`, { k: 'statuspage', h: `s${i}.test` }])), b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, lead: () => false, now: () => t, log: quiet, budget: { tick: 1e6 }, fetch: async () => { throw new Error('nobody may be asked'); } }); for (const id of Object.keys(sources)) Object.assign(b.meta.get(id), { okAt: t - 2 * H, triedAt: t - 2 * H });
  b.start(); assert.equal(b.want('s0'), false, 'two hours old, and due only after sixteen'); t += 15 * H; assert.deepEqual(Object.keys(sources).map((id) => b.want(id)).filter(Boolean).length, BUDGET.wantsAMinute); t += MIN; assert.equal(b.want('s8'), true); return b.stop();
});
test('a host that asks us to slow down is asked one at a time again', { timeout: 30_000 }, async () => {
  const sources = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`s${i}`, { k: 'statuspage', h: `s${i}.test`, t: 1 }])); let no = 1, running = 0, most = 0; const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, log: quiet, budget: { gap: 1, tick: 1, pause: 20 }, fetch: async () => { if (no-- > 0) return new Response('', { status: 429 }); running++; most = Math.max(most, running); await new Promise((r) => { setTimeout(r, 30); }); running--; return new Response(summary()); } });
  b.start(); await new Promise((r) => { setTimeout(r, 2600); }); await b.stop(); assert.ok(most <= 1, `${most} at once`);
});
test('one company that closes its page to us rests nobody else, three within ten minutes rest the host, and the same one again counts for nothing', { timeout: 30_000 }, async () => {
  const run = async (closed) => { const sources = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`s${i}`, { k: 'statuspage', h: `s${i}.test`, t: 1 }])), said = [], asked = new Set(); const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, log: { ...quiet, warn: (x) => said.push(x) }, budget: { gap: 1, tick: 1 }, fetch: async (u) => { const id = new URL(u).hostname.split('.')[0]; asked.add(id); return closed.includes(id) ? new Response('', { status: 403 }) : new Response(summary()); } }); b.start(); for (let i = 0; i < 900 && !b.restsFor('s0') && [...b.meta.values()].some((m) => !m.okAt && !m.fails); i++) await new Promise((r) => { setTimeout(r, 10); }); const out = { asked: asked.size, said: said.filter((x) => /slow down/.test(x)), rests: b.restsFor('s0'), m: b.meta.get(closed[0]) }; await b.stop(); return out; };
  const one = await run(['s2']); assert.equal(one.asked, 12); assert.deepEqual(one.said, []); assert.equal(one.rests, 0); assert.equal(one.m.error, 'answered 403'); assert.equal((await run(['s2', 's5'])).rests, 0); const three = await run(['s0', 's1', 's2']); assert.equal(three.said.length, 1); assert.ok(three.rests > 25 * MIN);
});
test('four questions refused in the same moment are one refusal: half an hour of rest, or what the host asks for, and not four hours', { timeout: 30_000 }, async () => {
  const run = async (after) => { const sources = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`s${i}`, { k: 'statuspage', h: `s${i}.test`, t: 1 }])), said = []; let n = 0; const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, log: { ...quiet, warn: (x) => said.push(x) }, budget: { gap: 1, tick: 1 }, fetch: async () => { const k = ++n; await new Promise((r) => { setTimeout(r, 120 - k * 5); }); return new Response('', { status: 429, headers: after && k === 1 ? { 'retry-after': String(after) } : {} }); } }); b.start(); for (let i = 0; i < 900 && [...b.meta.values()].filter((m) => m.fails).length < 4; i++) await new Promise((r) => { setTimeout(r, 10); }); await b.stop(); return { n, said: said.filter((x) => /slow down/.test(x)), left: b.restsFor('s0') }; };
  const one = await run(0); assert.equal(one.n, 4, 'four were out'); assert.equal(one.said.length, 1); assert.ok(Math.abs(one.left - 30 * MIN) < 2000, `${one.left / MIN} minutes`); const two = await run(7200); assert.ok(Math.abs(two.left - 120 * MIN) < 2000, 'the longest wait it asked for counts');
});
test('the first try after an answer that took too long comes a minute later, while the company still has it ready; a wait it asks for is kept', async () => {
  let t = NOW, n = 0, retry = null; const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources: { a: { k: 'statuspage', h: 'a.test', t: 2 } }, now: () => t, log: quiet, budget: { tick: 2, gap: 1 }, fetch: async () => { n++; if (n === 1) throw Object.assign(new Error('x'), { name: 'TimeoutError' }); if (n === 3) return new Response('', { status: 503, headers: { 'retry-after': '1200' } }); return new Response(summary()); } }), m = b.meta.get('a'), upto = async (k) => { for (let i = 0; i < 400 && (n < k || m.next === Infinity); i++) await new Promise((r) => { setTimeout(r, 5); }); return n; };
  Object.assign(m, { okAt: t - 40 * MIN, triedAt: t - 40 * MIN, listAt: t }); b.start(); assert.equal(await upto(1), 1); assert.ok(m.next - t >= 0.9 * MIN && m.next - t <= 1.1 * MIN, `${(m.next - t) / MIN} minutes`); t += 1.2 * MIN; await upto(2); assert.equal(m.fails, 0); t += 45 * MIN; await upto(3); assert.ok(m.next - t > 18 * MIN, 'it asked for twenty minutes'); await b.stop(); assert.equal(retry, null);
});
test('a company that refuses us is not asked again after a minute, but after a quarter of its time, and then less and less', async () => {
  let t = NOW, n = 0; const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources: { a: { k: 'statuspage', h: 'a.test', t: 2 } }, now: () => t, log: quiet, budget: { tick: 2, gap: 1 }, fetch: async () => { n++; return new Response('', { status: 403 }); } }), m = b.meta.get('a'), waits = [];
  Object.assign(m, { okAt: t - 40 * MIN, triedAt: t - 40 * MIN, listAt: t }); b.start(); for (let k = 1; k <= 5; k++) { for (let i = 0; i < 600 && (n < k || m.next === Infinity); i++) await new Promise((r) => { setTimeout(r, 5); }); waits.push((m.next - t) / MIN); t = m.next + 1; } await b.stop();
  for (const [i, want] of [10, 10, 20, 40, 80].entries()) assert.ok(Math.abs(waits[i] - want) <= want * 0.09, `${waits.map((x) => x.toFixed(1))}`);
});
test('long lists that are closed to us, while the short answers are not, count as a refusal once and not every day', async () => {
  let t = NOW; const said = [], sources = Object.fromEntries(['a', 'b', 'c'].map((x) => [x, { k: 'statuspage', h: `${x}.test` }])), b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, now: () => t, log: { ...quiet, warn: (x) => said.push(x) }, budget: { tick: 1e6, gap: 0, pause: 20 }, fetch: async (u) => (u.includes('incidents') ? new Response('', { status: 403 }) : new Response(summary())) });
  b.start(); for (let day = 0; day < 4; day++) { for (const id of ['a', 'b', 'c']) assert.equal(await b.check(id, { list: true }), true); assert.equal(said.filter((x) => /slow down/.test(x)).length, 1, `day ${day}`); assert.equal(b.meta.get('a').error, '', 'its short answer is fine'); await new Promise((r) => { setTimeout(r, 80); }); t += 25 * H; } await b.stop();
});
test('one answer that does not come is asked for again soon, so the page still knows; one that never comes is asked less and less', { timeout: 60_000 }, async () => {
  const sources = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`s${i}`, { k: 'statuspage', h: `s${i}.test`, t: 1 }])), tries = new Map(); let k = 0; const X = 200, t0 = Date.now(), at_ = () => NOW + (Date.now() - t0) * X; let old = 0;
  const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, now: at_, log: quiet, budget: { gap: 1, tick: 1 }, fetch: async (u) => { const id = new URL(u).hostname.split('.')[0]; tries.set(id, (tries.get(id) || 0) + 1); if (id === 's9' || (k++ % 7) === 6) throw Object.assign(new Error('x'), { name: 'TimeoutError' }); return new Response(summary()); } });
  for (const m of b.meta.values()) Object.assign(m, { okAt: NOW, triedAt: NOW, listAt: NOW }); b.start(); while (at_() < NOW + H) { await new Promise((r) => { setTimeout(r, 5); }); for (let i = 0; i < 9; i++) old = Math.max(old, at_() - b.meta.get(`s${i}`).okAt); } await b.stop();
  assert.ok(old < 2.5 * 6 * MIN, `${(old / MIN).toFixed(1)} minutes`); assert.ok(tries.get('s9') < 9, `${tries.get('s9')} tries at the one that never answers`);
});
test('a hidden feed whose page is released gets its new pace at once, not after the long wait of a hidden one', async () => {
  let t = NOW; const led = new Set(), sources = { a: { k: 'statuspage', h: 'a.test' }, b: { k: 'statuspage', h: 'b.test' }, c: { k: 'statuspage', h: 'c.test' } }, b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources, lead: (id) => led.has(id), now: () => t, log: quiet, budget: { tick: 5, gap: 1 }, fetch: async () => new Response(summary()) });
  for (const m of b.meta.values()) Object.assign(m, { okAt: t - 9 * H, triedAt: t - 9 * H, listAt: t }); b.meta.get('b').okAt = t - H; b.meta.get('c').okAt = t - 2 * H; b.start(); const wait = () => new Promise((r) => { setTimeout(r, 120); }), asked = (id) => b.meta.get(id).okAt === t, until = async (id) => { for (let i = 0; i < 400 && !asked(id); i++) await new Promise((r) => { setTimeout(r, 10); }); return asked(id); }; await wait(); assert.ok(!asked('a') && !asked('b'), 'hidden ones: every 16 hours');
  led.add('a'); led.add('b'); t += MIN; assert.ok(await until('a'), 'nine hours old, eight is its pace now'); assert.ok(!asked('b'), 'an hour old, so not due yet'); assert.ok(!asked('c'), 'still hidden'); t += 7 * H + MIN; assert.ok(await until('b')); assert.ok(!asked('c')); await b.stop();
});
test('a hidden feed that never answers is not asked more often than one that does', async () => {
  let t = NOW, n = 0; const b = createBook({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), sources: { dead: { k: 'statuspage', h: 'dead.test' } }, lead: () => false, now: () => t, log: quiet, budget: { tick: 1, gap: 1 }, fetch: async () => { n++; throw new Error('gone'); } }); Object.assign(b.meta.get('dead'), { okAt: t - 17 * H, triedAt: t - 17 * H, fails: 5 }); b.start();
  for (let h = 0; h < 48; h++) { await new Promise((r) => { setTimeout(r, 6); }); t += H; } await b.stop(); assert.ok(n <= 4, `${n} times in two days`);
});
test('the disk limit counts what is written while it runs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), b = createBook({ dir, sources: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`s${i}`, { k: 'statuspage', h: `s${i}.test` }])), budget: { diskMb: 1 }, log: quiet }), big = (n) => ({ v: 1, parts: null, planned: [], inc: [{ id: 'a', at: NOW, end: NOW, up: [], title: 'x'.repeat(n) }] }); b.load();
  const size = () => fs.readdirSync(path.join(dir, 's')).reduce((n, f) => n + fs.statSync(path.join(dir, 's', f)).size, 0); for (let k = 0; k < 9; k++) b.put('s0', big(200_000)); b.put('s1', big(200_000)); assert.ok(size() > 390_000, 'writing one file again is not more disk'); for (let i = 2; i < 20; i++) b.put(`s${i}`, big(200_000)); assert.ok(size() < 1_500_000, `${size()}`);
});

test('new data for a running site: nothing seen live is lost, the newer answer counts, and it can be cut off and done again', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), src = Object.fromEntries(['both', 'late', 'old', 'fresh'].map((id) => [id, { k: 'statuspage', h: `${id}.test` }])), H1 = 3600e3, n = (id, h, end, x = {}) => ({ id, title: id, at: NOW - h * H1, end: end === null ? null : NOW - end * H1, impact: 'minor', stage: end === null ? 'investigating' : 'resolved', p: null, up: [[NOW - h * H1, 'investigating', 'x']], ...x }), file = (at, id, d) => { fs.mkdirSync(path.join(at, 's'), { recursive: true }); fs.writeFileSync(path.join(at, 's', `${id}.json`), JSON.stringify({ v: 1, parts: null, names: null, planned: [], full: false, from: null, months: [], site: '', inc: [], ...d })); }, state = (at, s, extra) => fs.writeFileSync(path.join(at, 'state.json'), JSON.stringify({ v: 1, since: NOW - 50 * H1, extra, src: s })), up = (s) => [{ id: 'p', name: 'Web', state: s }], In = path.join(dir, 'incoming');
  file(dir, 'both', { parts: up('down'), from: NOW - 200 * H1, inc: [n('live', 2, 1), n('shared', 90, 80)], moved: { 'both/a': 'i:shared' } }); file(dir, 'old', { parts: up('up'), inc: [n('was-open', 40, null)] }); state(dir, { both: [NOW - 60e3, NOW - 9 * H1, NOW - H1, { now: ['tag'] }, 'sig', 0, '', NOW - 60e3], old: [NOW - 30 * H1, 0, 0, {}, '', 0, '', 0] }, { both: [500, 499, 1] });
  file(In, 'both', { parts: up('up'), from: NOW - 900 * H1, past: 'x', inc: [n('shared', 90, 80), n('deep', 800, 799), n('ended-live', 5, null)] }); file(In, 'old', { parts: up('down'), inc: [n('newer', 3, null)] }); file(In, 'fresh', { parts: up('up'), inc: [n('f', 9, 8)] }); state(In, { both: [NOW - 4 * H1, 0, NOW - 4 * H1, {}, '', 0, '', 0], old: [NOW - 4 * H1, 0, 0, {}, '', 0, '', 0], fresh: [NOW - 4 * H1, NOW - 4 * H1, 0, {}, '', 0, '', 0] }, { both: [3, 3, 1], fresh: [2, 2, 1] }); fs.writeFileSync(path.join(In, 's', 'late.json'), '{"v":1');
  const extra = {}, make = () => { const b = createBook({ dir, sources: src, extra, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody'); } }); b.load(); return b; }, see = (b) => { const d = b.get('both'); assert.equal(d.parts[0].state, 'down', 'the live answer is newer'); assert.deepEqual(d.inc.map((i) => i.id).sort(), ['deep', 'ended-live', 'live', 'shared']); assert.ok(d.inc.every((i) => i.end !== null)); assert.equal(d.from, NOW - 900 * H1); assert.deepEqual(d.moved, { 'both/a': 'i:shared' }); assert.equal(b.meta.get('both').okAt, NOW - 60e3); assert.deepEqual(b.meta.get('both').tags, { now: ['tag'] });
    const o = b.get('old'); assert.equal(o.parts[0].state, 'down'); assert.equal(o.inc.find((i) => i.id === 'newer').end, null); assert.ok(o.inc.find((i) => i.id === 'was-open').end); assert.equal(b.meta.get('old').okAt, NOW - 4 * H1); assert.equal(b.get('fresh').inc.length, 1); assert.equal(b.meta.get('fresh').okAt, NOW - 4 * H1); assert.deepEqual([extra.both, extra.fresh], [[500, 499, 1], [2, 2, 1]]); };
  // cut off halfway: the state of before is still there and so is the folder
  const cut = make(); await assert.rejects(cut.takeIn(async () => {}).then(() => { throw new Error('done'); }), /done/); see(cut); fs.renameSync(path.join(dir, 'incoming.done'), In); await cut.stop();
  const b = make(); assert.deepEqual(await b.takeIn(), { fresh: 0, joined: 3, left: 1 }); see(b); assert.ok(!fs.existsSync(In)); await b.stop(); const c = make(); see(c); assert.equal(await c.takeIn(), null); await c.stop();
});

test('new data that is not all there, cannot be written or is odd stays or is passed over, and the pages come up all the same', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), In = path.join(dir, 'incoming'), names = ['one', 'two', 'three'], src = Object.fromEntries(names.map((id) => [id, { k: 'statuspage', h: `${id}.test` }])), T = NOW - 3600e3, file = (at, id, inc) => { fs.mkdirSync(path.join(at, 's'), { recursive: true }); fs.writeFileSync(path.join(at, 's', `${id}.json`), JSON.stringify({ ...blankFile, inc })); }, blankFile = { v: 1, parts: null, names: null, planned: [], full: false, from: null, months: [], site: '' }, note = (up) => ({ id: 'n', title: 'n', at: T, end: T, impact: 'minor', stage: 'resolved', p: null, ...(up ? { up } : {}) }), bring = () => { for (const id of names) file(In, id, [note([[T, 'resolved', 'x']])]); fs.writeFileSync(path.join(In, 'state.json'), JSON.stringify({ v: 1, since: T, extra: {}, src: Object.fromEntries(names.map((id) => [id, [T, T, T, {}, '', 0, '', T]])) })); };
  const make = (budget = {}) => { const b = createBook({ dir, sources: src, budget, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody'); } }); b.load(); return b; };
  bring(); fs.rmSync(path.join(In, 's', 'two.json')); const a = make(); assert.equal((await a.takeIn()).missing, 1); assert.ok(fs.existsSync(In), 'half a copy waits for the rest'); await a.stop();
  file(In, 'two', []); file(dir, 'three', [note(null)]); const b = make(); assert.deepEqual(await b.takeIn(), { fresh: 1, joined: 2, left: 0 }, 'an older notice without its story does no harm'); assert.ok(!fs.existsSync(In)); await b.stop();
  bring(); const full = make({ diskMb: 0 }); assert.equal((await full.takeIn()).unwritten, 3); assert.ok(fs.existsSync(In), 'a full disk loses nothing'); await full.stop();
  if (process.getuid?.() !== 0) { fs.chmodSync(path.join(dir, 'incoming.done'), 0o500); fs.chmodSync(path.join(dir, 'incoming.done', 's'), 0o500); const c = make(); await c.takeIn(); await c.stop(); fs.chmodSync(path.join(dir, 'incoming.done'), 0o700); fs.chmodSync(path.join(dir, 'incoming.done', 's'), 0o700); }
  fs.rmSync(In, { recursive: true, force: true }); fs.mkdirSync(In); fs.writeFileSync(path.join(In, 'state.json'), 'null'); const d = make(); assert.equal(await d.takeIn(), null); await d.stop();
});

test('a page about now stands on its feed, a month and a notice do not', async () => {
  const { f, dir } = await family(good()), month = [...f.list()].find((x) => x.group === 'month')?.path, part = [...f.list()].find((x) => x.group === 'part').path; assert.deepEqual([f.heard('/status/acme').at, f.heard('/status/acme').fresh, f.heard('/status/acme').feeds[0].failed], [NOW, true, false]); assert.equal(f.heard(part).fresh, true); if (month) assert.equal(f.heard(month), null); assert.equal(f.heard('/status/all'), null); assert.equal(f.heard('/status/nobody'), null); await f.book.save(true); await f.stop();
  // the daily job reads the files once and may run for long: what was fresh then stays fresh, what was old was old
  for (const [late, fresh] of [[0, true], [13 * MIN, false]]) { let t = NOW + late; const g = createFamily({ dataDir: path.join(dir, 'c', 'status'), registry: REG, now: () => t, log: quiet, fetch: async () => { throw new Error('nobody'); } }); await g.start({ poll: false }); t += 40 * MIN; assert.equal(g.heard('/status/acme').fresh, fresh); await g.stop(); }
});
test('one that the older pages ask for us counts as silent when it does not answer them, and not when they do not ask', async () => {
  let t = Date.now(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), file = path.join(dir, 'ai-status.json'), reg = { sources: { claude: { k: 'statuspage', h: 'status.claude.com', t: 1 } }, services: [{ id: 'claude', name: 'Claude', src: 'claude', cat: 'ai', site: 'claude.ai', url: 'https://status.claude.com', vol: 9000, legacy: 'claude' }] }, old = (checkedAt, error, at) => { fs.writeFileSync(file, JSON.stringify({ v: 1, sources: { claude: { checkedAt, parts: [{ id: 'p', name: 'API', state: 'up' }], incidents: [], from: null, error } } })); fs.utimesSync(file, at / 1000, at / 1000); };
  const f = createFamily({ dataDir: path.join(dir, 'c', 'status'), siteData: dir, registry: reg, now: () => t, log: quiet, fetch: async () => { throw new Error('nobody'); } }), last = t; old(last, null, t); await f.start({ poll: true }); f.mirror(); assert.deepEqual([f.heard('/status/claude').feeds[0].failed, f.heard('/status/claude').fresh], [false, true]);
  t += 4 * DAY; f.mirror(); assert.equal(f.heard('/status/claude').feeds[0].failed, false, 'its file is old too: nobody asked');
  old(last, 'answered 404', t); f.mirror(); assert.deepEqual([f.heard('/status/claude').feeds[0].failed, f.heard('/status/claude').feeds[0].refused], [true, false]); let later = t; for (const [why, refused] of [['answered 503', true], ['ECONNRESET', true], ['no answer in time', true], ['EAI_AGAIN', true], ['answered 410', false], ['ENOTFOUND', false]]) { old(last, why, later += 10e3); f.mirror(); assert.equal(f.heard('/status/claude').feeds[0].refused, refused, why); }
  t += 120e3; old(t, null, t); f.mirror(); assert.deepEqual([f.heard('/status/claude').feeds[0].failed, f.heard('/status/claude').fresh], [false, true]); await f.stop();
});
test('a host that blocks us with 503 or a cut line keeps its pages and a person hears of it, pages that are gone go quietly', async () => {
  const { silence } = await import('../../catalog/release.mjs'), ids = ['a', 'b', 'c', 'd', 'e', 'f'], reg = { sources: Object.fromEntries(ids.map((id) => [id, { k: 'betterstack', h: `${id}.test`, t: 1 }])), services: ids.map((id) => ({ ...REG.services[0], id, name: id.toUpperCase(), low: undefined, src: id })) };
  for (const [how, stays] of [[() => new Response('no', { status: 503 }), true], [() => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }); }, true], [() => new Response('no', { status: 404 }), false]]) {
    const f = createFamily({ dataDir: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), 'c', 'status'), registry: reg, now: () => NOW, log: quiet, fetch: async () => how() }); await f.start({ poll: false }); for (const id of ids) { f.book.take(id, { parts: [{ id: 'p', name: 'Web', state: 'up' }], inc: [] }, NOW - 9 * DAY); await f.book.check(id); }
    const pages = Object.fromEntries(ids.map((id) => [`/status/${id}`, [1, 'x']])), r = await silence({ hosts: [{ id: 'status', family: f, answer: async () => null }], state: { v: 1, waves: [], held: [], pages }, siteUrl: 'https://dusk.bot', today: 'x', now: NOW, rule: { days: 3, most: 100, few: 20, few_feeds: 3, share: 0.1 } });
    assert.equal(r.back.length, stays ? 0 : 6); if (stays) assert.match(r.trouble, /refusing us/); else assert.equal(r.trouble, null); await f.stop();
  }
});
test('after a start with much old data the well-known ones are asked first', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), asked = [], old = Array.from({ length: 30 }, (_, i) => `old${i}`), sources = { ...Object.fromEntries(old.map((id) => [id, { k: 'statuspage', h: `${id}.test` }])), top: { k: 'instatus', h: 'top.test', t: 1 } }, t = Date.now();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ v: 1, since: 1, extra: {}, src: Object.fromEntries([...old.map((id) => [id, [t - 5 * DAY, 1, 1, {}, '', 0, '', 1]]), ['top', [t - 7 * MIN, 1, 1, {}, '', 0, '', 1]]]) }));
  const b = createBook({ dir, sources, log: quiet, budget: { gap: 20 }, fetch: async (u) => { asked.push(new URL(u).hostname); return new Response('no', { status: 500 }); } }); b.load(); b.start(); await new Promise((r) => { setTimeout(r, 1500); }); await b.stop();
  const at = asked.indexOf('top.test'); assert.ok(at >= 0 && at <= 2, `asked as number ${at + 1} of ${asked.length}`); assert.ok(asked.length > 5, 'the others get their turn too');
});
test('a notice in the history that ran into another year has the right one, and new data puts it right in what is live', async () => {
  const line = (code, timestamp) => ({ code, name: code, message: 'It is over.', impact: 'minor', timestamp }), page = (name, year, ...incidents) => historyPage(JSON.stringify({ months: [{ name, year, incidents }] }), 'x.test').incidents.map((i) => [i.at, i.end].map((t) => new Date(t).toISOString().slice(0, 10)));
  assert.deepEqual(page('January', 2026, line('a', 'Dec 31, 12:23 - Jan 2, 10:36 UTC')), [['2025-12-31', '2026-01-02']]); assert.deepEqual(page('October', 2026, line('b', 'Dec 23, 12:21 - Oct 20, 09:53 UTC')), [['2025-12-23', '2026-10-20']]);
  assert.deepEqual(page('September', 2026, line('c', 'Sep 15, 18:24 - Sep 11, 11:34 UTC')), [['2025-09-15', '2026-09-11']]); assert.deepEqual(page('December', 2025, line('d', 'Dec 31, 23:30 - Jan 1, 00:15 UTC'), line('e', 'Dec 24, 10:44 - Dec 29, 06:29 UTC'), line('f', 'Dec 3, 04:12 - 06:52 UTC')), [['2025-12-31', '2026-01-01'], ['2025-12-24', '2025-12-29'], ['2025-12-03', '2025-12-03']]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), In = path.join(dir, 'incoming'), Y = 365 * DAY, T = NOW - 200 * DAY, n = (at, x) => ({ id: 'n', title: 'n', at, end: at + 9 * DAY, impact: 'minor', stage: 'resolved', p: null, up: [[at + 9 * DAY, 'resolved', 'x']], ...x }), put = (at, ok, i) => { fs.mkdirSync(path.join(at, 's'), { recursive: true }); fs.writeFileSync(path.join(at, 's', 'one.json'), JSON.stringify({ v: 1, parts: null, names: null, planned: [], full: false, from: null, months: [], site: '', inc: [i] })); fs.writeFileSync(path.join(at, 'state.json'), JSON.stringify({ v: 1, since: 1, extra: {}, src: { one: [ok, 1, 1, {}, '', 0, '', ok] } })); };
  for (const [whole, live, want] of [[1, n(T + Y), T], [undefined, n(T + Y), T + Y], [1, n(T + Y, { up: [[T + Y, 'investigating', 'x'], [T + Y + 9 * DAY, 'resolved', 'y']] }), T + Y]]) { put(dir, NOW - MIN, live); put(In, NOW - DAY, n(T, { whole })); const b = createBook({ dir, sources: { one: { k: 'statuspage', h: 'one.test' } }, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody'); } }); b.load(); await b.takeIn(); assert.equal(b.get('one').inc.length, 1); assert.equal(b.get('one').inc[0].at, want); await b.stop(); }
});
test('around new year the day shown and the month a notice is filed under can be a year apart', () => {
  const days = (name, year, timestamp) => { const [i] = historyPage(JSON.stringify({ months: [{ name, year, incidents: [{ code: 'a', name: 'a', message: 'It is over.', impact: 'minor', timestamp }] }] }), 'x.test').incidents; return [i.at, i.end].map((t) => new Date(t).toISOString().slice(0, 16)); };
  assert.deepEqual(days('January', 2026, 'Dec 31, 12:23 UTC'), ['2025-12-31T12:23', '2025-12-31T12:23']); assert.deepEqual(days('January', 2026, 'Dec 31, 16:30 - 17:50 PST'), ['2026-01-01T00:30', '2026-01-01T01:50']); assert.deepEqual(days('December', 2025, 'Jan 1, 05:00 - 06:00 JST'), ['2025-12-31T20:00', '2025-12-31T21:00']);
  assert.deepEqual(days('January', 2026, 'Nov 3, 10:00 - Dec 31, 17:00 PST'), ['2025-11-03T18:00', '2026-01-01T01:00']); assert.deepEqual(days('December', 2025, 'Nov 3, 10:00 - Jan 1, 05:00 JST'), ['2025-11-03T01:00', '2025-12-31T20:00']); assert.deepEqual(days('June', 2026, 'Jun 3, 10:00 - 11:00 UTC'), ['2026-06-03T10:00', '2026-06-03T11:00']);
});
test('new data mends the days of what is over, and never says whether something is over', async () => {
  const T = NOW - 60 * DAY, n = (id, at, end, x) => ({ id, title: id, at, end, impact: 'minor', stage: end === null ? 'investigating' : 'resolved', p: null, up: [[at, end === null ? 'investigating' : 'resolved', 'x']], ...x });
  const go = async (live, fresh) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')); for (const [at, ok, inc] of [[dir, NOW - MIN, live], [path.join(dir, 'incoming'), NOW - DAY, fresh]]) { fs.mkdirSync(path.join(at, 's'), { recursive: true }); fs.writeFileSync(path.join(at, 's', 'one.json'), JSON.stringify({ v: 1, parts: null, names: null, planned: [], full: false, from: null, months: [], site: '', inc })); fs.writeFileSync(path.join(at, 'state.json'), JSON.stringify({ v: 1, since: 1, extra: {}, src: { one: [ok, 1, 1, {}, '', 0, '', ok] } })); }
    const b = createBook({ dir, sources: { one: { k: 'statuspage', h: 'one.test' } }, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody'); } }); b.load(); await b.takeIn(); const { inc } = b.get('one'); await b.stop(); return inc; };
  const [open] = await go([n('a', T, null)], [n('a', T, T + DAY, { whole: 1 })]); assert.equal(open.end, null, 'open here, over there: it began again, and the live answer is newer');
  const [over] = await go([n('a', T, T, { unsure: true })], [n('a', T, null, { whole: 1 })]); assert.deepEqual([over.end, over.guess], [T, undefined], 'no end is made up');
  // over here with the wrong year, still open there: the start is mended. an end nobody knew stays with the start, a known one stays
  const Y = 365 * DAY, B = T - 200 * DAY, there = n('a', B, null, { whole: 1 }), [vague] = await go([n('a', B + Y, B + Y, { unsure: true })], [there]); assert.deepEqual([vague.at, vague.end, vague.up[0][0], vague.unsure, vague.stage, vague.guess], [B, B, B, true, 'resolved', undefined]);
  const [known] = await go([n('a', B + Y, T, { up: [[T, 'resolved', 'x']] })], [there]); assert.deepEqual([known.at, known.end, known.up[0][0]], [B, T, T]); const [early] = await go([n('a', B - Y, B - Y + DAY)], [there]); assert.deepEqual([early.at, early.end], [B, B]);
  // the right days are over 400 days ago: nothing younger is left, and the wrong ones do not come back
  const old = NOW - 500 * DAY, [last] = await go([n('a', old + 365 * DAY, old + 366 * DAY, { impact: 'major' })], [n('a', old, old + DAY, { whole: 1 })]); assert.equal(last.at, old);
});
test('what is out stays: it answers and stays in its sitemap however old its notices get, says what is true then, and what is in stock goes', async () => {
  const two = { sources: { acme: REG.sources.acme, otter: { id: 'otter', k: 'statuspage', h: 'status.otter.test', t: 1 } }, services: [REG.services[0], { ...REG.services[0], id: 'otter', name: 'Otter', src: 'otter', url: 'https://status.otter.test', vol: 900 }] }, past = list([...INCS, ...[900, 930, 960, 2300].map((h) => inc(`o${h}`, h, h - 1, { parts: ['p2'], name: `Slow for ${h}` }))]), answers = { ...good(), 'https://status.acme.test/api/v2/incidents.json': past, 'https://status.otter.test/api/v2/summary.json': summary(), 'https://status.otter.test/api/v2/incidents.json': past };
  let t = NOW, mark = 1, set = new Set(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), VS = '/status/acme-vs-otter', make = (more = {}) => createFamily({ dataDir: path.join(dir, 'c', 'status'), registry: two, rivals: [['acme', 'otter']], fetch: net(answers), now: () => t, log: quiet, state: (p) => (set.has(p) ? 'released' : 'stock'), released: { paths: () => set, get mark() { return mark; } }, ...more }), paths = (f) => [...f.list()].map((x) => x.path);
  const f = make(); await f.start({ poll: false }); for (const id of ['acme', 'otter']) await f.book.check(id, { list: true }); const all = paths(f).filter((p) => /^\/status\/(acme|otter)/.test(p)), month = all.find((p) => /\/\d{4}-\d\d$/.test(p)), notice = all.find((p) => /\/\d{4}-\d\d-\d\d-/.test(p)), part = all.find((p) => p.endsWith('/website'));
  assert.ok(month && notice && part && all.includes(VS), all.join(' ')); const was = f.render(month).title; assert.match(f.render(VS).body, /about the same/); await f.book.save(true); await f.stop();
  // 120 days on nothing new happened: too little to compare, so it is not for a new page, and says so on one that is out
  t = NOW + 120 * DAY; const stock = make(); await stock.start({ poll: false }); assert.equal(stock.render(VS), null); assert.ok(!paths(stock).includes(VS)); await stock.stop();
  set = new Set(all); mark++; const later = make(); await later.start({ poll: false }); const words = text(later.render(VS)); assert.match(words, /both quiet/); assert.match(words, /neither acme nor otter posted a notice in the last 90 days/); assert.doesNotMatch(words, /undefined|NaN|breaks less\? (acme|otter),/); assert.doesNotMatch(later.render(VS).body, /<tbody><\/tbody>|in numbers/); assert.ok(paths(later).includes(VS));
  // 450 days on the server has dropped the notices themselves, all but those the pages that are out are about
  t = NOW + 450 * DAY; for (const id of ['acme', 'otter']) { const d = later.book.get(id); later.book.merge(d, [{ id: 'x', title: 'x', at: NOW - 900 * DAY, end: NOW - 900 * DAY, up: [], p: null }], id); assert.equal(d.inc.length, 0); later.book.put(id, d); } await later.stop();
  const old = make(); await old.start({ poll: false }); const listed = paths(old); for (const p of all) { const out = old.render(p); assert.ok(out?.body, `${p} is gone`); assert.ok(listed.includes(p), `${p} left its sitemap`); assert.doesNotMatch(text(out), /undefined|NaN|Invalid/, p); } assert.equal(old.render(month).title, was, 'the month still counts all of its notices'); assert.match(text(old.render(part)), /no acme notice on the list we keep names website/);
  // taken back, they are not kept for longer
  set = new Set([VS]); mark++; const d = old.book.get('acme'); old.book.merge(d, [{ id: 'y', title: 'y', at: t - 900 * DAY, end: t, up: [], p: null }], 'acme'); assert.equal(d.kept, undefined); await old.stop();
  // one of the two is not on our list any more: to the other one, and only for now
  const half = make({ registry: { sources: { acme: two.sources.acme }, services: [two.services[0]] } }); await half.start({ poll: false }); assert.ok(half.owns(VS)); assert.deepEqual(half.render(VS), { redirect: '/status/acme', temporary: true }); await half.stop();
});

// two services with a year of notices, and a clock and a release list that can be moved
const OLD = [900, 930, 960, 2300].map((h) => inc(`o${h}`, h, h - 1, { parts: ['p2'], name: `Slow for ${h}` })), PAST = list([...INCS, ...OLD]);
function duo({ vols = [5000, 900], more = {} } = {}) {
  const two = (v) => ({ sources: { acme: REG.sources.acme, otter: { id: 'otter', k: 'statuspage', h: 'status.otter.test', t: 1 } }, services: [{ ...REG.services[0], vol: v[0] }, { ...REG.services[0], id: 'otter', name: 'Otter', src: 'otter', url: 'https://status.otter.test', vol: v[1] }] }), dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), 'c', 'status');
  const w = { t: NOW, set: new Set(), mark: 1, dir, answers: { ...good(), 'https://status.acme.test/api/v2/incidents.json': PAST, 'https://status.otter.test/api/v2/summary.json': summary(), 'https://status.otter.test/api/v2/incidents.json': PAST }, out(...p) { w.set = new Set(p.flat()); w.mark++; }, paths: (f) => [...f.list()].map((x) => x.path) };
  // as the host does it: a page is out under any address it has had
  w.open = async (v = vols) => { let f = null; const released = { paths: () => w.set, get mark() { return w.mark; } }, state = (p) => (w.set.has(p) || (f?.former(p) || []).some((x) => w.set.has(x)) ? 'released' : 'stock'); f = createFamily({ dataDir: dir, registry: two(v), rivals: [['acme', 'otter']], fetch: net(w.answers), now: () => w.t, log: quiet, state, released, ...more }); await f.start({ poll: false }); return f; };
  w.age = (f, days) => { w.t = NOW + days * DAY; for (const id of ['acme', 'otter']) { const d = f.book.get(id); f.book.merge(d, [{ id: 'probe', title: 'x', at: NOW - 900 * DAY, end: NOW - 900 * DAY, up: [], p: null }], id); f.book.put(id, d); } };
  w.first = async () => { const f = await w.open(); for (const id of ['acme', 'otter']) await f.book.check(id, { list: true }); await f.book.save(true); return f; };
  return w;
}
test('a page that is out and got another name lives on under that one when its notices grow old', async () => {
  const w = duo(), f = await w.first(), notice = w.paths(f).find((p) => p.startsWith('/status/acme/') && p.includes('trouble-i2')), part = '/status/acme/website', now2 = notice.replace('trouble-i2', 'sign-in-was-slow'), part2 = '/status/acme/front-door'; w.out(notice, part); await f.stop();
  const g = await w.open(), d = g.book.get('acme'); g.book.start(); await g.book.stop(); await g.stop();
  const h = createFamily({ dataDir: w.dir, registry: { sources: { acme: REG.sources.acme }, services: [REG.services[0]] }, siteData: null, fetch: async () => new Response(null, { status: 304 }), now: () => w.t, log: quiet, state: (p) => (w.set.has(p) ? 'released' : 'stock'), released: { paths: () => w.set, mark: 1 } }); await h.start({ poll: true }); h.book.take('acme', { parts: d.parts.map((p) => (p.name === 'Website' ? { ...p, name: 'Front Door' } : p)), inc: [{ ...d.inc.find((i) => i.id === 'i2'), title: 'Sign in was slow' }] }, NOW + 5 * MIN); await h.book.save(true); await h.stop();
  const old = await w.open(); assert.deepEqual([old.render(notice), old.render(part)], [{ redirect: now2 }, { redirect: part2 }]); w.age(old, 450); await old.stop();
  const late = await w.open(), listed = w.paths(late); for (const [was, is] of [[notice, now2], [part, part2]]) { assert.deepEqual(late.render(was), { redirect: is }, 'the old address leads to the new one'); assert.ok(late.render(is)?.body, `${is} is gone`); assert.deepEqual(late.former(is), [was]); assert.ok(listed.includes(is), `${is} left its sitemap`); assert.ok(!listed.includes(was)); } assert.match(late.render(now2).title, /Sign in was slow/); await late.stop();
});
test('a pair that is out keeps its order when the other of the two becomes the better known', async () => {
  const w = duo(), f = await w.first(), at = '/status/acme-vs-otter', other = '/status/otter-vs-acme'; assert.ok(w.paths(f).includes(at)); await f.stop();
  const stock = await w.open([900, 5000]); assert.ok(w.paths(stock).includes(other), 'one that is not out goes by the better known'); await stock.stop();
  w.out(at); const g = await w.open([900, 5000]), l = w.paths(g); assert.ok(g.render(at)?.body); assert.deepEqual(g.render(other), { redirect: at }); assert.ok(l.includes(at) && !l.includes(other)); assert.doesNotMatch(g.render('/status/acme').body, /otter-vs-acme/); await g.stop();
});
test('a month is compared with the one before only when that one is whole', async () => {
  const w = duo(), rows = [...Array.from({ length: 6 }, (_, k) => inc(`a${k}`, 24 * (62 + k), 24 * (62 + k) - 1, { parts: ['p2'], name: `October ${k}` })), ...Array.from({ length: 4 }, (_, k) => inc(`b${k}`, 24 * (32 + k), 24 * (32 + k) - 1, { parts: ['p2'], name: `November ${k}` })), inc('z', 24 * 95, 24 * 95 - 1)]; w.answers['https://status.acme.test/api/v2/incidents.json'] = list(rows); const at = '/status/acme/2026-11', say = (f) => text(f.render(at)); const f = await w.first(); assert.match(say(f), /2 fewer than in october/); w.out(at); w.age(f, 335); Object.assign(f.book.get('acme'), { full: false, from: NOW - 95 * DAY }); f.book.put('acme', f.book.get('acme')); await f.stop();
  const g = await w.open(); assert.match(say(g), /4 notices in november 2026\./); assert.doesNotMatch(say(g), /than in october|as many as in october|after none in october/); await g.stop();
});
test('a kept notice that new data brings again counts once', async () => {
  const w = duo(), f = await w.first(), at = w.paths(f).find((p) => /^\/status\/acme\/\d{4}-\d\d$/.test(p)); w.out(at); const was = f.render(at).title; w.age(f, 450); const d = f.book.get('acme'); assert.ok(d.kept?.length); d.inc = d.kept.map((i) => ({ ...i })); f.book.put('acme', d); await f.stop(); const g = await w.open(); assert.equal(g.render(at).title, was); await g.stop();
});
test('the longer view counts finished months, and its table shows the same ones with the running month apart', async () => {
  const w = duo({ vols: [5000, 900] }), at = '/status/acme-vs-otter', M = (h, id) => inc(id, h, h - 1, { parts: ['p2'], name: id }), from = NOW - Date.parse('2026-08-20T00:00:00Z'), H0 = Math.round(from / 3.6e6); w.answers['https://status.acme.test/api/v2/incidents.json'] = list([M(30, 'd1'), M(60, 'd2'), M(24 * 40, 'n1'), M(24 * 70, 'o1'), M(24 * 71, 'o2'), M(H0, 'aug'), M(24 * 100, 's1')]); w.answers['https://status.otter.test/api/v2/incidents.json'] = list([M(24 * 41, 'n2'), M(H0 + 2, 'aug2')]);
  const f = await w.first(); w.out(at); let t = text(f.render(at)); assert.match(t, /december 2026, so far/); assert.doesNotMatch(t, /full months/, 'three finished months are too few'); assert.match(t, /finished|month by month/); await f.stop();
  w.t = Date.parse('2027-01-20T06:00:00Z'); const g = await w.open(); t = text(g.render(at)); const [, n, a, b] = /over the last (\w+) (?:full|finished) months acme posted (\w+) notices? and otter (\w+)/.exec(t) || []; assert.deepEqual([n, a, b], ['four', '6', '1'], t.slice(0, 500)); assert.match(t, /january 2027, so far 0 0 december 2026 2 0 november 2026 1 1/); await g.stop();
});

// one change at the company while the server runs, and a restart after it. change gets the parts and the notices as they are
let ticks = 0; const step = async (w, change) => {
  const one = { sources: { acme: REG.sources.acme }, services: [REG.services[0]] }, h = createFamily({ dataDir: w.dir, registry: one, siteData: null, fetch: async () => new Response(null, { status: 304 }), now: () => w.t, log: quiet, state: (p) => (w.set.has(p) ? 'released' : 'stock'), released: { paths: () => w.set, mark: ++ticks } });
  await h.start({ poll: true }); const d = h.book.get('acme'), next = change(structuredClone({ parts: d.parts, inc: d.inc })); h.book.take('acme', { inc: [], ...next }, (w.t += 5 * MIN)); await h.book.save(true); await h.stop();
};
const called = (from, to) => ({ parts }) => ({ parts: parts.map((p) => (p.name === from ? { ...p, name: to } : p)) }), titled = (id, title) => ({ parts, inc }) => ({ parts, inc: [{ ...inc.find((i) => i.id === id), title }] });
// every address of the service that is or was: at most one hop, no circle, and the sitemap has only pages, each once
function walk(f, w, also = []) {
  const listed = w.paths(f).filter((p) => p.startsWith('/status/acme/')), old = Object.keys(f.book.get('acme').moved || {}).map((x) => `/status/${x}`); assert.equal(new Set(listed).size, listed.length, `listed twice: ${listed.filter((p, i) => listed.indexOf(p) !== i)}`);
  for (const p of listed) assert.ok(f.render(p)?.body, `${p} is listed and ${JSON.stringify(f.render(p))}`);
  for (const p of new Set([...old, ...w.set, ...also])) { const out = f.render(p); assert.ok(out, `${p} is gone`); if (out.redirect) assert.ok(f.render(out.redirect)?.body, `${p} leads to ${out.redirect}, which leads on to ${f.render(out.redirect)?.redirect}`); }
  return listed;
}
const later = async (w, days, look) => { let f = await w.open(); w.age(f, days); await f.stop(); f = await w.open(); look(f, walk(f, w)); await f.stop(); w.t = NOW + 1 * DAY; };
test('two parts that swap their names in three steps both keep a page', async () => {
  const w = duo(), f = await w.first(); w.out('/status/acme/website', '/status/acme/api'); await f.stop();
  for (const [a, b] of [['Website', 'Moving'], ['API', 'Website'], ['Moving', 'API']]) { await step(w, called(a, b)); const g = await w.open(); walk(g, w); await g.stop(); }
  await later(w, 450, (g, l) => assert.ok(l.includes('/status/acme/website') && l.includes('/status/acme/api')));
});
test('a new part that takes the name of an old one gets the address, and the old one keeps its own page', async () => {
  const w = duo(), f = await w.first(); w.out('/status/acme/api'); await f.stop(); await step(w, called('API', 'API Legacy')); { const g = await w.open(); assert.deepEqual(g.render('/status/acme/api'), { redirect: '/status/acme/api-legacy' }); walk(g, w); await g.stop(); }
  await step(w, ({ parts }) => ({ parts: [...parts, { id: 'new', name: 'API', group: '', state: 'up' }], inc: [1, 2, 3, 4].map((k) => ({ id: `new${k}`, title: `New trouble ${k}`, at: NOW - k * DAY, end: NOW - k * DAY + 3600e3, impact: 'minor', stage: 'resolved', p: ['new'], up: [[NOW - k * DAY, 'resolved', 'x']] })) }));
  const g = await w.open(); assert.ok(g.render('/status/acme/api')?.body); walk(g, w); const d = g.book.get('acme'); d.inc = d.inc.filter((i) => !i.p?.includes('p2')); g.book.put('acme', d); await g.stop(); const h = await w.open(); assert.ok(h.render('/status/acme/api')?.body, 'the new one'); assert.ok(h.render('/status/acme/api-legacy')?.body, 'the old one, quiet now'); assert.ok(walk(h, w).includes('/status/acme/api-legacy')); await h.stop();
});
test('renamed twice, renamed and back, and two that end at one address: every old address leads to the page in one hop', async () => {
  const w = duo(), f = await w.first(), at = w.paths(f).find((p) => p.startsWith('/status/acme/') && p.includes('trouble-i2')), to = (x) => at.replace('trouble-i2', x), web = '/status/acme/website'; w.out(at, web); await f.stop();
  await step(w, titled('i2', 'Second name')); await step(w, titled('i2', 'Third name')); await step(w, called('Website', 'Shop')); await step(w, called('Shop', 'Website')); const check = (g) => { for (const p of [at, to('second-name')]) assert.deepEqual(g.render(p), { redirect: to('third-name') }); assert.ok(g.render(web).body); assert.deepEqual(g.render('/status/acme/shop'), { redirect: web }); };
  const g = await w.open(); walk(g, w); check(g); await g.stop(); await later(w, 450, check);
  // both the first and the last address went out: one page, one line
  w.out(at, to('third-name'), web); await later(w, 450, (h, l) => assert.equal(l.filter((p) => p.includes('-name')).length, 1));
});
test('an address that never was leads nowhere, whatever is out', async () => {
  const w = duo(), f = await w.first(); w.out(w.paths(f).filter((p) => p.startsWith('/status/acme/'))); w.age(f, 450); await f.stop(); const g = await w.open(); assert.ok(w.paths(g).some((p) => /\/\d{4}-\d\d$/.test(p))); for (const x of ['never-was', '2026-02', '2026-02-03-never-was']) assert.equal(g.render(`/status/acme/${x}`), null, x); await g.stop();
});
test('a title that new data changes is remembered like any other', async () => {
  const w = duo(), f = await w.first(), at = w.paths(f).find((p) => p.startsWith('/status/acme/') && p.includes('trouble-i2')), In = path.join(w.dir, 'incoming'); w.out(at); await f.stop(); const file = path.join(w.dir, 's', 'acme.json'), d = JSON.parse(fs.readFileSync(file, 'utf8')); d.inc.find((i) => i.id === 'i2').title = 'Named anew'; fs.mkdirSync(path.join(In, 's'), { recursive: true }); fs.writeFileSync(path.join(In, 's', 'acme.json'), JSON.stringify(d)); fs.writeFileSync(path.join(In, 'state.json'), JSON.stringify({ v: 1, since: 1, extra: {}, src: { acme: [NOW + MIN, 1, 1, {}, '', 0, '', NOW + MIN] } }));
  await step(w, ({ parts }) => ({ parts })); assert.ok(!fs.existsSync(In)); const g = await w.open(); assert.deepEqual(g.render(at), { redirect: at.replace('trouble-i2', 'named-anew') }); walk(g, w); await g.stop();
});
test('the old names of released pages stand last, where the older code, which keeps only the last 400, does not drop them', async () => {
  const w = duo(), f = await w.first(); w.out('/status/acme/website'); const d = f.book.get('acme'); d.moved = Object.fromEntries(Array.from({ length: 450 }, (_, i) => [`acme/2026-01-01-old-${i}`, 'i:i1'])); f.book.put('acme', d); await f.stop();
  await step(w, called('Website', 'Shop')); await step(w, titled('i2', 'Another name')); const g = await w.open(), l = Object.keys(g.book.get('acme').moved); assert.equal(l.at(-1), 'acme/website'); assert.ok(l.length <= 401); await g.stop();
});
test('planned work begins when the work does, and a notice written down later when its own page says', async () => {
  const D0 = '2026-11-25T15:19:00Z', up = (status, t, made = t) => ({ status, body: LONG, display_at: t, created_at: made }), day = (t) => new Date(t).toISOString().slice(0, 16), one = (x) => { const i = oneNotice(JSON.stringify({ id: 'n', name: 'Work on the database', impact: 'minor', ...x }), 'x.test'); return [day(i.at), day(i.end)]; };
  const work = { status: 'completed', created_at: D0, started_at: D0, scheduled_for: '2026-12-15T14:30:00+02:00', resolved_at: '2026-12-15T14:30:00Z' }; assert.deepEqual(one({ ...work, incident_updates: [up('completed', '2026-12-15T14:30:00Z'), up('in_progress', '2026-12-15T12:31:00Z'), up('scheduled', D0)] }), ['2026-12-15T12:31', '2026-12-15T14:30'], 'announced three weeks before');
  assert.deepEqual(one({ ...work, incident_updates: [up('completed', '2026-12-15T14:30:00Z'), up('scheduled', D0)] }), ['2026-12-15T12:30', '2026-12-15T14:30'], 'nobody said it had begun'); assert.deepEqual(one({ ...work, resolved_at: '2026-12-10T08:00:00Z', incident_updates: [up('completed', '2026-12-10T08:00:00Z'), up('scheduled', D0)] }), ['2026-12-10T08:00', '2026-12-10T08:00'], 'called off before its day');
  // brought over from an older page: made today, about last winter
  const old = { status: 'resolved', created_at: '2026-02-18T10:00:00Z', started_at: '2025-10-20T09:00:00Z', resolved_at: '2025-10-20T11:00:00Z' }; assert.deepEqual(one({ ...old, incident_updates: [up('resolved', '2025-10-20T11:00:00Z', '2026-02-18T10:00:00Z'), up('investigating', '2025-10-20T09:02:00Z', '2026-02-18T10:00:00Z')] }), ['2025-10-20T09:00', '2025-10-20T11:00']);
  assert.deepEqual(one({ ...old, started_at: '2020-01-01T00:00:00Z', resolved_at: '2026-02-18T12:00:00Z', incident_updates: [up('resolved', '2026-02-18T12:00:00Z'), up('investigating', '2026-02-18T10:01:00Z')] }), ['2026-02-18T10:00', '2026-02-18T12:00'], 'a start that nothing on the page speaks for'); assert.deepEqual(one({ ...old, created_at: '2025-09-26T17:00:00Z', incident_updates: [up('resolved', '2025-10-20T09:00:00Z', '2026-02-05T14:06:00Z')] }), ['2025-10-20T09:00', '2025-10-20T11:00'], 'a draft of the month before'); assert.equal(one({ ...old, created_at: '2025-10-20T12:00:00Z', incident_updates: [] })[0], '2025-10-20T09:00');
  // what is live already with the day it was typed in is put right by new data, also when it has its whole story
  const n = (at, x) => ({ id: 'n', title: 'n', at, end: at + 36e5, impact: 'minor', stage: 'resolved', p: ['p'], up: [[NOW - 90 * DAY + 9e6, 'resolved', 'and a word more'], [NOW - 90 * DAY + 36e5, 'resolved', 'x'], [NOW - 90 * DAY, 'investigating', 'x']], ...x }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')); for (const [at, ok, i] of [[dir, NOW - MIN, n(NOW - 5 * DAY)], [path.join(dir, 'incoming'), NOW - DAY, n(NOW - 90 * DAY, { whole: 1 })]]) { fs.mkdirSync(path.join(at, 's'), { recursive: true }); fs.writeFileSync(path.join(at, 's', 'one.json'), JSON.stringify({ v: 1, parts: null, names: null, planned: [], full: false, from: null, months: [], site: '', inc: [i] })); fs.writeFileSync(path.join(at, 'state.json'), JSON.stringify({ v: 1, since: 1, extra: {}, src: { one: [ok, 1, 1, {}, '', 0, '', ok] } })); }
  const b = createBook({ dir, sources: { one: { k: 'statuspage', h: 'one.test' } }, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody'); } }); b.load(); await b.takeIn(); const [i] = b.get('one').inc; assert.deepEqual([i.at, i.end], [NOW - 90 * DAY, NOW - 90 * DAY + 36e5]); await b.stop();
});
test('old notices a company brings over do not say that we know the years between', async () => {
  // 50 on the list, so it is cut off: 47 of the last weeks, and three about 2017 and 2018 that were typed in lately
  const now_ = Array.from({ length: 47 }, (_, k) => inc(`r${k}`, 20 + k * 24, 19 + k * 24, { parts: ['p2'], name: `Trouble of day ${k}` })), old = [['2017-01-12', 5], ['2018-08-03', 6], ['2026-01-20', 7]].map(([d, k]) => ({ ...inc(`o${k}`, k * 24, k * 24 - 1, { name: `Long ago ${k}` }), incident_updates: [{ status: 'resolved', body: LONG, display_at: `${d}T12:00:00Z`, created_at: at(k * 24) }, { status: 'investigating', body: LONG, display_at: `${d}T10:00:00Z`, created_at: at(k * 24) }], resolved_at: `${d}T12:00:00Z` }));
  const answers = { ...good(), 'https://status.acme.test/api/v2/incidents.json': list([...now_, ...old]) }, { f } = await family(answers), typed = Date.parse(at(20 + 46 * 24)), d = () => f.book.get('acme'); assert.equal(d().full, false); assert.ok(d().inc.some((i) => i.at === Date.parse('2026-01-20T10:00:00Z')), 'it is kept, on its own day'); assert.equal(d().from, typed);
  await f.book.check('acme', { list: true }); assert.equal(d().from, typed, 'and stays so'); const page = text(f.render('/status/acme')); { const hit = /.{60}(?:201[78]|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct) : 0 notices).{60}/.exec(page); assert.equal(hit?.[0], undefined); } assert.ok(![...f.list()].some((x) => /2026-0[1-9]$/.test(x.path))); assert.match(text(f.render('/status/acme/api')), /goes back to (?:1[0-9]|[0-9]) november 2026/); await f.book.save(true); await f.stop();
});
test('a cut off list is whole only from the oldest end on it, and one that stayed open for months does not stretch it', async () => {
  const rows = [...Array.from({ length: 49 }, (_, k) => inc(`r${k}`, 20 + k * 24, 19 + k * 24, { parts: ['p2'] })), inc('long', 24 * 200, 20 + 30 * 24, { parts: ['p2'] })], answers = { ...good(), 'https://status.acme.test/api/v2/incidents.json': list(rows) }, { f, dir } = await family(answers), end = Date.parse(at(19 + 48 * 24)); assert.equal(f.book.get('acme').from, end); assert.ok(![...f.list()].some((x) => /2026-(0\d|10)$/.test(x.path)));
  // taken over from two records that both have only such a list: the careful one counts. with a history read it is the older one
  await f.book.save(true); await f.stop(); const file = path.join(dir, 'c', 'status', 's', 'acme.json'), In = path.join(dir, 'c', 'status', 'incoming'), d = JSON.parse(fs.readFileSync(file, 'utf8')); for (const [past, want] of [[undefined, end], ['2026-12-28', end - 90 * DAY]]) { fs.writeFileSync(file, JSON.stringify({ ...d, past, from: end - 90 * DAY })); fs.mkdirSync(path.join(In, 's'), { recursive: true }); fs.writeFileSync(path.join(In, 's', 'acme.json'), JSON.stringify(d)); fs.writeFileSync(path.join(In, 'state.json'), JSON.stringify({ v: 1, since: 1, extra: {}, src: { acme: [NOW - DAY, 1, 1, {}, '', 0, '', NOW] } })); const b = createBook({ dir: path.join(dir, 'c', 'status'), sources: { acme: REG.sources.acme }, now: () => NOW, log: quiet, fetch: async () => { throw new Error('nobody'); } }); b.load(); await b.takeIn(); assert.equal(b.get('acme').from, want); await b.stop(); }
});
test('never an end before its start, and the same however often it is read', () => {
  const up = (status, t, made = t) => ({ status, body: LONG, display_at: t, created_at: made }), x = { id: 'n', name: 'Odd hours', impact: 'minor', status: 'resolved', created_at: '2026-11-03T12:00:00Z', started_at: '2026-11-03T12:00:00Z', resolved_at: '2026-11-03T11:00:00Z', incident_updates: [up('resolved', '2026-11-03T11:00:00Z', '2026-11-03T12:30:00Z'), up('investigating', '2026-11-03T12:00:00Z')] }, i = oneNotice(JSON.stringify(x), 'x.test');
  assert.deepEqual([i.at, i.end], [Date.parse(x.resolved_at), Date.parse(x.resolved_at)]); assert.deepEqual(begun(i), i); assert.deepEqual(KINDS.statuspage.list(list([x]), { h: 'x.test' }).incidents[0], i);
});
test('one word dated a year back by a slip of the pen is not the start', () => {
  const up = (status, t, made = t) => ({ status, body: LONG, display_at: t, created_at: made }), x = (first) => ({ id: 'n', name: 'Slip', impact: 'minor', status: 'resolved', created_at: '2026-11-03T12:00:00Z', started_at: '2026-11-03T12:00:00Z', resolved_at: '2026-11-03T14:00:00Z', incident_updates: [up('resolved', '2026-11-03T14:00:00Z'), up('identified', '2026-11-03T13:00:00Z'), up('investigating', first, '2026-11-03T12:00:00Z')] }), i = oneNotice(JSON.stringify(x('2025-11-03T12:00:00Z')), 'x.test');
  assert.deepEqual([i.at, i.end], [Date.parse('2026-11-03T12:00:00Z'), Date.parse('2026-11-03T14:00:00Z')]); assert.deepEqual(begun(i), i);
  const long = { ...x('2025-12-23T12:21:00Z'), created_at: '2025-12-23T12:21:00Z', started_at: '2025-12-23T12:21:00Z' }; long.incident_updates[2].created_at = '2025-12-23T12:21:00Z'; assert.equal(oneNotice(JSON.stringify(long), 'x.test').at, Date.parse('2025-12-23T12:21:00Z'), 'one that really stayed open for months keeps its start');
});
test('a start is never later than the first word on the page', () => {
  const up = (status, t) => ({ status, body: LONG, display_at: t, created_at: t }), x = { id: 'n', name: 'Slow sign in', impact: 'minor', status: 'resolved', created_at: '2026-10-01T12:13:21Z', started_at: '2026-10-01T13:22:28Z', resolved_at: '2026-10-01T13:22:28Z', incident_updates: [up('resolved', '2026-10-01T13:22:28Z'), up('investigating', '2026-10-01T12:13:22Z')] }, i = oneNotice(JSON.stringify(x), 'x.test');
  assert.deepEqual([i.at, i.end], [Date.parse(x.created_at), Date.parse(x.resolved_at)]); assert.deepEqual(begun(i), i);
  const y = { ...x, started_at: '2026-10-01T15:00:00Z', resolved_at: '2026-10-02T09:00:00Z', incident_updates: [up('resolved', '2026-10-02T09:00:00Z'), up('identified', '2026-10-01T15:00:00Z'), up('investigating', '2026-10-01T12:13:22Z')] }, j = oneNotice(JSON.stringify(y), 'x.test'); assert.equal(j.at, Date.parse(x.created_at)); assert.deepEqual(begun(j), j);
  // only the closing word, on the same day: the day it was typed in is the best there is
  const z = oneNotice(JSON.stringify({ ...x, incident_updates: [up('resolved', '2026-10-01T13:22:28Z')] }), 'x.test'); assert.deepEqual([z.at, z.end], [Date.parse(x.created_at), Date.parse(x.resolved_at)]); assert.deepEqual(begun(z), z);
});
test('the end is the hour the company gives, not a line added later', () => {
  const up = (status, t) => ({ status, body: LONG, display_at: t, created_at: t }), x = { id: 'n', name: 'Later line', impact: 'minor', status: 'resolved', created_at: '2026-08-28T08:33:00Z', resolved_at: '2026-08-28T08:55:00Z', incident_updates: [up('resolved', '2026-10-19T12:50:00Z'), up('monitoring', '2026-10-19T12:49:00Z'), up('resolved', '2026-08-28T08:55:00Z'), up('investigating', '2026-08-28T08:33:00Z')] }, i = oneNotice(JSON.stringify(x), 'x.test'); assert.deepEqual([i.at, i.end], [Date.parse(x.created_at), Date.parse(x.resolved_at)]); assert.deepEqual(begun(i), i);
});
test('an old notice that gets a line today does not make a cut off list reach back to it', () => {
  const up = (status, h) => ({ status, body: LONG, display_at: at(h), created_at: at(h) }), id = (k) => `01ARZ3NDEKTSV4RRFFQ69G5${String(k).padStart(3, '0')}`, row = (k, h) => ({ id: id(k), name: `Trouble ${k}`, status: 'resolved', impact: 'minor', created_at: at(h), resolved_at: at(h - 1), incident_updates: [up('resolved', h - 1), up('investigating', h)] });
  const rows = Array.from({ length: 24 }, (_, k) => row(k, 24 + k * 48)), old = row(24, 24 * 300); old.incident_updates.unshift(up('monitoring', 2)); const read = (l, page) => KINDS.statuspage.list(JSON.stringify({ page: { id: page }, incidents: l }), { h: 'x.test' }), io = read([old, ...rows], id(0)); assert.equal(io.full, false); assert.equal(io.since, Date.parse(at(24 + 23 * 48 - 1)), 'the last word on the oldest of the others');
  // statuspage goes by the closing. a report that was written weeks after it moves nothing
  const fifty = Array.from({ length: 50 }, (_, k) => ({ ...row(k, 24 + k * 48), id: `s${k}` })); fifty[49].incident_updates.unshift({ ...up('postmortem', 3) }); assert.equal(read(fifty, 'x').since, Date.parse(at(24 + 49 * 48 - 1)));
});
test('an outage of july that is written down today keeps its hours, also with a word of today beside them', () => {
  const up = (status, t, made = '2026-12-29T05:00:00Z') => ({ status, body: LONG, display_at: t, created_at: made }), x = { id: 'n', name: 'Last summer', impact: 'major', status: 'resolved', created_at: '2026-12-29T05:00:00Z', resolved_at: '2026-07-14T12:00:00Z', incident_updates: [up('postmortem', '2026-12-29T05:01:00Z'), up('resolved', '2026-07-14T12:00:00Z'), up('identified', '2026-07-14T10:00:00Z'), up('investigating', '2026-07-14T09:00:00Z')] }, i = oneNotice(JSON.stringify(x), 'x.test');
  assert.deepEqual([i.at, i.end], [Date.parse('2026-07-14T09:00:00Z'), Date.parse('2026-07-14T12:00:00Z')]); assert.deepEqual(begun(i), i);
});
test('planned work is not counted among the notices, and the page says how much of it there was', async () => {
  const work = Array.from({ length: 5 }, (_, k) => { const h = 200 + k * 30; return { ...inc(`w${k}`, h, h - 2, { parts: ['p2'], name: `Planned work ${k}` }), status: 'completed', impact: 'none', incident_updates: [['completed', h - 2], ['in_progress', h], ['scheduled', h + 200]].map(([status, t]) => upd(status, t, LONG, ['p2'])) }; }), count_ = async (rows) => { const { f } = await family({ ...good(), 'https://status.acme.test/api/v2/incidents.json': list(rows) }), page = text(f.render('/status/acme')), json = JSON.parse(f.files('/status/acme.json').body), paths = [...f.list()].map((x) => x.path); await f.stop(); return { page, json, paths }; };
  const plain = await count_(INCS), mixed = await count_([...INCS, ...work]); const n = (t) => /had a notice on (\d+) of/.exec(t)?.[1]; assert.equal(n(mixed.page), n(plain.page)); assert.deepEqual(mixed.paths, plain.paths); assert.match(mixed.page, /planned work is not counted here: 5 /); assert.doesNotMatch(plain.page, /planned work is not counted/); assert.doesNotMatch(JSON.stringify(mixed.json.incidents || []), /Planned work/);
});
test('work that turns into trouble is trouble, while it runs and after', async () => {
  const words = (l) => l.map(([status, h]) => upd(status, h, LONG, ['p2'])), one = async (x) => { const { f } = await family({ ...good(), 'https://status.acme.test/api/v2/summary.json': summary({}, x.resolved_at ? [] : [x]), 'https://status.acme.test/api/v2/incidents.json': list([x, ...INCS]) }), page = text(f.render('/status/acme')); await f.stop(); return page; }, base = { ...inc('w', 5, null, { parts: ['p2'], name: 'Database work' }), impact: 'major' };
  for (const [status, l, resolved_at] of [['investigating', [['investigating', 2], ['in_progress', 5], ['scheduled', 200]], null], ['monitoring', [['monitoring', 1], ['in_progress', 5], ['scheduled', 200]], null]]) { const t = await one({ ...base, status, resolved_at, incident_updates: words(l) }); assert.match(t, /one notice is open|database work/i); assert.doesNotMatch(t, /no\. acme is up/); }
  const n = (t) => Number(/had a notice on (\d+) of/.exec(t)[1]), none = await one({ ...inc('q', 9000, 8999) }), fresh = { ...base, created_at: at(700), started_at: at(700) }; for (const l of [[['completed', 690], ['investigating', 695], ['in_progress', 700], ['scheduled', 900]], [['completed', 690], ['identified', 695], ['investigating', 700]]]) assert.equal(n(await one({ ...fresh, status: 'completed', resolved_at: at(690), incident_updates: words(l) })), n(none) + 1, 'it still counts when it is over');
});
test('work that is known only by the name its company gives it, or that runs without having been announced, is not counted either', async () => {
  const n = (t) => Number(/had a notice on (\d+) of/.exec(t)[1]), one = async (x, open = []) => { const { f } = await family({ ...good(), 'https://status.acme.test/api/v2/summary.json': summary({}, open), 'https://status.acme.test/api/v2/incidents.json': list([...x, ...INCS]) }), page = text(f.render('/status/acme')); await f.stop(); return page; }, plain = n(await one([])), closed = (name, l) => ({ ...inc('t', 700, 690, { name }), incident_updates: l.map(([s, h]) => upd(s, h, LONG)) });
  assert.equal(n(await one([closed('[Scheduled] Prisma upgrade', [['resolved', 690]])])), plain); assert.equal(n(await one([closed('[Scheduled] Prisma upgrade', [['resolved', 690], ['investigating', 700]])])), plain + 1); assert.equal(n(await one([closed('Scheduled reports are late', [['resolved', 690]])])), plain + 1, 'the word alone says nothing');
  const running = { ...inc('r', 3, null, { name: 'Network work' }), impact: 'minor', status: 'in_progress', incident_updates: [upd('in_progress', 3, LONG)] }; assert.equal(n(await one([running], [running])), plain); const loud = { ...running, impact: 'major' }, said = await one([loud], [loud]); assert.equal(n(said), plain + 1); assert.doesNotMatch(said, /acme is up\b/i); assert.match(await one([closed('[Scheduled] Prisma upgrade', [['resolved', 690]])]), /planned work is not counted here: 1 of the \d+ entries we keep was that/);
});

test('an open notice the company rates major is trouble, whatever it is called; when it is over, planned work was planned work', () => {
  const i = (x) => ({ id: 'w', title: '[Scheduled] Emergency fix', at: NOW - H, end: null, impact: 'critical', stage: 'in progress', p: null, up: [[NOW - H, 'in progress', 'Work has begun.']], ...x });
  assert.equal(isWork(i({})), false); assert.equal(isWork(i({ impact: 'major' })), false); assert.equal(isWork(i({ impact: 'minor' })), true); assert.equal(isWork(i({ end: NOW, stage: 'finished' })), true); assert.equal(isWork(i({ m: 1 })), true, 'the company\'s own calendar of planned work');
});

test('the health answer says by itself when released pages cannot tell, once the start is over', async () => {
  let t = NOW; const set = new Set(['/status/acme', '/status/calm']), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), f = createFamily({ dataDir: dir, registry: REG, now: () => t, log: quiet, state: (p) => (set.has(p) ? 'released' : 'stock'), released: { paths: () => [...set], mark: 1 }, budget: { tick: 1e6 }, fetch: net(good()) });
  await f.start({ poll: true }); for (const id of ['acme', 'calm', 'big']) await f.book.check(id, { list: true }); assert.deepEqual(f.late(), { pages: 2, late: [], oldest: { id: f.late().oldest.id, times: 0 } }); assert.equal(f.health().ok, true); assert.match(f.health().note, /0 of 2 released pages cannot tell/);
  t += 13 * MIN; assert.deepEqual(f.late().late, ['acme']); assert.equal(f.late().oldest.times, 2.2); assert.equal(f.health().ok, true, 'a restart has some minutes to catch up'); assert.match(f.health().note, /3 feeds, 1 without a fresh answer, 1 of 2 released pages cannot tell/);
  f.book.rest('statuspage', 30 * MIN, 'a test'); assert.match(f.health().note, /statuspage rests for 30 more minutes/); t += 20 * MIN; assert.equal(f.health().ok, false); assert.match(f.health().note, /the oldest answer is 5\.5 times its pace old \(acme\)/); await f.book.check('acme'); assert.equal(f.health().ok, true); await f.stop();
});

test('a released page leads with a notice its company rates major while it is open, on top of all, dated to the minute, and is itself again after', async () => {
  let t = NOW; const big = { ...inc('big', 1, null, { name: 'Nothing works' }), impact: 'major', status: 'investigating' }, small_ = { ...inc('little', 1, null, { name: 'A little slow' }), impact: 'minor', status: 'investigating' }, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statusbook-')), a = good(), ask = net(a);
  const f = createFamily({ dataDir: dir, registry: REG, fetch: ask, now: () => t, log: quiet, state: (p) => (p === '/status/acme' ? 'released' : 'stock') }); await f.start({ poll: false }); const set = async (x) => { a['https://status.acme.test/api/v2/summary.json'] = summary({}, x.filter((i) => !i.resolved_at)); a['https://status.acme.test/api/v2/incidents.json'] = list([...x, ...INCS]); await f.book.check('acme', { list: true }); }, row = () => [...f.list()].find((x) => x.path === '/status/acme');
  for (const id of ['calm', 'big']) await f.book.check(id, { list: true }); await set([small_]); const usual = f.render('/status/acme'); assert.match(usual.title, /Live status/); assert.deepEqual(f.outages(), [{ path: '/status/acme', fresh: true, vol: 5000, open: [] }]);
  await set([small_, big]); const now_ = f.render('/status/acme'); assert.match(now_.title, /^Is Acme down\? Major incident open since \d+ Dec, \d\d:\d\d UTC$/); assert.match(now_.description, /rates it major: "nothing works"/i); assert.ok(now_.title.length <= 65 && now_.description.length <= 160);
  assert.equal(row().exact, true); assert.ok(NOW - row().updatedAt <= 2 * H); assert.equal(f.outages()[0].open.length, 1); const front = text(f.render('/status/all')); assert.match(front, /1 service has real trouble/); assert.doesNotMatch(front, /no company reports real trouble/);
  t += 5 * H; assert.match(f.render('/status/acme').title, /Live status/, 'without a fresh answer it claims nothing'); assert.equal(f.outages()[0].fresh, false); t = NOW;
  await set([small_, { ...big, status: 'resolved', resolved_at: at(0) }]); assert.equal(f.render('/status/acme').title, usual.title); assert.deepEqual(f.outages()[0].open, []); assert.equal(row().exact, true); const day = row().updatedAt; t += 3 * DAY; assert.ok(!row().exact); assert.equal(row().updatedAt, day); await f.stop();
});
test('a big notice that is open for days, or that nobody has touched for one, is no news', () => { const i = (at_, up) => [{ end: null, impact: 'critical', at: NOW - at_ * H, up: [[NOW - up * H]] }]; assert.ok(loudest(i(60, 2), NOW)); assert.equal(loudest(i(80, 1), NOW), null); assert.equal(loudest(i(30, 26), NOW), null); });
test('a notice typed ahead of its time, or one that only ever spoke of work, is no news', () => {
  const i = (x) => [{ end: null, impact: 'critical', at: NOW - H, stage: '', up: [[NOW - H, '']], ...x }], leads = (x) => Boolean(loudest(i(x), NOW));
  assert.equal(leads({ at: NOW + 11 * H }), false); assert.equal(leads({ at: NOW + 3 * MIN }), true, 'a clock that is a little off'); assert.equal(leads({}), true, 'no stage at all');
  for (const w of ['planned', 'in progress', 'checking']) assert.equal(leads({ stage: w, up: [[NOW - H, w], [NOW - 2 * H, 'planned']] }), false, w); assert.equal(leads({ stage: 'in progress', up: [[NOW - H, 'in progress'], [NOW - 2 * H, 'investigating']] }), true, 'one word of trouble'); assert.equal(leads({ stage: 'update', up: [[NOW - H, 'update'], [NOW - H, 'in progress']] }), true);
});
test('the words of such a title fit, whatever the name', () => { const i = { at: NOW, impact: 'critical' }; assert.equal(W.loudTitle('Is GitHub down?', i), 'Is GitHub down? Critical incident open since 29 Dec, 06:00 UTC'); for (const n of ['X', 'League of Legends', 'A Very Long Name Of A Company With Words']) { const x = W.loudTitle(`Is ${n} down?`, i); assert.ok(x === null || (x.length <= 65 && /incident open/i.test(x)), x); } });

test('a part\'s name that shouts is put down, a name in capitals stays', () => { for (const [a, b] of [['MAIL SENDING US SMTP', 'Mail Sending US SMTP'], ['PHONE NUMBERS', 'Phone Numbers'], ['SEPA Transfers', 'SEPA Transfers'], ['EU SMTP RELAY', 'EU SMTP RELAY'], ['API', 'API'], ['ESET PROTECT Hub', 'ESET PROTECT Hub'], ['IETF IMAP', 'IETF IMAP'], ['EAST WEST RURAL BANK', 'EAST WEST RURAL BANK'], ['Email NORTH AMERICA', 'Email North America']]) assert.equal(W.calm(a), b); });
