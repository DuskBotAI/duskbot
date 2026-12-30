// gives addresses to search engines and takes them back. the only thing that writes release/released.json
//   node catalog/release.mjs --status                          what is out, by wave and family
//   node catalog/release.mjs --wave --count 2000 [--family f] [--dry-run]   the best pages not out yet, as one new wave
//   node catalog/release.mjs --wave --first [--dry-run] [--list wave.tsv]   the first wave, in the mix of pace.json; --list writes it down to read
//   node catalog/release.mjs --wave --from wave.tsv [--dry-run]   exactly the addresses of a list somebody has read, one in each line
//   node catalog/release.mjs --back <path | family | wave-3 | /status/github/*> [--why "..."]   back into stock, and it stays there
//   node catalog/release.mjs --free <the same words>           lets something taken back go out again
//   node catalog/release.mjs --ping [--dry-run]                tells indexnow about released pages it has not heard of, a few at a time
//   node catalog/release.mjs --restore [file]                 puts the backup of the release file back, or another copy of it
//   node catalog/release.mjs --go                              takes away the hold the daily job put on when something looked wrong
// DUSK_CATALOG_DIR is the data folder. the running site reads the file again within five seconds; no restart, no deploy
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FAMILIES, LIMITS } from './config.js';
import { createHost } from './host.js';
import { copies, forceState, parseState, readState, sizeOf, writeState } from './state.js';
import { problems } from '../check-index.mjs';
import { daysBetween, localDay } from './rules.mjs';
import { State } from '../seo/loop/state.mjs';

// nothing of the written pages is loaded here: taking pages back has to work on a day when their code does not
const here = path.dirname(fileURLToPath(import.meta.url)), ENDPOINT = 'https://api.indexnow.org/indexnow';
export const pace = JSON.parse(fs.readFileSync(path.join(here, 'pace.json'), 'utf8'));
export const landing = path.join(here, '..', 'public', 'landing');
export const familyOf = (p, families = FAMILIES) => Object.keys(families).find((id) => families[id].prefixes.some((x) => (x.endsWith('/') ? p.startsWith(x) : p === x))) || null;

// every family that is here, reading what is on disk and asking nobody
export async function openHosts({ dir, siteUrl, root = landing, only = null, named = null, log = console, families = FAMILIES }) {
  const hosts = [];
  for (const [id, f] of Object.entries(families)) {
    if ((only && id !== only) || (f.only === 'named' && !(named || []).includes(id)) || !fs.existsSync(new URL(f.module, import.meta.url))) continue;
    const host = await createHost({ id, dir, root, siteUrl, log, families }); await host.family.start({ poll: false }); hosts.push(host);
  }
  return hosts;
}
export const closeHosts = (hosts) => Promise.all(hosts.map((h) => h.family.stop()));

// what was taken back stays back: one address, everything under a /path/*, or a whole family
export function holds(held) {
  const exact = new Set(), under = [], families = new Set();
  for (const { what } of held) if (what.endsWith('/*')) under.push(what.slice(0, -1)); else if (what.startsWith('/')) exact.add(what); else families.add(what);
  return (p, family) => families.has(family) || exact.has(p) || under.some((u) => p.startsWith(u));
}

// what keeps a page out of the sitemap. a stock page is read as if it were released. whether a page is an empty one is read from
// our own words only: a heading, a link, a block quote and what stands in quotation marks are often a company's words about
// its trouble, and "page not found" is just what broke there
const ours = (html) => html.replace(/<(h1|h2|a|blockquote|q)\b[\s\S]*?<\/\1>/gi, ' ').replace(/&quot;.*?&quot;/g, ' ');
export function faults(at, out, siteUrl) {
  const html = String(out.body).replace('content="noindex, follow"', 'content="max-image-preview:large"'), look = (body) => problems(siteUrl + encodeURI(at), { status: out.status, headers: { 'content-type': out.type }, body }), empty = (why) => why.startsWith('reads as empty');
  return [...look(html).filter((why) => !empty(why)), ...look(ours(html)).filter(empty)];
}

