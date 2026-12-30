// the status family: about two thousand services, each read from its company's own status page. this file ties the parts
// together: the store (book.js), what a service has earned (plan.js), the pages (render.js). README.md has the rest
import fs from 'node:fs';
import path from 'node:path';
import { BUDGET, createBook, MIN, DAY } from './book.js';
import { stateOf, loudest, loudAt, noticesOf, knownFrom, daysOf, depth, record, dayStart, monthOf, monthStart, monthEnd } from './facts.js';
import { planOf, scoreOf } from './plan.js';
import { createPages, worthComparing, serviceJson, serviceRss, serviceIcs, code, FRONT, CATS, SITE } from './render.js';
import { createBots, badge } from './draw.js';
import { SHORT, answer, its } from './words.js';
import { SERVICES as OLD } from '../status/catalog.js';
import { stateOf as oldState, incidentsFor } from '../status/compute.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const hash = (t) => { let a = 5381; for (let i = 0; i < t.length; i++) a = ((a * 33) ^ t.charCodeAt(i)) >>> 0; return a.toString(36); };
const breathe = () => new Promise((r) => { setImmediate(r); });
const FINE = new Set(['up', 'mostly', 'quiet']), OLD_FILES = ['ai-status.json', 'ai-status-preview.json'];

export function prepare({ sources, services }, names = {}) {
  const old = new Map(OLD.map((s) => [s.id, s]));
  // parts that already have a page of their own (/is-claude-code-down): the ones that decide that page's answer
  const elsewhere = (src) => { const m = new Map(); for (const o of OLD) if (o.source.length === 1 && o.source[0] === src) for (const p of o.parts) if (p.core) for (const n of p.feed || [p.name]) if (!m.has(n)) m.set(n, o.path); return m.size ? m : undefined; };
  return services.map((s) => { const low = s.low || s.name.toLowerCase(), vendor = s.vendor || low, before = s.legacy && old.get(s.legacy); return { ...s, low, vendor, vendorName: s.vendor && s.vendor !== low ? s.vendor.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s.name, officialName: s.vendor && s.vendor !== low ? s.vendor.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s.name, from: s.from || `${its(vendor)} status page`, tier: sources[s.src].t || 3, vol: s.vol || 10, elsewhere: elsewhere(s.src), names: names[s.src], ...(before ? { path: before.path, bot: before.bot } : {}) }; });
}

