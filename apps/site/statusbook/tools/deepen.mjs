// fills in older notices that so far are only a title, a time and a last word: their whole story and the parts they named, from
// the company's own page for each one. only where robots.txt lets us, one request at a time for each company and four in all, the most looked for first.
// never on the production server; can be stopped and started again
//   node statusbook/tools/deepen.mjs <folder> [--most 250] [--minutes 90]
import fs from 'node:fs';
import path from 'node:path';
import { oneNotice } from '../formats.js';
import { allowed } from './robots.mjs';

const args = process.argv.slice(2), dir = path.resolve(args[0]), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : Number(args[i + 1]); }, most = opt('most', 250), until = Date.now() + opt('minutes', 90) * 60_000, UA = 'ai-status-reader/1.0';
const { sources, services } = JSON.parse(fs.readFileSync(new URL('../services.json', import.meta.url), 'utf8')), wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const vol = new Map(); for (const s of services) vol.set(s.src, Math.max(vol.get(s.src) || 0, s.vol || 0));
let gap = 250, rest = 0, asked = 0, filled = 0, told = 0;
async function get(url) {
  for (let k = 0; k < 4; k++) {
    await wait(gap); while (rest > Date.now()) await wait(rest - Date.now()); asked++; const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(12000) }).catch(() => null);
    if (r?.status === 429 || r?.status === 503) { r.body?.cancel().catch(() => {}); told++; gap = Math.min(3000, gap * 1.4); rest = Date.now() + Math.min(120_000, Math.max(20_000, (Number(r.headers.get('retry-after')) || 0) * 1000)); continue; }
    return r?.ok ? r.text() : null;
  }
  return null;
}
const list = Object.keys(sources).filter((id) => sources[id].k === 'statuspage').sort((a, b) => (vol.get(b) || 0) - (vol.get(a) || 0)); let n = 0, next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { for (;;) {
  const id = list[next++]; if (!id || Date.now() > until) return;
  const file = path.join(dir, 's', `${id}.json`); let d; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
  const thin = d.inc.filter((i) => i.p === null && i.up.length <= 1 && !i.whole && !i.m).slice(0, most); if (!thin.length || d.past === 'closed') continue;
  const h = sources[id].h; if (!allowed(await get(`https://${h}/robots.txt`), '/incidents/abc.json')) { console.log(id, 'its robots.txt says no'); continue; }
  let miss = 0, got = 0;
  for (const i of thin) {
    if (Date.now() > until || miss > 3) break;
    const text = await get(`https://${h}/incidents/${i.id}.json`); if (!text) { miss++; continue; }
    try { Object.assign(i, oneNotice(text, h), { whole: 1 }); if (!i.unsure) delete i.unsure; got++; filled++; } catch { miss++; }
  }
  d.inc.sort((a, b) => b.at - a.at); const tmp = `${file}.new`; fs.writeFileSync(tmp, JSON.stringify(d), { mode: 0o644 }); fs.renameSync(tmp, file);
  if (++n % 10 === 0) console.log(`${n} feeds, last ${id} (${got} of ${thin.length}); ${filled} filled, ${asked} asked, ${told} told to wait, waits ${Math.round(gap)} ms`);
} }));
if (Date.now() > until) console.log('time is up; run it again to go on');
console.log(`done: ${n} feeds, ${filled} notices filled in, ${asked} requests, told to wait ${told} times`);
