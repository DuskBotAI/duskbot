// node --test apps/site/status/review.node-test.mjs
// what the first review found: ways the pages could have said "up", or looked fresh, without a right to
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import * as parse from './parse.js';
import { createPoller } from './poller.js';
import { createStatus } from './index.js';
import { SERVICES, byId } from './catalog.js';
import { stateOf, MIN } from './compute.js';
import { answer, sentence, badge, serviceBody, hubBody, hubAnswer, serviceJson, hubJson } from './render.js';
import { botArt } from './art.mjs';
import { TOOLS } from './tools.mjs';

const NOW = Date.UTC(2026, 11, 28, 12), quiet = { warn() {}, error() {}, log() {} }, iso = (t) => new Date(t).toISOString(), art = { bots: botArt(SERVICES) };
const FEED_ONLY = ['grok', 'grok-bot', 'cursor', 'gemini', 'deepseek', 'openrouter'];
const src = (over = {}) => ({ checkedAt: NOW, parts: null, incidents: [], from: NOW - 90 * 864e5, ...over });
const view = (id, source, now = NOW) => { const v = stateOf(byId.get(id), source, now); v.reads = Boolean(source.parts); return v; };
const note = (over = {}) => ({ id: 'n', title: 'Trouble', url: 'https://status.x.ai', at: NOW - 30 * MIN, end: null, impact: 'major', stage: 'investigating', parts: null, kind: 'incident', updates: [], ...over });
const claudeParts = (bad = {}) => byId.get('claude').parts.map((p) => ({ id: p.id, name: p.feed[0], state: bad[p.id] || 'up' }));
const strip = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const res = (body, type = 'application/json') => new Response(body, { status: 200, headers: { 'content-type': type } });

test('1. a feed that only lists notices never says up: page, title words, json, badge and hub', () => {
  const all = Object.fromEntries(SERVICES.map((s) => [s.id, view(s.id, FEED_ONLY.includes(s.id) ? src() : src({ parts: s.parts.flatMap((p) => p.feed.map((name) => ({ id: p.ids?.[0] || name, name, state: 'up' }))) }))]));
  for (const id of FEED_ONLY) {
    const s = byId.get(id), v = all[id];
    assert.match(answer(s, v).join(' '), /^no open notice/, id); assert.doesNotMatch(sentence(s, v, false), /\bup\b|working/);
    const j = serviceJson(s, v, src(), { now: NOW, since: NOW }); assert.equal(j.state, 'no_open_notice'); assert.ok(j.parts.every((p) => p.state === 'no_open_notice'), id);
    assert.match(badge(s, v), /no open notice/); assert.doesNotMatch(badge(s, v), />up</);
    const page = serviceBody(art, s, v, src(), { now: NOW, since: NOW, all }), rows = /<ul class="st-parts">[\s\S]*?<\/ul>/.exec(page)[0];
    assert.doesNotMatch(strip(rows), /now: up/, id); assert.doesNotMatch(strip(page), /\bis up\b/, id);
  }
  const hub = strip(hubBody(art, all, { now: NOW, since: NOW, sourceFor: () => src(), checkedAt: NOW }));
  assert.doesNotMatch(hubAnswer(all).join(' '), /all 15|15 we watch are up/); assert.match(hub, /9 are up, 6 have no open notice/);
  assert.equal(hubJson(all, { checkedAt: NOW }).services.find((x) => x.id === 'grok').state, 'no_open_notice');
  assert.equal(answer(byId.get('claude'), all.claude).join(' '), 'no. claude is up.');
});

test('2. an outage whose fix is being watched is not up, and is never "no open notice"', () => {
  const monitoring = (over) => note({ stage: parse.STAGES.monitoring, impact: 'critical', ...over });
  for (const [id, source] of [['grok', src({ incidents: [monitoring({ parts: ['grok-com', 'ios-app', 'android-app'] })] })], ['claude', src({ parts: claudeParts(), incidents: [monitoring({ parts: ['claude.ai'] })] })]]) {
    const v = view(id, source), s = byId.get(id);
    assert.equal(v.state, 'watching', id); assert.match(answer(s, v).join(' '), /fix is in/); assert.doesNotMatch(`${answer(s, v).join(' ')} ${sentence(s, v, false)}`, /no open notice|is up\b/);
    assert.equal(serviceJson(s, v, source, { now: NOW, since: NOW }).open.length, 1); assert.match(badge(s, v), /watched/);
  }
  // the company's own word for the part still wins when it is worse
  assert.equal(view('claude', src({ parts: claudeParts({ app: 'down' }), incidents: [monitoring({ parts: ['claude.ai'] })] })).state, 'down');
});