// the first wave's own limits (pace.json): fits() before a page is taken, took() after
export function firstWave(f) {
  const n = {}, key = (x) => (x.group === 'service' ? (x.score < f.least ? 'weak' : null) : x.group === 'part' ? 'part' : ['month', 'incident'].includes(x.group) ? `${x.group} ${x.path.split('/')[2]}` : null);
  const room = (k) => (k === 'weak' ? f.weak_services : k === 'part' ? f.parts : k.startsWith('month ') ? f.months_each : f.incidents_each);
  return {
    fits(x) { const k = key(x); if (f.not.includes(x.group) || (x.group !== 'service' && x.score < f.least) || (/^(?:month|incident) /.test(k || '') && !f.months_of.includes(x.path.split('/')[2]))) return false; return !k || (n[k] || 0) < room(k); },
    took(x) { const k = key(x); if (k) n[k] = (n[k] || 0) + 1; },
  };
}
// a later batch's limits (pace.json, batch): nothing under the floor, and of a weak kind that has not proven itself only the examples it has room for
// parts: so many of one service, and never one that says the same as another that is out or goes along ("images" and "image generation")
export function laterWave({ floor, open, room, partsEach = Infinity, released = [] }) {
  const left = new Map(room), each = new Map(), same = new Set(released.map(meant).filter(Boolean)), of = (x) => x.path.split('/')[2];
  return {
    fits(x) {
      if (left.has(x.group) && !open.has(x.group)) return left.get(x.group) > 0;
      return x.score >= floor && (x.group !== 'part' || ((each.get(of(x)) || 0) < partsEach && !same.has(meant(x.path))));
    },
    refuses: (x) => (x.group === 'part' && twice(x.title, x.path.split('/')[2]) ? `its name says a word twice: ${x.title}` : null),
    took(x) { if (left.has(x.group)) left.set(x.group, left.get(x.group) - 1); if (x.group === 'part') { each.set(of(x), (each.get(of(x)) || 0) + 1); same.add(meant(x.path)); } },
  };
}
// what a part's address is about, without endings and the words that add nothing: /status/openai/file-uploads and /files are one thing
const EMPTY = new Set(['generation', 'upload', 'service', 'system', 'platform', 'feature', 'functionality', 'tool', 'the', 'and']), stem = (w) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '') : w);
export function meant(p) {
  const [, , service, part, more] = p.split('/'); if (!part || more || /^\d{4}-/.test(part) || service === 'all') return null;
  const own = new Set(service.split('-').map(stem)), all = part.split('-').filter(Boolean).map(stem), some = all.filter((w) => !EMPTY.has(w) && !own.has(w)); return `${service} ${(some.length ? some : all).join(' ')}`;
}
// "is constant contact email delivery email campaigns down" reads like a mistake. the service's own name may come twice (mongodb atlas and mongodb
// charts), and so may a word of a web address
export function twice(title, service = '') { const own = new Set(service.split('-').map(stem)), w = (/^(?:is|are) (?:the )?(.+?) down\b/i.exec(title || '')?.[1] || '').toLowerCase().replace(/\S+\.[a-z]\S*/g, ' ').split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 3).map(stem).filter((x) => !own.has(x)); return new Set(w).size < w.length; }
// "is claude down" already has its page. a page made from data never asks the same question as one the build wrote
export function questions(root = landing) {
  const out = new Set(); for (const d of fs.readdirSync(root)) if (/^is-.*-down$/.test(d)) { const t = /<title>([^<]*)/.exec(fs.readFileSync(path.join(root, d, 'index.html'), 'utf8'))?.[1], a = asks(t); if (a) out.add(a); out.add(d.slice(3, -5).replace(/-/g, ' ')); }
  return out;
}
const asks = (title) => /^(?:is|are) (?:the )?(.+?) down\b/i.exec(title || '')?.[1].toLowerCase() || /^(.+?) status\b/i.exec(title || '')?.[1].toLowerCase() || null;

