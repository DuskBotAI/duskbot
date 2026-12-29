// the pages in other languages: how a price from another country is read and written, which addresses are paired with
// hreflang, and that the built pages carry it both ways
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { entries, fetchPage, readEntry, toNumber } from '../plans/read.mjs';
import { PLANS } from '../plans/data.mjs';
import { alternates, isLive, loadPages, problems, resolve } from '../languages/build.mjs';
import { LANGS, isForeign } from '../languages/words.mjs';
import { pagesWith } from '../loop/prices.mjs';
import { buildPlan } from '../loop/plan.mjs';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'landing');
const html = (at) => fs.readFileSync(path.join(site, at, 'index.html'), 'utf8');
const rec = (over = {}) => ({ path: '/de/x', lang: 'de', file: 'x.json', en: '/ai-plans/claude', title: 'Claude Kosten: was der Tarif Pro wirklich kostet', nav: 'x', h1: 'x', description: 'Was Claude Pro in Deutschland mit Mehrwertsteuer kostet und wann sich ein Jahr lohnt.', answer: 'Pro kostet {{claude.pro.month}}.[^claude-pricing]', sections: [{ h: 'x', md: 'In Euro {{local.de.claude.pro.month}}.[^claude-de-street]' }], faq: [], updated: '2026-12-28', ...over });

