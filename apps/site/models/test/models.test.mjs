import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createFamily, take, writeJson } from '../index.js';
import { compute } from '../compute.js';
import { build, blend, changes } from '../build.js';
import { slugOf, soldAs, norm, slugify } from '../identity.js';
import { usd, short, apart, date } from '../format.js';
import { clip } from '../render.js';

// a small list in the shape of models.dev, with every trap the real one has
const NOW = Date.parse('2026-12-29T06:00:00Z'), day = '2026-12-29';
const m = (id, name, cost, x = {}) => ({ id, name, description: 'a model', family: 'x', attachment: true, reasoning: true, tool_call: true, structured_output: true, release_date: '2026-09-22', last_updated: '2026-09-22', modalities: { input: ['text', 'image'], output: ['text'] }, open_weights: false, limit: { context: 1000000, output: 128000 }, ...(cost && { cost: { input: cost[0], output: cost[1], cache_read: cost[2] ?? cost[0] / 10 } }), ...x });
const by = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const C = (id) => ({ canonical_model_id: id });
function api({ sonnet = [2, 10] } = {}) {
  const filler = Array.from({ length: 230 }, (_, i) => ({ ...m(`qwen9-${i + 1}b`, `Qwen9 ${i + 1}B`, [0.1 + i / 100, 0.4 + i / 50]), ...C(`alibaba/qwen9-${i + 1}b`), open_weights: true, release_date: `2026-${String((i % 12) + 1).padStart(2, '0')}-10` }));
  const shared = (p) => [m(`${p}claude-opus-5-5`, 'Claude Opus 5.5', [4, 20], C('anthropic/claude-opus-5-5')), m(`${p}claude-sonnet-5-5`, 'Claude Sonnet 5.5', [2, 10], C('anthropic/claude-sonnet-5-5')), m(`${p}gpt-6-astra`, 'GPT-6 Astra', [10, 50], C('openai/gpt-6-astra'))];
  const flash = (id, cost, x = {}) => m(id, 'DeepSeek V4.1 Flash 1214', cost, { ...C('deepseek/deepseek-v4.1-flash-1214'), open_weights: true, release_date: '2026-12-14', ...x });
  return {
    anthropic: { id: 'anthropic', name: 'Anthropic', npm: '@ai-sdk/anthropic', doc: 'https://docs.anthropic.com/x', models: by([m('claude-opus-5-5', 'Claude Opus 5.5', [4, 20, 0.2], C('anthropic/claude-opus-5-5')), m('claude-sonnet-5-5', 'Claude Sonnet 5.5', sonnet, C('anthropic/claude-sonnet-5-5')), m('claude-opus-4-5-20251101', 'Claude Opus 4.5', [5, 25], { release_date: '2025-11-24' }), m('claude-opus-4-1-20250805', 'Claude Opus 4.1', [15, 75], { release_date: '2025-08-05' })]) },
    openai: { id: 'openai', name: 'OpenAI', npm: '@ai-sdk/openai', models: by([m('gpt-6-astra', 'GPT-6 Astra', [10, 50], C('openai/gpt-6-astra')), m('text-embedding-3-small', 'text-embedding-3-small', [0.02, 0], { type: 'embedding', limit: { context: 8191, output: 1536 } })]) },
    deepseek: { id: 'deepseek', name: 'DeepSeek', npm: '@ai-sdk/openai-compatible', api: 'https://api.deepseek.com', models: by([flash('deepseek-v4-flash', [0.15, 0.6], { status: 'deprecated' }), flash('deepseek-flash', [0.15, 0.6])]) },
    alibaba: { id: 'alibaba', name: 'Alibaba', models: by(filler) },
    cohere: { id: 'cohere', name: 'Cohere', models: by([m('command-r-08-2024', 'Command R', [0.15, 0.6], C('cohere/command-r-08-2024')), m('command-r-plus-08-2024', 'Command R+', [2.5, 10], C('cohere/command-r-plus-08-2024'))]) },
    openrouter: { id: 'openrouter', name: 'OpenRouter', npm: '@ai-sdk/openai-compatible', api: 'https://openrouter.ai/api/v1', models: by([...shared('x/'), flash('deepseek/deepseek-v4.1-flash-1214', [0.12, 0.5]), flash('deepseek/deepseek-v4.1-flash-1214:free', [0, 0]), ...filler.slice(0, 20)]) },
    'fireworks-ai': { id: 'fireworks-ai', name: 'Fireworks AI', npm: '@ai-sdk/openai-compatible', models: by([flash('a/deepseek-v4p1-flash-1214-flex-spot', [0.03, 0.3]), flash('a/deepseek-v4p1-flash-1214', [0.16, 0.6]), flash('a/deepseek-v4p1-flash-1214-us', [0.19, 0.75]), m('a/claude-opus-5-5', 'Claude Opus 5.5', [0.004, 0.02], C('anthropic/claude-opus-5-5'))]) },
    'amazon-bedrock': { id: 'amazon-bedrock', name: 'Amazon Bedrock', models: by([...shared('global.anthropic.'), m('anthropic.claude-opus-5-5', 'Claude Opus 5.5', [4.4, 22], C('anthropic/claude-opus-5-5')), m('eu.anthropic.claude-opus-5-5', 'Claude Opus 5.5 (EU)', [4.4, 22], C('anthropic/claude-opus-5-5'))]) },
    azure: { id: 'azure', name: 'Azure', models: by(shared('')) }, cheapo: { id: 'cheapo', name: 'Cheapo <script>', models: by([m('claude-opus-5.5', 'Claude Opus 5.5', [1, 5]), ...shared('y/').slice(1), ...filler.slice(0, 12)]) },
    'some-coding-plan': { id: 'some-coding-plan', name: 'A Plan', models: by([m('claude-opus-5-5', 'Claude Opus 5.5', [0, 0], C('anthropic/claude-opus-5-5'))]) },
  };
}
const retired = { 'claude-opus-4-1-20250805': { day: '2026-08-05', to: 'claude-opus-5-5', src: 'anthropic' }, 'claude-opus-4-5-20251101': { day: '2027-01-22', to: 'claude-opus-5-5', src: 'anthropic' } };
const store = build(api(), { retired, today: day }), get = (s) => store.models.find((x) => x.slug === s);
const plain = (slug, p) => get(slug).offers.find((o) => o.p === p && !o.mode);