// the best pages that are not out, each held to what a page in the sitemap must be before it is taken
export async function choose({ hosts, state, count, siteUrl, limits = null, taken: written = questions(), log = console }) {
  const held = holds(state.held), waiting = new Map();
  for (const h of hosts) for (const x of h.family.list()) if (!state.pages[x.path] && !(h.family.former?.(x.path) || []).some((p) => state.pages[p]) && ![x.path, ...(h.family.former?.(x.path) || [])].some((p) => held(p, h.id)) && x.score > 0) waiting.set(x.path, { path: x.path, score: x.score, group: x.group, host: h });
  const order = [...waiting.values()].sort((a, b) => b.score - a.score || a.path.localeCompare(b.path)), taken = new Map(), titles = new Set(), skipped = [];
  async function take(x) {
    if (taken.has(x.path) || x.no || (limits && !limits.fits(x))) return;
    // the page above it goes first, so nothing is released that hangs in the air
    const above = waiting.get(x.path.slice(0, x.path.lastIndexOf('/')));
    if (above) { await take(above); if (!taken.has(above.path)) return; }
    if (taken.size >= count) return;
    let why; const heard = x.host.family.heard?.(x.path);
    if (heard && !heard.fresh) { x.no = true; skipped.push({ path: x.path, why: 'its feed has no fresh answer' }); return; }
    try {
      const out = await x.host.answer(x.path);
      const html = out?.body && String(out.body), title = html && /<title>([^<]*)/.exec(html)?.[1];
      why = !out ? 'no page' : out.location ? `goes to ${out.location}` : faults(x.path, out, siteUrl)[0] || (titles.has(title) ? `same title as another page: ${title}` : written.has(asks(title)) ? `asks what an older page answers: ${title}` : null);
      x.title = title; why ||= limits?.refuses?.(x) || null; if (!why) titles.add(title);
    } catch (err) { why = `could not be made: ${err.message}`; }
    if (why) { x.no = true; skipped.push({ path: x.path, why }); } else { taken.set(x.path, x); limits?.took(x); }
  }
  for (const x of order) { if (taken.size >= count) break; await take(x); }
  if (skipped.length) log.log(`${skipped.length} pages did not pass and stay in stock, for example ${skipped.slice(0, 5).map((s) => `${s.path} (${s.why})`).join('; ')}`);
  return { paths: [...taken.values()].map((x) => ({ path: x.path, family: x.host.id, group: x.group, score: x.score, title: x.title })), waiting: waiting.size, skipped };
}

// exactly these addresses and no others. each is held to the same checks; one that no longer passes is left out and named
export async function chooseListed({ hosts, state, wanted, siteUrl, log = console }) {
  const names = new Set(wanted), only = hosts.map((h) => ({ id: h.id, answer: h.answer, family: { former: h.family.former, heard: h.family.heard, *list() { for (const x of h.family.list()) if (names.has(x.path)) yield { ...x, score: Math.max(x.score, 1e-6) }; } } }));
  const out = await choose({ hosts: only, state, count: names.size, siteUrl, log }), got = new Set(out.paths.map((x) => x.path)), why = new Map(out.skipped.map((x) => [x.path, x.why]));
  return { ...out, left: [...names].filter((p) => !got.has(p)).map((p) => ({ path: p, why: why.get(p) || (state.pages[p] ? 'released already' : 'not listed any more, or taken back') })) };
}

