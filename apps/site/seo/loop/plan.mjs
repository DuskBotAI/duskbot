// picks the day's few changes. no model decides here: every action gets a score, the extra visits it could bring in 28
// days, so the same data always gives the same plan
import { isCatalog } from '../../catalog/config.js';
import { isForeign } from '../languages/words.mjs';
import { decide } from '../jobs/prune-report.mjs';
import { daysBetween, PACE } from './config.mjs';
import { familyOf, familyOfPage, isMoneyFamily, weigh } from './families.mjs';
import { isAssistant } from './measure.mjs';

// the share of people who click, by place on google's first page; beyond it almost nobody does
const CTR = [0.28, 0.15, 0.1, 0.07, 0.055, 0.045, 0.035, 0.03, 0.025, 0.02];
export const ctrAt = (position) => (!position ? 0 : position <= 10 ? CTR[Math.max(1, Math.round(position)) - 1] : position <= 20 ? 0.008 : position <= 30 ? 0.003 : 0.001);
// where a better page can realistically get to
const reachable = (position) => (position <= 10 ? Math.max(2, position / 2) : position <= 20 ? 7 : 10);

const STOP = new Set('a an and are as at be best but by can could do does for from get give good have how i if in into is it its me my of on one or our should so some than that the their them then there these they this to up use uses using want was we what when where which who why will with without work works would you your vs versus free app apps tool tools'.split(' '));
const SAME = { pricing: 'price', priced: 'price', cost: 'price', subscription: 'price', competitor: 'alternative' };
const stem = (word) => { const w = singular(word); return SAME[w] || w; };
const singular = (w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
// two words that name one product: claude code's price is not claude's price
const PRODUCTS = /\b(claude|gemini|grok|github|chatgpt) (code|cowork|cli|bot|copilot|agent|build|duet)\b/g;
export const tokens = (text) => [...new Set((String(text).toLowerCase().replace(PRODUCTS, '$1$2').match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map(stem))];
const share = (need, have) => (need.length ? need.filter((t) => have.has(t)).length / need.length : 0);

// what the site is about. a search with none of these words is not ours to answer
const TOPIC = new Set(tokens('ai agent bot assistant claude chatgpt gpt gemini grok openclaw codex manus lindy poke zapier n8n automation automate routine gmail slack notion github inbox cowork hermes composio mcp llm coworker employee cursor copilot perplexity opencode kimi antigravity devin supergrok muse genspark openrouter claudecode claudecowork geminicli grokbot githubcopilot chatgptagent grokbuild claudeduet'));
export const isOurs = (q) => tokens(q).some((t) => TOPIC.has(t));

const wordCache = new WeakMap();
const pageWords = (r) => { if (!wordCache.has(r)) wordCache.set(r, new Set(tokens([r.keyword, ...(r.keywords || []), r.title, r.h1, r.nav, ...(r.faq || []).map((f) => f.q)].join(' ')))); return wordCache.get(r); };
// a price, versus, best or alternatives search is only met by a page about just that: nothing in the page's address that
// the search does not say, no product in the search that the address leaves out, and for x vs y exactly the same names
const productsIn = (words) => words.filter((t) => TOPIC.has(t));
const sameWords = (a, b) => a.length === b.length && a.every((t) => b.includes(t));
function isAbout(r, need, family) {
  const about = tokens(r.path.split('/').at(-1).replace(/-/g, ' ')).filter((t) => family !== 'alternatives' || t !== 'alternative'), asked = need.filter((t) => family !== 'alternatives' || t !== 'alternative');
  const all = about.length > 0 && about.every((t) => asked.includes(t)) && asked.every((t) => !TOPIC.has(t) || about.includes(t));
  return family === 'versus' ? all && about.length === asked.length : all && about.length * 2 >= asked.length;
}
// a maker's price page lists every plan it sells, so a search for the price of one of them is met by it
const PLAN_WORDS = new Set(tokens('price plan pro plus max go ultra premium standard basic lite starter hobby team business enterprise individual personal student month monthly year yearly annual annually per 5x 20x upgrade buy usd dollar'));
const MAKER = { supergrok: 'grok' };
function sellsIt(r, need) {
  if (r.type !== 'plan-price') return false;
  const maker = tokens(r.path.split('/').at(-1).replace(/-/g, ' ')), asked = need.map((t) => MAKER[t] || t);
  return maker.every((t) => asked.includes(t)) && asked.every((t) => maker.includes(t) || PLAN_WORDS.has(t));
}
export function bestFit(q, records) {
  const need = tokens(q), family = familyOf(q), strict = isMoneyFamily(family);
  let best = { fit: 0, record: null };
  for (const r of records) { const fit = !strict ? share(need, pageWords(r)) : familyOfPage(r) === family && (isAbout(r, need, family) || (sameWords(productsIn(tokens(r.path.replace(/[/-]/g, ' '))), productsIn(need)) && (r.keywords || []).some((k) => sameWords(tokens(k), need)))) ? 1 : family === 'prices' && sellsIt(r, need) ? 0.9 : 0; if (fit > best.fit) best = { fit, record: r }; }
  return best;
}
const allWords = (r) => new Set(tokens([...pageWords(r), r.answer, JSON.stringify(r.sections || [])].join(' ')));
const fits = (q, fit) => fit >= (tokens(q).length >= 6 ? 0.55 : 0.75);

export const isQuestion = (q) => isAssistant(q) || /^(?:who|what|when|where|why|how|which|can|could|is|are|do|does|did|should|will)\b/i.test(q);
// a page answers a question when one of its own headings, questions or its opening covers the question's words
export function answers(r, q) {
  const need = tokens(q), parts = [r.title, r.h1, r.answer, ...(r.faq || []).map((f) => `${f.q} ${f.a}`), ...(r.sections || []).map((s) => `${s.h} ${s.md.slice(0, 400)}`)];
  return parts.some((p) => share(need, new Set(tokens(p))) >= 0.75);
}

// what a search could bring in 28 days from place `from` to place 5: its monthly volume, how likely a young site is to
// get there (from its difficulty), and a tenth of that, because volume tools disagree by ten times and more
const TRUST = 0.1;
export const chance = (kd) => Math.max(0.05, 1 - (kd ?? 30) / 40);
export const demandOf = (k, from) => (k.volume || 0) * chance(k.kd) * Math.max(0, ctrAt(5) - ctrAt(from)) * TRUST;
// "agent" and "agents" are one search to google and to the tools, so only the bigger number counts
const oncePerMeaning = (keywords) => { const by = new Map(); for (const k of keywords) { const key = tokens(k.q).sort().join(' '); if (!by.has(key) || (by.get(key).volume || 0) < (k.volume || 0)) by.set(key, k); } return [...by.values()]; };

const TYPE_HOME = { guide: '/guides', alternative: '/alternatives', comparison: '/vs', glossary: '/glossary' };
// page types the writer has a finished example of and that need nothing but words
const EXAMPLES = { guide: 1, pillar: 1, alternative: 1, comparison: 1, glossary: 1 };
const typeOf = (path) => Object.keys(TYPE_HOME).find((t) => path.startsWith(`${TYPE_HOME[t]}/`)) || null;
const SMALL = /^(?:an?|the|is|are|am|do|does|how|what|which|where|why|when|to|of|my|me|i|if|by|there|that|we|you|your|should|can|could|would|will|be)$/;
export function slugOf(q, type) {
  const words = (q.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !SMALL.test(w) && !(type === 'alternative' && /^(?:alternatives?|best|free)$/.test(w)));
  return words.slice(0, 7).join('-').replace(/(?:-(?:for|from|with|without|vs|in|on|and|or))+$/, '');
}
// what a rival is and does has to be known, or many people have to ask, before a page about it is worth trying
export function pageKind(q, products, volume = 0) {
  const known = volume >= 100 || products.some((p) => tokens(p).every((t) => tokens(q).includes(t)));
  if (/\balternatives?\b/i.test(q)) return known ? 'alternative' : null;
  if (/\b(?:vs|versus)\b/i.test(q)) return known ? 'comparison' : null;
  if (/^what (?:is|are) (?:an? )?\w+(?: \w+){0,2}\??$/i.test(q)) return 'glossary';
  return 'guide';
}

// groups of searches no page of ours fits
export function clusters(rows) {
  const out = [];
  for (const row of [...rows].sort((a, b) => b.weight - a.weight || a.q.localeCompare(b.q))) {
    const words = new Set(tokens(row.q));
    const family = familyOf(row.q), alike = family === 'versus' ? 0.99 : 0.5;
    const names = productsIn([...words]);
    const home = out.find((c) => { if (c.family !== family || (isMoneyFamily(family) && !sameWords(names, c.names))) return false; const both = [...words].filter((w) => c.words.has(w)).length; return both / (words.size + c.words.size - both) >= alike; });
    if (home) { home.rows.push(row); home.weight += row.weight; } else out.push({ head: row.q, family, names, words, rows: [row], weight: row.weight });
  }
  return out;
}

// how much an action kind has earned lately: 1 while nothing is judged, up when it wins, down when it loses
export function trackRecord(ledger, kind) {
  const judged = ledger.filter((e) => e.kind === kind);
  const won = judged.filter((e) => e.verdict === 'won').length, lost = judged.filter((e) => e.verdict === 'lost').length;
  return (2 * (won + 2)) / (won + lost + 4);
}

// a page rests for 28 days after a change so the change can be judged, and for 14 after a try that did not ship
export function resting(path, { ledger, tries, today, pace = PACE }) {
  const touched = (e) => e.path === path || e.from?.includes(path);
  if (ledger.some((e) => touched(e) && (daysBetween(e.reverted_at || e.live_at || e.at, today) < pace.pageRestDays || !e.verdict))) return true;
  return tries.some((t) => t.path === path && daysBetween(t.at, today) < pace.retryDays);
}

// the loop's snapshot in the shape the release gate and the prune rules read
export function gateSnapshot(snapshot, siteUrl) {
  const pages = {};
  for (const [p, s] of Object.entries(snapshot.index)) pages[siteUrl + p] = { indexed: s.indexed, coverage: s.coverage, impressions: snapshot.pages[p]?.impressions || 0, clicks: snapshot.pages[p]?.clicks || 0 };
  return { taken: snapshot.taken, pages };
}
// writing is how many new pages to write today, and why (stock.mjs); queue is the page factory's list
export function buildPlan({ snapshot, records, ledger, tries = [], growth, today, writing = { room: 0, why: '' }, queue = [], pace = PACE, products = [], planned = [], others = [], repriced = [], reasons = {} }) {
  const live = records.filter((r) => r.indexable), byPath = new Map(live.map((r) => [r.path, r])), known = new Set(records.map((r) => r.path));
  const rested = (r) => !resting(r.path, { ledger, tries, today, pace });
  const old = (r, days) => r.state.live_at && daysBetween(r.state.live_at, today) >= days;
  const at = (p) => snapshot.pages[p] || { impressions: 0, clicks: 0, position: 0, queries: [] };
  const missed = [...new Set((snapshot.answers?.rows || []).filter((a) => !a.named && !a.cited).map((a) => a.q))];
  const found = [], homed = new Set();
  const families = weigh({ records, pages: snapshot.pages, today });
  // a page's kind decides how much a change to it is worth, and whether more of them are written at all
  const add = (a) => {
    const family = a.family || (byPath.has(a.path) ? familyOfPage(byPath.get(a.path)) : 'guide'), f = families[family];
    if (a.kind === 'new' && f.stopped) return;
    const score = +(a.score * trackRecord(ledger, a.kind) * (a.kind === 'link' || a.kind === 'merge' ? 1 : f.weight)).toFixed(2); if (score > 0) found.push({ ...a, family, score });
  };
  const list = (rows) => rows.slice(0, 15).map(({ q, impressions, clicks, position, volume, kd }) => ({ q, impressions, clicks, position, volume, kd }));

  // each tracked search belongs to the page named for it, else to the page that fits it best
  const all = [...records, ...others], wanted = new Map(), homeless = [];
  for (const k of oncePerMeaning([...queue.filter((k) => k.q && k.volume).map((k) => ({ ...k, page: k.path })), ...(snapshot.tracked?.keywords || []).filter((o) => o.volume || o.rivals)])) {
    const fit = k.page ? null : bestFit(k.q, all), home = k.page || (fits(k.q, fit.fit) ? fit.record.path : null);
    if (!home) { homeless.push(k); continue; }
    const seen = at(home).queries.find((q) => q.q === k.q), place = snapshot.ranks?.[k.q]?.rank || (seen && Math.max(seen.position, 11)) || 0;
    if (!wanted.has(home)) wanted.set(home, { score: 0, queries: [] });
    const w = wanted.get(home);
    w.score += demandOf(k, place); w.queries.push({ q: k.q, volume: k.volume, kd: k.kd, position: place || undefined });
  }

  // a price moved today: its pages are put right today, whatever else waits
  for (const r of records.filter((o) => repriced.includes(o.path))) found.push({ kind: 'improve', path: r.path, family: familyOfPage(r), score: REPRICED, queries: list(at(r.path).queries), why: `something it states has changed${reasons[r.path] ? ` (${reasons[r.path]})` : ''}; put it right everywhere on the page and touch nothing else` });
  for (const r of live) {
    if (repriced.includes(r.path) || !rested(r) || !old(r, 14)) continue;
    const p = at(r.path), w = wanted.get(r.path);
    const climbing = p.impressions >= 30 && p.position >= 4 && p.position <= 30 ? p.impressions * (ctrAt(reachable(p.position)) - ctrAt(p.position)) : 0;
    if (climbing > 0 || w?.score > 1) {
      const why = [p.impressions ? `shown ${p.impressions} times at place ${p.position}, ${p.clicks} clicks` : 'not shown yet', ...(w?.score > 1 ? [`${w.queries.reduce((n, q) => n + q.volume, 0)} searches a month it could win`] : [])].join('; ');
      add({ kind: 'improve', path: r.path, score: climbing + (w?.score || 0), queries: list([...(w?.queries || []), ...p.queries]), why });
    }
    if (p.impressions >= 100 && p.position > 0 && p.position <= 8 && p.clicks / p.impressions < 0.4 * ctrAt(p.position)) {
      add({ kind: 'retitle', path: r.path, score: p.impressions * (0.7 * ctrAt(p.position) - p.clicks / p.impressions), queries: list(p.queries), why: `place ${p.position} but ${p.clicks} clicks from ${p.impressions} views` });
    }
    const words = p.queries.length ? allWords(r) : null, open = p.queries.filter((q) => isQuestion(q.q) && q.position <= 60 && share(tokens(q.q), words) >= 0.5 && !answers(r, q.q));
    for (const q of open) homed.add(q.q);
    const asked = missed.filter((q) => { const f = bestFit(q, live); return f.record === r && fits(q, f.fit) && !answers(r, q); });
    if (open.length || asked.length) {
      const score = open.reduce((n, q) => n + q.impressions * Math.max(0, ctrAt(3) - ctrAt(q.position)) + (isAssistant(q.q) ? 2 : 0), 0) + 2 * asked.length;
      add({ kind: 'answer', path: r.path, score, queries: list(open), questions: [...new Set([...open.map((q) => q.q), ...asked])].slice(0, 8), why: [open.length && `${open.length} searches it shows up for but does not answer`, asked.length && `${asked.length} tracked ai questions it could answer`].filter(Boolean).join('; ') });
    }
  }

  // links: a page google has not taken in gets one from related pages that google has
  for (const r of live) {
    const s = snapshot.index[r.path];
    if (!old(r, 14) || !s || s.indexed || !/not indexed|unknown to google/i.test(s.coverage || '') || !rested(r)) continue;
    const from = live.filter((o) => o !== r && snapshot.index[o.path]?.indexed && !(o.related || []).includes(r.path) && (o.related || []).length < 5 && rested(o))
      .map((o) => [(o.connectors || []).filter((c) => (r.connectors || []).includes(c)).length * 3 + (o.tags || []).filter((t) => (r.tags || []).includes(t)).length, o])
      .filter(([n]) => n > 0).sort((a, b) => b[0] - a[0] || at(b[1].path).impressions - at(a[1].path).impressions || a[1].path.localeCompare(b[1].path)).slice(0, 12).map(([, o]) => o.path);
    if (from.length >= 2) add({ kind: 'link', path: r.path, from, score: /crawled -/i.test(s.coverage) ? 0.3 : 0.6, why: `google says: ${(s.coverage || 'not indexed').toLowerCase()}` });
  }

  // the prune rules: a second look at day 60, a decision at day 120, and never a page anyone has clicked
  const refreshed = new Set(ledger.filter((e) => ['improve', 'answer'].includes(e.kind) && e.live_at).map((e) => e.path));
  for (const w of decide(live.map((r) => ({ ...r, refreshed: refreshed.has(r.path) })), gateSnapshot(snapshot, ''), growth.prune, today, '')) {
    const r = byPath.get(w.path);
    if (!rested(r) || (snapshot.everClicks[w.path] || 0) > 0 || w.days < growth.prune.refresh_day) continue;
    if (w.action.startsWith('refresh')) add({ kind: 'improve', path: w.path, score: 0.4, queries: list(at(w.path).queries), why: `${w.why} (its one refresh)` });
    if (w.action === 'merge or take down') { const to = mergeTarget(r, live, snapshot); if (to) add({ kind: 'merge', path: w.path, to, score: 0.5, why: `${w.why}; ${to} covers its topic` }); }
  }

  // new pages: the ones named for tracked searches first, then groups of searches nothing of ours fits
  const free = (path) => !known.has(path) && !resting(path, { ledger, tries, today, pace });
  const typeNamed = new Map(queue.filter((k) => k.type in EXAMPLES).map((k) => [k.path, k.type]));
  for (const [path, w] of wanted) if (free(path) && (typeOf(path) || typeNamed.get(path)) && w.score > 1) add({ kind: 'new', family: familyOf(w.queries[0].q), type: typeOf(path) || typeNamed.get(path), path, score: w.score, queries: list(w.queries), questions: w.queries.map((q) => q.q).filter(isQuestion), why: `${w.queries.reduce((n, q) => n + q.volume, 0)} searches a month and no page for them` });
  const loose = new Map(), ours = isOurs;
  const note = (q, weight, extra = {}) => loose.set(q, { q, ...loose.get(q), ...extra, weight: (loose.get(q)?.weight || 0) + weight });
  // a search answered by a page in another language (seo/languages) needs no english page
  for (const [path, p] of Object.entries(snapshot.pages)) if (!isForeign(path) && !isCatalog(path)) for (const q of p.queries) if (!homed.has(q.q) && ours(q.q) && tokens(q.q).length >= 2 && !fits(q.q, bestFit(q.q, all).fit)) note(q.q, q.impressions * ctrAt(5) + (isAssistant(q.q) ? 2 : 0), { impressions: q.impressions, position: q.position });
  for (const k of homeless) if (ours(k.q)) note(k.q, demandOf(k, 0) + (k.rivals || 0) * 1.5, { volume: k.volume, kd: k.kd });
  for (const q of missed) if (!fits(q, bestFit(q, all).fit)) note(q, 1);
  for (const c of clusters([...loose.values()])) {
    const type = pageKind(c.head, products, c.rows[0].volume), slug = slugOf(c.head, type), path = `${TYPE_HOME[type]}/${slug}`;
    if (!type || !slug || !free(path) || planned.includes(path) || c.weight < (c.rows.length > 1 ? 1.5 : 3) || wanted.has(path)) continue;
    add({ kind: 'new', family: c.family, type, path, score: c.weight, queries: list(c.rows), questions: c.rows.map((x) => x.q).filter(isQuestion).slice(0, 8), why: [`${c.rows.length} searches no page of ours fits`, ...(c.rows.some((r) => r.volume) ? [`${c.rows.reduce((n, r) => n + (r.volume || 0), 0)} searches a month`] : [])].join(', ') });
  }

  found.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path) || a.kind.localeCompare(b.kind));
  return { actions: choose(found, writing.room, ledger, today, pace), found, writing, families };
}