test('3. a major or critical notice naming the main part counts while the part still reads operational', () => {
  for (const impact of ['major', 'critical']) {
    const v = view('claude', src({ parts: claudeParts(), incidents: [note({ impact, parts: ['claude.ai'] })] }));
    assert.equal(v.state, 'degraded', impact); assert.equal(v.parts.find((p) => p.id === 'app').state, 'degraded');
  }
  const side = view('claude', src({ parts: claudeParts(), incidents: [note({ parts: ['Claude Code'] })] }));
  assert.equal(side.state, 'up'); assert.deepEqual(side.others, ['code']);
  // a minor one leaves the answer alone but is told in the next line
  const minor = view('claude', src({ parts: claudeParts(), incidents: [note({ impact: 'minor', parts: ['claude.ai'] })] }));
  minor.reads = true; assert.equal(minor.state, 'up'); assert.match(sentence(byId.get('claude'), minor, false), /open notice/);
});

test('4. a feed that changes shape is an error, not good news', async () => {
  const rss = (inner) => `<?xml version="1.0"?><rss version="2.0"><channel>${inner}</channel></rss>`;
  assert.throws(() => parse.xaiRss(rss('<item><name>Grok is out</name><when>now</when></item>'), 'status.x.ai'), parse.FeedError);
  assert.throws(() => parse.deepseekFeeds(rss('<item><headline>x</headline></item>'), null, 'status.deepseek.com'), parse.FeedError);
  assert.throws(() => parse.openrouterRss(rss('<item><headline>x</headline></item>'), 'status.openrouter.ai'), parse.FeedError);
  assert.throws(() => parse.incidentIoAtom('<feed xmlns="x"><entry><id>zz</id></entry></feed>', 'status.openai.com'), parse.FeedError);
  assert.throws(() => parse.statuspageIncidents(JSON.stringify({ incidents: [{ ident: 1, title: 'x' }] }), 'status.claude.com'), parse.FeedError);
  assert.throws(() => parse.googleIncidents(JSON.stringify([{ id: 'a', begin: iso(NOW), products: [{ title: 'Gemini' }] }]), 'www.google.com', 'https://www.google.com/x/', ['Gemini']), parse.FeedError);
  // an item with no status at all is not read as over or open
  assert.throws(() => parse.xaiRss(rss('<item><title>[Grok: grok.com] Out</title><link>https://status.x.ai/grok-com/a</link><guid>a</guid><description>gone</description><pubDate>Fri, 25 Dec 2026 23:24:04 GMT</pubDate></item>'), 'status.x.ai'), parse.FeedError);
  // a list that had notices yesterday and is empty today is not believed either
  const good = rss(`<item><title>[Grok: grok.com] Out</title><link>https://status.x.ai/grok-com/a</link><guid>a</guid><description><![CDATA[<h3>Status: INVESTIGATING</h3><p>Severity: outage</p>]]></description><pubDate>${new Date(NOW - 36e5).toUTCString()}</pubDate></item>`);
  let body = good; const p = createPoller({ now: () => NOW, log: quiet, fetch: async () => res(body, 'application/xml') });
  // one of grok's three doors is out, so partly
  assert.equal(await p.check('xai'), true); assert.equal(p.view(byId.get('grok')).state, 'degraded');
  body = rss(''); assert.equal(await p.check('xai'), false); assert.equal(p.view(byId.get('grok')).state, 'degraded');
});

test('4c. openrouter pads single-digit days with a second space, and an open notice from the 1st to the 9th still reads as open', () => {
  const feed = '<?xml version="1.0"?><rss version="2.0"><channel><item><title>Sign-in failures on openrouter.ai</title><link>https://status.openrouter.ai/ab</link><pubDate>Fri, 09 Oct 2026 01:33:13 +0000</pubDate><category>incident</category><description>&lt;p&gt;&lt;small&gt;Oct  9, 01:33 UTC&lt;/small&gt;&lt;br&gt;&lt;strong&gt;Investigating&lt;/strong&gt; - Looking. &lt;/p&gt;</description></item></channel></rss>', i = parse.openrouterRss(feed, 'status.openrouter.ai').incidents[0];
  assert.equal(i.end, null); assert.equal(i.at, Date.UTC(2026, 9, 9, 1, 33));
});

