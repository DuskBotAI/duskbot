// the pages made from data, seen from the thread that serves the site. it holds no data and makes no page: it asks a
// family's own thread, keeps the answers for a while, and gives up on a thread that is slow, full or gone. nothing in here
// may throw at the server: an address it cannot answer is a "try again" and every other page stays as it was
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { FAMILIES, LIMITS, covers } from './config.js';

export function createCatalog({ dir, root, siteData = null, siteUrl = 'https://dusk.bot', poll = true, news = false, named = null, log = console, limits = {}, families = FAMILIES, worker = new URL('./worker.js', import.meta.url) }) {
  const L = { ...LIMITS, ...limits }, here = new URL('.', import.meta.url), stopFile = path.join(dir, 'STOP');
  const on = Object.entries(families).filter(([id, f]) => (named ? named.includes(id) : f.only !== 'named') && fs.existsSync(new URL(f.module, here))).map(([id, f]) => ({ id, ...f, prefixes: [...f.prefixes, `/catalog/${id}/`], thread: null, ready: false, line: [], job: null, sharing: new Map(), fails: 0, maps: [], mapped: false, bad: new Map(), health: { ok: false, updatedAt: null, note: 'not started' }, timer: null, listed: 0 }));
  const kept = new Map(); let size = 0, n = 0, stopped = null, ending = false, watch = null;

  // ---- the answers kept in memory, the longest unused out first ----
  const weigh = (e) => (e.body?.length || 0) + (e.zip?.length || 0) + 500;
  function drop(key) { const e = kept.get(key); if (e) { size -= weigh(e); kept.delete(key); } }
  function keep(key, e) { drop(key); if (weigh(e) > L.cacheMb * 1e6 / 8) return; kept.set(key, e); size += weigh(e); for (const k of kept.keys()) { if (size <= L.cacheMb * 1e6) break; drop(k); } }
  const forget = (f) => { for (const [k, e] of kept) if (e.family === f.id) drop(k); };

  // ---- one thread per family, and one page at a time in it. the others wait here, where waiting harms nobody ----
  function drain(f, why) { const all = [f.job, ...f.line].filter(Boolean); clearTimeout(f.job?.late); f.job = null; f.line = []; for (const x of all) x.reject(new Error(why)); }
  function end(f, why) {
    const t = f.thread; f.thread = null; f.ready = false; clearTimeout(f.starting);
    drain(f, why);
    f.health = { ...f.health, ok: false, note: why };
    t?.terminate().catch(() => {});
    if (ending || stopped !== null) return;
    const wait = Math.min(L.restartMs, 1000 * 2 ** Math.min(f.fails++, 10));
    log.error(`catalog: ${f.id} ${why}; starting it again in ${Math.round(wait / 1000)} s`);
    clearTimeout(f.timer); f.timer = setTimeout(() => begin(f), wait); f.timer.unref();
  }
  function begin(f) {
    if (ending || stopped !== null || f.thread) return;
    let t;
    try { t = new Worker(worker, { workerData: { id: f.id, dir, root, siteUrl, poll, siteData, news }, resourceLimits: { maxOldGenerationSizeMb: f.heapMb, maxYoungGenerationSizeMb: 6, stackSizeMb: 4 }, env: { TZ: 'UTC' } }); } catch (err) { return end(f, `could not start (${err.message})`); }
    f.thread = t;
    const begun = Date.now(), wait = () => { clearTimeout(f.starting); f.starting = setTimeout(() => { if (f.thread === t && !f.ready) end(f, 'took too long to load'); }, L.startMs); f.starting.unref(); }; wait();
    t.on('message', (m) => {
      if (f.thread !== t) return;
      if (m.log) return log[m.log](m.text);
      if (m.alive) { if (!f.ready && Date.now() - begun < 10 * L.startMs) wait(); return; }
      if (m.ready) { f.ready = true; f.readyAt = Date.now(); clearTimeout(f.starting); return; }
      if (m.health) { f.health = m.health; if (Date.now() - f.readyAt > 60_000) f.fails = 0; return; }
      // a page that was just released must stop saying noindex at once
      if (m.released) return forget(f);
      if (m.maps) { f.maps = m.maps.waves; f.listed = m.maps.listed; f.mapped = true; return; }
      if (m.took) { if (f.job?.n === m.took) { f.job.taken = true; clock(f, f.job); } return; }
      if (m.n && f.job?.n === m.n) { const x = f.job; clearTimeout(x.late); f.job = null; if (m.error) x.reject(Object.assign(new Error(m.error), { page: true })); else x.resolve(m.out); next(f); }
    });
    t.on('error', (err) => { if (f.thread === t) end(f, `broke (${err.code || err.message})`); });
    t.on('exit', () => { if (f.thread === t) end(f, 'stopped by itself'); });
    // last, because a listener for messages would keep the process alive again
    t.unref();
  }
  // the time starts when the thread takes the page up, not before: a slow computer with a long line is not a page that hangs
  function clock(f, x) {
    clearTimeout(x.late);
    x.late = setTimeout(() => {
      if (f.job !== x) return;
      if (x.taken && !f.fronts?.includes(x.at)) { const b = f.bad.get(x.at), again = b && Date.now() - b.at < L.restMs; f.bad.set(x.at, { at: Date.now(), until: again ? Date.now() + L.restMs : 0 }); if (f.bad.size > 500) f.bad.delete(f.bad.keys().next().value); }
      end(f, x.taken ? `hung on ${x.at.slice(0, 80)}` : 'took up nothing for too long');
    }, x.taken ? L.answerMs : L.answerMs * 3);
  }
  function next(f) { if (f.job || !f.ready || !f.thread) return; const x = f.line.shift(); if (!x) return; f.job = x; clock(f, x); f.thread.postMessage({ n: x.n, path: x.at, ...x.options }); }
  // people who ask for the same page at the same time share one answer
  function ask(f, key, at, options) {
    const same = f.sharing.get(key); if (same) return same;
    const p = new Promise((resolve, reject) => {
      if (!f.ready) return reject(new Error(f.health.note || 'not ready'));
      // an address that hung its thread twice is left alone for a while, or one bad page would keep the whole family down
      if (f.bad.get(at)?.until > Date.now()) return reject(new Error('hung before'));
      if (f.line.length >= L.waiting) return reject(new Error('too many waiting'));
      f.line.push({ n: ++n, at, options, resolve, reject, late: null, taken: false }); next(f);
    }).finally(() => { if (f.sharing.get(key) === p) f.sharing.delete(key); });
    f.sharing.set(key, p); return p;
  }

  // ---- the switch: a file called STOP in the data folder, with the reason in it if you like ----
  function look() {
    let why = null;
    try { why = fs.readFileSync(stopFile, 'utf8').trim() || 'no reason given'; } catch (err) { if (err.code !== 'ENOENT') why = `the STOP file could not be read (${err.code})`; }
    if ((why === null) === (stopped === null)) return;
    stopped = why;
    if (why === null) { log.log('catalog: started again'); for (const f of on) begin(f); return; }
    log.warn(`catalog: stopped (${why})`);
    kept.clear(); size = 0;
    for (const f of on) { clearTimeout(f.timer); f.maps = []; f.mapped = false; const t = f.thread; if (t) shut(f, t); }
  }
  // a family gets a moment to write down what it has
  function shut(f, t) {
    f.ready = false;
    drain(f, 'stopping');
    return new Promise((resolve) => {
      const done = () => { clearTimeout(late); if (f.thread === t) f.thread = null; t.terminate().then(resolve, resolve); }, late = setTimeout(done, 3000);
      t.on('message', (m) => { if (m.stopped) done(); }); t.once('exit', done);
      f.thread = null; t.postMessage({ stop: true });
    });
  }

  // ---- answering ----
  const retry = (req, res) => { const body = 'this page is being worked on. try again in a minute.\n'; res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': stopped === null ? '60' : '3600', 'Content-Length': Buffer.byteLength(body) }); res.end(req.method === 'HEAD' ? undefined : body); return true; };
  function send(req, res, e) {
    if (e.none) return false;
    const headers = { 'Cache-Control': e.cache, ...e.headers };
    if (e.robots && !res.hasHeader('X-Robots-Tag')) headers['X-Robots-Tag'] = e.robots;
    // a page may be let through to a few named addresses, on top of what the whole site allows
    const policy = e.connect?.length && res.getHeader('Content-Security-Policy'); if (policy) headers['Content-Security-Policy'] = String(policy).replace("connect-src 'self'", `connect-src 'self' ${e.connect.join(' ')}`);
    if (e.location) { res.writeHead(e.status, { ...headers, Location: encodeURI(e.location) + (e.location.includes('?') ? '' : new URL(req.url, 'http://x').search), 'Content-Length': 0 }); res.end(); return true; }
    headers.Vary = e.vary || 'Accept-Encoding'; headers['Content-Type'] = e.type; headers.ETag = e.tag;
    if (e.status === 200 && String(req.headers['if-none-match'] || '').split(',').some((t) => t.trim() === e.tag)) { res.writeHead(304, headers); res.end(); return true; }
    let body = e.body;
    if (e.zip && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { body = e.zip; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = body.length;
    res.writeHead(e.status, headers); res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  }
  const WAVE = /^\/sitemaps\/wave-(\d{1,5})\.xml$/;
  const part = (w) => on.flatMap((f) => f.maps.filter((m) => m.wave === w));
  const waves = () => { const all = new Map(); for (const f of on) for (const m of f.maps) all.set(m.wave, m.last > (all.get(m.wave) || '') ? m.last : all.get(m.wave) || ''); return [...all].sort((a, b) => a[0] - b[0]); };
  const plainText = (req, res, type, body, cache) => { const b = Buffer.from(body); res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': b.length }); res.end(req.method === 'HEAD' ? undefined : b); return true; };

  // is this address any of ours? cheap, for every request of the whole site
  const familyOf = (at) => on.find((f) => f.prefixes.some((p) => covers(p, at)));
  const takes = (at) => at.length <= 400 && (WAVE.test(at) || at === '/catalog/health.json' || Boolean(familyOf(at)));

  // true when it answered, false when nobody here knows the address (the site then says so in its own words)
  async function handle(req, res, at, { markdown = false } = {}) {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') return false;
      if (at === '/catalog/health.json') { res.setHeader('X-Robots-Tag', 'noindex'); return plainText(req, res, 'application/json; charset=utf-8', `${JSON.stringify(health())}\n`, 'no-store'); }
      if (stopped !== null) return retry(req, res);
      const wave = WAVE.exec(at);
      if (wave) {
        const list = part(Number(wave[1]));
        // a family that is still loading has no lines yet: say so rather than show search engines half a list. one that does not
        // get up keeps nobody else's pages from being listed
        if (on.some((f) => !f.mapped && !f.fails)) return retry(req, res);
        return list.length ? plainText(req, res, 'application/xml; charset=utf-8', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map((m) => m.xml).join('\n')}\n</urlset>\n`, 'public, max-age=300') : false;
      }
      let clean; try { clean = decodeURIComponent(at); } catch { return false; }
      if (clean.includes('\0')) return false;
      const f = familyOf(at), reads = f.asked?.[clean] || [], query = Object.fromEntries([...new URL(req.url, 'http://x').searchParams].filter(([k]) => reads.includes(k)).map(([k, v]) => [k, v.slice(0, 500)]));
      // answers to a question in the address are made each time, so nobody can fill the memory with made-up ones
      const plain = !Object.keys(query).length, key = `${markdown ? 'md ' : ''}${clean}`, was = plain ? kept.get(key) : null;
      if (was && was.until > Date.now()) { kept.delete(key); kept.set(key, was); return send(req, res, was); }
      try {
        const out = await ask(f, plain ? key : `${key}?${JSON.stringify(query)}`, clean, { query, markdown });
        const e = out ? { ...out, body: out.body && Buffer.from(out.body), zip: out.zip && Buffer.from(out.zip), family: f.id, until: Date.now() + Math.min(out.keep ?? 0, 3600) * 1000 } : { none: true, family: f.id, until: Date.now() + 30_000 };
        if (plain && stopped === null && (!out || out.keep)) keep(key, e);
        return send(req, res, e);
      } catch (err) {
        if (err.page) log.error(`catalog: ${at.slice(0, 80)} could not be made (${err.message})`);
        // an older answer is better than none
        return was ? send(req, res, was) : retry(req, res);
      }
    } catch (err) {
      log.error(`catalog: ${at.slice(0, 80)} (${err?.message || err})`);
      if (res.headersSent) { res.destroy(); return true; }
      return retry(req, res);
    }
  }
  // the site's sitemap index with a line for each wave
  const sitemapIndex = (text) => { const more = waves(); return more.length ? text.replace('</sitemapindex>', `${more.map(([w, last]) => `  <sitemap><loc>${siteUrl}/sitemaps/wave-${w}.xml</loc>${last ? `<lastmod>${last}</lastmod>` : ''}</sitemap>`).join('\n')}\n</sitemapindex>`) : text; };
  const health = () => ({ ok: stopped === null && on.every((f) => f.ready && f.health.ok), stopped: stopped !== null, families: Object.fromEntries(on.map((f) => [f.id, { ok: f.ready && f.health.ok, updatedAt: f.health.updatedAt, note: f.health.note }])) });
  // is this family there to be linked to
  const has = (id) => stopped === null && on.some((f) => f.id === id && f.ready);
  return {
    takes, handle, has, sitemapIndex, health, look, families: on.map((f) => f.id), waves,
    get kept() { return { answers: kept.size, bytes: size }; },
    start() { look(); if (stopped === null) for (const f of on) begin(f); watch = setInterval(look, L.watchMs); watch.unref(); },
    async stop() { ending = true; clearInterval(watch); await Promise.all(on.map((f) => { clearTimeout(f.timer); return f.thread ? shut(f, f.thread) : null; })); },
  };
}