// released pages whose feed has said nothing for some days cannot answer their own question: they go back into stock, and out again, into
// the wave they came from, once the feed answers. only a feed that was asked and did not answer counts. when many are silent at once, all
// in all or at one company that hosts status pages, the fault is more likely ours: those are not moved and a person is told. a feed that is gone (404, no such name) says nothing about its
// host. a page only comes back as it went out the first time: still listed, whole, and held by nobody under any name it has had
export async function silence({ hosts, state, siteUrl, today, rule, now = Date.now(), families = FAMILIES }) {
  const old = (f) => now - f.at > rule.days * 864e5, pages = [], feeds = new Map(), trouble = []; let asked = 0, unasked = 0;
  for (const h of hosts) if (h.family.heard) for (const x of h.family.list()) for (const p of [x.path, ...(h.family.former?.(x.path) || [])]) {
    const heard = state.pages[p] && h.family.heard(x.path); if (!heard) continue;
    asked++; for (const f of heard.feeds) feeds.set(f.id, f); const quiet = heard.feeds.filter(old); if (quiet.some((f) => f.failed)) pages.push([p, quiet.filter((f) => f.failed)]); else if (quiet.length) unasked++;
  }
  const by = new Map(); for (const f of feeds.values()) { const b = by.get(f.by) || { all: 0, silent: 0 }; b.all++; if (old(f) && f.failed && f.refused) b.silent++; by.set(f.by, b); }
  const refused = new Set([...by].filter(([, b]) => b.silent > Math.max(rule.few_feeds, b.all * rule.share)).map(([k]) => k));
  for (const k of refused) trouble.push(`${by.get(k).silent} of ${by.get(k).all} feeds at ${k} have not answered for ${rule.days} days; it may be refusing us, so their pages stay`);
  if (unasked > rule.few) trouble.push(`${unasked} released status pages have had no answer for ${rule.days} days because nobody asked; they stay`);
  let out = pages.filter(([, f]) => !f.some((x) => x.refused && refused.has(x.by))).map(([p]) => p);
  if (out.length > Math.max(rule.few, asked * rule.share)) { trouble.push(`${out.length} of ${asked} released status pages have had no answer for ${rule.days} days; that looks like our own fault, so none was moved`); out = []; }
  out = out.slice(0, rule.most);
  const again = state.held.filter((x) => x.silent && hosts.some((h) => h.family.owns(x.what) && h.family.heard?.(x.what)?.fresh)), free = new Set(again), kept = state.held.filter((x) => !free.has(x)), back = holds(kept);
  const next = takeBack({ ...state, held: kept }, out, { why: `its feed has not answered for ${rule.days} days`, today, families }).state, gone = new Set(out);
  const listed = new Map(), returned = [], stay = []; if (again.length) for (const h of hosts) if (h.family.heard) for (const x of h.family.list()) { const names = [x.path, ...(h.family.former?.(x.path) || [])]; for (const n of names) if (free.size && !listed.has(n)) listed.set(n, { h, at: x.path, names }); }
  for (const x of again) {
    const here = listed.get(x.what); let ok = Boolean(here && x.was) && !here.names.some((n) => back(n, here.h.id));
    if (ok) try { const out = await here.h.answer(here.at); ok = Boolean(out?.body) && !out.location && !faults(here.at, out, siteUrl).some((why) => !why.startsWith('thin')); } catch { ok = false; }
    if (ok) { next.pages[x.what] = x.was; returned.push(x.what); } else stay.push(x.what);
  }
  return { state: { ...next, held: next.held.map((h) => (gone.has(h.what) ? { ...h, silent: true, was: state.pages[h.what] } : h)) }, back: out, again: returned, stay, trouble: trouble.join('; ') || null };
}

