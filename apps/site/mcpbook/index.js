// the mcp server directory: /mcp/servers and everything under it (the hand-made guides live at /mcp and /mcp/<name>). the data is
// built elsewhere (tools/) and copied up. here one address is asked at a time, and the registry is read for changes four times a day
import fs from 'node:fs';
import path from 'node:path';
import { openStore, without, finder, BIT } from './store.js';
import { renderer } from './render.js';
import { shape } from './build.js';
import { probe } from './probe.js';

const BASE = '/mcp/servers', REGISTRY = 'https://registry.modelcontextprotocol.io/v0.1/servers', HOUR = 3600e3;
const load = (f) => JSON.parse(fs.readFileSync(new URL(`./data/${f}.json`, import.meta.url), 'utf8'));
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const writeJson = (file, data) => { const tmp = `${file}.${process.pid}.new`; fs.writeFileSync(tmp, `${JSON.stringify(data)}\n`, { mode: 0o644 }); fs.renameSync(tmp, file); };
// is a written page of the site there today? a queued one is not, and gets its links the day it is
const written = (p) => fs.existsSync(new URL(`../public/landing${p}/index.html`, import.meta.url));

export function createFamily({ dataDir, asset, log = console, now = Date.now, fetchImpl = fetch, probeImpl = probe, hasPage = written, gap = 12_000, state = () => 'stock' }) {
  // the rules (12 servers for a topic, 5 for a maker, kept up) are for what may go out. what is out stays while its servers are there
  const out = (p) => state(p) === 'released', down = () => Object.entries(changes.news).filter(([, x]) => x.gone).map(([n, x]) => ({ n, slug: x.slug }));
  const files = { css: asset('mcpbook.css'), js: asset('mcpbook.js'), finder: asset('finder.js') }, arts = load('bots'), guides = load('guides'), changesFile = path.join(dataDir, 'changes.json');
  // changes: what we saw since the data was built. heard: address -> [answers, wants, why, status, day, times it failed in a row]
  // whole is what was built. store is that without what the registry took down since: pages, lists, counts, search and files know only this one
  let whole = null, store = null, R = null, find = null, changes = { v: 1, seen: null, heard: {}, news: {}, fresh: 0 }, note = 'no data yet', timer = null, turn = 0, dirty = false, saved = 0, stopped = true, readAt = 0, stamp = null;
  const today = () => new Date(now()).toISOString().slice(0, 10); let made = '';
  function patch(r) {
    const news = changes.news[r.n]; if (news) { if (news.net) r.net = news.net.map((x) => ({ ...x, p: r.net?.find((y) => y.url === x.url)?.p })); if (news.old) { r.old = true; r.why = news.why; } if (news.v) r.v = news.v; r.upd = news.upd || r.upd; r.changed = news.day; }
    for (const x of r.net || []) { const h = changes.heard[x.url]; if (!h) continue; if (h[0] === 'up') x.p = { is: 'up', wants: h[1] || undefined, s: h[3], day: h[4] }; else if (h[5] >= 3) { x.p = { is: 'no', why: h[2], s: h[3], day: h[4] }; r.changed = h[4]; } }
    return r;
  }
  function show() { store = without(whole, down()); find = finder(store); render(); }
  function use(next) { const last = whole; whole = next; show(); if (last) setTimeout(() => last.close(), 5000).unref?.(); note = `${store.rows.length} servers, built ${store.day}`; }
  function render() { made = today(); R = renderer({ store, find, arts, guides, files, hasPage, today: made, patch }); }
  function read() {
    let mark; try { mark = fs.statSync(path.join(dataDir, 'index.json')).mtimeMs; } catch { return Boolean(store); } if (mark === stamp) return Boolean(store);
    try { const next = openStore(dataDir), c = readJson(changesFile); if (next.rows.length < 1) throw new Error('empty'); stamp = mark; changes = c?.v === 1 && c.built === next.seen ? c : { v: 1, built: next.seen, seen: next.seen, heard: {}, news: {}, fresh: 0 }; use(next); } catch (err) { log.warn(`mcp: ${err.message}`); note = `${note}; the new data was not taken (${err.message.slice(0, 80)})`; }
    return Boolean(store);
  }
  const ready = () => { if (store && made !== today()) render(); return Boolean(store); };
  function save(force = false) { if (!dirty || (!force && now() - saved < 600_000)) return; try { writeJson(changesFile, changes); dirty = false; saved = now(); } catch (err) { log.warn(`mcp: could not write what changed (${err.message})`); } }

  // what the registry changed since the data was built. a new server waits for the next build, because nothing about it is checked yet
  async function news() {
    const since = new Date(Date.parse(changes.seen) - HOUR).toISOString(), started = new Date(now()).toISOString(), known = await names(), was = String(down().map((x) => x.n)); let cursor = '';
    try {
    for (let n = 0; n < 200 && !stopped; n++) {
      const res = await fetchImpl(`${REGISTRY}?limit=100&updated_since=${encodeURIComponent(since)}${cursor && `&cursor=${encodeURIComponent(cursor)}`}`, { headers: { 'user-agent': 'dusk.bot mcp directory (+https://dusk.bot/mcp/servers)' }, signal: AbortSignal.timeout(30_000) }); if (!res.ok) throw new Error(`the registry answered ${res.status}`);
      const d = await res.json(); for (const x of d.servers || []) { const m = x._meta?.['io.modelcontextprotocol.registry/official'] || {}; if (m.isLatest === false) continue; if (!known.has(x.server.name)) { if (m.status === 'active' && m.publishedAt > changes.built) changes.fresh++; continue; } const s = shape(x); changes.news[s.n] = { slug: known.get(s.n), day: today(), v: s.v, upd: s.upd, ...(m.status !== 'active' && { old: true, why: s.why, gone: m.status === 'deleted' || undefined }), ...(s.net && { net: s.net }) }; }
      cursor = d.metadata?.nextCursor; if (!cursor) break; await new Promise((r) => { setTimeout(r, 400); });
    }
    // even a list that broke off half way may have named one that must not stay
    } finally { if (String(down().map((x) => x.n)) !== was) { dirty = true; show(); } }
    changes.seen = started; dirty = true; save(true); note = `${store.rows.length} servers, built ${store.day}, ${changes.fresh} new ones wait for the next build`;
  }
  // names are only needed to read changes, so they are gathered for that and let go again
  async function names() { const all = whole, known = new Map(all.makersList.flatMap((m) => (m.series || []).filter((s) => s.n).map((s) => [s.n, undefined]))); for (let i = 0; i < all.rows.length; i++) { known.set(all.read(i).n, all.rows[i][0]); if (i % 1000 === 999) await new Promise((r) => { setImmediate(r); }); } return known; }

  async function step() {
    if (stopped) return;
    try {
      read(); if (store) { if (now() - readAt > 6 * HOUR) { readAt = now(); await news(); }
        // the best known 400 come round in about five hours, all of them in about two weeks. where we were is kept over a restart
        const n = store.rows.length, next = (k, of) => { for (let j = 0; j < of; j++) { changes[k] = ((changes[k] || 0) + 1) % of; if (store.rows[changes[k]][5] & BIT.net) break; } return changes[k]; }, i = turn++ % 4 === 0 ? next('hot', Math.min(400, n)) : next('cold', n); const r = patch(store.read(i));
        for (const x of (r.net || []).slice(0, 2)) { const a = await probeImpl(x.url, x.type); if (a.is === 'skip') continue; const was = changes.heard[x.url], fails = a.is === 'up' ? 0 : (was?.[5] || 0) + 1; if (a.is === 'unsure' && was) continue; changes.heard[x.url] = [a.is, a.wants || null, a.why || null, a.s || 0, today(), fails]; dirty = true; } save(); }
    } catch (err) { log.warn(`mcp: ${err.message}`); }
    if (!stopped) { timer = setTimeout(step, gap); timer.unref?.(); }
  }

  function route(p, query) {
    if (p === BASE) return R.front(query);
    const [a, b, more] = p.slice(BASE.length + 1).split('/'); if (more !== undefined) return null;
    if (a === 'topic') { const k = b ? store.topics.indexOf(b) : -1; return k >= 0 && (R.bigTopic(k) || (out(p) && R.topicN[k])) ? R.topic(k) : null; }
    if (a === 'by') { const i = store.makerAt.get(b); return i !== undefined && (R.bigMaker(store.makersList[i]) || (out(p) && store.mine[i].length)) ? R.by(i) : null; }
    if (b !== undefined) return null; const i = store.by.get(a); if (i === undefined) return null; return R.server(i);
  }
  function decode(s) { try { return Object.fromEntries(new URLSearchParams(Buffer.from(s, 'base64url').toString('utf8').slice(0, 300))); } catch { return {}; } }

  return {
    id: 'mcp',
    async start({ poll = true } = {}) { read(); if (!poll) return; stopped = false; readAt = now() - 5.8 * HOUR; timer = setTimeout(step, 20_000); timer.unref?.(); },
    stop() { stopped = true; clearTimeout(timer); save(true); whole?.close(); },
    health: () => ({ ok: Boolean(store) && now() - Date.parse(store.day) < 60 * 864e5, updatedAt: store ? Date.parse(store.seen) : null, note }),
    owns: (p) => p === BASE || (p.startsWith(`${BASE}/`) && p.length < 200 && /^\/mcp\/servers\/[a-z0-9/-]+$/.test(p) && !p.endsWith('/') && !p.startsWith(`${BASE}/find/`)),
    render(p, { query = {} } = {}) {
      if (!ready()) return null; const page = route(p, query); if (page || !out(p)) return page;
      // it is out and has nothing to show. one that the registry took down may be harmful, so its lines to paste must not stay: to its topic, for now
      const i = whole.by.get(p.slice(BASE.length + 1)), k = i === undefined ? -1 : whole.rows[i][4].find((x) => R.bigTopic(x)) ?? -1; return { redirect: k >= 0 ? `${BASE}/topic/${store.topics[k]}` : BASE, temporary: true };
    },
    // score: expected search visits a month (rules.js, worth). a page we wrote a guide for is left to the guide
    *list() {
      if (!ready()) return; const day = store.day, on = (d) => (d && d <= day ? d : day);
      yield { path: BASE, score: 40, family: 'mcp', updatedAt: day, group: 'front' };
      for (let k = 0; k < store.topics.length; k++) if (R.bigTopic(k) || (R.topicN[k] && out(`${BASE}/topic/${store.topics[k]}`))) yield { path: `${BASE}/topic/${store.topics[k]}`, score: +(3 + Math.log10(R.topicN[k]) * 2).toFixed(2), family: 'mcp', updatedAt: day, group: 'topic' };
      for (let i = 0; i < store.makersList.length; i++) { const m = store.makersList[i]; if (R.bigMaker(m) || (store.mine[i].length && out(`${BASE}/by/${m.id}`))) yield { path: `${BASE}/by/${m.id}`, score: +(m.series ? 0.05 : Math.min(3, 0.1 + store.mine[i].slice(0, 5).reduce((n, x) => n + store.rows[x][7], 0) / 6)).toFixed(3), family: 'mcp', updatedAt: day, group: 'maker' }; }
      for (const r of store.rows) if (!(r[13] && hasPage(r[13])) && (!(r[5] & BIT.retired) || out(`${BASE}/${r[0]}`))) yield { path: `${BASE}/${r[0]}`, score: r[7], family: 'mcp', updatedAt: on(r[8]), group: 'server' };
    },
    files(p) {
      if (!p.startsWith(`${BASE}/`) || !ready()) return null;
      const f = /^\/mcp\/servers\/find\/([\w-]{0,400})\.json$/.exec(p); if (f) return { type: 'application/json; charset=utf-8', body: JSON.stringify(R.found(decode(f[1]))), cacheSeconds: 0 };
      const one = /^\/mcp\/servers\/([a-z0-9-]+)\.json$/.exec(p), i = one && store.by.get(one[1]); if (i === null || i === undefined) return null;
      const r = patch(store.read(i)), { s, k, name, m } = r; for (const x of ['s', 'near', 'k', 'name', 'full', 'm', 'guide']) delete r[x]; return { type: 'application/json; charset=utf-8', body: JSON.stringify({ about: 'n name, d description, v version, net addresses, pkg packages, r repository, p what we heard. from the official mcp registry (cc0), github and the package registries', page: `https://dusk.bot${BASE}/${s}`, title: name, maker: m.name, topics: k, checked: store.day, ...r }), cacheSeconds: 900 };
    },
    step, news, get store() { return store; },
  };
}
