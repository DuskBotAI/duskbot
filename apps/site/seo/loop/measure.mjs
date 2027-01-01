// one day's look at how the site does: search console for this and the last 28 days, which pages google indexed, our rank
// for the tracked searches, and once a week whether chatgpt and gemini name us
import { addDays, daysBetween, LAG_DAYS, RANKS_PER_DAY, TRACKED_MAX } from './config.mjs';
import { BudgetSpent } from './state.mjs';
import { isCatalog } from '../../catalog/config.js';

// a search for us by name is not a search we can win. every "dusk ..." search is either ours or another dusk's
export const isBrand = (q) => /(?:^|[^a-z])du[sc]k(?:[^a-z]|$)|dus[kt]?y?[\s._-]*bots?\b|dusk(?:ai|cloud|ly|s)\b|\bdask[\s._-]*bot/i.test(q);
// search operators and pasted prompts are not questions a page can answer
export const isUsable = (q) => q.length <= 300 && !/(?:^|\s)-?(?:site|inurl|intitle|filetype):|"/.test(q) && /[a-z]{3}/i.test(q);
// people type a few words; full sentences come from assistants searching for someone
export const isAssistant = (q) => q.trim().split(/\s+/).length >= 9;

export const pathOf = (url) => { const u = new URL(url); return u.pathname.replace(/\/+$/, '') || '/'; };

// page totals with the brand searches taken out, and each page's own searches
export function foldPages(pageRows, queryRows) {
  const pages = {};
  const at = (url) => (pages[pathOf(url)] ??= { impressions: 0, clicks: 0, position: 0, weight: 0, brandImpressions: 0, brandClicks: 0, queries: [] });
  for (const r of pageRows) { const p = at(r.keys[0]); p.impressions += r.impressions; p.clicks += r.clicks; p.position += r.position * r.impressions; p.weight += r.impressions; }
  for (const r of queryRows) {
    const p = at(r.keys[0]), q = r.keys[1];
    if (isBrand(q)) { p.brandImpressions += r.impressions; p.brandClicks += r.clicks; } else if (isUsable(q)) {
      const same = p.queries.find((o) => o.q === q);
      if (same) { same.position = (same.position * same.impressions + r.position * r.impressions) / (same.impressions + r.impressions); same.impressions += r.impressions; same.clicks += r.clicks; } else p.queries.push({ q, impressions: r.impressions, clicks: r.clicks, position: r.position });
    }
  }
  const out = {};
  for (const [path, p] of Object.entries(pages)) {
    const position = p.weight ? p.position / p.weight : 0;
    out[path] = { impressions: Math.max(0, p.impressions - p.brandImpressions), clicks: Math.max(0, p.clicks - p.brandClicks), position: +position.toFixed(1), brandShare: p.impressions ? +(p.brandImpressions / p.impressions).toFixed(2) : 0,
      queries: p.queries.sort((a, b) => b.impressions - a.impressions).map((q) => ({ ...q, position: +q.position.toFixed(1) })) };
  }
  return out;
}

export async function readPages(gsc, from, until) {
  const [pages, queries] = await Promise.all([gsc.query({ startDate: from, endDate: until, dimensions: ['page'] }), gsc.query({ startDate: from, endDate: until, dimensions: ['page', 'query'] })]);
  return foldPages(pages, queries);
}

// who to inspect today: never looked at, then not indexed (oldest look first), then indexed ones not looked at for two weeks
export function inspectOrder(paths, index, today) {
  const rank = (p) => { const s = index[p]; if (!s) return [0, '']; if (!s.indexed) return [1, s.checked]; return [2, s.checked]; };
  return paths.filter((p) => { const s = index[p]; return !s || (!s.indexed && s.checked < today) || (s.indexed && daysBetween(s.checked, today) >= 14); })
    .sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || String(x[1]).localeCompare(String(y[1])) || a.localeCompare(b); });
}

async function pool(items, size, work) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (next < items.length) await work(items[next++]); }));
}