export function addWave(state, picked, today) {
  const n = Math.max(0, ...state.waves.map((w) => w.n)) + 1, families = {}, pages = { ...state.pages };
  for (const { path: p, family } of picked) { pages[p] = [n, today]; families[family] = (families[family] || 0) + 1; }
  return { ...state, pages, waves: [...state.waves, { n, at: today, count: picked.length, families }] };
}
// former: the addresses a page had before, for an address that is not in the file because the page was released under an older one
export function takeBack(state, what, { why = '', today, families = FAMILIES, former = () => [] }) {
  // a person's word replaces what the silence rule wrote, which would be let go again by itself
  const hold = (h) => { const i = held.findIndex((x) => x.what === h.what); if (i < 0) held.push(h); else if (held[i].silent || (held[i].for && !h.for)) held[i] = h; };
  // for: what a person said when that was more than this address, so --free takes the same words
  const list = [what].flat(), wave = (w) => /^wave-(\d+)$/.exec(w)?.[1], pages = { ...state.pages }, held = [...state.held]; let n = 0;
  for (const w of list) {
    if (!w.startsWith('/') && !wave(w) && !families[w]) throw new Error(`${w} is not an address, a family or a wave`);
    const hit = wave(w) ? (p, x) => x[0] === Number(wave(w)) : holds([{ what: w }]), out = [];
    for (const [p, x] of Object.entries(pages)) if (wave(w) ? hit(p, x) : hit(p, familyOf(p, families))) { delete pages[p]; out.push(p); n++; }
    if (wave(w)) { for (const x of held) if (x.silent && x.was?.[0] === Number(wave(w))) out.push(x.what); }
    // the silent ones under it are the person's now, and do not come out by themselves when it is freed
    else if (!w.startsWith('/') || w.endsWith('/*')) { const under = holds([{ what: w }]); for (let i = held.length; i--;) if (held[i].silent && under(held[i].what, familyOf(held[i].what, families))) held.splice(i, 1); }
    for (const h of wave(w) ? out : [w]) hold({ what: h, at: today, why, ...(wave(w) ? { for: w } : {}) });
    if (w.startsWith('/') && !w.endsWith('/*')) for (const old of former(w)) { if (pages[old]) { delete pages[old]; n++; } hold({ what: old, at: today, why, for: w }); }
  }
  return { state: { ...state, pages, held }, n };
}
// a good copy of the release file: the backup, or one somebody names. what was taken back in any copy that can still be read stays
// back, so putting a file back never releases a page somebody took away
export function restore(dir, from = null) {
  const all = copies(dir), good = from ? parseState(fs.readFileSync(from, 'utf8')) : all.sort((a, b) => sizeOf(b) - sizeOf(a))[0]; if (!good) throw new Error('there is no backup that can be read; name a file');
  const held = [...new Map([...good.held, ...copies(dir).flatMap((s) => s.held)].sort((a, b) => Boolean(b.silent) - Boolean(a.silent)).map((h) => [h.what, h])).values()], back = holds(held), pages = Object.fromEntries(Object.entries(good.pages).filter(([p]) => !back(p, familyOf(p))));
  const next = { ...good, held, pages }; forceState(dir, next); return next;
}

// indexnow hears about a page once, after the live site shows it as released. what was sent is written down after each batch
export async function ping({ dir, siteUrl, state, today, log = console, dry = false, fetchImpl = fetch, most = pace.indexnow.per_day, per = pace.indexnow.per_request, key = fs.readFileSync(path.join(here, '..', 'seo', 'indexnow-key.txt'), 'utf8').trim() }) {
  const file = path.join(dir, 'release', 'pinged.json'), told = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  // a page that was not there as released is tried again after two weeks, and holds nobody else up
  const later = (v) => String(v).startsWith('skipped ') && daysBetween(v.slice(8), today) >= 14, today_ = Object.values(told).filter((d) => d === today).length, todo = Object.keys(state.pages).filter((p) => !told[p] || later(told[p])).slice(0, Math.max(0, most - today_));
  if (dry || !todo.length) { log.log(`indexnow: ${todo.length} pages ${dry ? 'would be sent' : 'to send'}`); return 0; }
  const shown = async (p) => { const r = await fetchImpl(`${siteUrl}${encodeURI(p)}?seo-loop=${Date.now()}`, { redirect: 'manual', signal: AbortSignal.timeout(20_000) }), html = await r.text(); return r.status === 200 && !/noindex/i.test(r.headers.get('x-robots-tag') || '') && !/<meta name="robots" content="[^"]*noindex/i.test(html); };
  const keep = () => { fs.writeFileSync(`${file}.new`, JSON.stringify(told) + '\n'); fs.renameSync(`${file}.new`, file); };
  let sent = 0; const left = [];
  for (let i = 0; i < todo.length; i += per) {
    let batch = todo.slice(i, i + per); const probe = batch.filter((_, k) => k % Math.ceil(batch.length / 4) === 0);
    if (!(await Promise.all(probe.map(shown))).every(Boolean)) {
      const bad = new Set(); for (let k = 0; k < batch.length; k += 4) { const some = batch.slice(k, k + 4), ok = await Promise.all(some.map(shown)); some.forEach((p, x) => { if (!ok[x]) bad.add(p); }); }
      // one page may have gone or moved. half of them is the site, and then nothing is sent
      if (bad.size * 2 >= batch.length) throw new Error(`${[...bad][0]} is not released on the live site yet, nor are ${bad.size - 1} more of ${batch.length}; ${sent} were sent before it`);
      for (const p of bad) { told[p] = `skipped ${today}`; left.push(p); } batch = batch.filter((p) => !bad.has(p)); keep();
    }
    const res = await fetchImpl(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(siteUrl).host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList: batch.map((p) => siteUrl + encodeURI(p)) }), signal: AbortSignal.timeout(30_000) });
    if (res.status !== 200 && res.status !== 202) throw new Error(`indexnow answered ${res.status}; ${sent} were sent before it`);
    for (const p of batch) told[p] = today;
    keep(); sent += batch.length;
  }
  if (left.length) log.log(`indexnow: ${left.length} pages were left out, the live site does not show them as released: ${left.slice(0, 5).join(', ')}`);
  log.log(`indexnow: ${sent} pages sent`);
  return sent;
}

