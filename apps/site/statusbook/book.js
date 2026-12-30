// what we know: one file per feed on disk (parts, notices, planned work) and a small summary of each in memory. it asks the
// feeds on a fixed budget, keeps the last good answer when one fails, and never throws out of here
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { KINDS, begun } from './formats.js';

export const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
export const BUDGET = {
  every: [6 * MIN, 40 * MIN, 8 * HOUR],            // by how much a service is looked for (t in services.json: 1, 2, none)
  openEvery: 5 * MIN, openTop: 500,                // while it has an open notice or is down: the 500 most looked for this often
  openEveryElse: 30 * MIN,                         // and the others this often
  hiddenEvery: 16 * HOUR, hiddenOpen: 4 * HOUR,    // a feed no released page stands on, when it is not among the looked for ones: this often, and this while a notice is open
  wantAfter: 5 * MIN, wantsAMinute: 2,             // somebody opened a page and its feed is due: it goes first among its own, so many a minute at one provider
  // most of these pages sit with one provider, which also answers the live /is-claude-down pages from this server's address. so:
  gap: 1000,                                       // between the starts of any two requests, whoever they go to: one a second
  atOnce: 6, lanes: { statuspage: 4 },             // requests open at the same time, one for each provider. statuspage has 3,300 of the companies, and a slow one among
                                                   // them must not hold up the others: four, until it asks us to slow down
  tick: 100,                                       // milliseconds between two looks at what is due
  pause: 30 * MIN, longestPause: 6 * HOUR,         // a provider that says 429 rests: twice as long each time. so does one when
  shutMany: 3, shutWithin: 10 * MIN,               // so many of its companies turn us away with a 403 within this time. one alone is that company's own wish
  timeout: 9000, most: 3_000_000,                  // one answer: seconds and bytes
  listGap: 10 * MIN, listEvery: DAY,               // the long list: when something moved, and once a day
  longest: 6 * HOUR,                               // the wait after many errors in a row
  keepDays: 400, keepMost: 600,                    // notices kept for each feed
  diskMb: 1500,                                    // nothing new is written past this
};
const UA = 'ai-status-reader/1.0', SAVE = 2 * MIN;

function createReader(limit) {
  let worker = null, n = 0; const waiting = new Map();
  const end = (why) => { const w = worker; worker = null; for (const x of waiting.values()) x.fail(new Error(why)); waiting.clear(); return w?.terminate(); };
  function begin() {
    const w = new Worker(new URL('./reader.js', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 96, stackSizeMb: 4 }, env: {} });
    w.on('message', (m) => { const x = waiting.get(m.n); if (!x) return; waiting.delete(m.n); if (m.error) x.fail(new Error(m.error)); else x.done(m.out); });
    w.on('error', (err) => { if (w === worker) end(`the reader stopped (${err.code || err.name})`); }); w.on('exit', () => { if (w === worker) end('the reader stopped'); });
    w.unref(); return w;
  }
  return {
    read: (kind, name, text, source, parts) => new Promise((resolve, reject) => {
      worker ||= begin(); const k = ++n, late = setTimeout(() => end('took too long to read'), limit);
      waiting.set(k, { done: (v) => { clearTimeout(late); resolve(v); }, fail: (e) => { clearTimeout(late); reject(e); } });
      worker.postMessage({ n: k, kind, name, text, source, parts });
    }),
    stop: () => end('stopping'),
  };
}

export const blank = () => ({ v: 1, parts: null, names: null, inc: [], planned: [], full: false, from: null, months: [], site: '' });
// a file made by an older or a broken run must not take the pages down with it
const sound = (d) => d?.v === 1 && Array.isArray(d.inc) && (d.parts === null || Array.isArray(d.parts)) && Array.isArray(d.planned);