function family(list = api(), more = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'models-')), out = take(list, { was: null, retired, today: day });
  writeJson(path.join(dir, 'models.json'), out.store);
  return { dir, f: createFamily({ dataDir: dir, asset: (x) => `/catalog/models/${x}`, now: () => NOW, log: { log() {}, warn() {}, error() {} }, ...more }) };
}

test('one page for one model: dates, latest names and sellers\' spellings end on the same page', () => {
  assert.ok(get('claude-opus-5-5')); assert.ok(get('deepseek-v4-1-flash') || get('deepseek-v4-1-flash-1214'));
  assert.equal(store.models.filter((x) => /opus-5-5/.test(x.slug)).length, 1);
  assert.equal(store.alias['claude-opus-4-5-20251101'], 'claude-opus-4-5');
  assert.equal(new Set(store.models.map((x) => x.slug)).size, store.models.length);
  for (const [a, s] of Object.entries(store.alias)) { assert.ok(get(s), `${a} leads nowhere`); assert.ok(!get(a), `${a} is a page and an alias`); }
});
test('command r+ is not command r', () => { assert.equal(slugOf('Command R+'), 'command-r-plus'); assert.equal(plain('command-r', 'cohere').in, 0.15); assert.equal(plain('command-r-plus', 'cohere').in, 2.5); });
test('the plain price is the plain listing, never spare capacity, a region or a free version', () => {
  const slug = store.models.find((x) => x.maker === 'deepseek').slug;
  assert.equal(plain(slug, 'fireworks-ai').in, 0.16); assert.equal(plain(slug, 'openrouter').in, 0.12); assert.equal(plain('claude-opus-5-5', 'amazon-bedrock').in, 4); assert.equal(plain('claude-opus-5-5', 'amazon-bedrock').only, 'runs in any region');
  assert.equal(get(slug).price.p, 'deepseek'); assert.equal(plain(slug, 'deepseek').id, 'deepseek-flash', 'the name in use, not the old one');
  assert.equal(soldAs('x-flex-spot', 'a/x'), 'spare capacity, slow, can stop'); assert.equal(soldAs('glm-5.3-flash', 'zhipuai/glm-5.3-flash'), null); assert.equal(soldAs('eu.anthropic.claude-opus-5-5', 'anthropic/claude-opus-5-5'), 'in one region (eu)');
});
test('a price per token instead of per million is left out, and so are monthly plans', () => { assert.equal(plain('claude-opus-5-5', 'fireworks-ai'), undefined); assert.ok(!get('claude-opus-5-5').offers.some((o) => o.p === 'some-coding-plan')); assert.equal(store.counts.odd, 1); });
test('a model without a price or a size is not made', () => {
  const a = api(); a.openai.models.x = m('gpt-x', 'GPT X', null); a.openai.models.y = m('gpt-y', 'GPT Y', [1, 2], { limit: { context: 0, output: 0 } });
  const s = build(a, { retired, today: day }); assert.ok(!s.models.some((x) => /gpt-[xy]/.test(x.slug)));
});