export const holdFile = (dir) => path.join(dir, 'release', 'HOLD');
export const heldBack = (dir) => { try { return fs.readFileSync(holdFile(dir), 'utf8').trim() || 'no reason given'; } catch (err) { if (err.code === 'ENOENT') return null; throw err; } };
// one writer at a time: the daily job and a person at the keyboard
export async function locked(dir, today, work) {
  const unlock = new State(path.join(dir, 'release'), { today }).lock();
  if (!unlock) throw new Error('another release job is running; try again in a few minutes');
  try { return await work(); } finally { unlock(); }
}

export function statusText(state, dir) {
  const by = {}; for (const [p, [w]] of Object.entries(state.pages)) { const f = familyOf(p) || 'other'; (by[w] ??= {})[f] = (by[w][f] || 0) + 1; }
  const lines = [`${Object.keys(state.pages).length} addresses are released`];
  for (const w of state.waves) lines.push(`  wave ${w.n}, ${w.at}: ${w.count} went out${by[w.n] ? `, now ${Object.entries(by[w.n]).map(([f, n]) => `${n} ${f}`).join(', ')}` : ', none left'}`);
  if (state.held.length) lines.push(`taken back and kept back: ${state.held.length}, last ${state.held.slice(-5).map((h) => `${h.what}${h.why ? ` (${h.why})` : ''}`).join(', ')}`);
  const hold = heldBack(dir); if (hold) lines.push(`ON HOLD: ${hold}. after a look, --go starts it again`);
  if (fs.existsSync(path.join(dir, 'STOP'))) lines.push('STOPPED: the STOP file is there, visitors get "try again" on all of these pages');
  return lines.join('\n');
}

export const mayGo = (hosts, family, families = pace.families) => hosts.filter((h) => h.id === family || families[h.id]?.on !== false);