export function createBook({ dir, sources, fetch: ask = globalThis.fetch, now = Date.now, log = console, top = new Set(), lead = () => true, mirrored = new Set(), budget = {}, onChange = () => {}, extra = {}, pinned = () => null }) {
  const B = { ...BUDGET, ...budget }, reader = createReader(5000), folder = path.join(dir, 's'), stateFile = path.join(dir, 'state.json');
  const ids = Object.keys(sources), meta = new Map(ids.map((id) => [id, { okAt: 0, triedAt: 0, fails: 0, error: '', since: 0, listAt: 0, tags: {}, sig: '', next: 0, retry: 0, hot: false }]));
  const files = new Map(), warned = new Set(); let since = 0, running = 0, timer = null, stopped = false, savedAt = 0, dirty = false, used = 0, saving = null, movedAt = 0;
  const load_ = { asked: 0, bytes: 0, same: 0, failed: 0, from: 0 };
  const once = (what) => { if (!warned.has(what)) { warned.add(what); log.warn(`statusbook: ${what}`); } };
  const fileOf = (id) => path.join(folder, `${id}.json`);

  // the last 80 files read stay in memory
  function get(id) {
    const have = files.get(id); if (have) { files.delete(id); files.set(id, have); return have; }
    let d; try { d = JSON.parse(fs.readFileSync(fileOf(id), 'utf8')); if (!sound(d)) throw new Error('not in shape'); } catch (err) { if (err.code !== 'ENOENT') once(`${id}: its file could not be read (${err.code || err.message}); starting a new one`); d = blank(); }
    files.set(id, d); if (files.size > 80) files.delete(files.keys().next().value);
    return d;
  }
  const sizes = new Map();
  function put(id, d) {
    files.delete(id); files.set(id, d); movedAt = now();
    if (used > B.diskMb * 1e6) { once('the disk budget is used up; new notices are kept in memory only'); return false; }
    const body = JSON.stringify(d), tmp = `${fileOf(id)}.${process.pid}.new`;
    try { fs.mkdirSync(folder, { recursive: true }); const size = Buffer.byteLength(body); fs.writeFileSync(tmp, body, { mode: 0o644 }); fs.renameSync(tmp, fileOf(id)); used += size - (sizes.get(id) || 0); sizes.set(id, size); return true; } catch (err) { once(`${id}: could not be saved (${err.code || err.message})`); try { fs.rmSync(tmp, { force: true }); } catch {} return false; }
  }
  function load() {
    try {
      const s = JSON.parse(fs.readFileSync(stateFile, 'utf8')); since = Number(s.since) || 0; Object.assign(extra, s.extra || {});
      for (const [id, m] of Object.entries(s.src || {})) if (meta.has(id)) Object.assign(meta.get(id), { okAt: m[0] || 0, since: m[1] || 0, listAt: m[2] || 0, tags: m[3] || {}, sig: m[4] || '', fails: m[5] || 0, error: m[6] || '', triedAt: m[7] || 0 });
    } catch (err) { if (err.code !== 'ENOENT') once(`the state could not be read (${err.code || err.message}); starting a new one`); }
    sizes.clear(); used = 0; try { for (const f of fs.readdirSync(folder)) { const size = fs.statSync(path.join(folder, f), { throwIfNoEntry: false })?.size || 0; used += size; if (f.endsWith('.json')) sizes.set(f.slice(0, -5), size); } } catch { used = 0; }
    for (const id of ids) movedAt = Math.max(movedAt, meta.get(id).listAt);
  }
  // new data for a site that is running: it is put into <data>/incoming (the same files as a first copy), and the next start takes it
  // in here, where the only one that writes is. what was seen live is never lost: the newer answer says how things are, and notices,
  // older addresses and counts of both are kept. a start that is cut off halfway does it again, with the same end. the folder stays
  // until every file of it was there and is written, so a copy that is still on its way, or a full disk, is tried again at the next start
  async function takeIn(breathe = async () => {}) {
    const from = path.join(dir, 'incoming'); let theirs; try { theirs = JSON.parse(fs.readFileSync(path.join(from, 'state.json'), 'utf8')); if (!theirs?.src) throw new Error('not in shape'); } catch (err) { if (err.code !== 'ENOENT') once(`incoming data was left alone, its state.json cannot be read (${err.code || err.message})`); return null; }
    // the older of two records reaches further back only when a history was read. from two cut off lists the careful one counts
    const read = (d) => Boolean(d.full || (d.past && !['closed', 'none'].includes(d.past)));
    const out = { fresh: 0, joined: 0, left: 0 }; let n = 0, missing = 0, unwritten = 0;
    for (const id of ids) {
      if (++n % 40 === 0) await breathe(); try {
      const s = theirs.src?.[id], m = meta.get(id); let b; try { b = JSON.parse(fs.readFileSync(path.join(from, 's', `${id}.json`), 'utf8')); if (!sound(b)) throw new Error('not in shape'); } catch (err) { if (err.code !== 'ENOENT') { out.left++; once(`${id}: its incoming file was left alone (${err.code || err.message})`); } else if (s?.[0]) missing++; continue; }
      const mine = fs.existsSync(fileOf(id)), newer = (s?.[0] || 0) > m.okAt, a = mine ? get(id) : blank();
      const [now_, was] = newer || !mine ? [b, a] : [a, b], d = { ...was, ...now_, parts: now_.parts || was.parts, names: now_.names || was.names ? [...new Map([...(was.names || []), ...(now_.names || [])])] : null, inc: was.inc.map(begun), full: Boolean(a.full || b.full), from: a.from && b.from ? (read(a) || read(b) ? Math.min : Math.max)(a.from, b.from) : a.from || b.from, made: a.made || b.made, past: a.past || b.past, moved: { ...b.moved, ...a.moved } };
      for (const k of ['made', 'past']) if (d[k] === undefined) delete d[k]; if (!Object.keys(d.moved).length) delete d.moved;
      // the open notices of the older one were settled by the newer one, if that knows them
      // one that is only a line of the company's history here, and was read from its own page there, has its true days there. one that is
      // open here is left alone: whether something is still going on is for the newer answer to say
      const told = new Map(b.inc.filter((i) => i.whole).map((i) => [i.id, i])), days = (i) => { const t = now_ === a && i.end !== null && !i.whole && !i.p && (i.up || []).length <= 1 && told.get(i.id); if (!t) return i; if (t.end !== null) return { ...i, at: t.at, end: t.end, up: t.up };
        // still open there: only the start is known better. an end nobody knew is written as the start itself, and goes with it
        const end = i.unsure ? t.at : Math.max(i.end, t.at); return { ...i, at: t.at, end, up: (i.up || []).map(([, ...rest]) => [end, ...rest]) }; };
      const mended = now_.inc.map(days).map(begun); merge(d, mended, id); if (!d.inc.length) d.inc = mended; const open = new Set(now_.inc.filter((i) => i.end === null).map((i) => i.id)); if (mine) for (const i of d.inc) if (i.end === null && !open.has(i.id)) { i.end = Math.max(i.at, Math.min(m.okAt, s?.[0] || 0) || i.at); i.stage = 'resolved'; i.guess = true; }
      if (!put(id, d)) { unwritten++; files.delete(id); continue; }
      if (newer) Object.assign(m, { okAt: s[0] || 0, tags: {}, sig: '', fails: 0, error: '', triedAt: s[7] || s[0] || 0 }); m.since = Math.min(m.since || Infinity, s?.[1] || Infinity); if (m.since === Infinity) m.since = 0; m.listAt = Math.max(m.listAt, s?.[2] || 0);
      if (mine) out.joined++; else out.fresh++;
      } catch (err) { out.left++; files.delete(id); once(`${id}: its incoming file was left alone (${err.message})`); }
    }
    for (const [id, c] of Object.entries(theirs.extra || {})) extra[id] ||= c;
    since = Math.min(since || Infinity, Number(theirs.since) || Infinity); if (since === Infinity) since = 0;
    dirty = true; const kept = await save(true);
    if (!kept || missing || unwritten) { log.warn(`statusbook: incoming data is not all taken in and stays for the next start: ${missing} files are not there, ${unwritten} could not be written${kept ? '' : ', the state could not be written'}. ${out.fresh} new feeds, ${out.joined} joined so far`); return { ...out, missing, unwritten }; }
    // last, once all of it is on disk. only the newest is kept
    const done = path.join(dir, 'incoming.done'); try { fs.rmSync(done, { recursive: true, force: true }); fs.renameSync(from, done); } catch (err) { once(`incoming data is taken in, but its folder could not be moved away (${err.code || err.message}); the next start does it again, to no harm`); }
    log.log(`statusbook: took in new data: ${out.fresh} new feeds, ${out.joined} joined with what was here${out.left ? `, ${out.left} left alone` : ''}`); return out;
  }
  function save(force = false) {
    if (!force && now() - savedAt < SAVE) return saving;
    if (!dirty || saving) return saving;
    dirty = false; savedAt = now();
    const body = JSON.stringify({ v: 1, since, extra, src: Object.fromEntries(ids.map((id) => { const m = meta.get(id); return [id, [m.okAt, m.since, m.listAt, m.tags, m.sig, m.fails, m.error, m.triedAt]]; })) }), tmp = `${stateFile}.${process.pid}.new`;
    return (saving = (async () => { await fs.promises.mkdir(dir, { recursive: true }); await fs.promises.writeFile(tmp, body, { mode: 0o644 }); await fs.promises.rename(tmp, stateFile); return true; })().catch((err) => { dirty = true; once(`the state could not be saved (${err.code || err.name})`); return false; }).finally(() => { saving = null; }));
  }

  // ---- how gently. companies that rent their status page from the same place count as one provider ----
  const HOSTED = new Set(['statuspage', 'instatus', 'betterstack', 'statusio', 'sorry']), providers = new Map(), clock = () => performance.now(); let paced = false, free = 0;
  const providerOf = (id) => { const s = sources[id], key = HOSTED.has(s.k) ? s.k : new URL(KINDS[s.k].urls(s).now).hostname; if (!providers.has(key)) providers.set(key, { key, lanes: B.lanes[key] || 1, busy: 0, wants: 0, minute: 0, at: 0, gap: 0, strikes: 0, calm: 0, until: 0 }); return providers.get(key); };
  // every request of the poller waits here for its turn, the long lists too. the build tool, away from the server, does not
  async function turn(p) { if (!paced) return; const t = clock(), at = Math.max(t, free, p.at); free = at + B.gap; p.at = at + p.gap; if (at > t) await new Promise((r) => { setTimeout(r, at - t); }); }
  function refused(p, wait) {
    // the others that were out when it said so say the same: it rests already, and only a longer wait it asks for counts
    if (p.until > clock()) { p.until = Math.max(p.until, clock() + Math.min(B.longestPause, wait)); return; }
    p.strikes = Math.min(p.strikes + 1, 7); p.calm = 0; p.gap = Math.min(60_000, Math.max(2000, p.gap * 2)); p.until = clock() + Math.min(B.longestPause, Math.max(wait, B.pause * 2 ** (p.strikes - 1)));
    log.warn(`statusbook: ${p.key} asked us to slow down; nothing for ${Math.round((p.until - clock()) / 1000)} s, then one every ${p.gap / 1000} s`);
  }
  function turnedAway(p, id) { const t = clock(); p.shut = (p.shut || []).filter((x) => x.id !== id && t - x.at < B.shutWithin); p.shut.push({ id, at: t }); const own = !HOSTED.has(p.key); if (!own && p.shut.length < B.shutMany) return false; p.shut = []; return true; }
  const answered = (p) => { if (p.strikes && ++p.calm >= 50) { p.calm = 0; p.strikes--; p.gap = p.strikes ? p.gap / 2 : 0; } };

  // the text of one address, or null when it is the same as last time
  async function text(id, name, url) {
    const m = meta.get(id), tag = m.tags[name], headers = { 'user-agent': UA, accept: KINDS[sources[id].k].accept || 'application/json, application/atom+xml, application/rss+xml, application/xml;q=0.9, */*;q=0.1', 'accept-encoding': 'gzip, br' };
    if (tag?.[0]) headers['if-none-match'] = tag[0]; if (tag?.[1]) headers['if-modified-since'] = tag[1];
    const p = providerOf(id); await turn(p);
    load_.from ||= now(); load_.asked++;
    const res = await ask(url, { headers, redirect: 'error', signal: AbortSignal.timeout(B.timeout) });
    // a page closed to us for good says 403 each time. a new one is mostly one company that closes its page, and that is asked less and less by itself. only
    // when several do so within minutes can it be the host that means all of us
    const shut = res.status === 403 && (name === 'list' ? m.listError : m.error) !== 'answered 403' && turnedAway(p, id);
    if (res.status !== 429 && res.status !== 403) answered(p); else if (paced && (res.status === 429 || shut)) refused(p, (Number(res.headers.get('retry-after')) || 0) * 1000);
    if (res.status === 304) { load_.same++; return null; }
    if (!res.ok) { res.body?.cancel().catch(() => {}); throw Object.assign(new Error(`answered ${res.status}`), { wait: (Number(res.headers.get('retry-after')) || 0) * 1000 }); }
    let size = 0; const chunks = [];
    for await (const c of res.body) { size += c.length; if (size > B.most) throw new Error('answer too big'); chunks.push(c); }
    load_.bytes += size;
    const b = Buffer.concat(chunks), t = b[0] === 0xfe && b[1] === 0xff ? b.subarray(0, b.length & ~1).swap16().toString('utf16le') : b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8');
    return { t, tag: [res.headers.get('etag') || '', res.headers.get('last-modified') || ''] };
  }

  // notices that are known already keep what only the older answer had (parts, more of the story)
  // what is too old to count is dropped, but what a released page is about (pinned) moves to d.kept, where only that page looks
  function merge(d, fresh, id = null) {
    const have = new Map(d.inc.map((i) => [i.id, i])); let moved = false;
    for (const i of fresh) {
      const was = have.get(i.id), next = was ? { ...was, ...i, p: i.p || was.p, impact: i.impact || was.impact, up: !was.up || i.up?.length >= was.up.length || i.up?.[0]?.[0] > was.up[0]?.[0] ? i.up || [] : was.up } : i;
      if (was && i.unsure && !was.unsure && was.end !== null) { next.end = was.end; next.unsure = undefined; }
      if (!was || JSON.stringify(was) !== JSON.stringify(next)) { have.set(i.id, next); moved = true; }
    }
    if (moved) {
      const all = [...have.values()].sort((a, b) => b.at - a.at); d.inc = all.filter((i) => now() - i.at < B.keepDays * DAY || i.end === null).slice(0, B.keepMost);
      const pin = id && pinned(id, d), in_ = new Set(d.inc.map((i) => i.id)), old = pin ? [...new Map([...(d.kept || []), ...all].map((i) => [i.id, i])).values()].filter((i) => !in_.has(i.id) && pin(i)).sort((a, b) => b.at - a.at) : [];
      if (old.length) d.kept = old; else delete d.kept;
    }
    return moved;
  }
  const brief = (r) => JSON.stringify([r.all, r.parts?.map((p) => [p.id, p.name, p.state]), r.open?.map((i) => [i.id, i.stage, i.up[0]?.[0], i.title]), r.planned?.map((i) => [i.id, i.at, i.until]), r.more?.length ? r.more.slice(0, 40).map((i) => [i.id, i.end]) : 0]);
  const hash = (t) => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

  // asks one feed how things are; true when it answered. list: ask for the long list too
  async function check(id, { list = false } = {}) {
    const s = sources[id], m = meta.get(id), kind = KINDS[s.k], urls = kind.urls(s); let moved = false;
    m.triedAt = now();
    try {
      const first = await text(id, 'now', urls.now);
      if (first) {
        const r = await reader.read(s.k, 'now', first.t, s, null), sig = hash(brief(r));
        if (sig !== m.sig) {
          const d = get(id), seen = m.okAt || now();
          if (r.parts) d.parts = r.parts; if (r.names) d.names = [...new Map([...(d.names || []), ...r.names])];
          d.planned = r.planned || []; if (r.full !== undefined) d.full = r.full; if (r.from && (!d.from || r.from < d.from)) d.from = r.from;
          merge(d, [...(r.open || []), ...(r.more || [])], id);
          // an open notice its own page no longer lists was closed while we were not looking
          if (r.open) { const open = new Set(r.open.map((i) => i.id)); for (const i of d.inc) if (i.end === null && !open.has(i.id)) { i.end = Math.max(i.at, seen); i.stage = 'resolved'; i.guess = true; } }
          if (!urls.list && !d.full) d.from ||= d.inc.at(-1)?.at || null;
          put(id, d); m.sig = sig; moved = true;
        }
        m.tags.now = first.tag;
      }
      m.okAt = now(); m.since ||= m.okAt; since ||= m.okAt; m.fails = 0; m.error = ''; m.retry = 0; dirty = true;
    } catch (err) {
      load_.failed++; m.fails++; m.retry = Math.min(err.wait || 0, B.longest); m.error = err.name === 'TimeoutError' ? 'no answer in time' : String(err.cause?.code || err.message || err.name).slice(0, 80); dirty = true;
      onChange(id, false); return false;
    }
    const age = now() - m.listAt, live = urls.list && (list || age > B.listEvery || (moved && age > B.listGap) || (m.owed && age > B.listGap) || (kind.openInList && age > Math.max(30 * MIN, every(id) * 0.9)));
    if (moved && !live) m.owed = true;
    if (live) try {
      const got = await text(id, 'list', urls.list); m.listAt = now(); m.owed = false; m.listError = '';
      if (got) {
        const d = get(id), r = await reader.read(s.k, 'list', got.t, s, d.parts); if (!r.incidents.length && d.inc.some((i) => now() - i.at < 30 * DAY)) throw new Error('its list is suddenly empty');
        const was = d.full, had = d.from, changed = merge(d, r.incidents.map((i) => ({ ...i, guess: undefined })), id);
        // not the oldest day a notice is about: a company that brings over a few of 2017 does not tell us the years between
        d.full = r.full; const oldest = Number.isFinite(r.since) ? r.since : r.incidents.at(-1)?.at; if (oldest && (!d.from || oldest < d.from)) d.from = oldest;
        // a feed that has no short answer about open notices closes them here
        if (kind.openInList) { const open = new Set(r.incidents.filter((i) => i.end === null).map((i) => i.id)); for (const i of d.inc) if (i.end === null && !open.has(i.id)) { i.end = Math.max(i.at, m.okAt); i.stage = 'resolved'; i.guess = true; } }
        if (changed || was !== d.full || had !== d.from) { put(id, d); moved = true; }
        m.tags.list = got.tag;
      }
    } catch (err) { m.listAt = now(); if (!moved) load_.failed++; m.listError = String(err.cause?.code || err.message).slice(0, 80); }
    onChange(id, moved);
    return true;
  }

  // how often this one is asked right now, and how old an answer may get before it says nothing about now: twice that
  // leads: the feeds a released page stands on, looked up once a minute, as a release changes them. the others take what is left
  let leads = new Set(), ledAt = -Infinity; const leading = (id) => { whoLeads(); return leads.has(id); };
  function whoLeads() {
    if (now() - ledAt < MIN) return;
    const was = leads, first = ledAt === -Infinity; ledAt = now(); leads = new Set(ids.filter((x) => lead(x)));
    // one that was hidden until now waits as long as a hidden one may. from the release on it keeps its new pace
    if (!first) for (const x of leads) if (!was.has(x)) { const m = meta.get(x); if (m.next !== Infinity && !m.fails) m.next = Math.min(m.next, m.okAt + every(x)); }
  }
  const quiet = (id) => (sources[id].t || 3) === 3 && !leading(id), usual = (id) => (quiet(id) ? B.hiddenEvery : B.every[(sources[id].t || 3) - 1]);
  const every = (id) => { if (mirrored.has(id)) return 10 * MIN; const e = usual(id); return meta.get(id).hot ? Math.min(e, quiet(id) ? B.hiddenOpen : top.has(id) ? B.openEvery : B.openEveryElse) : e; };
  // a hidden feed says nothing about now after a day
  const limitOf = (id) => (quiet(id) && !meta.get(id).hot ? 1.5 : 2) * every(id);
  // somebody is looking at it. most who do are crawlers, thousands of pages an hour, so a visit never brings a feed forward that is not due, and one that is
  // goes ahead of its own kind only: a hidden one never ahead of a released one. true when it will be asked now
  function want(id) {
    const m = meta.get(id), t = now(), minute = Math.floor(t / MIN); if (!timer || stopped || mirrored.has(id) || t - m.okAt < B.wantAfter || t - m.triedAt < B.wantAfter * 2 ** Math.min(m.fails, 5)) return false;
    if (m.next <= 1) return true; if (m.next > t) return false;
    const p = providerOf(id); if (p.minute !== minute) { p.minute = minute; p.wants = 0; } if (p.wants >= B.wantsAMinute) return false;
    p.wants++; m.next = 1; return true;
  }
  // an answer that did not come is asked for again after a minute: some pages take ten seconds when nobody asked for a while, and then have it ready for a
  // moment. after that a quarter of its time, half, its time, and then less and less. a company that
  // refuses us does not get the quick second question. an answer may get twice its time old before its page has nothing to say
  const waitFor = (id) => { const m = meta.get(id), e = every(id), again = m.fails === 1 && m.error !== 'answered 403' ? Math.min(MIN, e) : e * 2 ** (Math.max(2, Math.min(m.fails, 10)) - 4); return (m.fails ? Math.min(Math.max(B.longest, m.fails > 4 ? e : 0), Math.max(again, m.retry)) : e) * (0.92 + Math.random() * 0.16); };
  function tick() {
    if (stopped) return;
    save();
    whoLeads(); const t = now(), c = clock(); if (c < free || running >= B.atOnce) return;
    // the feeds of released pages first, always. within them, and then within the others, the pages somebody opened and then the one that is late by the
    // most of its own rhythm, so when there is too much to do everything slows down alike. one request starts here at a time
    let pick = null, worst = -1, first = false;
    for (const id of ids) {
      const m = meta.get(id); if (m.next > t || mirrored.has(id)) continue; const led = leading(id); if (first && !led) continue; const x = m.next <= 1 ? Infinity : (t - m.next) / every(id); if (led === first && x <= worst) continue;
      const p = providerOf(id); if (p.busy >= (p.strikes ? 1 : p.lanes) || p.until > c || p.at > c) continue; first = led; worst = x; pick = id;
    }
    if (!pick) return;
    const p = providerOf(pick), m = meta.get(pick); p.busy++; running++; m.next = Infinity;
    check(pick).catch((err) => { m.fails++; once(`${pick} ${err.message}`); }).finally(() => { p.busy--; running--; m.next = now() + waitFor(pick); });
  }
  // what another reader of the same feed knows, taken over without asking the company again
  function take(id, fresh, at) {
    const m = meta.get(id); if (!m || !(at > m.okAt)) return false;
    const d = get(id), before = JSON.stringify([d.parts, d.inc]);
    if (fresh.parts) { const have = new Map((d.parts || []).map((p) => [p.id, p])); d.parts = fresh.parts.map((p) => ({ ...have.get(p.id), ...p })); }
    merge(d, fresh.inc, id); m.okAt = at; m.triedAt = at; m.since ||= at; since ||= at; m.fails = 0; m.error = ''; dirty = true;
    const moved = JSON.stringify([d.parts, d.inc]) !== before; if (moved) put(id, d); onChange(id, moved); return moved;
  }
  // the other reader asked and got no answer
  function miss(id, at, why) { const m = meta.get(id); if (!m || at <= m.okAt || at <= m.triedAt) return; m.triedAt = at; m.fails++; m.error = String(why).slice(0, 80); dirty = true; }
  // everybody who rents from this provider is left alone for a while
  function rest(key, ms, why) { for (const id of ids) { const p = providerOf(id); if (p.key !== key) continue; if (p.until < clock() + ms / 2) log.warn(`statusbook: ${key} is left alone for ${Math.round(ms / MIN)} minutes: ${why}`); p.until = Math.max(p.until, clock() + ms); p.strikes = Math.max(1, p.strikes); p.gap = Math.max(2000, p.gap); return; } }
  return {
    take, miss, takeIn, rest, every, limitOf, providerOf: (id) => providerOf(id).key, want, load, check, get, put, save, merge, meta, reader, load_: () => ({ ...load_, sources: ids.length }), usual, restsFor: (id) => Math.max(0, providerOf(id).until - clock()), resting: () => [...providers.values()].filter((p) => p.until > clock()).map((p) => [p.key, Math.ceil((p.until - clock()) / MIN)]), slowed: () => [...providers.values()].filter((p) => p.strikes).map((p) => p.key),
    get since() { return since; }, get movedAt() { return movedAt; },
    start() {
      // a restart goes on where it was: what is late goes out one by one, the most looked for first
      // nobody starts with a debt: thousands of new or long unasked ones would go before the well known, whose pages people look at
      for (const id of ids) { const m = meta.get(id); m.next = Math.max(now(), m.okAt ? m.okAt + every(id) : 0); }
      paced = true;
      timer = setInterval(tick, B.tick); timer.unref();
    },
    async stop() { stopped = true; clearInterval(timer); await reader.stop(); dirty = dirty || false; await save(true); await saving; },
  };
}