const REPRICED = 10_000;
// what a page folds into: its app's page, else the closest page of its kind that google has
function mergeTarget(r, live, snapshot) {
  if (r.type === 'action') return live.find((o) => o.type === 'integration' && o.app?.toolkit === r.action?.toolkit)?.path || null;
  const near = live.filter((o) => o !== r && o.type === r.type && snapshot.index[o.path]?.indexed).map((o) => [share(tokens(r.keyword), pageWords(o)), o.path]).sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]))[0];
  return near && near[0] >= 0.6 ? near[1] : null;
}

// the best few, within the day's pace, one change per page
export function choose(found, newRoom, ledger, today, pace = PACE) {
  const done = (kinds) => ledger.filter((e) => e.at === today && kinds.includes(e.kind)).length;
  const left = { new: newRoom, improved: pace.improvePerDay - done(['improve', 'retitle', 'answer', 'link', 'merge']), link: pace.linkPerDay - done(['link']), merge: pace.mergePerDay - done(['merge']) };
  const used = new Set(), actions = [];
  const touches = (a) => [a.path, ...(a.from || []), ...(a.to ? [a.to] : [])];
  const fitsDay = (a) => (a.kind === 'new' ? left.new > 0 : left.improved > 0 && (left[a.kind] ?? 1) > 0) && !touches(a).some((p) => used.has(p));
  const take = (a) => { if (!fitsDay(a)) return; actions.push(a); touches(a).forEach((p) => used.add(p)); if (a.kind === 'new') left.new--; else { left.improved--; if (a.kind in left) left[a.kind]--; } };
  // pages with a wrong price are all put right today, on top of the day's pace
  for (const a of found.filter((o) => o.score >= REPRICED).slice(0, 10)) if (!touches(a).some((p) => used.has(p))) { actions.push(a); touches(a).forEach((p) => used.add(p)); }
  for (const a of found) if (a.kind !== 'link') { if (a.kind === 'new' || left.improved > 1) take(a); }
  // a link costs nothing and never wins on score, so the day's last place is kept for one, from pages not changed today
  for (const a of found) if (a.kind === 'link') { const from = a.from.filter((p) => !used.has(p)).slice(0, 3); if (from.length >= 2) take({ ...a, from }); }
  for (const a of found) if (a.kind !== 'link') take(a);
  return actions;
}
