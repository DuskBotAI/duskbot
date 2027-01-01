// the data on disk and the little of it that stays in memory. servers.jsonl has one full record a line and is read a line at a
// time; index.json has a short row for each, in order of worth, and says where its line is
import fs from 'node:fs';
import path from 'node:path';
import { isUp, ways } from './words.js';

export const BIT = { up: 1, net: 2, pkg: 4, open: 8, key: 16, sign: 32, licence: 64, code: 128, domain: 256, retired: 512, free: 1024 };
export const ROW = { slug: 0, name: 1, by: 2, maker: 3, topics: 4, bits: 5, stars: 6, score: 7, last: 8, at: 9, size: 10, text: 11, pub: 12, guide: 13 };
export function bitsOf(r, w = ways(r)) {
  const need = w.net?.wants, keyed = (w.pkg?.need || []).some((e) => e.isSecret); let b = 0;
  if (isUp(r)) b |= BIT.up; if (w.net) b |= BIT.net; if (w.pkg) b |= BIT.pkg; if (need === 'open' || (w.pkg && !(w.pkg.need || []).length)) b |= BIT.open; if (need === 'key' || keyed) b |= BIT.key; if (need === 'oauth') b |= BIT.sign; if (need === 'open') b |= BIT.free;
  if (r.r?.licence && r.r.licence !== 'NOASSERTION') b |= BIT.licence; if (r.r && !r.r.gone) b |= BIT.code; if (r.m.kind === 'domain') b |= BIT.domain; if (r.old || r.r?.archived) b |= BIT.retired; return b;
}
export function writeStore(dir, { records, makers, topics }, { day, seen, counts }) {
  fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, 'servers.jsonl'), ids = new Map(makers.map((m, i) => [m.id, i])), rows = [], fd = fs.openSync(`${file}.new`, 'w', 0o644); let at = 0, held = [];
  const flush = () => { fs.writeSync(fd, held.join('')); held = []; };
  for (const r of records) { const { score, ...rest } = r, line = `${JSON.stringify(rest)}\n`, size = Buffer.byteLength(line); rows.push([r.s, r.name, r.full === r.name ? 0 : r.full, ids.get(r.m.id), r.k.map((k) => topics.indexOf(k)), bitsOf(r), r.r?.other ? 0 : r.r?.stars || 0, score, r.last, at, size - 1, r.d.length > 118 ? `${r.d.slice(0, 116).replace(/ [^ ]*$/, '')} ...` : r.d, r.pub, r.guide ? r.guide[0] : 0]); at += size; held.push(line); if (held.length > 500) flush(); }
  flush(); fs.closeSync(fd); fs.renameSync(`${file}.new`, file);
  const index = path.join(dir, 'index.json'); fs.writeFileSync(`${index}.new`, `${JSON.stringify({ v: 1, day, seen, counts, size: at, topics, makers: makers.map((m) => ({ id: m.id, name: m.name, kind: m.kind, n: m.l.length, ...(m.rank && { rank: m.rank }), ...(m.series && { series: m.series, all: m.all }) })), rows })}\n`, { mode: 0o644 }); fs.renameSync(`${index}.new`, index);
}

// every address ever given, with the name of its server. it only grows, and is written before the pages that use it
export const GIVEN = 'addresses.json';
export function readGiven(dir) {
  const file = path.join(dir, GIVEN), had = fs.existsSync(path.join(dir, 'index.json')); let given = new Map();
  // one that cannot be read must stop the build: without it, addresses would be given away
  if (fs.existsSync(file)) { given = new Map(Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))); if (!given.size) throw new Error(`${file} is empty`); }
  if (had) { const s = openStore(dir); s.rows.forEach((r, i) => { const { n } = s.read(i); if (!given.has(n)) given.set(n, r[0]); }); s.close(); }
  const by = new Map(); for (const [n, s] of given) { if (by.has(s)) throw new Error(`/${s} belongs to ${by.get(s)} and to ${n}`); by.set(s, n); }
  return given;
}
export function writeGiven(dir, given) { fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, GIVEN); fs.writeFileSync(`${file}.new`, `${JSON.stringify(Object.fromEntries([...given].sort(([a], [b]) => (a < b ? -1 : 1))))}\n`, { mode: 0o644 }); fs.renameSync(`${file}.new`, file); }

