// once a week: what rivals win that we have no page for. with an anyapi key it reads the searches and pages that bring them
// visits; without one it reads their public sitemaps and takes the topics several of them write about
import { daysBetween, omit, RIVAL_SITES, TRACKED_MAX } from './config.mjs';
import { familyOf, isMoneyFamily } from './families.mjs';
import { isBrand, isUsable } from './measure.mjs';

const NAMES = RIVAL_SITES.map((s) => s.split('.')[0]).filter((n) => n.length > 4);
// a rival's own name in a search is theirs, unless people compare or look for something else
const theirs = (q) => NAMES.some((n) => q.replace(/\s/g, '').includes(n)) && !['versus', 'alternatives'].includes(familyOf(q));
const wanted = (q) => q.length <= 80 && /^[a-z0-9 .+-]+$/.test(q) && isUsable(q) && !isBrand(q) && !theirs(q) && isMoneyFamily(familyOf(q));

// "https://a.com/blog/claude-code-vs-codex" says "claude code vs codex"
export function topicOf(url) {
  const last = decodeURIComponent(new URL(url).pathname).split('/').filter(Boolean).at(-1) || '';
  const q = last.toLowerCase().replace(/\.html?$/, '').replace(/-(?:20\d\d)\b/, '').replace(/-/g, ' ').trim();
  return q.split(' ').length <= 6 && wanted(q) ? q : null;
}
export async function readSitemap(site, fetchImpl = fetch) {
  const get = async (u) => { const r = await fetchImpl(u, { signal: AbortSignal.timeout(20_000) }); return r.ok ? r.text() : ''; };
  const locs = (xml) => [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]\s]+)/g)].map((m) => m[1]);
  const inside = (u) => { try { const h = new URL(u).hostname; return h === site || h.endsWith(`.${site}`); } catch { return false; } };
  const first = await get(`https://${site}/sitemap.xml`), list = locs(first).filter(inside);
  if (!/<sitemapindex/.test(first)) return list.slice(0, 20_000);
  return (await Promise.all(list.slice(0, 12).map((u) => get(u).catch(() => '')))).flatMap(locs).filter(inside).slice(0, 20_000);
}

export async function findOpenings({ state, anyapi, tracked, today, log, ours, fetchImpl = fetch }) {
  const was = state.read('openings.json', { day: null, next: 0, found: [] });
  if (was.day && daysBetween(was.day, today) < 7) return tracked;
  const known = new Set(tracked.keywords.map((k) => k.q.toLowerCase())), found = [], kinds = {};
  if (anyapi) {
    for (let i = 0; i < 3; i++) {
      const site = RIVAL_SITES[(was.next + i) % RIVAL_SITES.length], [keywords, pages] = await Promise.all([anyapi.rankedKeywords(site), anyapi.topPages(site)]);
      for (const k of keywords) if (wanted(k.q) && ours(k.q) && k.volume >= 200 && (k.kd ?? 100) <= 30 && !known.has(k.q)) found.push({ ...k, from: site });
      for (const p of pages) { const f = familyOf(p.url.replace(/[/-]/g, ' ')), t = (kinds[f] ??= { pages: 0, visits: 0 }); t.pages++; t.visits += p.visits; }
    }
  } else {
    const by = new Map(), read = await Promise.all(RIVAL_SITES.map(async (site) => [site, await readSitemap(site, fetchImpl).catch(() => [])]));
    for (const [site, urls] of read) for (const u of urls) { let q; try { q = topicOf(u); } catch { q = null; } if (q && ours(q) && !known.has(q)) by.set(q, (by.get(q) || new Set()).add(site)); }
    for (const [q, sites] of by) if (sites.size >= 2) found.push({ q, rivals: sites.size, from: [...sites].join(', ') });
  }
  const best = [...new Map(found.map((k) => [k.q, k])).values()].sort((a, b) => (b.volume || 0) - (a.volume || 0) || (b.rivals || 0) - (a.rivals || 0) || a.q.localeCompare(b.q)).slice(0, 10);
  const keywords = [...tracked.keywords];
  for (const k of best) if (keywords.length < TRACKED_MAX.keywords) keywords.push({ ...omit(k, ['from']), auto: true, ...(k.volume ? { day: today } : {}) });
  state.write('openings.json', { day: today, next: (was.next + 3) % RIVAL_SITES.length, found: best, kinds });
  log(`openings from rivals: ${best.length ? best.map((k) => k.q).join(', ') : 'none new'}`);
  return { ...tracked, keywords };
}
