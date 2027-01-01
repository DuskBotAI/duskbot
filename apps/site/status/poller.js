// asks each official feed how things are, once a minute at most, whatever the number of visitors. every address is written
// down in catalog.js: nothing a visitor sends ever reaches a request. a failed answer keeps the last good one, waits longer
// each time, and never throws out of here
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { SOURCES, SERVICES } from './catalog.js';
import { stateOf, DAY, MIN } from './compute.js';

const TIMEOUT = 8000, BIG = 1_000_000, KEEP = 400 * DAY, SLOW = 10 * MIN, LONGEST = 15 * MIN;
// says what it is without naming anyone; DUSK_STATUS_UA sets another
const UA = process.env.DUSK_STATUS_UA || 'ai-status-reader/1.0';
export const HOSTS = new Set(Object.values(SOURCES).flatMap((s) => Object.values(s.urls).map((u) => new URL(u).hostname)));

// feeds are read in a thread of their own: whatever a broken one does to the reader, visitors are still answered. a read
// that takes longer than its limit is stopped with its thread, and the next one gets a new thread
function createReader(file, limit) {
  let worker = null, n = 0;
  const waiting = new Map();
  const end = (why) => { const w = worker; worker = null; for (const x of waiting.values()) x.fail(new Error(why)); waiting.clear(); return w?.terminate(); };
  function start() {
    const w = new Worker(file, { resourceLimits: { maxOldGenerationSizeMb: 96, stackSizeMb: 4 }, env: {} });
    w.on('message', ({ n: k, out, error }) => { const x = waiting.get(k); if (!x) return; waiting.delete(k); if (error) x.fail(new Error(error)); else x.done(out); });
    w.on('error', (err) => { if (w === worker) end(`the reader stopped (${err.code || err.name})`); });
    w.on('exit', () => { if (w === worker) end('the reader stopped'); });
    // last, because a listener for messages would keep the process alive again
    w.unref();
    return w;
  }
  return {
    read: (id, name, text, all) => new Promise((resolve, reject) => {
      worker ||= start();
      const k = ++n, clear = setTimeout(() => { end('took too long to read'); }, limit);
      waiting.set(k, { done: (v) => { clearTimeout(clear); resolve(v); }, fail: (e) => { clearTimeout(clear); reject(e); } });
      worker.postMessage({ n: k, id, name, text, all });
    }),
    stop: () => end('stopping'),
  };
}