// the store without what the registry took down since it was built (gone: names). every list, count, search and file is made from this one
export function without(store, gone) {
  const slugs = new Set(gone.map((x) => x.slug).filter(Boolean)), names = new Set(gone.map((x) => x.n)); if (!gone.length) return store;
  const rows = store.rows.filter((r) => !slugs.has(r[0])), mine = store.makersList.map(() => []); rows.forEach((r, i) => mine[r[3]].push(i));
  const makersList = store.makersList.map((m, i) => { const series = m.series?.filter((s) => !names.has(s.n)), lost = store.mine[i].length - mine[i].length, less = (m.series?.length || 0) - (series?.length || 0); return lost || less ? { ...m, n: m.n - lost, series: series?.length ? series : undefined, ...(m.all && { all: m.all - lost - less }) } : m; });
  return { ...store, rows, by: new Map(rows.map((r, i) => [r[0], i])), mine, makersList, makers: makersList, read: (i) => store.read(store.by.get(rows[i][0])) };
}

export function openStore(dir) {
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), fd = fs.openSync(path.join(dir, 'servers.jsonl'), 'r');
  // the two files are written one after the other: a pair that does not belong together is not used
  if (index.v !== 1 || fs.fstatSync(fd).size !== index.size) { fs.closeSync(fd); throw new Error('index.json and servers.jsonl do not belong together'); }
  const by = new Map(index.rows.map((r, i) => [r[0], i])), makers = new Map(index.makers.map((m, i) => [m.id, i])), mine = index.makers.map(() => []); index.rows.forEach((r, i) => mine[r[3]].push(i));
  return { ...index, by, makerAt: makers, mine, makersList: index.makers, read(i) { const row = index.rows[i], b = Buffer.allocUnsafe(row[10]); fs.readSync(fd, b, 0, row[10], row[9]); return JSON.parse(b.toString('utf8')); }, close() { try { fs.closeSync(fd); } catch { /* closed already */ } } };
}

// the search. rows are in order of worth already, so the first good ones are the ones to show. q: { q, topic, runs, key, by, sort, from }
const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
export function finder(store) {
  let hay = null; const PER = 40, T = (id) => store.topics.indexOf(id), KEY = { none: BIT.open, sign: BIT.sign, key: BIT.key }, RUN = { online: BIT.net, here: BIT.pkg };
  const text = (r) => fold(`${r[1]}\n${r[0]}\n${store.makersList[r[3]].name}\n${r[11]}`);
  return function find(o = {}) {
    hay ||= store.rows.map(text); const words = fold(String(o.q || '').slice(0, 80)).split(/[^\p{L}\p{N}.]+/u).filter(Boolean).slice(0, 6), t = o.topic ? T(o.topic) : -1, must = (KEY[o.key] || 0) | (RUN[o.runs] || 0) | (o.by === 'domain' ? BIT.domain : 0) | (o.code === '1' ? BIT.licence : 0), hits = [];
    if (o.topic && t < 0) return { n: 0, rows: [], per: PER, from: 0 };
    for (let i = 0; i < hay.length; i++) {
      const r = store.rows[i]; if ((r[5] & must) !== must || (t >= 0 && !r[4].includes(t))) continue; let v = 0, h = hay[i], ok = true;
      for (const w of words) { const at = h.indexOf(w); if (at < 0) { ok = false; break; } const line = h.indexOf('\n'), start = at === 0 || /[^\p{L}\p{N}]/u.test(h[at - 1]); v += at < line ? (at === 0 ? 5 : start ? 4 : 2) : start ? 1.2 : 0.4; }
      if (ok) hits.push([i, words.length ? v / words.length + Math.min(2.4, r[7]) + (words.length === 1 && h.slice(0, h.indexOf('\n')) === words[0] ? 2 : 0) : 0]);
    }
    if (o.sort === 'new') hits.sort((a, b) => String(store.rows[b[0]][12]).localeCompare(String(store.rows[a[0]][12])) || a[0] - b[0]); else if (o.sort === 'stars') hits.sort((a, b) => store.rows[b[0]][6] - store.rows[a[0]][6] || a[0] - b[0]); else if (o.sort === 'name') hits.sort((a, b) => store.rows[a[0]][1].localeCompare(store.rows[b[0]][1], 'en') || a[0] - b[0]); else if (words.length) hits.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const from = Math.max(0, Math.min(10_000, Math.floor(Number(o.from) || 0))); return { n: hits.length, from, per: PER, rows: hits.slice(from, from + PER).map(([i]) => i) };
  };
}