test('money and sizes read right', () => {
  assert.deepEqual([0.1, 4, 2.5, 0.0028, 0.105, 0.133875, 0, null, 12.5, 180].map(usd), ['$0.10', '$4', '$2.50', '$0.0028', '$0.105', '$0.1339', '$0', '-', '$12.50', '$180']);
  assert.deepEqual([1e6, 1048576, 262144, 8191].map(short), ['1m', '1.05m', '262k', '8k']);
  assert.equal(apart(10, 4), 'costs 2.5 times as much as'); assert.equal(apart(3, 4), 'costs 25% less than'); assert.equal(apart(4, 4), 'costs the same as'); assert.equal(date('2026-12-09'), '9 december 2026');
  assert.equal(blend({ in: 4, out: 20 }), 8); assert.equal(slugify('GPT-5.6 Sol'), 'gpt-5-6-sol'); assert.equal(norm('openai/gpt-6-luna:free'), 'gpt-6-luna');
  assert.ok(clip(`One short sentence at $0.15. ${'long words '.repeat(20)}`).length <= 160); assert.match(clip(`Costs $0.15 and $2.50 now. ${'more '.repeat(40)}`), /^Costs \$0\.15 and \$2\.50 now\.$/);
});

test('what changed between two readings is written down once, for sellers people know', () => {
  const next = build(api({ sonnet: [3, 12] }), { retired, today: '2026-12-30' }), what = changes(store, next, '2026-12-30');
  assert.deepEqual(what, [{ day: '2026-12-30', slug: 'claude-sonnet-5-5', what: 'price', p: 'anthropic', from: [2, 10], to: [3, 12] }]);
  assert.deepEqual(changes(store, build(api(), { retired, today: day }), day), []);
});
test('a broken list never replaces a good one', () => {
  const was = take(api(), { was: null, retired, today: day }).store, short1 = api(); short1.alibaba.models = {};
  assert.match(take(short1, { was, retired, today: day }).refused, /only/); assert.match(take({}, { was, retired, today: day }).refused, /only 0/);
});
test('an address never moves when a model changes its name', () => {
  const was = take(api(), { was: null, retired, today: day }).store, later = api(); for (const p of Object.values(later)) for (const x of Object.values(p.models)) if (/sonnet-5-5/.test(x.canonical_model_id || '')) x.name = 'Claude Sonnet Five';
  const now = take(later, { was, retired, today: day }).store; const x = now.models.find((y) => y.slug === 'claude-sonnet-5-5'); assert.equal(x.name, 'Claude Sonnet Five'); assert.ok(!now.models.some((y) => y.slug === 'claude-sonnet-five'));
});

