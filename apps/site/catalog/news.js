// tells the search engines that listen (indexnow) when a released page has news: the company opened a notice it rates major or critical itself, and
// later that it is over. it runs in the site's own thread of a family, so it hears of it within minutes. one notice is told of twice at most, when it
// opens and when it has stayed closed for a while, however often it flaps in between. what was told is written down before it is sent: a send
// that failed or a restart in the middle loses one message and never repeats one. this file has one writer, and a share of the day of its own
// (pace.json, indexnow.news), so it and the daily job never have to agree
import fs from 'node:fs';

const HOUR = 3.6e6, ENDPOINT = 'https://api.indexnow.org/indexnow';
const NOINDEX = /<meta name="robots" content="[^"]*noindex/i;

export function createNews({ file, held = () => false, siteUrl, key, rule, fetchImpl = fetch, now = Date.now, log = console }) {
  let state = { v: 1, told: {}, day: '', sent: 0, pages: {} }, busy = false;
  try { const was = JSON.parse(fs.readFileSync(file, 'utf8')); if (was?.v === 1 && was.told) state = was; } catch (err) { if (err.code !== 'ENOENT') log.warn(`news: ${file} could not be read (${err.message}); it starts again`); }
  const keep = () => { fs.writeFileSync(`${file}.new`, `${JSON.stringify(state)}\n`); fs.renameSync(`${file}.new`, file); }, tries = new Map();

  // does the live page say what is true now? the answers of the last minute are kept at several places on the way
  async function says(path, open) {
    const r = await fetchImpl(`${siteUrl}${encodeURI(path)}?seo-loop=${now()}`, { redirect: 'manual', signal: AbortSignal.timeout(20_000) }), html = await r.text();
    return r.status === 200 && !/noindex/i.test(r.headers.get('x-robots-tag') || '') && !NOINDEX.test(html) && /<title>[^<]*\bincident\b/i.test(html) === open;
  }

  // pages: [{ path, fresh, vol, open: [{ id, at }] }], the released pages of the family. at is when the notice last moved
  async function look(pages) {
    if (busy) return 0; busy = true;
    try {
      const t = now(), day = new Date(t).toISOString().slice(0, 10), due = []; let moved = false;
      if (state.day !== day) { state.day = day; state.sent = 0; state.pages = {}; moved = true; for (const [id, x] of Object.entries(state.told)) if (t - (x.over || x.open) > 60 * 24 * HOUR) delete state.told[id]; }
      const byPath = new Map(); for (const [id, x] of Object.entries(state.told)) if (!x.over) (byPath.get(x.path) || byPath.set(x.path, []).get(x.path)).push([id, x]);
      for (const p of pages) {
        // without a fresh answer nobody knows whether it is over
        if (!p.fresh) continue; const here = new Set(p.open.map((i) => `${p.path} ${i.id}`));
        for (const i of p.open) { const id = `${p.path} ${i.id}`; if (!state.told[id] && t - i.at < rule.hours * HOUR) due.push({ id, path: p.path, open: true, vol: p.vol || 0 }); }
        for (const [id, x] of byPath.get(p.path) || []) {
          if (here.has(id)) { if (x.gone) { delete x.gone; moved = true; } continue; }
          if (!x.gone) { x.gone = t; moved = true; }
          // while another one is open the page still says so, and there is nothing new to tell
          if (t - x.gone >= rule.quiet_minutes * 60_000 && !p.open.length) due.push({ id, path: p.path, open: false, vol: p.vol || 0 });
        }
      }
      // what is over first, then the most looked for. what opens leaves room for what will be over
      due.sort((a, b) => a.open - b.open || b.vol - a.vol); const go = new Map();
      if (!held()) for (const x of due) {
        const n = state.pages[x.path] || 0; if (!go.has(x.path) && (state.sent + go.size >= rule.per_day - (x.open ? rule.keep_for_over : 0) || n >= rule.per_page)) continue;
        if (!go.has(x.path)) { const k = `${x.id} ${x.open}`, tried = (tries.get(k) || 0) + 1; tries.set(k, tried); if (tries.size > 2000) tries.clear(); let ok = false; if (tried <= 10) try { ok = await says(x.path, x.open); } catch { /* the next look asks again */ } if (!ok) continue; go.set(x.path, []); }
        go.get(x.path).push(x);
      }
      for (const [path, list] of go) { state.sent++; state.pages[path] = (state.pages[path] || 0) + 1; for (const x of list) if (x.open) state.told[x.id] = { path, open: t }; else state.told[x.id].over = t; moved = true; }
      if (moved) keep();
      if (!go.size) return 0;
      const res = await fetchImpl(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(siteUrl).host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList: [...go.keys()].map((p) => siteUrl + encodeURI(p)) }), signal: AbortSignal.timeout(30_000) });
      if (res.status !== 200 && res.status !== 202) throw new Error(`indexnow answered ${res.status}`);
      log.log(`news: told of ${[...go].map(([p, l]) => `${p} (${l[0].open ? 'open' : 'over'})`).join(', ')}`); return go.size;
    } catch (err) { log.warn(`news: ${err.message}`); return 0; } finally { busy = false; }
  }
  return { look, get state() { return state; } };
}