test('4b. a product or part name nobody has mapped is warned about, and still counts', async () => {
  const said = [], log = { ...quiet, warn: (m) => said.push(m) };
  const item = (slug, label) => `<?xml version="1.0"?><rss version="2.0"><channel><item><title>[${label}] Out</title><link>https://status.x.ai/${slug}/a</link><guid>a</guid><description><![CDATA[<h3>Status: INVESTIGATING</h3><p>Severity: outage</p>]]></description><pubDate>${new Date(NOW - 36e5).toUTCString()}</pubDate></item></channel></rss>`;
  const p = createPoller({ now: () => NOW, log, fetch: async () => res(item('grok-web-next', 'Grok: Web'), 'application/xml') });
  await p.check('xai'); assert.ok(said.some((m) => /grok-web-next/.test(m)), said.join()); assert.notEqual(p.view(byId.get('grok')).state, 'quiet'); assert.equal(p.view(byId.get('cursor')).state, 'quiet');
  const g = createPoller({ now: () => NOW, log, fetch: async () => res(JSON.stringify([{ id: 'a', begin: iso(NOW - 36e5), external_desc: 'Errors', status_impact: 'SERVICE_OUTAGE', affected_products: [{ title: 'Gemini App' }], updates: [] }])) });
  await g.check('workspace'); await g.check('gcloud'); assert.ok(said.some((m) => /Gemini App/.test(m))); assert.notEqual(g.view(byId.get('gemini')).state, 'quiet');
  const c = createPoller({ now: () => NOW, log, fetch: async (u) => res(u.endsWith('summary.json') ? JSON.stringify({ page: {}, status: {}, incidents: [], components: [{ id: 'x', name: 'Claude app', status: 'operational' }] }) : '{"incidents":[]}') });
  await c.check('claude'); assert.ok(said.some((m) => /claude\.ai/.test(m))); assert.equal(c.view(byId.get('claude')).state, 'unknown');
});

test('6. a malformed feed cannot hold the site up', async () => {
  const quick = (what, f) => { const t = performance.now(); try { f(); } catch {} const ms = performance.now() - t; assert.ok(ms < 150, `${what} took ${ms.toFixed(0)} ms`); };
  const open = `<?xml version="1.0"?><rss version="2.0"><channel>${'<item>'.repeat(170_000)}</channel></rss>`;
  quick('unclosed items', () => parse.xaiRss(open, 'status.x.ai'));
  quick('a wall of <', () => parse.words('<'.repeat(1_000_000), 400));
  quick('unclosed tags in an item', () => parse.deepseekFeeds(`<?xml version="1.0"?><rss><channel><item>${'<guid>'.repeat(160_000)}</item></channel></rss>`, null, 'status.deepseek.com'));
  quick('half entities', () => parse.words('&#'.repeat(400_000)));
  // reading happens away from the thread that answers visitors, with a time limit
  let worst = 0, last = performance.now(); const beat = setInterval(() => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; }, 5);
  const p = createPoller({ now: () => NOW, log: quiet, limit: 400, read: new URL('./fixtures/slow-reader.mjs', import.meta.url), fetch: async () => res('{}') }), at = performance.now();
  assert.equal(await p.check('claude'), false); clearInterval(beat);
  assert.ok(performance.now() - at < 3000); assert.ok(worst < 250, `the main thread stood still for ${worst.toFixed(0)} ms`); assert.match(p.sources.claude.error, /too long/);
  await p.stop();
  const big = createPoller({ now: () => NOW, log: quiet, fetch: async () => res('x'.repeat(1_200_000)) });
  assert.equal(await big.check('claude'), false); assert.match(big.sources.claude.error, /too big/);
});

