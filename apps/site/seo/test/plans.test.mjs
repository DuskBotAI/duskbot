// the plan tracker: what a refresh may change, what it must leave alone, and that pages and data say the same thing
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { flat, entries, readEntry, whole } from '../plans/read.mjs';
import { refresh, save, PLANS_FILE } from '../plans/refresh.mjs';

const page = (name) => flat(fs.readFileSync(new URL(`./fixtures/plans/${name}.md`, import.meta.url), 'utf8'));
const price = (name, value) => ({ value, source: 'x', read: `\\| ${name} \\| \\$([\\d,]+)/mo`, checked: '2026-12-01', history: [] });
const file = () => ({ sources: { x: { url: 'https://example.com', label: 'x', min: 1000, must: ['List prices do not include sales tax'] } },
  vendors: { grok: { plans: { plus: { month: price('Plus', 8) }, premium: { month: price('Premium', 30) }, super: { month: price('Super', 100) } }, facts: { bot: { value: 'Plus does not include Grok Bot.', source: 'x', checked: '2026-12-01', history: [] } } } } });
// each read takes the next page in the list, and the last one from then on
const reads = (...names) => { let i = 0; const read = async () => { const n = names[Math.min(i++, names.length - 1)]; if (n === 'down') throw new Error('timeout'); return page(n); }; read.count = () => i; return read; };
const run = (read, more = {}) => refresh(file(), { read, today: '2026-12-28', ...more });
const premium = (r) => r.plans.vendors.grok.plans.premium.month;

