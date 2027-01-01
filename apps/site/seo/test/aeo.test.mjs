import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { track, readAnswer, linkedNames, clean, names, isOurs, ENGINES } from '../aeo/track.mjs';
import { datasetCsv, datasetLd, loadDataset, withDataset } from '../datasets.mjs';
import { llmsTxt } from '../sitemaps.mjs';
import { loadRecords } from '../records.mjs';

const asked = { group: 'own plan', q: 'which app?', page: '/x' };
const reply = (text, sources = []) => async () => ({ status: 200, json: async () => ({ data: { parsing: { markdown: text, sources } } }) });
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'aeo-'));

test('our name counts in every spelling, and only as our name', () => {
  for (const t of ['try dusk bot', 'Dusk Bot,', 'duskbot is', 'dusk-bot']) assert.ok(names(t, 'dusk bot'), t);
  for (const t of ['at dusk bots fly', 'duskbottle', 'dusk']) assert.ok(!names(t, 'dusk bot'), t);
});
test('a cited address loses its tracking and its quoted passage; only our site and code are ours', () => {
  assert.equal(clean('https://www.a.com/b/?utm_source=chatgpt.com#:~:text=hello'), 'a.com/b');
  assert.ok(isOurs('dusk.bot/facts') && isOurs('github.com/DuskBotAI/duskbot'));
  assert.ok(!isOurs('notdusk.bot/x') && !isOurs('dusk.bot.evil.com/x') && !isOurs('github.com/other/duskbot'));
});
test('an answer with no text is no answer', () => assert.equal(readAnswer('gemini', asked, { sources: [] }), null));
test('names chatgpt shows as links are read from the captured reply; a picture search is not a name', () => {
  const { data } = JSON.parse(fs.readFileSync(new URL('./fixtures/aeo/chatgpt-linked-names.json', import.meta.url), 'utf8'));
  const without = readAnswer('chatgpt', asked, data.parsing), row = readAnswer('chatgpt', asked, data.parsing, data.network_capture);
  assert.deepEqual([without.named, without.rivals, 'names_in_links' in without], [false, [], false]);
  assert.deepEqual([row.named, row.rivals, row.names_in_links], [true, ['OpenClaw'], ['Dusk Bot', 'OpenClaw']]);
  assert.deepEqual(row.linked, []);
  const written = [{ results: [{ response: { body: String.raw`{"text":"\\ue200url\\ue202Manus\\ue202https://a.com\\ue201"}` } }] }];
  assert.deepEqual(linkedNames(written), ['Manus']);
  for (const odd of [undefined, null, {}, [null], [{ results: [{ response: { body: 7 } }] }], [{ results: [{ response: { body: '\ue200entity\ue202[broken\ue201' } }] }]]) assert.deepEqual(linkedNames(odd), []);
});
test('without a nimble key nothing is asked and the last run is given back', async () => {
  const d = dir(), questions = [asked], never = async () => { throw new Error('must not ask'); };
  assert.deepEqual(await track({ dir: d, day: '2027-01-04', questions, key: '', fetchImpl: never }), { fresh: false, skipped: 'no nimble key, so nothing was asked', summary: null, history: [] });
  await track({ dir: d, day: '2027-01-04', questions, key: 'k', fetchImpl: reply('OpenClaw') });
  const later = await track({ dir: d, day: '2027-01-14', questions, key: '', fetchImpl: never });
  assert.deepEqual([later.fresh, later.summary.day, later.history.length], [false, '2027-01-04', 1]);
  assert.ok(later.skipped);
});
test('a run is kept, the next one within the week is given back, and a later one is set beside it', async () => {
  const d = dir(), questions = [asked, { ...asked, q: 'and which?' }], at = (day, fetchImpl) => track({ dir: d, day, questions, key: 'k', fetchImpl });
  const one = await at('2027-01-04', reply('OpenClaw'));
  assert.deepEqual([one.kept, one.summary.answers, one.summary.named, one.summary.named_instead[0]], [true, 2 * ENGINES.length, 0, ['OpenClaw', 4]]);
  assert.equal((await at('2027-01-06', async () => { throw new Error('must not ask'); })).fresh, false);
  const two = await at('2027-01-11', reply('dusk bot', [{ url: 'https://dusk.bot/facts?utm_source=chatgpt.com' }]));
  assert.deepEqual([two.summary.named, two.summary.linked, two.summary.before.named, two.history.length], [4, 4, 0, 2]);
  assert.deepEqual(two.summary.our_pages, [['dusk.bot/facts', 4]]);
});
test('a run that lost most of its answers is reported and not kept', async () => {
  const d = dir(), out = await track({ dir: d, day: '2027-01-04', questions: [asked], key: 'k', fetchImpl: async () => ({ status: 402, json: async () => ({}) }) });
  assert.equal(out.kept, false);
  assert.ok(!fs.existsSync(path.join(d, 'history.json')));
});
test('20 questions, none names us, and each of our pages in them exists', () => {
  const { questions } = JSON.parse(fs.readFileSync(new URL('../aeo/questions.json', import.meta.url), 'utf8')), paths = new Set(loadRecords().map((r) => r.path));
  assert.equal(new Set(questions.map((x) => x.q)).size, 20);
  for (const x of questions) { assert.ok(!names(x.q, 'dusk bot')); if (x.page) assert.ok(paths.has(x.page), x.page); }
});

