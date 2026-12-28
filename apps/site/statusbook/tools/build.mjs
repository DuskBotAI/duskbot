// makes the first data: asks every feed once, then reads the companies' own history pages where their robots.txt lets us,
// so pages have real past notices from the first day. never on the production server; run it on another machine and copy the
// folder over (README.md). it can be stopped and started again: what is done stays done
//   node statusbook/tools/build.mjs <folder> [--only id,id] [--months 12] [--again]
import fs from 'node:fs';
import path from 'node:path';
import { createBook } from '../book.js';
import { historyPage } from '../formats.js';
import { monthStart } from '../facts.js';

const args = process.argv.slice(2), dir = path.resolve(args[0]), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const { sources, services } = JSON.parse(fs.readFileSync(new URL('../services.json', import.meta.url), 'utf8'));
const only = opt('only', '')?.split(',').filter(Boolean), again = args.includes('--again'), months = Number(opt('months', 12)), UA = 'ai-status-reader/1.0';
const book = createBook({ dir, sources, budget: { timeout: 15000 } }); book.load();
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), known = new Map(); for (const s of services) known.set(s.src, Math.max(known.get(s.src) || 0, s.known || 0));
const ids = Object.keys(sources).filter((id) => !only.length || only.includes(id)), tally = { ok: 0, failed: [], history: 0, closed: 0, none: 0, pages: 0 };

// the history pages all sit with one company, so they are read one after another, and a "too many" slows everything down
let gap = 350, turn = Promise.resolve(), told = 0;
const queue = () => { const mine = turn.then(() => wait(gap)); turn = mine; return mine; };
async function get(url) {
  for (let k = 0; k < 5; k++) {
    await queue();
    const r = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'error', signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (r?.status === 429 || r?.status === 503) { r.body?.cancel().catch(() => {}); const after = Number(r.headers.get('retry-after')) || 0; gap = Math.min(3000, gap * 1.3); if (++told % 5 === 1) console.log(`${r.status} from ${new URL(url).hostname}, retry-after ${after}; one every ${Math.round(gap)} ms now`); turn = turn.then(() => wait(Math.min(60_000, Math.max(10_000, after * 1000)))); continue; }
    return r?.ok ? r.text() : null;
  }
  return null;
}
// the rules for everybody (*) in a robots.txt: may we read this path
export function allowed(robots, p) {
  let mine = false, best = '', ok = true, last = '';
  for (const line of String(robots || '').split('\n')) {
    const m = /^\s*(user-agent|disallow|allow)\s*:\s*([^#]*)/i.exec(line); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { mine = last === 'user-agent' ? mine || v === '*' : v === '*'; last = k; continue; }
    last = k; if (!mine || !v) continue;
    const re = new RegExp(`^${v.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$')}`);
    if (re.test(p) && v.length >= best.length) { ok = k === 'allow' || (v.length === best.length && ok); best = v; }
  }
  return ok;
}
async function past(id) {
  const s = sources[id], d = book.get(id); if (s.k !== 'statuspage' || d.past || (d.parts || []).some((p) => /^[0-9A-Z]{26}$/.test(p.id))) return;
  const robots = await get(`https://${s.h}/robots.txt`); if (!allowed(robots, '/history.json?page=1')) { tally.closed++; d.past = 'closed'; return book.put(id, d); }
  const want = known.get(id) >= 35 ? Math.ceil(months / 3) : 1; let first = null, got = 0;
  for (let p = 1; p <= want; p++) {
    const text = await get(`https://${s.h}/history.json?page=${p}`); if (!text) break;
    let h; try { h = historyPage(text, s.h); } catch { break; }
    got++; tally.pages++; if (h.made) d.made = h.made; if (h.site) d.site = h.site;
    // the list with the parts and the whole story wins over the history's one line
    const have = new Set(d.inc.map((i) => i.id)); book.merge(d, h.incidents.filter((i) => !have.has(i.id)));
    if (h.months.length) first = monthStart(h.months.at(-1));
    if (d.made && first && first <= d.made) break;
  }
  if (!got) { tally.none++; d.past = 'none'; } else { tally.history++; d.past = new Date().toISOString().slice(0, 10); if (first) d.from = Math.min(d.from ?? Infinity, Math.max(first, d.made || 0)); }
  book.put(id, d);
}
let k = 0, done = 0; const t = Date.now();
await Promise.all(Array.from({ length: 8 }, async () => {
  for (;;) {
    const id = ids[k++]; if (!id) return;
    const m = book.meta.get(id);
    if (again || !m.okAt) { let ok = await book.check(id, { list: true }); if (!ok) { await wait(1500); ok = await book.check(id, { list: true }); } if (ok) tally.ok++; else tally.failed.push(`${id}: ${m.error}`); } else tally.ok++;
    if (m.okAt) await past(id).catch((err) => console.log(id, err.message));
    if (++done % 100 === 0) { console.log(done, 'of', ids.length, `${Math.round((Date.now() - t) / 1000)} s`, JSON.stringify({ ...tally, failed: tally.failed.length })); await book.save(true); }
  }
}));
await book.save(true); await book.stop();
fs.writeFileSync(path.join(dir, 'failed.txt'), `${tally.failed.join('\n')}\n`);
console.log('done', JSON.stringify({ ...tally, failed: tally.failed.length }), JSON.stringify(book.load_()));
