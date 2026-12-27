// the links in the text of the seo pages. every indexable page gets at least MIN_BODY_LINKS links from the bodies of other
// pages on its own subject: links a record already makes count, and the rest are added as short "see also" lines under the
// section of the linking page that comes closest to the target's subject.
export const MIN_BODY_LINKS = 3;
// see also links a page aims to carry, and the most it may carry when that is what it takes to reach the minimum above
const OWN = 2, MOST = 6;

const STOP = new Set('a an and are as at be bot bots by can do does for from get how in into is it its of on one or out that the them this to use using vs what when which who why with without you your ai app apps add bring copy create data delete dusk export free setup fetch find insert list move query replace retrieve search send set update upsert'.split(' '));
const stem = (w) => (w.length > 4 ? w.replace(/(?:ies)$/, 'y').replace(/(?<!s)s$/, '') : w);
const tokens = (text) => (String(text || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);

// how much a page is about each word: its tags, search words, name and apps, not its whole text
function subject(r) {
  const out = new Map(), add = (text, weight) => { for (const w of tokens(text)) out.set(w, Math.max(out.get(w) || 0, weight)); };
  for (const t of r.tags || []) add(t, 3);
  add(r.keyword, 3); add(r.nav, 3); add(r.h1, 2);
  for (const c of r.connectors || []) add(c, 2);
  for (const k of r.keywords || []) add(k, 1);
  return out;
}

export function closeness(records) {
  const subjects = new Map(records.map((r) => [r, subject(r)])), seen = new Map();
  for (const s of subjects.values()) for (const w of s.keys()) seen.set(w, (seen.get(w) || 0) + 1);
  const rare = (w) => Math.log(1 + records.length / seen.get(w));
  const size = new Map([...subjects].map(([r, s]) => [r, Math.sqrt([...s].reduce((n, [w, v]) => n + (v * rare(w)) ** 2, 0)) || 1]));
  return (a, b) => {
    const x = subjects.get(a), y = subjects.get(b);
    let dot = 0, common = [];
    for (const [w, v] of x) if (y.has(w)) { dot += v * y.get(w) * rare(w) ** 2; common.push(w); }
    // one word in common is often two meanings of it (a database migration, moving to another app),
    // unless it is what the target is named after
    if (common.length === 1 && !tokens(b.path).includes(common[0])) dot *= 0.4;
    // pages about one connected app belong together even when their words differ
    const app = (a.connectors || []).some((c) => (b.connectors || []).includes(c)) ? 0.12 : 0;
    const named = (a.related || []).includes(b.path) ? 0.5 : (b.related || []).includes(a.path) ? 0.25 : 0;
    return dot / (size.get(a) * size.get(b)) + app + named;
  };
}

// the seo pages an article links to in its own text: not its breadcrumb, its "read next" cards or its call to action
export function bodyLinks(html) {
  const article = /<article\b[^>]*>([\s\S]*)<\/article>/.exec(html)?.[1] ?? html;
  const text = article.replace(/<p class="crumb">[\s\S]*?<\/p>/g, '').replace(/<section class="seo-related[\s\S]*?<\/section>/g, '').replace(/<aside class="seo-cta[\s\S]*?<\/aside>/g, '');
  return new Set([...text.matchAll(/<a href="(\/[^"#?]*)/g)].map((m) => m[1].replace(/(.)\/$/, '$1')));
}

// who links to whom: pages is [{ record, links }], links being what its body already links to. returns record -> records
export function linkPlan(pages) {
  const records = pages.map((p) => p.record), near = closeness(records), added = new Map(records.map((r) => [r, []]));
  const has = new Map(pages.map((p) => [p.record, new Set(p.links)])), inbound = new Map(records.map((r) => [r, 0]));
  for (const p of pages) for (const r of records) if (r !== p.record && p.links.has(r.path)) inbound.set(r, inbound.get(r) + 1);
  const free = (from, to, most) => from !== to && added.get(from).length < most && !has.get(from).has(to.path);
  const link = (from, to) => { added.get(from).push(to); has.get(from).add(to.path); inbound.set(to, inbound.get(to) + 1); };
  // the most isolated page picks first, one link at a time
  for (;;) {
    const short = records.filter((r) => inbound.get(r) < Math.min(MIN_BODY_LINKS, records.length - 1)).sort((a, b) => inbound.get(a) - inbound.get(b) || a.path.localeCompare(b.path));
    if (!short.length) break;
    let moved = false;
    for (const to of short) {
      const best = (most) => records.filter((from) => free(from, to, most)).map((from) => [near(from, to) - added.get(from).length * 0.02, from]).sort((a, b) => b[0] - a[0] || a[1].path.localeCompare(b[1].path))[0];
      const pick = best(MOST);
      if (pick) { link(pick[1], to); moved = true; }
    }
    if (!moved) break;
  }
  for (const from of records) while (added.get(from).length < OWN) {
    const next = records.filter((to) => free(from, to, OWN)).map((to) => [near(from, to), to]).filter(([s]) => s > 0.2).sort((a, b) => b[0] - a[0] || a[1].path.localeCompare(b[1].path))[0];
    if (!next) break;
    link(from, next[1]);
  }
  return added;
}

// which of a page's sections (as plain text) a link belongs under: the one sharing most of the target's subject
export function closestSection(texts, target) {
  const about = subject(target);
  const score = texts.map((t) => { const words = new Set(tokens(t)); return [...about].reduce((n, [w, v]) => n + (words.has(w) ? v : 0), 0); });
  const top = Math.max(...score);
  return top > 0 ? score.indexOf(top) : texts.length - 1;
}