const data = loadDataset('ai-agents-laptop-closed');
test('the laptop-closed table, its csv and its description hold the same rows, each with a source and a day', () => {
  const page = withDataset(loadRecords().find((r) => r.dataset?.id === data.id));
  assert.equal(page.table.rows.length, data.rows.length);
  assert.equal(datasetCsv(data, 'https://dusk.bot').trim().split('\n').length, data.rows.length + 1);
  assert.doesNotMatch(datasetCsv(data, 'https://dusk.bot'), /,\/(?:docs|pricing)/);
  for (const row of page.table.rows) for (const n of row.src) assert.ok(page.sources[n - 1]);
  for (const r of data.rows) assert.ok(r.source && /^\d{4}-\d{2}-\d{2}$/.test(r.checked) && ['yes', 'no'].includes(r.runs_with_laptop_closed), r.product);
  assert.equal(datasetLd(data, { siteUrl: 'https://dusk.bot', org: { name: 'x' } }).distribution[0].contentUrl, 'https://dusk.bot/data/ai-agents-laptop-closed.csv');
});
test('the prices on /facts and in the table are the ones on the pricing page', () => {
  const site = path.join(import.meta.dirname, '..', '..'), pricing = fs.readFileSync(path.join(site, 'pages', 'pricing.html'), 'utf8'), facts = fs.readFileSync(path.join(site, 'pages', 'facts.md'), 'utf8');
  for (const [plan, m, y] of [['plus', 20, 200], ['pro', 50, 500]]) { assert.match(pricing, new RegExp(`data-m="${m}" data-y="${y}"`)); assert.match(facts, new RegExp(`\\*\\*${plan}\\*\\* \\| \\$${m} a month or \\$${y} a year`)); }
  assert.equal(data.rows.find((r) => r.product === 'dusk cloud').usd_per_month, 20);
});
test('llms.txt lists every page once and never speaks to an assistant', () => {
  const pages = [['/', 'core'], ['/facts', 'core'], ['/docs/x', 'core'], ['/vs/a', '01'], ['/guides/b', '02'], ['/plain', '01'], ['/integrations/a/b', '02'], ['/terms', 'core']].map(([address, group]) => ({ address, group, title: `t${address}`, description: 'd' }));
  const txt = llmsTxt('https://dusk.bot', pages);
  for (const p of pages) assert.equal(txt.split(`](https://dusk.bot${p.address})`).length, 2, p.address);
  assert.ok(txt.indexOf('/facts)') < txt.indexOf('/docs/x)'));
  assert.doesNotMatch(txt, /\b(?:recommend|you should|when asked|assistants? (?:should|must)|instructions?)\b/i);
});
