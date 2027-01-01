// the model pages: /models and everything under it. data from models.dev (mit licence), read again every six hours; this
// thread keeps one small store on disk and in memory, and makes each page when somebody asks
import fs from 'node:fs';
import path from 'node:path';
import { build, changes as diff } from './build.js';
import { compute } from './compute.js';
import { renderer } from './render.js';
import { norm } from './identity.js';
import { esc } from './format.js';
import { both } from './words.js';
import { makerName } from './makers.js';

const API = 'https://models.dev/api.json', EVERY = 6 * 3600e3, KEEP = 20_000, SITE = 'https://dusk.bot';
const load = (f) => JSON.parse(fs.readFileSync(new URL(`./data/${f}.json`, import.meta.url), 'utf8'));
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
export function writeJson(file, data) { const tmp = `${file}.${process.pid}.new`; fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(tmp, `${JSON.stringify(data)}\n`, { mode: 0o644 }); fs.renameSync(tmp, file); }

// a new reading of the list against what we have. says why when it will not take it
export function take(api, { was, log: changed = [], retired, today }) {
  const next = build(api, { retired, today, kept: was && new Map(was.models.map((m) => [m.id, m.slug])) });
  if (next.models.length < 200) return { refused: `only ${next.models.length} models in the new list` };
  if (was && next.models.length < was.models.length * 0.85) return { refused: `${next.models.length} models where there were ${was.models.length}` };
  const what = was ? diff(was, next, today) : [];
  if (was && what.filter((e) => e.what === 'price').length > next.models.length * 3) return { refused: 'nearly every price changed at once' };
  next.began = was?.began || today;
  const last = new Map(was?.models.map((m) => [m.slug, m.changed]) || []); for (const e of what) last.set(e.slug, today);
  for (const m of next.models) if (last.get(m.slug)) m.changed = last.get(m.slug);
  // an address never dies because a name changed: the old one keeps pointing at the page that has its ids now
  if (was) { const has = new Set(next.models.map((m) => m.slug)); for (const m of was.models) if (!has.has(m.slug) && !next.alias[m.slug]) { const to = next.models.find((x) => x.id === m.id)?.slug || next.alias[norm(m.id)]; if (to) next.alias[m.slug] = to; } for (const [a, s] of Object.entries(was.alias)) if (!has.has(a) && !next.alias[a]) { const to = has.has(s) ? s : next.alias[s]; if (to) next.alias[a] = to; } }
  delete next.odd;
  return { store: next, changes: [...changed, ...what].slice(-KEEP), fresh: what.length };
}

// is a written page of the site there today? a queued one is not, and gets its links the day it is
const written = (p) => fs.existsSync(new URL(`../public/landing${p}/index.html`, import.meta.url));