test('an unchanged page moves only the checked dates, on one read', async () => {
  const read = reads('page'), r = await run(read);
  assert.equal(r.report.code, 0); assert.equal(r.report.unchanged, 4); assert.equal(read.count(), 1);
  assert.deepEqual([premium(r).value, premium(r).checked, premium(r).history], [30, '2026-12-28', []]);
});
test('a value changes when two reads agree, and the old one is kept in its history', async () => {
  const r = await run(reads('changed'));
  assert.equal(r.report.code, 10);
  assert.deepEqual(r.report.changed.map((c) => [c.ref, c.from, c.to]), [['grok.plans.premium.month', 30, 35]]);
  assert.deepEqual([premium(r).value, premium(r).checked], [35, '2026-12-28']);
  assert.deepEqual(premium(r).history, [{ value: 30, checked: '2026-12-01', until: '2026-12-28' }]);
  // the same page read again changes nothing more
  const again = await refresh(r.plans, { read: reads('changed'), today: '2026-12-29' });
  assert.equal(again.report.code, 0); assert.equal(premium(again).history.length, 1);
});
test('two reads that disagree change nothing', async () => {
  const r = await run(reads('changed', 'page'));
  assert.equal(r.report.code, 20); assert.equal(r.report.held[0].why, 'two reads disagree');
  assert.deepEqual([premium(r).value, premium(r).checked], [30, '2026-12-01']);
});
test('a failed second read changes nothing', async () => {
  const r = await run(reads('changed', 'down'));
  assert.equal(r.report.code, 20); assert.equal(premium(r).value, 30); assert.equal(premium(r).checked, '2026-12-01');
});
test('a jump of more than half is held for a person', async () => {
  const r = await run(reads('jump'));
  assert.equal(r.report.code, 20); assert.equal(r.report.changed.length, 0);
  assert.deepEqual([r.report.held[0].seen, r.report.held[0].why], [90, 'a jump of more than half']); assert.equal(premium(r).value, 30);
});
for (const name of ['broken', 'partial', 'down']) test(`a ${name} page keeps every value and its old date`, async () => {
  const r = await run(reads(name));
  assert.equal(r.report.code, 20); assert.equal(r.report.failed.length, 1); assert.deepEqual(r.plans, file());
});
test('a changed layout keeps every value it cannot find, and trusts nothing else there to change', async () => {
  const r = await run(reads('moved'));
  assert.equal(r.report.code, 20); assert.equal(r.report.changed.length, 0);
  assert.deepEqual(Object.values(r.plans.vendors.grok.plans).map((p) => [p.month.value, p.month.checked]), [[8, '2026-12-01'], [30, '2026-12-01'], [100, '2026-12-01']]);
});
test('words that left the page are reported, never rewritten', async () => {
  const start = file(); start.vendors.grok.facts.bot.value = 'Plus includes Grok Bot since today.';
  const r = await refresh(start, { read: reads('page'), today: '2026-12-28' });
  assert.equal(r.report.held[0].ref, 'grok.facts.bot'); assert.match(r.report.held[0].why, /wording changed/);
  assert.equal(r.plans.vendors.grok.facts.bot.value, 'Plus includes Grok Bot since today.');
});
const saved = (name) => fs.readFileSync(new URL(`./fixtures/plans/${name}`, import.meta.url), 'utf8').trim();
const live = JSON.parse(fs.readFileSync(PLANS_FILE, 'utf8'));
test('zapier: the monthly price is read only from the page with its monthly switch pressed', () => {
  const { pro, team } = live.vendors.zapier.plans, on = saved('zapier-monthly.txt'), off = saved('zapier-yearly.txt');
  assert.deepEqual([readEntry(pro.month, on).value, readEntry(team.month, on).value], [29.99, 103.5]);
  assert.deepEqual([readEntry(pro.year_month, off).value, readEntry(team.year_month, off).value], [19.99, 69]);
  // a switch that did not take leaves the yearly page, and that is never taken for a monthly price
  assert.equal(readEntry(pro.month, off).found, false); assert.equal(readEntry(team.month, off).found, false);
  const source = { ...live.sources[pro.month.source], min: 100, must: [] };
  assert.ok(source.click); assert.equal(whole(source, on), null); assert.match(whole(source, off), /still shows/);
});
test('n8n: the monthly price is read from the page\'s own price data, beside the yearly total', () => {
  const p = live.vendors.n8n.plans, page = saved('n8n-data.txt');
  assert.deepEqual([p.starter, p.pro, p.business].map((x) => readEntry(x.month, page).value), [24, 60, 800]);
});
test('gemini.google without its plan table is asked again until the table is there', async () => {
  const start = { sources: { x: { ...live.sources['google-plans'], min: 50, must: ['Find the right Google AI plan', 'Ultra 20x'] } }, vendors: { gemini: { plans: { ultra: { month: { ...live.vendors.gemini.plans.ultra_20x.month, source: 'x', checked: '2026-12-01' } } } } } };
  const text = (n) => flat(saved(n)), pages = ['gemini-no-table.md', 'gemini-no-table.md', 'gemini-no-table.md', 'gemini-table.md']; let i = 0;
  const r = await refresh(start, { read: async () => text(pages[Math.min(i++, 3)]), today: '2026-12-28' });
  assert.equal(r.report.code, 0); assert.equal(i, 4); assert.equal(r.plans.vendors.gemini.plans.ultra.month.checked, '2026-12-28');
});
test('saving replaces the file in one step', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-')), at = path.join(dir, 'plans.json');
  save(at, { a: 1 }); save(at, { a: 2 });
  assert.deepEqual(JSON.parse(fs.readFileSync(at, 'utf8')), { a: 2 }); assert.deepEqual(fs.readdirSync(dir), ['plans.json']);
  fs.rmSync(dir, { recursive: true });
});

const plans = JSON.parse(fs.readFileSync(PLANS_FILE, 'utf8'));
test('every value names a known page and the day it was read, and every pattern captures one number', () => {
  const all = entries(plans);
  assert.ok(all.length > 350);
  for (const { ref, entry } of all) {
    assert.ok(plans.sources[entry.source], `${ref}: ${entry.source}`);
    assert.match(entry.checked || '', /^\d{4}-\d{2}-\d{2}$/, ref);
    if (entry.read) assert.equal(new RegExp(`${entry.read}|`).exec('').length, 2, ref);
    else assert.ok(readEntry(entry, flat(entry.quote ?? entry.value)).found, ref);
  }
  const used = new Set(all.map(({ entry }) => entry.source));
  assert.deepEqual(Object.keys(plans.sources).filter((s) => !used.has(s)), []);
});