test('7. usage reset: openai counts from the request that uses the allowance, claude from the first message', () => {
  const tool = TOOLS.find((t) => t.path === '/tools/usage-reset'), html = strip(tool.body({ bot: () => '', inline: (x) => x, esc: (x) => x })), js = fs.readFileSync(new URL('../public/landing/tools/usage-reset.js', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /claude, codex and chatgpt count a five-hour period from your first message/);
  assert.match(html, /first request that uses the (?:five-hour )?allowance/); assert.match(html, /first (?:one|request) in work or codex/);
  assert.match(js, /first request that used the allowance/); assert.match(html, /ultra, not verified/);
});

test('8. the 429 and 500 advice matches anthropic\'s own error pages', () => {
  const words = JSON.stringify([byId.get('claude'), byId.get('claude-code')]);
  assert.doesNotMatch(words, /a 429 is your limit/); assert.match(words, /you've hit your session limit/i); assert.match(words, /temporary capacity/); assert.match(words, /\b500\b/);
  assert.doesNotMatch(words, /connector problems hit claude\.ai alone/);
});

// a page just big enough for status.js to run in
function tab({ json, page, clock }) {
  const el = (slot, text = '') => ({ slot, textContent: text, dataset: { slot }, attributes: [], childNodes: [], querySelectorAll: () => [], setAttribute() {}, replaceChildren(...k) { this.childNodes = k; this.textContent = k.map((x) => (typeof x === 'string' ? x : x.textContent ?? '')).join(''); } });
  const rootOf = (state, rev, at) => { const slots = { answer: el('answer', state === 'up' ? 'no. claude is up.' : 'yes. claude is down.'), now: el('now', state), check: el('check', `checked at ${at}`), parts: el('parts', state) }; for (const s of Object.values(slots)) s.childNodes = [s.textContent]; return { dataset: { status: 'claude', state, rev, at: `${at}` }, classList: { add() {}, remove() {}, toggle() {} }, slots, querySelector: (q) => slots[/data-slot="(\w+)"/.exec(q)?.[1]] || null, querySelectorAll: (q) => (q === '[data-slot]' ? Object.values(slots) : []) }; };
  const root = rootOf('up', 'r1', 1000), timers = [], asked = [];
  const box = vm.createContext({ console, URL, AbortSignal: { timeout: () => undefined }, setInterval: (f) => timers.push(f), setTimeout, addEventListener() {}, location: { pathname: '/is-claude-down' }, window: {}, Date: class extends Date { constructor(...a) { super(...(a.length ? a : [clock.t])); } static now() { return clock.t; } },
    document: { hidden: false, title: '', querySelector: () => root, addEventListener() {}, importNode: (x) => x, createElement: () => ({ dataset: {}, set dateTime(v) { this.dt = v; this.textContent = v; }, get dateTime() { return this.dt; } }) },
    DOMParser: class { parseFromString(t) { return { querySelector: () => (t === 'junk' ? null : rootOf(...t.split('|'))) }; } }, fetch: async (u, o) => { asked.push([String(u), o?.cache]); return String(u).endsWith('.json') ? json() : page(); } });
  vm.runInContext(fs.readFileSync(new URL('../public/landing/status.js', import.meta.url), 'utf8'), box);
  return { root, asked, ask: async () => { timers[0](); await new Promise((r) => setTimeout(r, 10)); } };
}
const down = () => ({ ok: true, json: async () => ({ rev: 'r2', state: 'down', answer: 'yes. claude is down.', checked_at: iso(NOW), stale: false }) });

test('5. an open tab shows no fresh time over an old answer', async () => {
  for (const page of [() => ({ ok: false, status: 502 }), () => ({ ok: true, text: async () => 'junk' }), () => { throw new Error('gone'); }]) {
    const clock = { t: NOW }, t = tab({ json: down, page, clock }); await t.ask();
    assert.doesNotMatch(t.root.slots.check.textContent, /2026/); assert.doesNotMatch(t.root.slots.answer.textContent, /claude is up/);
  }
  const t = tab({ json: down, page: () => ({ ok: true, text: async () => 'down|r2|2000' }), clock: { t: NOW } }); await t.ask();
  assert.match(t.root.slots.answer.textContent, /is down/); assert.equal(t.root.dataset.rev, 'r2');
  // an older copy from a cache on the way never replaces what is shown
  const old = tab({ json: down, page: () => ({ ok: true, text: async () => 'up|r0|10' }), clock: { t: NOW } }); await old.ask();
  assert.notEqual(old.root.dataset.rev, 'r0');
});

test('9. a tab that has been offline for a while stops saying up', async () => {
  const clock = { t: NOW }, t = tab({ json: () => { throw new Error('offline'); }, page: () => { throw new Error('offline'); }, clock });
  await t.ask(); assert.match(t.root.slots.answer.textContent, /is up/);
  // the browser's own cached copy is not an answer
  assert.ok(t.asked.length && t.asked.every(([, cache]) => cache === 'no-cache'));
  clock.t += 4 * MIN; await t.ask();
  assert.match(t.root.slots.answer.textContent, /can't tell/); assert.doesNotMatch(t.root.slots.now.textContent, /\bup\b/); assert.notEqual(t.root.dataset.rev, 'r1');
});

test('10. the page with all of them shows its oldest check, not its newest', async () => {
  let t = NOW; const live = createStatus({ root: '/nowhere', log: quiet, now: () => t, fetch: async (u) => { if (String(u).includes('perplexity') && t > NOW) throw new Error('x'); return res(String(u).endsWith('summary.json') ? JSON.stringify({ page: {}, status: {}, incidents: [], components: SERVICES.flatMap((s) => s.parts).flatMap((p) => (p.feed || []).map((name) => ({ id: name, name, status: 'operational' }))) }) : '{"incidents":[]}'); } });
  for (const id of ['claude', 'perplexity']) await live.poller.check(id);
  t += 3 * MIN; await live.poller.check('claude');
  const got = {}; live.handle({ method: 'GET', headers: {}, url: '/status.json' }, { setHeader() {}, writeHead() {}, end(b) { got.body = JSON.parse(b); } }, '/status.json', { ip: 'a' });
  assert.equal(Date.parse(got.body.checked_at), NOW); await live.stop();
});

test('11. two processes never write the same half-made file', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-status-')), names = [], write = fs.promises.writeFile;
  fs.promises.writeFile = async (f, ...a) => { names.push(path.basename(f)); return write(f, ...a); };
  try { const p = createPoller({ dir, now: () => NOW, log: quiet, fetch: async () => res('{}') }); await p.save(true); await p.stop(); } finally { fs.promises.writeFile = write; }
  assert.ok(names.length && names.every((n) => n.includes(String(process.pid))), names.join()); assert.deepEqual(fs.readdirSync(dir), ['ai-status.json']); fs.rmSync(dir, { recursive: true });
});

test('12. small ones: cursor\'s setting, the shared grok pool, the chart\'s focus ring, hosts compared whole, clocks', () => {
  assert.match(JSON.stringify(byId.get('cursor')), /http compatibility mode/i); assert.doesNotMatch(JSON.stringify(byId.get('cursor')), /disable http\/2/);
  assert.match(JSON.stringify(byId.get('grok-bot')), /one weekly pool/);
  const css = fs.readFileSync(new URL('../public/landing/status.css', import.meta.url), 'utf8'); assert.doesNotMatch(css, /\.st-ground:focus-visible \{ outline: none; \}/); assert.match(css, /\.st-ground:focus-visible \{ outline: \d/);
  const i = parse.statuspageIncidents(JSON.stringify({ incidents: [{ id: 'a', name: 'n', status: 'resolved', created_at: iso(NOW), resolved_at: iso(NOW), impact: 'minor', shortlink: 'https://status.claude/x', incident_updates: [] }] }), 'status.claude.com').incidents[0];
  assert.equal(new URL(i.url).hostname, 'status.claude.com');
  const x = parse.xaiRss('<?xml version="1.0"?><rss><channel><item><title>[Grok: grok.com] n</title><link>https://status.x/grok-com/a</link><guid>a</guid><description>Status: RESOLVED</description><pubDate>Fri, 25 Dec 2026 23:24:04 GMT</pubDate></item></channel></rss>', 'status.x.ai').incidents[0];
  assert.equal(new URL(x.url).hostname, 'status.x.ai');
  assert.equal(view('claude', src({ parts: claudeParts(), checkedAt: NOW + 3 * 36e5 })).state, 'unknown');
  const box = vm.createContext({ setTimeout, setInterval }); vm.runInContext(fs.readFileSync(new URL('../public/landing/tools/usage-reset.js', import.meta.url), 'utf8'), box);
  const now = new Date(2026, 11, 28, 14, 0); assert.equal(box.duskReset.lastTime('14:05', now).getDate(), 28); assert.equal(box.duskReset.lastTime('23:00', now).getDate(), 27);
});