test('a price with a decimal comma is read as one', () => {
  assert.deepEqual([toNumber('1.100,50', true), toNumber('39,99', true), toNumber('1,100.50')], [1100.5, 39.99, 1100.5]);
  assert.deepEqual(readEntry({ value: 1, read: 'Plus R\\$ ([\\d.,]+)', comma: true }, 'Plus R$ 99,90 / mês'), { found: true, value: 99.9 });
});
test('a page is read from the country its source names, and from the united states otherwise', async () => {
  const real = globalThis.fetch, asked = [];
  process.env.NIMBLE_API_KEY ||= 'test';
  globalThis.fetch = async (_, { body }) => { asked.push(JSON.parse(body)); return { ok: true, json: async () => ({ status_code: 200, data: { markdown: 'x' } }) }; };
  try { await fetchPage({ url: 'https://example.com', country: 'DE', locale: 'de-DE' }); await fetchPage({ url: 'https://example.com' }); } finally { globalThis.fetch = real; }
  assert.deepEqual(asked.map((a) => [a.country, a.locale]), [['DE', 'de-DE'], ['US', 'en-US']]);
});
test('the daily refresh reads every local price, and each has a source of that country', () => {
  const local = entries(PLANS).filter((e) => e.ref.startsWith('local.'));
  assert.ok(local.length >= 15);
  for (const { ref, entry } of local) { assert.ok(entry.read || typeof entry.value === 'string', ref); assert.equal(PLANS.sources[entry.source]?.country, { de: 'DE', br: 'BR', jp: 'JP' }[ref.split('.')[1]], ref); }
});
test('money is written the way the language writes it, and sources are numbered', () => {
  const de = resolve(rec()), pt = resolve(rec({ lang: 'pt-br', path: '/pt-br/x', answer: '{{claude.pro.month}} {{local.br.chatgpt.plus.month}}' }));
  assert.match(de.answer, /^Pro kostet \d+\u00a0\$\.\[\^1\]$/); assert.match(de.sections[0].md, /^In Euro \d+,\d\d\u00a0€\.\[\^2\]$/);
  assert.match(pt.answer, /^US\$\u00a0\d+ R\$\u00a0\d+,\d\d$/);
  assert.equal(de.sources.length, 2); assert.ok(de.sources.every((s) => /^\d{4}-/.test(s.checked)));
  assert.throws(() => resolve(rec({ answer: '{{claude.pro.usage}}' })), /words in english/);
  assert.throws(() => resolve(rec({ answer: 'x[^nothing]' })), /no source called nothing/);
});
test('a typed price, a missing page and an em dash are problems', () => {
  const found = (over) => { const r = rec(over); return problems(r, resolve(r), { builtPaths: new Set(['/ai-plans/claude']) }).join('\n'); };
  assert.equal(found({}), '');
  assert.match(found({ answer: 'Pro kostet 20 $.[^claude-pricing]' }), /is typed/); assert.match(found({ answer: 'Custa R$ 99,90.[^claude-pricing]' }), /is typed/);
  assert.match(found({ answer: '[x](/de/nichts)[^claude-pricing]' }), /not a page/); assert.match(found({ answer: 'a \u2014 b[^claude-pricing]' }), /em dash/);
});
test('hreflang pairs only pages that are live on both sides', () => {
  const ok = { review: { status: 'approved' } }, release = { pages: { '/ai-plans/claude': { status: 'live' }, '/gone': { status: 'pruned' } } };
  const m = alternates([rec(ok), rec({ ...ok, lang: 'pt-br', path: '/pt-br/x' }), rec({ path: '/de/draft' }), rec({ ...ok, path: '/de/y', en: '/gone' })], release);
  const all = [['en', '/ai-plans/claude'], ['x-default', '/ai-plans/claude'], ['de', '/de/x'], ['pt-BR', '/pt-br/x']];
  assert.deepEqual([...m.keys()].sort(), ['/ai-plans/claude', '/de/x', '/pt-br/x']); assert.deepEqual(m.get('/de/x'), all); assert.deepEqual(m.get('/ai-plans/claude'), all);
});
test('built pages name themselves, their language and their pair, both ways', () => {
  const pages = loadPages().filter(isLive), pairs = alternates(pages), map = fs.readFileSync(path.join(site, 'sitemaps', 'languages.xml'), 'utf8');
  for (const p of pages) {
    const page = html(p.path);
    assert.ok(page.includes(`<html lang="${LANGS[p.lang].tag}">`), p.path); assert.ok(page.includes(`<link rel="canonical" href="https://dusk.bot${p.path}">`), p.path); assert.ok(map.includes(`<loc>https://dusk.bot${p.path}</loc>`), p.path);
    for (const [tag, at] of pairs.get(p.path) || []) for (const from of [p.path, p.en]) assert.ok(html(from).includes(`<link rel="alternate" hreflang="${tag}" href="https://dusk.bot${at}">`), `${from} names ${at}`);
    if (pairs.has(p.path)) assert.ok(html(p.en).includes(`<a href="${p.path}" hreflang="${LANGS[p.lang].tag}"`), `${p.en} links to ${p.path}`);
  }
  assert.ok(html('/pricing').includes('<html lang="en">') && !html('/pricing').includes('hreflang='));
});
test('the loop leaves these pages alone', () => {
  assert.deepEqual([isForeign('/de/claude-kosten'), isForeign('/pt-br/x'), isForeign('/docs/x')], [true, true, false]);
  const english = [{ path: '/a', indexable: true, answer: 'chatgpt costs 23 in the local store', sources: [] }];
  assert.deepEqual(pagesWith([{ ref: 'local.de.chatgpt.plus.month', from: 23, url: 'https://x' }], english), []);
  const plan = (at) => buildPlan({ snapshot: { index: {}, everClicks: {}, pages: { [at]: { impressions: 900, clicks: 1, position: 5, queries: [{ q: 'claude kosten pro monat', impressions: 900, clicks: 1, position: 5 }] } } }, records: [], ledger: [], growth: { prune: { refresh_day: 60, decide_day: 120 } }, today: '2027-01-20', writing: { room: 5, why: '' } }).found.length;
  assert.equal(plan('/de/claude-kosten'), 0); assert.ok(plan('/ai-plans/claude') > 0);
});

test('each translated article has its own local illustration, phone image and share card', () => {
  const images = new Set();
  for (const p of loadPages().filter(isLive)) {
    const page = html(p.path), base = '/art/languages/' + p.path.slice(1).replaceAll('/', '--');
    const wide = `https://dusk.bot${base}.jpg`;
    for (const file of [base + '.webp', base + '-660.webp', base + '.jpg']) {
      assert.ok(fs.existsSync(path.join(site, file)), file);
      assert.ok(!images.has(file), file);
      images.add(file);
    }
    const hero = page.match(/<figure class="seo-hero"><img src="([^"]+)"/);
    assert.equal(new URL(hero[1], 'https://dusk.bot').pathname, base + '.webp', p.path);
    assert.ok(page.includes(`srcset="${base}-660.webp 660w, ${base}.webp 1320w"`), p.path);
    assert.match(page, /<figure class="seo-hero"><img [^>]*alt="[^"]+"/, p.path);
    assert.ok(page.includes(`<meta property="og:image" content="${wide}">`), p.path);
    assert.ok(page.includes(`<meta name="twitter:image" content="${wide}">`), p.path);
    assert.ok(page.includes(`"image":"${wide}"`), p.path);
  }
});
