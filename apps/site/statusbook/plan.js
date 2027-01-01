// which pages a service has earned. a part, a month or a notice gets one only when it has something of its own to say
import { typed, fullName, noticeTitle } from './words.js';
import { DAY, MIN, dayStart, monthOf, monthStart, monthEnd, partsOf, noticesOf, nameMap, knownFrom, lengthOf } from './facts.js';

export const RULES = {
  part: { notices: 3, most: 40 },       // named in at least this many notices, and not simply in all of them
  month: { notices: 3 },                // or two when one of them was major
  incident: { words: 170, updates: 2, minutes: 45, keepDays: 400 },
};
const slug = (n, most = 60) => { const s = String(n).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return s.length <= most ? s : s.slice(0, most).replace(/-[^-]*$/, ''); };
// what every company writes says nothing about this one
const STOCK = /(?:this incident has been resolved|(?:we are|we're|our team is) (?:currently |continuing to |still )?(?:investigat|monitor|work)\w*[^.]*|a fix has been implemented[^.]*|the issue has been identified[^.]*|(?:we |we'll |we will )?(?:appreciate|apologi[sz]e|thank you)[^.]*|we (?:will|'ll) (?:provide|share|post)[^.]*|the issue has been resolved|all systems (?:are )?operational)[.!]?/gi;
export const ownWords = (i) => i.up.reduce((n, u) => n + String(u[2]).replace(STOCK, ' ').replace(/\s+/g, ' ').trim().length, 0);
const grave = (i) => i.impact === 'major' || i.impact === 'critical';
export function worthReading(i, now) {
  if (i.m || now - i.at > RULES.incident.keepDays * DAY || i.up.length < RULES.incident.updates) return false;
  const long = i.end === null ? (now - i.at) / MIN : lengthOf(i) || 0;
  return ownWords(i) >= RULES.incident.words && (grave(i) || long >= RULES.incident.minutes);
}

// the first day from which the lists have everything: older notices are dropped one by one
export const wholeFrom = (from, now) => Math.max(dayStart(from), now - RULES.incident.keepDays * DAY);

// siblings: other services on the same feed that are about a part of it (gmail beside google workspace). a notice has one page,
// at the narrowest service it is about, and a part with a service of its own has none here
// keep: this service's released pages, and p:<id> for a part that had another name then. such a part has its page even when no notice
// names it any more
export function planOf(s, d, now, siblings = [], keep = new Set()) {
  const list = noticesOf(s, d), names = nameMap(d), from = knownFrom(d), parts = new Map(), spare = new Map(), months = new Map(), incidents = new Map(), bySlug = new Map();
  const inside = (o, p) => o.only.includes(p.id) || o.only.includes(`group:${p.group}`), taken_ = (p) => !s.only && siblings.some((o) => o.only && inside(o, p)), rank = (o) => (o.only ? 1e9 : 0) + (o.vol || 0), above = siblings.filter((o) => o !== s && rank(o) > rank(s)).sort((a, b) => rank(b) - rank(a)), byId = new Map((d.parts || []).map((p) => [p.id, p]));
  const ownerOf = (i) => (i.p?.length ? above.find((o) => !o.only || i.p.some((id) => o.only.includes(id) || (byId.has(id) && inside(o, byId.get(id))))) : null);
  // ---- parts ----
  const named = list.filter((i) => i.p?.length), own = partsOf(s, d), seen = new Set(), taken = new Set(), heads = new Set(), labels = new Set();
  if (own && own.length > 2) {
    const count = new Map(own.map((p) => [p.id, []])); for (const i of named) for (const p of i.p) count.get(p)?.push(i);
    const twinOf = (p) => (own.some((q) => q !== p && q.name === p.name) && p.group ? `${p.group} ${p.name}` : p.name), said = (p) => Boolean(s.names?.[p.name]) || typed(s.name || '', twinOf(p));
    // the ones people would type go first, so host names never take their place
    const some = own.map((p) => ({ p, list: count.get(p.id), typed: said(p) })).filter((x) => x.list.length), all = some.filter((x) => x.list.length >= RULES.part.notices && x.list.length < named.length * 0.97).sort((a, b) => b.typed - a.typed || b.list.length - a.list.length);
    // an address that was good once stays good: a part that no longer earns a page still answers, unlisted and unlinked
    const bare = keep.size ? own.filter((p) => !count.get(p.id).length).map((p) => ({ p, list: [], stay: keep.has(`p:${p.id}`) })) : [];
    for (const x of [...some, ...bare]) for (const at of [slug(x.p.name.replace(/\s*\([^)]*\)/g, '')), slug(twinOf(x.p))]) if (at && !spare.has(at) && (x.list.length || x.stay || keep.has(at)) && !/^\d{4}-\d{2}/.test(at) && !s.elsewhere?.has(x.p.name) && !taken_(x.p)) spare.set(at, { id: x.p.id, slug: at, place: 0, n: x.list.length, at: x.list[0]?.at || 0 });
    for (const x of all) {
      if (parts.size >= RULES.part.most) break;
      // parts that always fail together would be the same page twice: the first one stands for them
      const mark = x.list.map((i) => i.id).join(); if (seen.has(mark)) continue;
      // the part another page of ours is already about keeps that page (s.elsewhere: its name to the address)
      if (s.elsewhere?.has(x.p.name) || taken_(x.p) || [s.name, s.also].some((n) => n && n.toLowerCase() === x.p.name.toLowerCase()) || /^(?:others?|misc\w*|general|all|various|test\w*|n\/a)$/i.test(x.p.name)) continue;
      const twin = own.some((q) => q !== x.p && q.name === x.p.name), short = slug(x.p.name.replace(/\s*\([^)]*\)/g, '')), full = slug(twin && x.p.group ? `${x.p.group} ${x.p.name}` : x.p.name), at = !twin && short.length > 1 && !taken.has(short) ? short : full;
      // two long names that only differ at their end would read the same in a title
      const head = at.slice(0, 34), label = fullName({ name: '', ...s }, x.p, own).toLowerCase(); if (!at || taken.has(at) || heads.has(head) || labels.has(label) || /^\d{4}-\d{2}/.test(at)) continue; seen.add(mark); taken.add(at); labels.add(label); if (at.length >= 34) heads.add(head);
      parts.set(at, { id: x.p.id, slug: at, place: 1 + some.filter((y) => y.list.length > x.list.length).length, typed: x.typed, n: x.list.length, at: x.list[0].at });
    }
  }
  // ---- months ----
  if (from !== null && from !== undefined) {
    const by = new Map(); for (const i of list) { const m = monthOf(i.at); if (!by.has(m)) by.set(m, []); by.get(m).push(i); }
    for (const [m, l] of by) if (monthStart(m) >= wholeFrom(from, now) && (l.length >= RULES.month.notices || (l.length === 2 && l.some(grave)))) months.set(m, { month: m, n: l.length, at: Math.max(...l.map((i) => i.end ?? now)), over: monthEnd(m) <= now });
  }
  // ---- notices ----
  const first = new Map();
  for (const i of list) if (worthReading(i, now)) {
    const base = `${new Date(i.at).toISOString().slice(0, 10)}-${slug(i.title, 56) || 'notice'}`; const head = noticeTitle({ name: s.name || '' }, i).toLowerCase(), at = first.get(head) || (bySlug.has(base) ? null : base); if (!at) continue; first.set(head, at);
    // the same words (or nearly) twice on one day: one page is enough, the one that says more
    if (bySlug.has(at)) { const was = list.find((x) => x.id === bySlug.get(at)); if (ownWords(was) >= ownWords(i)) continue; incidents.delete(was.id); }
    const other = ownerOf(i); if (other) { incidents.set(i.id, { slug: at, owner: other.id }); continue; }
    bySlug.set(at, i.id); incidents.set(i.id, { slug: at, at: i.up[0]?.[0] || i.at, began: i.at, grave: grave(i) });
  }
  return { parts, spare, partById: new Map([...parts.values()].map((p) => [p.id, p])), months, incidents, bySlug, names, total: list.length, named: named.length };
}

// expected search visits a month. demand is how often people ask for a service being down, its status or an outage (measured
// for about 230 of them in december 2026, worked out from how well known the name is for the rest); a page of ours can hope for a
// small share of that, a part, a month or an old notice for a smaller one
export const SHARE = { service: 0.03, pair: 0.004, part: 0.0045, month: 0.0012, incident: 0.0008 };
export function scoreOf(kind, demand, x, now) {
  // a little-known service whose company never posted a notice has a page that works, and too little on it to offer to search engines
  if (kind === 'service') return x.n ? demand * SHARE.service : demand < 40 ? 0 : demand * SHARE.service * 0.6;
  if (kind === 'pair') return demand * SHARE.pair;
  // a part nobody would type has a page for whoever follows a link, and is never offered to search engines
  if (kind === 'part') return x.typed === false ? 0 : demand * SHARE.part * (0.4 + 1.6 * x.share);
  const age = Math.max(0, now - x.at) / DAY;
  if (kind === 'month') return demand * SHARE.month * Math.exp(-age / 120) * (0.6 + Math.min(1.4, x.n / 15));
  return demand * SHARE.incident * Math.exp(-age / 45) * (x.grave ? 1.5 : 0.8);
}