async function inspect({ gsc, state, siteUrl, paths, today, log }) {
  const index = { ...state.read('index.json', {}) };
  const todo = inspectOrder(paths, index, today).slice(0, state.left('inspect'));
  let failed = 0;
  await pool(todo, 6, async (p) => {
    if (failed > 5) return;
    state.spend('inspect');
    try { const r = await gsc.inspect(siteUrl + (p === '/' ? '/' : p)); index[p] = { indexed: r.indexed, coverage: r.coverage, crawled: r.lastCrawl, checked: today }; } catch (err) { failed++; log(`inspect ${p}: ${err.message.slice(0, 160)}`); }
  });
  state.write('index.json', index);
  return index;
}

// a search the living list has no page for takes the one a person named for it in seo/loop/tracked.json
export function withPages(tracked, seeds) {
  const named = new Map((seeds?.keywords || []).filter((k) => k.page).map((k) => [k.q.toLowerCase(), k.page]));
  return { ...tracked, keywords: tracked.keywords.map((k) => (k.page || !named.has(k.q.toLowerCase()) ? k : { ...k, page: named.get(k.q.toLowerCase()) })) };
}

// new searches join the tracked list by themselves: the ones people make most, a few a day, up to the list's size. ones the
// loop added leave again once nobody searches them
export function growTracked(tracked, pages, max = TRACKED_MAX) {
  const all = new Map();
  // searches that reach the pages made from data (catalog/) are answered there already, thousands of them: they are not tracked
  for (const [path, p] of Object.entries(pages)) if (!isCatalog(path)) for (const q of p.queries) all.set(q.q, (all.get(q.q) || 0) + q.impressions);
  const keep = (list) => list.filter((t) => !t.auto || t.volume >= 100 || t.rivals || all.has(t.q));
  const keywords = keep(tracked.keywords), questions = keep(tracked.questions);
  const known = new Set([...keywords, ...questions].map((t) => t.q.toLowerCase()));
  const fresh = [...all].filter(([q]) => !known.has(q.toLowerCase()) && /^[\x20-\x7e]+$/.test(q)).sort((a, b) => b[1] - a[1]);
  for (const [q, n] of fresh.filter(([q, n]) => !isAssistant(q) && n >= 8).slice(0, 5)) if (keywords.length < max.keywords) keywords.push({ q, auto: true, seen: n });
  for (const [q, n] of fresh.filter(([q]) => isAssistant(q) && q.endsWith('?') && q.length <= 200).slice(0, 2)) if (questions.length < max.questions) questions.push({ q, auto: true, seen: n });
  return { ...tracked, keywords, questions };
}

// once a week, with a key: how many people make the searches we have no number for, and what else they search around the
// two biggest ones not asked about yet
export async function learnDemand({ anyapi, tracked, today, log, max = TRACKED_MAX.keywords }) {
  const stale = tracked.keywords.filter((k) => k.volume === undefined || (k.day && daysBetween(k.day, today) > 90));
  const known = stale.length ? await anyapi.demand(stale.map((k) => k.q)) : {};
  const keywords = tracked.keywords.map((k) => (known[k.q.toLowerCase()] ? { ...k, ...known[k.q.toLowerCase()] } : k));
  const seeds = keywords.filter((k) => k.volume >= 300 && !k.asked).sort((a, b) => b.volume - a.volume).slice(0, 2);
  for (const seed of seeds) {
    seed.asked = today;
    const found = Object.entries(await anyapi.suggest(seed.q)).filter(([q, d]) => d.volume >= 100 && (d.kd ?? 100) <= 30 && !isBrand(q) && isUsable(q) && !keywords.some((k) => k.q.toLowerCase() === q));
    for (const [q, d] of found.slice(0, 5)) if (keywords.length < max) keywords.push({ q, auto: true, ...d });
  }
  log(`search demand: ${Object.keys(known).length} numbers read, ${keywords.length - tracked.keywords.length} searches added; anyapi has cost $${anyapi.spent().toFixed(2)} this month`);
  return { ...tracked, keywords };
}