export function createFamily({ dataDir, siteData = path.join(dataDir, '..', '..'), siteUrl = SITE, asset = (f) => f, log = console, now = Date.now, registry = read('./services.json'), rivals = read('./pairs.json'), nice = read('./names.json'), kit = read('./bots.json'), fetch, budget, state = () => 'stock', released = { paths: () => [], mark: 0 } }) {
  // the five the older pages read once a minute already (status/poller.js): their answers are taken from its file, not asked for twice
  const MIRRORED = new Set(['openai', 'claude', 'perplexity', 'replit', 'mistral'].filter((id) => registry.sources[id] && siteData));
  const services = prepare(registry, nice), byId = new Map(services.map((s) => [s.id, s])), bySource = new Map();
  for (const s of services) { if (!bySource.has(s.src)) bySource.set(s.src, []); bySource.get(s.src).push(s); }
  // the rules for a page (how many notices, how many days on record) decide what may go out. once it is out it stays: it answers, and it stays
  // in its sitemap, for as long as there is something it is about. or a page would come and go as notices grow old
  const out = (p) => state(p) === 'released', NONE = new Set(), MONTH = /^\d{4}-\d{2}$/, NOTICE = /^\d{4}-\d{2}-\d{2}-/;
  const kept = (() => { let mark = {}, by = new Map(); return (id) => { if (released.mark !== mark) { mark = released.mark; by = new Map(); for (const p of released.paths()) { const m = /^\/status\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/.exec(p); if (m) { if (!by.has(m[1])) by.set(m[1], new Set()); by.get(m[1]).add(m[2] || ''); } } } return id === undefined ? by : by.get(id) || NONE; }; })();
  // the notices the released months and notices of a feed are about
  function pinned(id, d) {
    const days = new Set(), ids = new Set(); for (const s of bySource.get(id) || []) for (const slug of kept(s.id)) { if (MONTH.test(slug)) days.add(slug); else if (NOTICE.test(slug)) { days.add(slug.slice(0, 10)); const key = d.moved?.[`${s.id}/${slug}`]; if (key?.startsWith('i:')) ids.add(key.slice(2)); } }
    return days.size ? (i) => { const day = new Date(i.at).toISOString(); return ids.has(i.id) || days.has(day.slice(0, 10)) || days.has(day.slice(0, 7)); } : null;
  }
  const css = asset('statusbook.css'), js = asset('statusbook.js'), bot = createBots(kit), counts = {}, sum = new Map(); let ready = false, polling = false;
  const book = createBook({ dir: dataDir, sources: registry.sources, now, log, extra: counts, budget, pinned, lead: (id) => (bySource.get(id) || []).some((s) => kept(s.id).size), mirrored: MIRRORED, top: new Set([...new Set([...services].sort((a, b) => b.vol - a.vol || a.id.localeCompare(b.id)).map((s) => s.src))].slice(0, BUDGET.openTop)), ...(fetch ? { fetch } : {}), onChange: changed });
  const FIVE = new Set(['openai', 'claude', 'perplexity', 'replit', 'mistral']); let readAt = 0, begunAt = 0;
  const okAt = (s) => book.meta.get(s.src).okAt, staleAfter = (s) => book.limitOf(s.src);
  const href = (s) => s.path || `/status/${s.id}`;

  // when the well-known ones opened a notice, to see what broke at the same time
  const watched = (() => { const seen = new Set(), out = []; for (const s of [...services].sort((a, b) => b.vol - a.vol)) { if (seen.has(s.src)) continue; seen.add(s.src); out.push(s); if (out.length >= 220) break; } return out; })(), isWatched = new Set(), near_ = { dirty: true, at: 0, list: [] };
  for (const s of watched) isWatched.add(s.id);

  // ---- what is kept in memory for each service ----
  // an address outlives the title or the part's name it was made of: when a company changes one, the old address is written down with
  // the notice or part it was about ({ "github/2026-11-25-title": "i:abc" }), and leads to where that is now
  const former = new Map();
  const whereIs = (s, p, key) => { const id = key.slice(2), x = key[0] === 'i' ? p.incidents.get(id) : p.partById.get(id); return x ? `/status/${x.owner || s.id}/${x.slug}` : null; };
  const before = new Map(), idsOf = (p) => new Map([...[...p.incidents].map(([id, x]) => [`i:${id}`, x.owner ? null : x.slug]), ...[...p.partById].map(([id, x]) => [`p:${id}`, x.slug])].filter(([, slug]) => slug));
  function remember(s, d, p) {
    const ids = idsOf(p), was = sum.get(s.id)?.ids || before.get(s.id); let news = false;
    if (was) for (const [key, slug] of was) if (ids.get(key) !== slug && !(key[0] === 'i' ? p.bySlug : p.parts).has(slug)) { const at = `${s.id}/${slug}`; if (d.moved?.[at] !== key) { const l = Object.entries({ ...d.moved, [at]: key }), hold = ([x]) => kept(x.slice(0, x.indexOf('/'))).has(x.slice(x.indexOf('/') + 1)); d.moved = Object.fromEntries([...l.filter((x) => !hold(x)).slice(-400), ...l.filter(hold)]); news = true; } }
    if (news && (polling || before.has(s.id))) book.put(s.src, d);
    for (const [at, key] of Object.entries(d.moved || {})) if (at.startsWith(`${s.id}/`)) { const to = whereIs(s, p, key); if (to) former.set(to, [...new Set([...(former.get(to) || []), `/status/${at}`])]); }
    return ids;
  }
  function work(s) {
    const d = book.get(s.src), t = now(), at = okAt(s), v = stateOf(s, d, { okAt: at, now: at || t, staleAfter: Infinity }), p = planOf(s, d, t, bySource.get(s.src), keepOf(s, d)), mine = noticesOf(s, d), from = knownFrom(d), ids = remember(s, d, p), stay = still(s, d, p);
    for (const x of stay) if (x.slug !== x.was) { const to = `/status/${s.id}/${x.slug}`; former.set(to, [...new Set([...(former.get(to) || []), `/status/${s.id}/${x.was}`])]); }
    const bad = (v.parts || []).filter((x) => x.state === 'down' || x.state === 'degraded').map((x) => [x.id, x.state]);
    sum.set(s.id, { ids, state: v.last, loudAt: loudAt(mine, t), open: v.open.toSorted((a, b) => loudFirst(b) - loudFirst(a)).slice(0, 3).map((i) => ({ id: i.id, title: i.title, at: i.at, end: null, impact: i.impact, stage: i.stage, up: i.up.length ? i.up.map((u) => [u[0], u[1]]) : [[i.at, '']] })), say: bad.length ? (bad.length === v.parts.length ? 'every part is marked as broken' : v.last === 'mostly' ? answer(s.low, { ...v, state: v.last })[1] : `${bad.length} of ${v.parts.length} parts have trouble`) : answer(s.low, { ...v, state: v.last })[1], strip: daysOf(mine, from, t).map(depth), day: Math.floor(t / DAY), last: mine[0]?.at || null, n: mine.length, from, r: ((x) => ({ known: x.known, count: x.count, touched: x.touched }))(record(mine, from, t)), starts: isWatched.has(s.id) ? mine.map((i) => { const x = p.incidents.get(i.id); return [i.at, x && !x.owner ? x.slug : '']; }) : null,
      rev: hash(JSON.stringify([v.last, bad, v.parts?.length, v.open.map((i) => [i.id, i.stage, i.impact, i.up[0]?.[0]]), mine[0]?.id, mine[0]?.end, d.planned?.length])),
      pages: { still: stay.map((x) => [x.slug, x.at, x.group]), parts: [...p.parts.values()].map((x) => [x.slug, x.n / Math.max(1, p.named), x.at, x.typed]), months: [...p.months.values()].map((x) => [x.month, x.n, x.at]), incidents: [...p.incidents.values()].filter((x) => !x.owner).map((x) => [x.slug, x.began, x.at, x.grave]) } });
  }
  // the released pages of a service that its lists would no longer give one, each at the address it has today: a page may have got another
  // name since it went out. add(f) is what the page is made of, with the notices that were kept aside for it (book.js)
  function still(s, d, p) {
    const out_ = [], t = now(), all = [...new Map([...(d.kept || []), ...d.inc].map((i) => [i.id, i])).values()].sort((a, b) => b.at - a.at), old = new Set((d.kept || []).map((i) => i.id)), whole = { ...d, inc: all };
    for (const was of kept(s.id)) {
      const key = d.moved?.[`${s.id}/${was}`], id = key?.slice(2);
      if (MONTH.test(was)) {
        const l = noticesOf(s, whole).filter((i) => monthOf(i.at) === was); if (!l.length || (p.months.has(was) && !l.some((i) => old.has(i.id)))) continue; const at = Math.max(...l.map((i) => i.end ?? t));
        out_.push({ was, slug: was, at, group: 'month', add: (f) => ({ ...f, d: { ...whole, full: false, from: monthStart(was) }, p: { ...f.p, months: new Map(f.p.months).set(was, { month: was, n: l.length, at, over: monthEnd(was) <= t }) } }) });
      } else if (NOTICE.test(was)) {
        if (key ? p.incidents.has(id) : p.bySlug.has(was)) continue; const one = key && all.find((i) => i.id === id), day = one ? dayStart(one.at) : Date.parse(`${was.slice(0, 10)}T00:00:00Z`);
        const q = planOf(s, { ...d, inc: all.filter((i) => i.at >= day && i.at < day + DAY) }, day + 30 * DAY, bySource.get(s.src)), it = key ? id : q.bySlug.get(was), x = q.incidents.get(it); if (!x || x.owner) continue;
        out_.push({ was, id: it, slug: x.slug, at: x.at, group: 'incident', add: (f) => ({ ...f, d: whole, p: { ...f.p, incidents: new Map(f.p.incidents).set(it, x), bySlug: new Map(f.p.bySlug).set(x.slug, it) } }) });
      } else if (was) { const x = key ? !p.partById.has(id) && [...p.spare.values()].find((y) => y.id === id && !p.parts.has(y.slug)) : !p.parts.has(was) && p.spare.get(was); if (x) out_.push({ was, id: x.id, slug: x.slug, at: x.at || okAt(s), group: 'part', add: (f) => f }); }
    }
    return out_;
  }
  // what planOf has to know of them: the addresses, and the parts that were renamed
  const keepOf = (s, d) => { const k = kept(s.id); return k.size ? new Set([...k, ...[...k].map((slug) => d.moved?.[`${s.id}/${slug}`]).filter((x) => x?.startsWith('p:'))]) : k; };
  // one with trouble, or with a notice nobody closed yet, is asked more often
  const heat = (id) => { book.meta.get(id).hot = (bySource.get(id) || []).some((s) => { const x = sum.get(s.id); return x && (x.open.length || ['down', 'degraded'].includes(x.state)); }); };
  function changed(id, moved) {
    const ok = book.meta.get(id)?.fails === 0;
    for (const s of bySource.get(id) || []) {
      if (moved || !sum.has(s.id)) try { work(s); } catch (err) { log.warn(`statusbook: ${s.id} could not be summed up (${err.message})`); }
      if (moved) { near_.dirty = true; heat(id); }
      if (ok) { const c = (counts[s.id] ||= [0, 0, 0]), t = now(); if (t - (c[2] || 0) >= 0.9 * book.usual(id)) { c[0]++; c[2] = t; if (FINE.has(sum.get(s.id)?.state)) c[1]++; } }
    }
  }
  // a strip is of the day it was made; on the next ones it moves along
  function stripOf(x) { const late = Math.floor(now() / DAY) - x.day; return late > 0 ? [...x.strip.slice(Math.min(90, late)), ...Array(Math.min(90, late)).fill(x.open.length ? 1 : 0)] : x.strip; }
  const loudFirst = (i) => (loudest([i], now()) ? 1 : 0), light = (s) => { const x = sum.get(s.id), at = okAt(s), stale = !at || now() - at > staleAfter(s); return { state: x && !stale ? x.state : 'unknown', last: x?.state || 'unknown', stale: Boolean(at) && stale, checkedAt: at || null, open: x?.open || [], say: x?.say }; };

  // ---- the pages the site had before (/is-claude-down and its kind) are watched by status/, once a minute. its file says how
  // they are, so both never disagree and nobody is asked twice ----
  let old = { at: 0, mark: '', views: new Map(), file: null };
  function older() {
    if (now() - old.at < 20_000) return old.views; old.at = now();
    let best = null; for (const f of siteData ? OLD_FILES : []) { const full = path.join(siteData, f), st = fs.statSync(full, { throwIfNoEntry: false }); if (st && (!best || st.mtimeMs > best.t)) best = { full, t: st.mtimeMs, mark: `${full}:${st.mtimeMs}` }; }
    if (!best || best.mark === old.mark) { if (!best) old.views = new Map(); return old.views; }
    try {
      const kept = JSON.parse(fs.readFileSync(best.full, 'utf8')), views = new Map();
      for (const s of OLD) {
        const src = s.source.map((id) => kept.sources?.[id]).filter(Boolean); if (src.length !== s.source.length) continue;
        const one = src.length === 1 ? src[0] : { checkedAt: Math.min(...src.map((x) => x.checkedAt || 0)), parts: null, incidents: src.flatMap((x) => x.incidents), from: null };
        const v = oldState(s, one, one.checkedAt || 0), last = incidentsFor(s, one.incidents).filter((i) => i.kind !== 'maintenance').sort((a, b) => b.at - a.at)[0];
        // the file is written when something moves and every ten minutes besides, so it may be older than the last check
        views.set(s.id, { at: one.checkedAt, state: v.last === 'up' && v.others.length ? 'mostly' : v.last, open: v.open.map((i) => ({ id: i.id, title: i.title, at: i.at, stage: '', up: [[i.at]] })), last: last?.at || null });
      }
      old = { ...old, mark: best.mark, views };
    } catch (err) { if (old.mark !== best.mark) log.warn(`statusbook: ${path.basename(best.full)} could not be read (${err.message})`); old.mark = best.mark; }
    return old.views;
  }
  const oldView = (x) => { const stale = !x.at || now() - x.at > 25 * MIN; return { state: stale ? 'unknown' : x.state, last: x.state, stale, checkedAt: x.at || null, open: x.open, say: '' }; };
  const OLD_CAT = { copilot: 'developer', 'claude-code': 'developer', codex: 'developer', cursor: 'developer' }, OLD_VOL = { chatgpt: 600000, gemini: 60000, grok: 60000, copilot: 14000, 'claude-code': 14000, codex: 9000, cursor: 5000, deepseek: 5000, openrouter: 1500, 'grok-bot': 300 };
  function rows() {
    const was = older(), out = [];
    for (const s of services) { const o = s.legacy && was.get(s.legacy), x = sum.get(s.id); if (!x) continue; out.push({ s, v: o ? oldView(o) : light(s), strip: stripOf(x), last: x.last, r: x.r, demand: s.vol }); }
    for (const s of OLD) if (!services.some((x) => x.legacy === s.id) && was.has(s.id)) { const o = was.get(s.id); out.push({ s: { id: s.id, name: s.name, low: s.name, cat: OLD_CAT[s.id] || 'ai', site: new URL(s.official).hostname, path: s.path, bot: s.bot, many: 0 }, v: oldView(o), strip: null, last: o.last, demand: OLD_VOL[s.id] || 500 }); }
    return out;
  }

  // the older reader's answers for the five it asks every minute, in our own shape. it writes its file when something moves and every
  // ten minutes. when the provider turns it away, we leave that provider alone at once: its pages come first
  const STAGE = { 'fix in, watching it': 'watching the fix' }; let mirroring = null, mirrorMark = '';
  function mirror() {
    try {
      let best = null; for (const f of MIRRORED.size ? OLD_FILES : []) { const full = path.join(siteData, f), st = fs.statSync(full, { throwIfNoEntry: false }); if (st && (!best || st.mtimeMs > best.t)) best = { full, t: st.mtimeMs }; }
      if (!best || `${best.full}:${best.t}` === mirrorMark) return; const kept = JSON.parse(fs.readFileSync(best.full, 'utf8')); mirrorMark = `${best.full}:${best.t}`;
      for (const id of MIRRORED) {
        const o = kept.sources?.[id]; if (!o) continue;
        // the older reader goes on writing its file while this one says nothing: it asks and is not answered
        if (o.error && best.t - (o.checkedAt || 0) > 20 * MIN) book.miss(id, Math.round(best.t), o.error);
        if (!o.checkedAt) continue;
        const parts = Array.isArray(o.parts) && o.parts.every((p) => p.id) ? o.parts : null, d = book.get(id), have = new Map(d.inc.map((i) => [i.id, i])), byName = new Map((parts || d.parts || []).map((p) => [p.name, p.id]));
        const inc = (o.incidents || []).filter((i) => i?.id && i.title && i.at).map((i) => { const p = (i.parts || []).map((n) => byName.get(n)).filter(Boolean); return { id: i.id, title: i.title, url: have.get(i.id)?.url || i.url, at: i.at, end: i.end ?? null, impact: i.impact || null, stage: STAGE[i.stage] || i.stage || '', p: p.length ? p : null, up: (i.updates || []).map((u) => [u.at, STAGE[u.stage] || u.stage || '', u.text || '']), ...(i.unsure ? { unsure: true } : {}), ...(i.kind === 'maintenance' ? { m: 1 } : {}) }; });
        book.take(id, { parts, inc }, o.checkedAt);
      }
      const refused = [...MIRRORED].filter((id) => /answered (?:429|403)/.test(kept.sources?.[id]?.error || ''));
      if (refused.length) for (const key of new Set(refused.map((id) => registry.sources[id].k))) book.rest(key, 60 * MIN, 'it turned the older pages away');
    } catch (err) { log.warn(`statusbook: the older reader's file could not be read (${err.message})`); }
  }

  // ---- who stands beside whom ----
  const cats = new Map(); for (const s of [...services].sort((a, b) => b.vol - a.vol || a.id.localeCompare(b.id))) { if (!cats.has(s.cat)) cats.set(s.cat, []); cats.get(s.cat).push(s); }
  // the ones that are out come first, in a ring, so each of them is linked by its neighbours; the others fill what is left
  function near(s, n) {
    const l = cats.get(s.cat), k = l.indexOf(s), pick = new Set(), ring = l.filter((o) => o === s || out(href(o))), m = ring.length, i = ring.indexOf(s), at = (d) => ring[(i + d + m * 3) % m];
    for (const o of [at(1), at(-1), at(2), ring[0], ring[1], ring[2], at(-2), at(3), at(-3), at(4), l[k + 1], l[k - 1], l[k + 2], l[0], l[1], l[2], l[k + 3], l[k - 2], l[3], l[4], l[5], l[6]]) if (o && o !== s) pick.add(o);
    return [...pick].slice(0, n).map((o) => ({ s: o, v: light(o) }));
  }
  function starts() {
    if (!near_.dirty || now() - near_.at < 10 * MIN) return near_.list;
    near_.list = watched.flatMap((s) => { const x = sum.get(s.id); return x ? x.starts.map(([t, slug]) => ({ s, t, slug })) : []; }).sort((a, b) => a.t - b.t); near_.dirty = false; near_.at = now(); return near_.list;
  }
  function beside(s, i) {
    const l = starts(), W = 45 * MIN; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].t < i.at - W) a = m + 1; else b = m; }
    const out = new Map(); for (let k = a; k < l.length && l[k].t <= i.at + W; k++) if (l[k].s.src !== s.src && !out.has(l[k].s.id)) out.set(l[k].s.id, l[k]);
    return [...out.values()].sort((x, y) => y.s.vol - x.s.vol).slice(0, 5).map((x) => ({ s: x.s, min: Math.round((x.t - i.at) / MIN), href: x.slug ? `/status/${x.s.id}/${x.slug}` : href(x.s) }));
  }

  // the pairs people choose between (pairs.json), the better known of the two first
  const pairs = new Map(), pairsBy = new Map(), first = (a, b) => (b.vol > a.vol || (b.vol === a.vol && b.id < a.id) ? [b, a] : [a, b]);
  for (const [x, y] of rivals) { const p = byId.get(x), q = byId.get(y); if (!p || !q || p === q || p.path || q.path) continue; const [a, b] = first(p, q), id = `${a.id}-vs-${b.id}`; if (pairs.has(id)) continue; const pair = { a, b, id, href: `/status/${id}` }; pairs.set(id, pair); for (const s of [a, b]) { if (!pairsBy.has(s.id)) pairsBy.set(s.id, []); pairsBy.get(s.id).push(pair); } }
  const good = (q) => { const x = sum.get(q.a.id), y = sum.get(q.b.id); return Boolean(x && y && worthComparing(x.r, y.r)); }, weight = (q) => Math.min(q.a.vol, q.b.vol), shown = (q) => good(q) || out(q.href);
  // the better known goes first, as things are today. a pair that is out keeps the order it went out with
  const turned = (q) => { const id = `${q.b.id}-vs-${q.a.id}`; return !out(q.href) && out(`/status/${id}`) ? { a: q.b, b: q.a, id, href: `/status/${id}` } : q; };
  const pairsOf = (s) => (pairsBy.get(s.id) || []).map(turned).filter(shown).sort((x, y) => weight(y) - weight(x)), topPairs = () => [...pairs.values()].map(turned).filter(good).sort((x, y) => weight(y) - weight(x)).slice(0, 14);

  const api = { rhythm: { ...BUDGET, ...budget }, pairsOf, topPairs, href, near, beside, watched: (t) => watched.filter((s) => { const x = sum.get(s.id); return x && x.from !== null && x.from !== undefined && x.from <= t; }).length, byId: (id) => byId.get(id), countOf: (c) => cats.get(c)?.length || 0, rev: (v) => v.rev || '', revAll: () => hash(services.map((s) => sum.get(s.id)?.state || '').join()),
    // said only after a week of our own checks
    every: (s) => book.every(s.src), proof: (s) => { const c = counts[s.id], m = book.meta.get(s.src); return c && c[0] >= 50 && now() - m.since > 7 * DAY ? { n: c[0], share: (Math.floor((c[1] / c[0]) * 1000) / 10).toFixed(1) } : null; } };
  const pages = createPages({ siteUrl, bot, api });
  function facts(s) {
    if (!sum.has(s.id)) work(s);
    const asked = book.want(s.src), d = book.get(s.src), m = book.meta.get(s.src), t = now(), v = stateOf(s, d, { okAt: m.okAt, now: t, staleAfter: staleAfter(s) }), p = planOf(s, d, t, bySource.get(s.src), keepOf(s, d));
    p.partCount = new Map(); for (const i of noticesOf(s, d)) for (const x of i.p || []) p.partCount.set(x, (p.partCount.get(x) || 0) + 1);
    v.rev = `${sum.get(s.id).rev}${v.stale ? 's' : ''}`;
    return { d, v, p, m, now: t, asked };
  }

  // a released pair that is no longer on our list of rivals
  const made = (id) => { if (!out(`/status/${id}`)) return null; for (let at = id.indexOf('-vs-'); at > 0; at = id.indexOf('-vs-', at + 1)) { const a = byId.get(id.slice(0, at)), b = byId.get(id.slice(at + 4)); if (a && b && a !== b && !a.path && !b.path) return { a, b, id, href: `/status/${id}` }; } return null; };
  // one of the two is gone: the other one, or the whole list
  const half = (id) => ({ redirect: href(id.split('-vs-').map((x) => byId.get(x)).filter(Boolean).sort((a, b) => b.vol - a.vol)[0] || { path: FRONT }), temporary: true });
  // github-vs-gitlab, also when somebody writes it the other way round
  const rival = (id) => { const at = id.indexOf('-vs-'); return at < 1 ? null : pairs.get(id) || pairs.get(`${id.slice(at + 4)}-vs-${id.slice(0, at)}`) || null; };
  const pairOf = (id) => { const q = rival(id); return q ? turned(q) : id.includes('-vs-') ? made(id) : null; };
  // the compare page's two lists: the 400 best known
  const choices = [...services].sort((a, b) => b.vol - a.vol).slice(0, 400).sort((a, b) => a.low.localeCompare(b.low));
  const AT = /^\/status\/([a-z0-9-]{1,60})(?:\/([a-z0-9-]{1,110}))?$/, FILE = /^\/status\/([a-z0-9-]{1,60})\.(json|svg|xml|ics)$/;
  // while a newer answer is on its way, the page is kept only for a moment
  const soon = (out, f) => out && (f.asked ? { ...out, cacheSeconds: Math.min(out.cacheSeconds, 5) } : out);
  // a page we had and have no more goes to where its notice or part is now, or else to its service
  const gone = (s, slug, { d, p }) => { const key = d.moved && Object.hasOwn(d.moved, `${s.id}/${slug}`) ? d.moved[`${s.id}/${slug}`] : null; if (key) { const to = whereIs(s, p, key); return to ? { redirect: to } : { redirect: href(s), temporary: true }; }
    // a notice about several services has its page at one of them, and the others lead there
    const x = [...p.incidents.values()].find((y) => y.owner && y.slug === slug); if (x) return { redirect: `/status/${x.owner}/${x.slug}` };
    return kept(s.id).has(slug) ? { redirect: href(s), temporary: true } : null; };
  const wear = (out) => out && { kind: 'p-status p-book', styles: [css], scripts: [js], card: 'status', ...out };
  return {
    id: 'status', book, rows, sum,
    // the addresses this page had before: what was released under one of them stays released
    former: (p) => former.get(p) || [],
    // a page about how something is now stands on its feed: when that last answered, and whether the page can say something today. a
    // month or a notice is about the past and needs no fresh answer. a job that only reads the files judges by the moment it read them,
    // however long it runs. failed: it was asked in the last day and did not answer, which is not the same as nobody asked.
    // refused: anything but a clear sign that the page is gone, as it may be us it does not answer
    heard(p) {
      const m = AT.exec(p); if (!m) return null; const s = byId.get(m[1]), q = s ? null : !m[2] && pairOf(m[1]), of = s ? (m[2] && /^\d{4}-/.test(m[2]) ? [] : [s]) : q ? [q.a, q.b] : []; if (!of.length) return null;
      const t = polling ? now() : readAt, feeds = [...new Set(of.map((x) => x.src))].map((id) => { const f = book.meta.get(id), limit = FIVE.has(id) ? Math.max(20 * MIN, book.limitOf(id)) : book.limitOf(id); return { id, by: book.providerOf(id), at: f.okAt, fresh: Boolean(f.okAt) && t - f.okAt <= limit, failed: f.fails > 0 && t - f.triedAt < DAY, refused: f.fails > 0 && !/answered (?:404|410)\b|ENOTFOUND/.test(f.error) }; });
      return { at: Math.min(...feeds.map((x) => x.at)), fresh: feeds.every((x) => x.fresh), feeds };
    },
    async start({ poll = true, alive = () => {} } = {}) {
      book.load(); readAt = now(); let n = 0;
      // new data can change a title too. what the released pages are called now is looked up first, so their old addresses are written down
      if (poll && fs.existsSync(path.join(dataDir, 'incoming'))) for (const s of services) if (kept(s.id).size) { try { before.set(s.id, idsOf(planOf(s, book.get(s.src), now(), bySource.get(s.src), keepOf(s, book.get(s.src))))); } catch (err) { log.warn(`statusbook: ${s.id}: its old names could not be read (${err.message})`); } if (++n % 25 === 0) { alive(); await breathe(); } }
      if (poll) try { await book.takeIn(() => { alive(); return breathe(); }); } catch (err) { log.warn(`statusbook: incoming data could not be taken in (${err.message}); going on with what is here`); }
      for (const s of services) { try { work(s); } catch (err) { log.warn(`statusbook: ${s.id} could not be summed up (${err.message})`); } if (++n % 25 === 0) { alive(); await breathe(); } }
      before.clear(); for (const id of bySource.keys()) heat(id);
      ready = true; polling = poll; begunAt = now(); if (poll) { mirror(); mirroring = setInterval(mirror, 30_000); mirroring.unref?.(); book.start(); }
    },
    stop() { clearInterval(mirroring); return polling ? book.stop() : book.reader.stop(); },
    mirror,
    // the released pages whose answer is too old to say how things are now, the most looked for first
    late() {
      const t = polling ? now() : readAt, l = services.filter((s) => !s.path && out(`/status/${s.id}`)), age = (s) => (FIVE.has(s.src) ? 0 : (t - okAt(s)) / book.every(s.src)), old = l.reduce((a, s) => (age(s) > a.times ? { id: s.id, times: age(s) } : a), { id: l[0]?.id || null, times: 0 });
      return { pages: l.length, late: l.filter((s) => (FIVE.has(s.src) ? t - okAt(s) > Math.max(20 * MIN, staleAfter(s)) : t - okAt(s) > staleAfter(s))).sort((a, b) => b.vol - a.vol).map((s) => s.id), oldest: { ...old, times: Math.round(old.times * 10) / 10 } };
    },
    // well means that people get an answer: more than one released page in four without one is ill, once a start had half an hour to catch up.
    // a host that asks us to wait half an hour makes one in five late, and that is named and no illness
    health() { const t = now(), l = this.late(), asked = Object.keys(registry.sources), quiet = asked.filter((id) => { const m = book.meta.get(id); return !m.okAt || t - m.okAt > book.limitOf(id); }).length; return { ok: ready && (!polling || (quiet < asked.length / 2 && (t - begunAt < 30 * MIN || l.late.length <= l.pages / 4))), updatedAt: book.movedAt || null, note: `${services.length} services, ${asked.length} feeds, ${quiet} without a fresh answer, ${l.late.length} of ${l.pages} released pages cannot tell${l.oldest.times > 2 ? `, the oldest answer is ${l.oldest.times} times its pace old (${l.oldest.id})` : ''}${book.resting().map(([k, m]) => `, ${k} rests for ${m} more minutes, it asked us to wait`).join('')}` }; },
    // the released services with what is open and rated major or critical, for the search engines that listen (catalog/news.js)
    outages: () => (ready ? services.filter((s) => !s.path && out(`/status/${s.id}`)).map((s) => { const v = light(s); return { path: `/status/${s.id}`, fresh: Boolean(v.checkedAt) && !v.stale, vol: s.vol, open: v.open.filter((i) => loudest([i], now())).map((i) => ({ id: i.id, at: i.up[0][0] })) }; }) : []),
    owns: (p) => { const m = AT.exec(p); return Boolean(m) && (byId.has(m[1]) || (!m[2] && Boolean(pairOf(m[1]))) || (!m[2] && m[1].includes('-vs-') && out(p)) || (!m[2] && (m[1] === 'all' || m[1] === 'compare')) || (m[1] === 'all' && Boolean(CATS[m[2]]))); },
    render(p, { query = {} } = {}) {
      if (p === FRONT) { const l = rows(), at = l.map((r) => r.v.checkedAt).filter(Boolean); return wear(pages.front({ rows: l, now: now(), checkedAt: at.length ? Math.max(...at) : null })); }
      if (p.startsWith(`${FRONT}/`)) { const c = p.slice(FRONT.length + 1), l = rows(); return CATS[c] && l.some((r) => r.s.cat === c) ? wear(pages.group(c, { rows: l, now: now(), checkedAt: Math.max(0, ...l.map((r) => r.v.checkedAt || 0)) || null })) : null; }
      if (p === '/status/compare') { const one = (q) => { const s = byId.get(q); return s && { s, ...facts(s) }; }, a = one(query.a), b = one(query.b); return wear(pages.compare(a, b && b.s !== a?.s ? b : null, choices, now())); }
      const m = AT.exec(p), s = m && byId.get(m[1]);
      if (!s) { const q = m && !m[2] && pairOf(m[1]); if (!q) return m && !m[2] && out(p) ? half(m[1]) : null; return q.id === m[1] ? wear(pages.versus({ s: q.a, ...facts(q.a) }, { s: q.b, ...facts(q.b) }, now(), out(p))) : { redirect: q.href }; }
      if (!m[2] && s.path) return { redirect: s.path };
      const f0 = facts(s), stay = m[2] ? still(s, f0.d, f0.p) : [], has = f0.p.parts.has(m[2]) || f0.p.bySlug.has(m[2]), here = !has && stay.find((x) => x.slug === m[2]), f = here ? here.add(f0) : f0;
      // an old address leads on only when no page has it today: a new part may have taken the name of an old one
      const id = f0.d.moved?.[`${s.id}/${m[2]}`]?.slice(2), moved = !has && !here && !f0.p.months.has(m[2]) && stay.find((x) => x.was === m[2] || (id && x.id === id)); if (moved) return { redirect: `/status/${s.id}/${moved.slug}` }; if (!m[2]) return wear(soon(pages.service(s, f), f));
      if (!/^\d{4}-/.test(m[2])) return wear(soon(pages.part(s, m[2], f), f)) || gone(s, m[2], f);
      return wear(/^\d{4}-\d{2}$/.test(m[2]) ? pages.month(s, m[2], f) : /^\d{4}-\d{2}-\d{2}-/.test(m[2]) ? pages.incident(s, m[2], f) : null) || gone(s, m[2], f);
    },
    *list() {
      const t = now(); yield { path: FRONT, score: 3000, family: 'status', updatedAt: book.movedAt || t, group: 'front' };
      for (const [c, l] of cats) if (l.length > 9) yield { path: `${FRONT}/${c}`, score: Math.min(400, l.reduce((a, s) => a + s.vol, 0) * 0.0006), family: 'status', updatedAt: book.movedAt || t, group: 'group' };
      for (const q of [...[...pairs.values()].map(turned), ...[...kept().keys()].filter((id) => !byId.has(id) && !rival(id)).map(made).filter(Boolean)]) if (okAt(q.a) && okAt(q.b) && shown(q)) yield { path: q.href, score: scoreOf('pair', weight(q), {}, t), family: 'status', updatedAt: Math.max(sum.get(q.a.id).last, sum.get(q.b.id).last), group: 'pair' };
      for (const s of services) {
        const x = sum.get(s.id); if (!x || !okAt(s)) continue; const base = `/status/${s.id}`;
        if (!s.path) yield { path: base, score: scoreOf('service', s.vol, x, t), family: 'status', updatedAt: Math.max(x.last || 0, x.loudAt || 0) || okAt(s), group: 'service', ...(x.loudAt && t - x.loudAt < 2 * DAY && { exact: true }) };
        const own = new Set([...x.pages.parts, ...x.pages.months, ...x.pages.incidents].map(([slug]) => slug));
        for (const [slug, share, at, typed] of x.pages.parts) yield { path: `${base}/${slug}`, score: scoreOf('part', s.vol, { share, typed }, t), family: 'status', updatedAt: at, group: 'part' };
        for (const [slug, at, group] of x.pages.still) if (!own.has(slug) && own.add(slug) && out(`${base}/${slug}`)) yield { path: `${base}/${slug}`, score: 0.01, family: 'status', updatedAt: at, group };
        for (const [ym, n, at] of x.pages.months) yield { path: `${base}/${ym}`, score: scoreOf('month', s.vol, { n, at }, t), family: 'status', updatedAt: at, group: 'month' };
        for (const [slug, , at, grave] of x.pages.incidents) yield { path: `${base}/${slug}`, score: scoreOf('incident', s.vol, { at, grave }, t), family: 'status', updatedAt: at, group: 'incident' };
      }
    },
    files(p) {
      const m = FILE.exec(p); if (!m) return null; const [, id, kind] = m;
      if (id === 'all' && kind === 'json') { const l = rows(); return { type: 'application/json; charset=utf-8', cacheSeconds: 30, body: `${JSON.stringify({ checked_at: new Date(Math.max(0, ...l.map((r) => r.v.checkedAt || 0))).toISOString(), rev: api.revAll(), services: l.map((r) => ({ id: r.s.id, name: r.s.name, group: CATS[r.s.cat], also: [r.s.site, r.s.also].filter(Boolean).join(' '), state: code(r.v.stale ? 'unknown' : r.v.state), page: SITE + href(r.s) })), note: 'read from the companies\' own status pages. dusk bot is not affiliated with them.' })}\n` }; }
      const s = byId.get(id); if (!s) return null; const f = facts(s), more = { ...f, href: href(s), rev: f.v.rev, every: book.every(s.src) };
      if (kind === 'json') return { type: 'application/json; charset=utf-8', cacheSeconds: f.asked ? 5 : 60, body: `${JSON.stringify(serviceJson(s, more))}\n` };
      if (kind === 'svg') return { type: 'image/svg+xml; charset=utf-8', cacheSeconds: 30, body: badge(s.low, f.v.state, SHORT[f.v.state]) };
      if (kind === 'xml') return { type: 'application/rss+xml; charset=utf-8', cacheSeconds: 120, body: serviceRss(s, more) };
      return { type: 'text/calendar; charset=utf-8', cacheSeconds: 900, body: serviceIcs(s, more) };
    },
  };
}