test('every address of the list answers with a page of its own', async () => {
  const { f } = family(); await f.start({ poll: false }); const seen = new Map(), titles = new Map(); let n = 0;
  for (const x of f.list()) {
    n++; assert.ok(!seen.has(x.path), `${x.path} twice`); seen.set(x.path, x); assert.ok(f.owns(x.path)); assert.equal(typeof x.score, 'number'); assert.ok(Number.isFinite(x.score) && x.score > 0, `${x.path} would never be released`); assert.equal(x.family, 'models'); assert.match(String(x.updatedAt), /^\d{4}-\d{2}-\d{2}$/);
    const r = f.render(x.path, {}); assert.ok(r && !r.redirect, x.path);
    assert.ok(r.title.length >= 10 && r.title.length <= 70, `${x.path}: ${r.title}`); assert.ok(r.description.length >= 60 && r.description.length <= 160, `${x.path}: ${r.description}`); assert.ok(!titles.has(r.title), `${x.path} and ${titles.get(r.title)}: ${r.title}`); titles.set(r.title, x.path);
    const bad = /undefined|NaN|\[object|null(?![a-z"])|Infinity|\u2014|\u2013| style="|<script/.exec(r.body); assert.ok(!bad, `${x.path}: ${bad?.[0]} near ${r.body.slice(Math.max(0, bad?.index - 80), bad?.index + 60)}`);
    assert.equal((r.body.match(/<h1/g) || []).length, 1); assert.ok(r.body.includes('models.dev'), 'the source is named');
  }
  assert.ok(n > 250); f.stop();
});
test('links inside the pages lead to pages', async () => {
  const { f } = family(); await f.start({ poll: false }); const asked = new Map();
  for (const x of f.list()) for (const [, href] of f.render(x.path, {}).body.matchAll(/href="(\/models[^"#?]*)"/g)) { if (asked.has(href) || href === '/models/compare') continue; const file = f.files(href), r = file || f.render(href, {}); asked.set(href, x.path); assert.ok(r && (file || !r.redirect), `${x.path} links to ${href}`); }
  assert.ok(asked.size > 200); f.stop();
});

test('names people type find their page, and pairs have one order', async () => {
  const { f } = family(); await f.start({ poll: false }); const to = (p) => f.render(p, {})?.redirect;
  assert.equal(to('/models/claude-opus-5.5'), '/models/claude-opus-5-5'); assert.equal(to('/models/anthropic/claude-opus-5-5'), undefined);
  const pair = [...f.computed.pairs.keys()].find((p) => /opus-5-5/.test(p) && /astra/.test(p)); assert.ok(pair); const [a, b] = pair.slice(8).split('-vs-');
  assert.equal(to(`/models/${b}-vs-${a}`), pair); assert.equal(f.render('/models/no-such-model', {}), null); assert.equal(f.render('/models/best/nothing', {}), null); assert.equal(f.render('/models/new/1999-01', {}), null);
  assert.ok(f.render('/models/compare', { query: { m: 'claude-opus-5-5,gpt-6-astra,claude-sonnet-5-5' } }).body.includes('claude sonnet 5.5')); assert.equal(f.render('/models/compare', { query: { m: '<b>' } }).redirect, '/models'); f.stop();
});
test('a switched off model says so, with the maker\'s own replacement', async () => {
  const { f } = family(); await f.start({ poll: false }); const off = f.render('/models/claude-opus-4-1', {}).body, soon = f.render('/models/claude-opus-4-5', {}).body;
  assert.match(off, /switched off\./); assert.match(off, /5 august 2026/); assert.match(off, /points people to <a href="\/models\/claude-opus-5-5">/); assert.match(soon, /switches it off on its own api on 22 january 2027/);
  assert.ok(!f.computed.cheaper(f.computed.by.get('gpt-6-astra')).some((x) => x.gone), 'never offered as an alternative'); f.stop();
});
test('small resellers are never the answer, and never offered to google', async () => {
  const { f } = family(); await f.start({ poll: false }); const page = f.render('/models/claude-opus-5-5', {}).body, head = page.slice(0, page.indexOf('small reseller'));
  assert.ok(!/cheapo/.test(head.replace(/<details[\s\S]*/, ''))); assert.ok(!/<script/.test(page)); assert.ok(![...f.list()].some((x) => x.path === '/models/provider/cheapo')); f.stop();
});
test('the sky keeps every bot over its own column', async () => {
  const { layout, COLS } = await import('../sky.js'), list = store.models.filter((x) => x.kind === 'chat'), pick = list.slice(0, 6).map((x) => ({ m: x, label: x.name.toLowerCase(), main: false }));
  for (const size of ['l', 'm', 's']) { const L = layout(list, pick, size); for (const b of L.bots) { const i = COLS.findIndex(([a, z]) => b.m.ctx >= a && b.m.ctx < z), mid = b.x + L.S.bot / 2; assert.ok(mid >= L.start[i] - 1 && mid <= L.start[i] + L.wide[i] + 1, `${size} ${b.label}`); } assert.equal(L.blocks.length + L.bots.length, list.length); const at = new Set(L.blocks.map((b) => `${b.x}:${b.y}`)); assert.equal(at.size, L.blocks.length); }
});

test('files: data, feeds and a calendar', async () => {
  const { f } = family(); await f.start({ poll: false }); const d = JSON.parse(f.files('/models/data.json').body); assert.equal(d.models.length, store.models.length); assert.equal(d.models[0].length, d.fields.length); assert.match(d.about, /models\.dev/);
  const o = JSON.parse(f.files('/models/offers.json').body); assert.ok(o.offers.length > d.models.length); assert.match(f.files('/models/new.xml').body, /<rss /); assert.match(f.files('/models/prices.xml').body, /<rss /); assert.match(f.files('/models/last-days.ics').body, /SUMMARY:Claude Opus 4\.5 is switched off/);
  assert.equal(JSON.parse(f.files('/models/claude-opus-5-5.json').body).price.in, 4); assert.equal(f.files('/models/nope.json'), null); f.stop();
});
test('the list is asked for with its tag, kept when the source fails, and price moves show on the page', async () => {
  let say = 'new', seen = null; const { dir, f } = family(api(), { fetchImpl: async (u, o) => { seen = o.headers; if (say === 'down') return new Response('no', { status: 503 }); if (say === 'same') return new Response(null, { status: 304 }); return new Response(JSON.stringify(api({ sonnet: [3, 12] })), { headers: { etag: 'W/"1"' } }); } });
  await f.start({ poll: false }); await f.refresh(); assert.equal(f.computed.by.get('claude-sonnet-5-5').price.in, 3); assert.match(f.render('/models/claude-sonnet-5-5', {}).body, /raised its price from \$2 in and \$10 out to \$3 and \$12/);
  assert.match(f.files('/models/prices.xml').body, /raised its price/); say = 'same'; await f.refresh(); assert.equal(seen['if-none-match'], 'W/"1"');
  say = 'down'; await f.refresh(); assert.equal(f.computed.by.get('claude-sonnet-5-5').price.in, 3); assert.match(f.health().note, /last try failed/); assert.equal(f.health().ok, true); assert.equal(fs.statSync(path.join(dir, 'models.json')).mode & 0o777, 0o644); f.stop();
});
test('written pages are linked only when they are there', async () => {
  for (const there of [true, false]) { const { f } = family(api(), { hasPage: () => there }); await f.start({ poll: false }); assert.equal(f.render('/models/provider/anthropic', {}).body.includes('/guides/claude-api-pricing'), there); f.stop(); }
});
test('with no data at all it is quiet and says it is not well', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'models-')), f = createFamily({ dataDir: dir, asset: (x) => x, now: () => NOW }); await f.start({ poll: false });
  assert.equal(f.render('/models', {}), null); assert.deepEqual([...f.list()], []); assert.equal(f.files('/models/data.json'), null); assert.equal(f.health().ok, false); f.stop();
});

test('the hand written files hold together', () => {
  const rd = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8')), r = rd('retired');
  for (const [k, v] of Object.entries(r.models)) { assert.match(v.day, /^20\d\d-\d\d-\d\d$/, k); assert.ok(r.sources[v.src], `${k}: ${v.src}`); }
  for (const [k, v] of Object.entries(rd('notes').notes)) { assert.match(v.src, /^https:\/\//, k); assert.ok(!/[\u2014\u2013]/.test(v.text)); }
});

test('a name every object has is not a model, and a comma in a name does not break the calendar', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'models-')), st = structuredClone(store), gone = st.models.find((x) => x.gone && Date.parse(x.gone.day) > NOW); assert.ok(gone); gone.name = 'Big, Bold; Model\r\nATTENDEE:x'; writeJson(path.join(dir, 'models.json'), st); writeJson(path.join(dir, 'changes.json'), []);
  const f = createFamily({ dataDir: dir, asset: (x) => x, now: () => NOW, log: { log() {}, warn() {}, error() {} } }); await f.start({ poll: false });
  for (const n of ['constructor', 'toString', '__proto__', 'constructor-vs-toString', 'constructor/openrouter']) assert.equal(f.render(`/models/${n}`), null, n);
  const ics = f.files('/models/last-days.ics').body; assert.match(ics, /SUMMARY:Big\\, Bold\\; Model ATTENDEE:x is switched off/); assert.doesNotMatch(ics, /^ATTENDEE/m); f.stop();
});
test('a pair or a seller\'s page that is out stays when its models have grown older than the rules for a new one', async () => {
  let t = NOW; const set = new Set(), more = { now: () => t, state: (p) => (set.has(p) ? 'released' : 'stock'), released: { paths: () => set } }, sold = [m('claude-opus-5-5', 'Claude Opus 5.5', [4, 20], C('anthropic/claude-opus-5-5')), m('gemini-9', 'Gemini 9', [4, 21], C('google/gemini-9'))], many = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`shop${i}`, { id: `shop${i}`, name: `Shop ${i}`, models: by(sold) }])), base = api(), list = { ...base, ...many, azure: { ...base.azure, models: { ...base.azure.models, ...by(sold) } } }, { dir, f } = family(list, more); await f.start({ poll: false }); const open = async () => { const g = createFamily({ dataDir: dir, asset: (x) => x, log: { log() {}, warn() {}, error() {} }, ...more }); await g.start({ poll: false }); return g; }, of = (g, kind) => [...g.list()].filter((x) => x.group === kind).map((x) => x.path);
  const before = [...of(f, 'pair'), ...of(f, 'seller')]; t = NOW + 900 * 864e5; const gone = await open(), now_ = new Set([...of(gone, 'pair'), ...of(gone, 'seller')]), left = before.filter((p) => !now_.has(p)); assert.ok(left.some((p) => p.includes('-vs-')), 'the rules let none go, so this shows nothing'); assert.ok(gone.render(left.find((p) => p.includes('-vs-'))).redirect); await gone.stop();
  for (const p of before) set.add(p); const g = await open(), listed = new Set([...g.list()].map((x) => x.path)); for (const p of before) { assert.ok(g.render(p).body, `${p} is gone`); assert.ok(listed.has(p), p); assert.doesNotMatch(g.render(p).body.replace(/<[^>]*>/g, ' '), /undefined|NaN/); }
  set.add('/models/never-was-vs-nor-this'); const h = await open(); assert.deepEqual(h.render('/models/never-was-vs-nor-this'), { redirect: '/models', temporary: true }); await g.stop(); await h.stop(); await f.stop();
});
test('a model pair that is out keeps its order when a date is corrected', () => {
  const pair = (kept, turn) => { const st = structuredClone(store), [a, b] = [st.models.find((x) => x.slug === 'claude-opus-5-5'), st.models.find((x) => x.slug === 'claude-sonnet-5-5')]; a.sellers = b.sellers = 20; a.released = '2026-09-22'; b.released = turn ? '2026-10-02' : '2026-09-12'; return [...compute(st, { now: NOW, kept: new Set(kept) }).pairs.keys()].filter((p) => /opus-5-5/.test(p) && /sonnet-5-5/.test(p)); };
  const [first] = pair([], false), [other] = pair([], true); assert.ok(first && other && first !== other); assert.deepEqual(pair([first], true), [first]); assert.deepEqual(pair([other], false), [other]);
});