export async function main(argv = process.argv.slice(2), env = process.env, log = console) {
  const has = (n) => argv.includes(`--${n}`), arg = (n) => { const i = argv.indexOf(`--${n}`), v = argv[i + 1]; return i >= 0 && v && !v.startsWith('--') ? v : null; };
  const dir = env.DUSK_CATALOG_DIR, siteUrl = (env.SITE_URL || 'https://dusk.bot').replace(/\/+$/, ''), today = localDay(), dry = has('dry-run');
  if (!dir) throw new Error('set DUSK_CATALOG_DIR to the data folder');
  if (has('status') || !argv.length) return log.log(statusText(readState(dir), dir));
  if (has('ping')) return void await ping({ dir, siteUrl, state: readState(dir), today, dry, log });
  if (has('restore')) return locked(dir, today, () => log.log(`put back: ${sizeOf(restore(dir, arg('restore')))} pages are released`));
  if (has('go')) { fs.rmSync(holdFile(dir), { force: true }); return log.log('the hold is gone'); }
  for (const verb of ['back', 'free']) if (has(verb)) {
    const what = arg(verb); if (!what) throw new Error(`--${verb} needs an address, a family or a wave`);
    return locked(dir, today, async () => {
      const state = readState(dir);
      if (verb === 'free') { const held = state.held.filter((h) => h.what !== what && h.for !== what); if (held.length === state.held.length) throw new Error(`${what} was not taken back`); if (!dry) writeState(dir, { ...state, held }); return log.log(`${what} may go out again`); }
      // only an address the file does not know needs its family, to say what it was called when it went out. taking back must work without one
      let old = []; if (what.startsWith('/') && !what.endsWith('/*') && !state.pages[what]) try { const hosts = await openHosts({ dir, siteUrl, only: familyOf(what), named: env.DUSK_CATALOG_FAMILIES?.split(','), log }); old = hosts.flatMap((h) => h.family.former?.(what) || []); await closeHosts(hosts); } catch (err) { log.log(`its older addresses could not be looked up (${err.message})`); }
      const { state: next, n } = takeBack(state, what, { why: arg('why') || 'by hand', today, former: () => old });
      if (!dry) writeState(dir, next);
      log.log(`${dry ? 'would take back' : 'took back'} ${n} addresses (${what})`);
    });
  }
  if (!has('wave')) throw new Error('say --status, --wave, --back, --free, --ping or --go');
  const from = arg('from'), wanted = from ? [...new Set(fs.readFileSync(from, 'utf8').split('\n').map((l) => l.split('\t')[0].trim().replace(siteUrl, '')).filter((l) => l.startsWith('/')))] : null; if (has('from') && !wanted?.length) throw new Error('--from needs a file with addresses');
  const first = has('first') ? pace.first_wave : null, count = wanted ? wanted.length : first ? first.count : Number(arg('count')), family = arg('family'), list = arg('list');
  if (!Number.isInteger(count) || count < 1 || count > LIMITS.perSitemap) throw new Error(`--count is a number from 1 to ${LIMITS.perSitemap}`);
  if (family && !FAMILIES[family]) throw new Error(`there is no family ${family}`);
  const hold = heldBack(dir); if (hold && !dry) throw new Error(`on hold: ${hold}. look first, then --go`);
  await locked(dir, today, async () => {
    // a family that is off in pace.json goes out by hand only when it is named
    const all = await openHosts({ dir, siteUrl, only: family, named: env.DUSK_CATALOG_FAMILIES?.split(','), log }), hosts = mayGo(all, family); for (const h of all) if (!hosts.includes(h)) log.log(`${h.id} is off in pace.json and stays in stock; --family ${h.id} releases it all the same`);
    try {
      const state = readState(dir); if (first && state.waves.length) throw new Error(`there has been a first wave already (${state.waves[0].at}); use --wave --count`);
      const { paths, waiting, left = [] } = wanted ? await chooseListed({ hosts, state, wanted, siteUrl, log }) : await choose({ hosts, state, count, siteUrl, limits: first && firstWave(first), log }), next = addWave(state, paths, today), w = next.waves.at(-1);
      if (left.length) log.log(`${left.length} of the list stay in stock: ${left.slice(0, 10).map((x) => `${x.path} (${x.why})`).join('; ')}`);
      if (!paths.length) return log.log('nothing to release');
      if (list) fs.writeFileSync(list, `address\tgroup\tscore\ttitle\n${paths.map((x) => `${siteUrl}${x.path}\t${x.group}\t${x.score.toFixed(1)}\t${x.title}`).join('\n')}\n`);
      if (!dry) writeState(dir, next);
      const by = {}; for (const x of paths) by[x.group] = (by[x.group] || 0) + 1; log.log(`by kind: ${Object.entries(by).map(([g, n]) => `${n} ${g}`).join(', ')}`);
      log.log(`${dry ? 'would release' : 'released'} ${paths.length} of ${waiting} waiting as wave ${w.n}: ${Object.entries(w.families).map(([f, n]) => `${n} ${f}`).join(', ')}\nfirst: ${paths.slice(0, 12).map((x) => x.path).join(' ')}\nlast: ${paths.slice(-3).map((x) => x.path).join(' ')}`);
    } finally { await closeHosts(hosts); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main().then(() => process.exit(0), (err) => { console.error(`error: ${err.message}`); process.exit(1); });