export function createPoller({ dir = null, file = 'ai-status.json', fetch: ask = globalThis.fetch, now = Date.now, log = console, every = MIN, limit = 5000, read = new URL('./reader.js', import.meta.url) } = {}) {
  const reader = createReader(read, limit), warned = new Set();
  const where = dir ? path.join(dir, file) : null, sources = {}, meta = {}, timers = new Set();
  let changes = [], since = null, rev = 0, stopped = false, saving = null, dirty = false, savedAt = 0;
  const blank = () => ({ checkedAt: null, parts: null, incidents: [], from: null, error: null });
  for (const id of Object.keys(SOURCES)) { sources[id] = blank(); meta[id] = { tags: {}, bodies: {}, fails: 0, slowAt: 0, seen: '' }; }

  function load() {
    if (!where) return;
    let kept;
    try { kept = JSON.parse(fs.readFileSync(where, 'utf8')); } catch (err) {
      if (err.code !== 'ENOENT') { log.warn(`status: the saved history could not be read (${err.code || err.name}); starting a new one`); try { fs.renameSync(where, `${where}.bad`); } catch {} }
      return;
    }
    if (kept?.v !== 1 || !kept.sources) return;
    since = Number(kept.since) || null;
    changes = Array.isArray(kept.changes) ? kept.changes.filter((c) => c && SERVICES.some((s) => s.id === c.service)).slice(-3000) : [];
    for (const [id, s] of Object.entries(kept.sources)) if (sources[id] && s) sources[id] = { ...blank(), checkedAt: Number(s.checkedAt) || null, parts: Array.isArray(s.parts) ? s.parts : null, incidents: Array.isArray(s.incidents) ? s.incidents : [], from: Number(s.from) || null };
  }
  // one write at a time, to a new file that then takes the old one's place, so a stop halfway never leaves half a history
  function save(force = false) {
    if (!where || (!force && !dirty && Math.abs(now() - savedAt) < SLOW)) return saving || Promise.resolve();
    if (saving) { dirty = true; return saving; }
    dirty = false; savedAt = now();
    const body = JSON.stringify({ v: 1, since, sources, changes }), mine = `${where}.${process.pid}.new`;
    saving = (async () => {
      await fs.promises.mkdir(dir, { recursive: true });
      // during a deploy the old and the new process overlap, so each writes a file of its own
      await fs.promises.writeFile(mine, body, { mode: 0o600 });
      await fs.promises.rename(mine, where);
    })().catch((err) => { fs.promises.rm(mine, { force: true }).catch(() => {}); log.warn(`status: the history could not be saved (${err.code || err.name})`); }).finally(() => { saving = null; });
    return saving;
  }

  // the text of one address, or null when it has not changed since last time
  async function get(id, name) {
    const url = SOURCES[id].urls[name], m = meta[id], tag = m.tags[name] || {};
    const u = new URL(url);
    if (u.protocol !== 'https:' || !HOSTS.has(u.hostname)) throw new Error('address not on the list');
    const headers = { 'user-agent': UA, accept: 'application/json, application/rss+xml, application/atom+xml, application/xml;q=0.9' };
    if (tag.etag) headers['if-none-match'] = tag.etag;
    if (tag.modified) headers['if-modified-since'] = tag.modified;
    const res = await ask(url, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT) });
    if (res.status === 304) return null;
    if (!res.ok) { res.body?.cancel().catch(() => {}); throw Object.assign(new Error(`answered ${res.status}`), { wait: Number(res.headers.get('retry-after')) * 1000 || 0 }); }
    if (/^text\/html/i.test(res.headers.get('content-type') || '')) { res.body?.cancel().catch(() => {}); throw new Error('answered with a web page, not its feed'); }
    let size = 0; const chunks = [];
    const body = res.body.getReader();
    for (;;) { const { done, value } = await body.read(); if (done) break; size += value.length; if (size > BIG) { body.cancel().catch(() => {}); throw new Error('answer too big'); } chunks.push(value); }
    return { text: Buffer.concat(chunks).toString('utf8'), tag: { etag: res.headers.get('etag') || undefined, modified: res.headers.get('last-modified') || undefined } };
  }

  function merge(id, fresh, from) {
    const src = sources[id], have = new Map(src.incidents.map((i) => [i.id, i])), t = now();
    for (const i of fresh) {
      const was = have.get(i.id);
      // two feeds may each know half: the one with parts keeps them, the one with an impact keeps that
      if (!was) { have.set(i.id, i); continue; }
      const next = { ...was, ...i, parts: i.parts || was.parts, impact: i.impact || was.impact, updates: i.updates.length ? i.updates : was.updates };
      // a rough end (a last edit, or none given) never replaces a real one
      if (i.rough && was.end !== null && i.end !== null && !(was.unsure && !i.unsure)) { next.end = was.end; next.rough = was.rough; next.unsure = was.unsure; }
      if (!i.rough) { next.rough = undefined; next.unsure = undefined; }
      have.set(i.id, next);
    }
    src.incidents = [...have.values()].filter((i) => t - i.at < KEEP).sort((a, b) => b.at - a.at).slice(0, 1500);
    if (from) src.from = src.from ? Math.min(src.from, from) : from;
  }
  // an open notice its own page no longer lists was closed or withdrawn while we were not looking
  function closeMissing(id, openIds) {
    for (const i of sources[id].incidents) if (i.end === null && !openIds.has(i.id)) { i.end = Math.max(i.at, sources[id].checkedAt || now()); i.stage = 'resolved'; }
  }

  const once = (what) => { if (!warned.has(what)) { warned.add(what); log.warn(`status: ${what}`); } };
  // a feed that still parses can have moved under us: names nobody mapped, parts that are gone, a list that emptied
  function doubt(id, r) {
    for (const name of r.strange || []) once(`${id} names a part we do not know: ${name}`);
    if (r.unread) once(`${id}: ${r.unread} of its notices could not be read`);
    if (r.raw === 0 && sources[id].incidents.some((i) => now() - i.at < 30 * DAY)) throw new Error('its list is suddenly empty');
    if (r.parts) for (const s of SERVICES.filter((x) => x.source.includes(id))) for (const p of s.parts) for (const name of p.ids || p.feed) if (!r.parts.some((c) => (p.ids ? c.id : c.name) === name)) once(`${id} no longer lists ${p.ids ? `${p.feed[0]} (${name})` : name}`);
  }

  // reads one source; true when it answered
  async function check(id) {
    const def = SOURCES[id], m = meta[id], src = sources[id];
    const before = new Map(SERVICES.filter((s) => s.source.includes(id)).map((s) => [s.id, view(s).last]));
    const was = JSON.stringify([src.parts, src.incidents]);
    try {
      const got = {}, tags = {};
      const load1 = async (name) => { const r = await get(id, name); if (r) { got[name] = r.text; tags[name] = r.tag; } };
      await load1('now');
      const now_ = got.now !== undefined ? await reader.read(id, 'now', got.now) : null;
      if (now_) doubt(id, now_);
      // the long list is asked for every ten minutes, and at once when the short answer moves
      const mark = now_ ? JSON.stringify([now_.changed, now_.parts, (now_.open || now_.incidents || []).map((i) => [i.id, i.stage, i.updates[0]?.at])]) : m.seen;
      const due = Object.keys(def.urls).filter((n) => n !== 'now');
      if (due.length && (Math.abs(now() - m.slowAt) > SLOW || mark !== m.seen)) {
        for (const name of due) {
          // the short answer is worth keeping even when a long list fails
          try { await load1(name); } catch (err) { log.warn(`status: ${id} ${name} ${err.message}`); }
        }
        m.slowAt = now();
      }
      if (now_) {
        if (now_.parts) src.parts = now_.parts;
        merge(id, now_.open || now_.incidents, now_.from || null);
        closeMissing(id, new Set((now_.open || now_.incidents).filter((i) => i.end === null).map((i) => i.id)));
        // a tag is kept only for an answer that could be read, so a broken one is asked for in full again
        m.tags.now = tags.now;
      }
      for (const name of due) if (got[name] !== undefined) { try { const r = await reader.read(id, name, got[name], got); doubt(id, r); merge(id, r.incidents, r.from); m.tags[name] = tags[name]; } catch (err) { log.warn(`status: ${id} ${name} ${err.message}`); } }
      m.seen = mark; m.fails = 0;
      src.checkedAt = now(); src.error = null; since ||= src.checkedAt;
    } catch (err) {
      m.fails++; m.wait = err.wait || 0;
      const why = err.name === 'TimeoutError' ? 'no answer in time' : String(err.message || err.name).slice(0, 80);
      if (src.error !== why) log.warn(`status: ${id} ${why}; keeping the last answer`);
      src.error = why; rev++;
      return false;
    }
    for (const s of SERVICES.filter((x) => x.source.includes(id))) {
      const to = view(s).last;
      if (before.get(s.id) !== to && to !== 'unknown') { changes.push({ at: now(), service: s.id, from: before.get(s.id), to }); if (changes.length > 3000) changes = changes.slice(-3000); dirty = true; }
    }
    if (JSON.stringify([src.parts, src.incidents]) !== was) dirty = true;
    rev++;
    save();
    return true;
  }

  // a service can stand on more than one feed (gemini: two of google's); it is as fresh as the oldest of them
  function sourceFor(service) {
    const list = service.source.map((id) => sources[id]);
    if (list.length === 1) return list[0];
    const all = list.every((s) => s.checkedAt), froms = list.map((s) => s.from);
    return { checkedAt: all ? Math.min(...list.map((s) => s.checkedAt)) : null, parts: null, incidents: list.flatMap((s) => s.incidents).sort((a, b) => b.at - a.at), from: froms.every(Boolean) ? Math.max(...froms) : null, error: list.find((s) => s.error)?.error || null };
  }
  const view = (service) => stateOf(service, sourceFor(service), now());

  function plan(id, wait) {
    if (stopped) return;
    const t = setTimeout(async () => {
      timers.delete(t);
      try { await check(id); } catch (err) { log.error(`status: ${id} ${err.name}`); meta[id].fails++; }
      const m = meta[id], base = m.fails ? Math.min(LONGEST, Math.max(every * 2 ** Math.min(m.fails, 6), Math.min(m.wait || 0, LONGEST))) : every;
      plan(id, base * (0.9 + Math.random() * 0.2));
    }, wait);
    t.unref(); timers.add(t);
  }
  return {
    load, check, save, sourceFor, view, sources,
    get rev() { return rev; }, get since() { return since; }, get changes() { return changes; },
    start() { load(); Object.keys(SOURCES).forEach((id, i) => plan(id, 300 + i * 350)); },
    stop() { stopped = true; for (const t of timers) clearTimeout(t); timers.clear(); return Promise.all([reader.stop(), dirty ? save(true) : saving]); },
  };
}