export async function measure({ gsc, nimble, anyapi, openings = async (t) => t, state, seeds, siteUrl, paths, today, log }) {
  const until = addDays(today, -LAG_DAYS), from = addDays(until, -27);
  const [pages, prev, ever] = await Promise.all([readPages(gsc, from, until), readPages(gsc, addDays(from, -28), addDays(from, -1)),
    gsc.query({ startDate: addDays(today, -480), endDate: today, dimensions: ['page'], dataState: 'all' })]);
  const everClicks = {};
  for (const r of ever) everClicks[pathOf(r.keys[0])] = (everClicks[pathOf(r.keys[0])] || 0) + r.clicks;
  log(`search console ${from} to ${until}: ${Object.keys(pages).length} pages seen`);
  const index = await inspect({ gsc, state, siteUrl, paths, today, log });

  let tracked = growTracked(withPages(state.read('tracked.json', seeds), seeds), pages);
  tracked = await openings(tracked);
  let ranks = state.read('ranks.json', {}), answers = state.read('answers.json', { day: null, rows: [] });
  const quietly = (work) => async (item) => { try { await work(item); } catch (err) { if (!(err instanceof BudgetSpent)) throw err; } };
  if (!answers.day || daysBetween(answers.day, today) >= 7) {
    // chatgpt and gemini through nimble; anyapi, when there is a key, adds the others and stands in for chatgpt
    const engines = { ...(nimble ? { chatgpt: nimble, gemini: nimble } : {}), ...(anyapi ? { perplexity: anyapi, 'google ai mode': anyapi, copilot: anyapi, ...(nimble ? {} : { chatgpt: anyapi }) } : {}) };
    const asks = tracked.questions.flatMap(({ q }) => Object.keys(engines).map((engine) => ({ engine, q }))), rows = [];
    await pool(asks, 8, quietly(async ({ engine, q }) => { const a = await engines[engine].answer(engine, q); if (a) rows.push({ engine, q, ...a }); }));
    if (asks.length && rows.length * 2 >= asks.length) answers = { day: today, rows, was: { day: answers.day, named: answers.rows.filter((r) => r.named).length, cited: answers.rows.filter((r) => r.cited).length, asked: answers.rows.length } };
    else if (asks.length) log(`ai answers: only ${rows.length} of ${asks.length} came back, trying again tomorrow`);
    if (anyapi) tracked = await learnDemand({ anyapi, tracked, today, log });
  }
  if (nimble) {
    const todo = [...tracked.keywords].sort((a, b) => String(ranks[a.q]?.day || '').localeCompare(String(ranks[b.q]?.day || ''))).filter((k) => ranks[k.q]?.day !== today).slice(0, RANKS_PER_DAY);
    await pool(todo, 6, quietly(async ({ q }) => { const r = await nimble.rank(q); if (r) ranks = { ...ranks, [q]: { ...r, day: today, was: ranks[q]?.rank ?? null } }; }));
  }
  ranks = Object.fromEntries(Object.entries(ranks).filter(([q]) => tracked.keywords.some((k) => k.q === q)));
  log(`google rank: ${Object.values(ranks).filter((r) => r.rank).length} of ${Object.keys(ranks).length} tracked searches on page one; ai answers (${answers.day}): named in ${answers.rows.filter((r) => r.named).length} of ${answers.rows.length}`);
  state.write('tracked.json', tracked); state.write('ranks.json', ranks); state.write('answers.json', answers);

  const sum = (all, k) => Object.values(all).reduce((n, p) => n + p[k], 0);
  const line = { day: today, clicks: sum(pages, 'clicks'), impressions: sum(pages, 'impressions'), indexed: paths.filter((p) => index[p]?.indexed).length, pages: paths.length,
    pageOne: Object.values(ranks).filter((r) => r.rank).length, tracked: Object.keys(ranks).length, named: answers.rows.filter((r) => r.named).length, cited: answers.rows.filter((r) => r.cited).length, asked: answers.rows.length };
  state.write('history.json', [...state.read('history.json', []).filter((h) => h.day !== today), line].slice(-800));
  const snapshot = { taken: today, window: [from, until], pages, prev, everClicks, index, tracked, ranks, answers };
  state.write(`snapshots/${today}.json`, snapshot);
  return snapshot;
}