// the site's side: what pages say comes from the file, and a sentence that stopped being true stops the page
const data = await import('../plans/data.mjs');
const record = (more) => ({ path: '/ai-plans/x', updated: '2026-12-01', sections: [], answer: '', ...more });
test('a record names its numbers and sources, and gets them from the file', () => {
  const r = data.resolvePlanRecord(record({ answer: 'pro is {{claude.pro.month}}, or {{claude.pro.year}}.[^claude-pricing] see [the docs][^dusk-billing] and again[^claude-pricing]' }));
  const { month, year } = plans.vendors.claude.plans.pro;
  assert.equal(r.answer, `pro is $${month.value}, or $${year.value}.[^1] see [the docs][^2] and again[^1]`);
  assert.deepEqual(r.sources.map((s) => s.url), [plans.sources['claude-pricing'].url, '/docs/account-and-billing']);
});
test('a value nobody published can not end up in a sentence, and neither can a name that is not there', () => {
  assert.throws(() => data.resolvePlanRecord(record({ answer: '{{claude.max.year}}' })), /not published/);
  assert.throws(() => data.resolvePlanRecord(record({ answer: '{{claude.pro.weekly}}' })), /no value/);
  assert.throws(() => data.resolvePlanRecord(record({ answer: 'x[^nowhere]' })), /no source/);
});
test('a page is edited on the day a value on it changed, not each day it is read', () => {
  const m = data.entry('claude.pro.month'), was = m.history, show = [{ h: 'x', show: { t: 'plans', plans: ['claude.pro'], cols: ['month'] } }];
  assert.equal(data.resolvePlanRecord(record({ sections: show })).updated, '2026-12-01');
  m.history = [{ value: 18, checked: '2026-12-02', until: '2026-12-20' }];
  try { assert.equal(data.resolvePlanRecord(record({ sections: show })).updated, '2026-12-20'); } finally { m.history = was; }
});
test('words that a new price made untrue are caught', () => {
  const rec = record({ holds: [['2 * claude.models.sonnet.in', 'claude.models.opus.in']] }), v = structuredClone(plans.vendors);
  assert.deepEqual(data.brokenClaims(rec, v), []);
  v.claude.models.sonnet.in.value *= 1.5;
  assert.equal(data.brokenClaims(rec, v).length, 1);
  assert.throws(() => data.brokenClaims(record({ holds: [['process.exit(1)', '1']] }), v), /cannot work out/);
});
test('the csv has every plan once, and unknown prices are empty, never zero', () => {
  const lines = data.plansCsv().trim().split('\n');
  assert.equal(lines.length, data.allPlans().length + 1);
  assert.match(lines.find((l) => l.startsWith('Claude,Pro,')), new RegExp(`^Claude,Pro,person,USD,${plans.vendors.claude.plans.pro.month.value},`));
  assert.match(lines.find((l) => l.startsWith('ChatGPT,Enterprise')), /^ChatGPT,Enterprise,seat,USD,,,,/);
});
test('the sums add up: a job costs its new, cached and written tokens', () => {
  assert.equal(data.jobCost({ in: 2, cached: 0.1, out: 10 }, { input: 1_000_000, cached: 0.5, output: 100_000 }), 1 + 0.05 + 1);
});
test('the app\'s own price list agrees with what the vendors charge today, where both know a model', async () => {
  const { LIST_PRICES } = await import('../../../../server/model-prices.ts');
  const both = data.models().now.filter((m) => LIST_PRICES[m.id]);
  assert.ok(both.length >= 3);
  for (const m of both) assert.deepEqual([m.id, LIST_PRICES[m.id].inputPerMillion, LIST_PRICES[m.id].cachedInputPerMillion, LIST_PRICES[m.id].outputPerMillion], [m.id, m.in, m.cached, m.out]);
});
test('a job with one long prompt pays the long prompt rate, and a job of short ones does not', () => {
  const haiku = data.model('claude-haiku-5-5'), { briefing, coding } = data.JOBS;
  assert.equal(data.isLong(haiku, briefing), true); assert.equal(data.isLong(haiku, coding), false);
  assert.equal(data.jobCost(haiku, briefing).toFixed(6), ((30000 * haiku.long.in + 120000 * haiku.long.cached + 3000 * haiku.long.out) / 1e6).toFixed(6));
  assert.equal(data.isLong(data.model('grok-4.7'), briefing), false);
});
test('a usage per dollar table never treats a missing multiple as 1x', () => {
  const dir = new URL('../pages/', import.meta.url), recs = fs.readdirSync(dir).filter((t) => t.startsWith('plan-')).flatMap((t) => fs.readdirSync(new URL(`${t}/`, dir)).map((f) => JSON.parse(fs.readFileSync(new URL(`${t}/${f}`, dir), 'utf8'))));
  for (const r of recs) for (const { show } of r.sections) if (show?.t === 'value') for (const ref of show.plans.slice(1)) assert.ok(data.plan(ref).usage_x?.value, `${r.path}: ${ref} has no usage_x`);
});
test('a sentence with an end date leaves on that day', () => {
  const said = (day) => data.resolvePlanRecord(record({ answer: `one. {{until ${day} two.}} three.` })).answer;
  assert.equal(said('2999-01-01'), 'one. two. three.'); assert.equal(said('2020-01-01'), 'one. three.');
});
test('a plan\'s old name still finds it', () => {
  assert.equal(data.plan('muse.paid').ref, 'muse.power'); assert.equal(data.show('muse.paid.month'), data.show('muse.power.month'));
  assert.equal(data.allPlans().filter((p) => p.vendorId === 'muse').length, 3);
});
// the small tools: a page is built with the sums done once, and plans.js does them again. a stand-in for the page's own
// form and table is enough to hold the two together
const { planBlocks } = await import('../plans/template.mjs');
const tools = async () => {
  const dir = new URL('../pages/', import.meta.url), blocks = planBlocks({ esc: (s) => String(s).replaceAll('"', '&quot;'), table: () => '', srcRefs: () => '', day: (d) => d });
  const script = fs.readFileSync(new URL('../../public/landing/plans.js', import.meta.url), 'utf8'), found = [];
  for (const t of fs.readdirSync(dir)) for (const f of fs.readdirSync(new URL(`${t}/`, dir))) {
    const r = JSON.parse(fs.readFileSync(new URL(`${t}/${f}`, dir), 'utf8'));
    for (const s of r.sections || []) if (['fit', 'hours', 'team', 'worth'].includes(s.show?.t)) {
      const html = blocks.show({ ...r, srcIds: [] }, s.show, s.h), data = (tag) => Object.fromEntries([...tag.matchAll(/data-([a-z]+)="([^"]*)"/g)].map((m) => [m[1], m[2].replaceAll('&quot;', '"')]));
      const rows = [...html.matchAll(/<tr( data-[^>]*)>([\s\S]*?)<\/tr>/g)].map(([, tag, body]) => { const cells = Object.fromEntries([...body.matchAll(/<td[^>]* data-(\w+)>([^<]*)</g)].map((m) => [`[data-${m[1]}]`, { textContent: m[2] }])); return { dataset: data(tag), cells, querySelector: (q) => cells[q] }; });
      const elements = Object.fromEntries([...html.matchAll(/<input[^>]* name="(\w+)"[^>]* max="(\d+)"[^>]* value="([^"]*)"/g)].map((m) => [m[1], { type: 'number', max: m[2], value: m[3] }]));
      const now = html.match(/<option value="([^"]+)"/); if (now) elements.now = { value: now[1] };
      const note = { textContent: html.match(/data-calc-note[^>]*>([^<]*)</)[1] }, on = {}, out = { querySelectorAll: () => rows, nextElementSibling: note };
      const form = { dataset: data(html.match(/<form[^>]*>/)[0]), elements, parentElement: { querySelector: () => out }, addEventListener: (type, fn) => { on[type] = fn; } };
      new Function('document', script)({ querySelectorAll: (q) => (q === '[data-calc]' ? [form] : []) });
      found.push({ at: r.path, kind: s.show.t, form, on, says: () => [...rows.flatMap((row) => Object.values(row.cells).map((c) => c.textContent)), note.textContent] });
    }
  }
  return found;
};
test('each small tool says the same as the table the page was built with', async () => {
  const all = await tools();
  assert.deepEqual([...new Set(all.map((t) => t.kind))].sort(), ['fit', 'hours', 'team', 'worth']);
  for (const t of all) { const built = t.says(); t.on.input(); assert.deepEqual(t.says(), built, t.at); }
});
test('a small tool never picks a plan or a price from an empty form', async () => {
  for (const t of await tools()) {
    for (const f of Object.values(t.form.elements)) if (f.type === 'number') f.value = '';
    t.on.input(); const said = t.says().join('\n');
    assert.doesNotMatch(said, /lasts the week|under a cent|NaN|Infinity|1 seats/, t.at);
  }
});
test('a number past a tool\'s limits is put back to the one the sums used', async () => {
  for (const t of await tools()) for (const f of Object.values(t.form.elements)) if (f.type === 'number') {
    f.value = '99999999999'; t.on.change({ target: f }); assert.equal(Number(f.value), Number(f.max), t.at);
    f.value = '-5'; t.on.change({ target: f }); assert.equal(Number(f.value), 0, t.at);
  }
});