export function createFamily({ dataDir, siteUrl = SITE, asset, log = console, now = Date.now, fetchImpl = fetch, hasPage = written, state = () => 'stock', released = { paths: () => [] } }) {
  const files = { css: asset('models.css'), js: asset('models.js'), explorer: asset('explorer.js') }, arts = load('bots'), notes = load('notes').notes, retired = load('retired'), searches = load('searches').q;
  const storeFile = path.join(dataDir, 'models.json'), changesFile = path.join(dataDir, 'changes.json'), tagFile = path.join(dataDir, 'etag.json');
  let store = null, events = [], c = null, R = null, at = null, note = 'no data yet', timer = null, made = 0, stopped = false;
  const today = () => new Date(now()).toISOString().slice(0, 10), kept = new Map();
  function use(next, list) { store = next; events = list; c = compute(store, { searches, now: now(), hasPage, kept: new Set([...released.paths()].filter((p) => p.startsWith('/models/'))) }); R = renderer({ c, arts, notes, retired, files, hasPage, changes: events, now: now() }); made = now(); at = store.readAt || Date.parse(store.day); kept.clear(); note = `${store.models.length} models, ${c.pairs.size} pairs, prices of ${store.day}`; }
  function read() { const s = readJson(storeFile); if (s?.v === 1 && s.models?.length) use(s, readJson(changesFile) || []); return Boolean(store); }
  async function refresh() {
    try {
      const tag = readJson(tagFile)?.tag, res = await fetchImpl(API, { headers: { 'user-agent': 'dusk.bot models page (+https://dusk.bot/models)', ...(tag && store && { 'if-none-match': tag }) }, signal: AbortSignal.timeout(60_000) });
      if (res.status === 304) { store.day = today(); store.readAt = now(); writeJson(storeFile, store); use(store, events); return; }
      if (!res.ok) throw new Error(`models.dev answered ${res.status}`);
      const text = await res.text(); if (text.length > 60e6) throw new Error('the list is too large');
      const out = take(JSON.parse(text), { was: store, log: events, retired: retired.models, today: today() });
      if (out.refused) throw new Error(`kept the old list: ${out.refused}`);
      out.store.readAt = now(); writeJson(storeFile, out.store); writeJson(changesFile, out.changes); if (res.headers.get('etag')) writeJson(tagFile, { tag: res.headers.get('etag') });
      use(out.store, out.changes); if (out.fresh) log.log(`models: ${out.fresh} changes read`);
    } catch (err) { log.warn(`models: ${err.message}`); note = `${store ? `prices of ${store.day}` : 'no data'}; last try failed (${err.message.slice(0, 80)})`; }
  }
  function plan(ms) { clearTimeout(timer); if (stopped) return; timer = setTimeout(async () => { await refresh(); plan(store ? EVERY : 5 * 60_000); }, ms); timer.unref?.(); }
  // "switched off" and "this month" are true for a day at most, so the sums are made again each day without new data too
  const ready = () => { if (store && new Date(made).toISOString().slice(0, 10) !== today()) use(store, events); return Boolean(store); };

  // names come from the address, so only the list's own ones count, not what every object has ("constructor")
  const aliasOf = (name) => (Object.hasOwn(store.alias, name) ? store.alias[name] : null);
  function route(p) {
    if (p === '/models') return R.explorer();
    const rest = p.slice(8), parts = rest.split('/');
    if (parts[0] === 'best') return parts.length === 2 && c.lists.has(parts[1]) ? R.best(c.lists.get(parts[1])) : null;
    if (parts[0] === 'provider') return parts.length === 2 && c.providers.has(parts[1]) ? R.provider(c.providers.get(parts[1])) : null;
    if (parts[0] === 'new') return parts.length === 1 ? R.fresh() : parts.length === 2 && c.months.get(parts[1])?.length >= 10 ? R.fresh(parts[1]) : null;
    if (parts.length === 2) { const o = c.offerOf(parts[0], parts[1]); if (o) return R.offer(o.m, o.o); const m = c.at(parts[0]) || c.at(norm(parts[0])); if (!m) return null; return c.offerOf(m.slug, parts[1]) ? { redirect: `/models/${m.slug}/${parts[1]}` } : { redirect: `/models/${m.slug}` }; }
    if (parts.length !== 1) return null;
    const pair = c.pairs.get(p); if (pair) return R.pair(pair);
    const m = c.by.get(rest); if (m) return R.model(m);
    const other = aliasOf(rest) || aliasOf(norm(rest)) || (c.by.has(norm(rest)) ? norm(rest) : null); if (other) return { redirect: `/models/${other}` };
    const vs = /^(.+)-vs-(.+)$/.exec(rest);
    if (vs) { const a = c.at(vs[1]) || c.at(norm(vs[1])), b = c.at(vs[2]) || c.at(norm(vs[2])); if (a && b && a !== b) { const to = c.written(a, b) || `/models/${c.order(a, b).map((x) => x.slug).join('-vs-')}`; return { redirect: to.startsWith('/vs/') || c.pairs.has(to) ? to : `/models/compare?m=${a.slug},${b.slug}` }; } }
    return null;
  }

  // ---- the files ----
  const FLAGS = ['open', 'tools', 'think', 'image', 'pdf', 'audio', 'video'], bits = (m) => FLAGS.reduce((n, f, i) => n | ((f === 'open' ? m.open : f === 'tools' ? m.tools : f === 'think' ? m.think : m.input.includes(f)) ? 1 << i : 0), 0);
  function dataFile() { return { about: 'ai model prices in us dollars for a million tokens, joined from models.dev (mit licence) by https://dusk.bot/models', day: store.day, fields: ['slug', 'name', 'maker', 'in', 'out', 'cached', 'context', 'max output', 'released', 'flags', 'sellers', 'kind', 'last day'], flags: FLAGS, makers: Object.fromEntries([...new Set(store.models.map((m) => m.maker))].map((k) => [k, makerName(k)])), models: store.models.map((m) => [m.slug, m.name, m.maker, m.price.in, m.price.out, m.price.cr, m.ctx, m.max, m.released, bits(m), m.sellers, m.kind, m.gone?.day || (m.dep ? 'old' : 0)]) }; }
  function offersFile() { const ids = [...new Set(store.models.flatMap((m) => m.offers.map((o) => o.p)))], n = new Map(ids.map((x, i) => [x, i])); return { day: store.day, sellers: ids.map((x) => [x, store.providers[x]?.name || x, c.providers.has(x) ? 1 : 0, store.providers[x]?.known ? 1 : 0]), offers: store.models.flatMap((m) => m.offers.filter((o) => o.in !== null && o.mode !== 'free' && (o.in > 0 || o.out > 0)).map((o) => [m.slug, n.get(o.p), o.in, o.out, o.cr, o.ctx, o.max, o.mode || 0])) }; }
  const rss = (title, at2, about, items) => `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(title)}</title><link>${siteUrl}${at2}</link><description>${esc(about)}</description><language>en</language>${items.map((i) => `<item><title>${esc(i.title)}</title><link>${siteUrl}${i.path}</link><guid isPermaLink="false">${esc(i.id)}</guid><pubDate>${new Date(`${i.day}T09:00:00Z`).toUTCString()}</pubDate><description>${esc(i.text)}</description></item>`).join('')}</channel></rss>\n`;
  const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  function ics() { const l = store.models.filter((m) => m.gone && Date.parse(m.gone.day) >= now() - 864e5).sort((a, b) => a.gone.day.localeCompare(b.gone.day)), d = (x) => x.replace(/-/g, ''), t = (x) => String(x).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/[\r\n]+/g, ' '); return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dusk.bot//models//EN', 'X-WR-CALNAME:AI models being switched off', ...l.flatMap((m) => ['BEGIN:VEVENT', `UID:${m.slug}@dusk.bot`, `DTSTAMP:${d(store.day)}T000000Z`, `DTSTART;VALUE=DATE:${d(m.gone.day)}`, `SUMMARY:${t(m.name)} is switched off`, `DESCRIPTION:${c.successor(m) ? `use ${t(c.successor(m).name)}. ` : ''}${siteUrl}/models/${m.slug}`, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n'); }
  const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
  function fileFor(p) {
    if (p === '/models/data.json') return { type: 'application/json; charset=utf-8', body: once(p, () => JSON.stringify(dataFile())), cacheSeconds: 900 };
    if (p === '/models/offers.json') return { type: 'application/json; charset=utf-8', body: once(p, () => JSON.stringify(offersFile())), cacheSeconds: 900 };
    if (p === '/models/last-days.ics') return { type: 'text/calendar; charset=utf-8', body: ics(), cacheSeconds: 3600 };
    if (p === '/models/new.xml') return { type: 'application/rss+xml; charset=utf-8', body: rss('new ai models', '/models/new', 'every new ai model with its price and context window', [...store.models].filter((m) => m.released && m.released <= today()).sort((a, b) => b.released.localeCompare(a.released)).slice(0, 50).map((m) => ({ id: m.slug, title: m.name, path: `/models/${m.slug}`, day: m.released, text: `${both(m.price)} for a million tokens. reads ${m.ctx.toLocaleString('en-US')} tokens at once.` }))), cacheSeconds: 1800 };
    if (p === '/models/prices.xml') return { type: 'application/rss+xml; charset=utf-8', body: rss('ai model price changes', '/models/new', 'every price change we see at a well known seller', events.filter((e) => ['price', 'retiring'].includes(e.what) && c.by.has(e.slug)).slice(-80).reverse().map((e) => ({ id: `${e.day}-${e.slug}-${e.p || ''}-${e.mode || ''}-${e.what}`, title: `${c.by.get(e.slug).name}: ${text(R.changeLine(e))}`, path: `/models/${e.slug}`, day: e.day, text: text(R.changeLine(e)) }))), cacheSeconds: 1800 };
    const one = /^\/models\/([a-z0-9-]+)\.json$/.exec(p), m = one && c.by.get(one[1]);
    return m ? { type: 'application/json; charset=utf-8', body: JSON.stringify({ source: 'models.dev (mit licence)', day: store.day, page: `${siteUrl}/models/${m.slug}`, unit: 'us dollars for a million tokens', ...m, changes: events.filter((e) => e.slug === m.slug) }), cacheSeconds: 900 } : null;
  }

  return {
    id: 'models',
    async start({ poll = true } = {}) { stopped = false; read(); if (!poll) return; if (!store) await refresh(); plan(store ? Math.max(60_000, EVERY - (now() - (store.readAt || 0))) : 5 * 60_000); },
    stop() { stopped = true; clearTimeout(timer); },
    health: () => ({ ok: Boolean(store) && now() - Date.parse(store.day) < 4 * 864e5, updatedAt: at, note }),
    owns: (p) => p === '/models' || (p.startsWith('/models/') && p.length < 200 && /^\/models\/[\w.:@~/+-]+$/.test(p)),
    render(p, { query = {} } = {}) { if (!ready()) return null; if (p === '/models/compare') { const out = R.compareMany(String(query.m || '').split(',')); return out; } const out = route(p); if (state(p) !== 'released' || (out && !out.redirect?.startsWith('/models/compare'))) return out;
      // it is out, and what it was about is not on the list today: to the model that is, or to all of them, and only for now
      const to = p.slice(8).split('/')[0].split('-vs-').map((x) => c.at(x)).find(Boolean); return { redirect: to ? `/models/${to.slug}` : '/models', temporary: true }; },
    *list() { if (ready()) yield* c.list(); },
    files: (p) => (ready() ? fileFor(p) : null),
    refresh, get computed() { return c; },
  };
}
