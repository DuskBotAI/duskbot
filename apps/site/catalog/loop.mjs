// the daily look at how google takes the pages made from data, after the seo loop is done (seo/loop/daily.sh starts it).
// it reads search console, decides for each family with rules.mjs and the numbers in pace.json, and says what it did in
// plain words. everything it knows stays in the seo loop's private state folder, under catalog/
//   node catalog/loop.mjs --dry-run      look and decide, change nothing
//   node catalog/loop.mjs                the real thing, once a day (--again does it a second time)
// google's manual actions cannot be read by a program: when search console or its mail shows one, put the words into
// <state folder>/catalog/MANUAL_ACTION and everything stops at the next run
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadSettings, LAG_DAYS } from '../seo/loop/config.mjs';
import { State } from '../seo/loop/state.mjs';
import { gscClient, gscConfigured } from '../seo/jobs/gsc.mjs';
import { localDay } from '../seo/quality.mjs';
import { FAMILIES } from './config.js';
import { readState, writeState } from './state.js';
import { addDays, decide, perDay, reasonsToStop, toInspect } from './rules.mjs';
import { addWave, choose, closeHosts, familyOf, heldBack, holdFile, locked, openHosts, pace as numbers, ping, statusText, takeBack } from './release.mjs';

const pathOf = (url) => { try { return decodeURIComponent(new URL(url).pathname); } catch { return url; } };
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// what search console says, and today's share of the index looks
export async function measure({ gsc, state, released, pace, today, siteUrl, mainSpent, log }) {
  const until = addDays(today, -LAG_DAYS), days = pace.stop.recent_days + pace.stop.usual_days + 7;
  const brandPages = `^${quote(siteUrl)}(?:${pace.stop.brand_pages.map((p) => quote(p)).join('|')})$`;
  const [site, brand, rows] = await Promise.all([
    gsc.query({ startDate: addDays(until, -days), endDate: until, dimensions: ['date'] }),
    gsc.query({ startDate: addDays(until, -days), endDate: until, dimensions: ['date'], filters: [{ dimension: 'page', operator: 'includingRegex', expression: brandPages }] }),
    gsc.pages(addDays(today, -pace.look.window_days), today)]);
  const seen = {}; for (const [url, r] of Object.entries(rows)) seen[pathOf(url)] = r;
  const byFamily = {}; for (const [p, [wave, day]] of Object.entries(released.pages)) { const f = familyOf(p); if (f) (byFamily[f] ??= []).push({ path: p, wave, day }); }
  const index = state.read('index.json', {});
  for (const p of Object.keys(index)) if (!released.pages[p]) delete index[p];
  const room = Math.max(0, Math.min(state.left('inspect'), pace.look.site_total_per_day - mainSpent - state.spent('inspect')));
  const todo = toInspect({ byFamily, index, pace, today, most: room }); let next = 0, failed = 0, done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < todo.length && failed < 6) {
      const p = todo[next++]; state.spend('inspect');
      try { const r = await gsc.inspect(siteUrl + encodeURI(p)); index[p] = { indexed: r.indexed, coverage: r.coverage, checked: today }; done++; } catch (err) { failed++; log.log(`inspect ${p}: ${err.message.slice(0, 160)}`); }
    }
  }));
  state.write('index.json', index);
  log.log(`looked at ${done} of ${todo.length} pages in google's index${failed ? `, ${failed} calls failed` : ''}`);
  return { site: perDay(site, site, 'impressions'), brand: perDay(site, brand, 'clicks'), seen, byFamily, index };
}

export async function run({ dir, siteUrl, state, gsc, pace = numbers, today = localDay(), mainSpent = 0, dry = false, again = false, families = FAMILIES, named = null, root, fetchImpl = fetch, log = console }) {
  const lines = [], say = (t) => { lines.push(t); log.log(t); };
  if (!again && !dry && state.read('ran.json', { day: null }).day === today) return say('the catalog has already had its day'), { state: 'done' };
  if (fs.existsSync(path.join(dir, 'STOP'))) return say('the catalog is stopped by its STOP file; nothing was looked at'), { state: 'stopped' };
  return locked(dir, today, async () => {
    // the day is written down first: a run that dies halfway is not done twice
    state.write('ran.json', { day: today });
    let released = readState(dir);
    const m = await measure({ gsc, state, released, pace, today, siteUrl, mainSpent, log: { log: say } });
    const notice = state.readText('MANUAL_ACTION', '').trim(), hold = heldBack(dir), stop = reasonsToStop({ ...m, notice, pace });
    if (stop.length && !hold && !dry) fs.writeFileSync(holdFile(dir), `${today}: ${stop.join('; ')}\n`);
    const all = Object.values(m.byFamily).flat(), settled = all.filter((p) => p.day <= addDays(today, -pace.look.settled_days));
    const clicksPerPage = settled.length ? settled.reduce((n, p) => n + (m.seen[p.path]?.clicks || 0), 0) / settled.length : 0;
    const plans = Object.keys(pace.families).map((family) => decide({ family, pages: m.byFamily[family] || [], index: m.index, seen: m.seen, pace, today, clicksPerPage }));
    if (stop.length || hold) say(`EVERYTHING STOPS: ${stop.join('; ') || hold}. no page goes out or back until a person has looked (release.mjs --go)`);
    for (const p of plans) say(`${p.family}: ${p.state}. ${p.why}. ${p.numbers.out} out`);
    if (!stop.length && !hold) {
      for (const p of plans) if (p.back.length) { const r = takeBack(released, p.back, { why: 'google did not take it', today, families }); released = r.state; say(`${p.family}: ${r.n} pages ${dry ? 'would go' : 'went'} back into stock`); }
      const grow = plans.filter((p) => p.count);
      if (grow.length) {
        const hosts = await openHosts({ dir, siteUrl, root, named, families, log }), picked = [];
        try { for (const p of grow) { const host = hosts.filter((h) => h.id === p.family); if (!host.length) { say(`${p.family}: its folder is not here`); continue; } picked.push(...(await choose({ hosts: host, state: released, count: p.count, siteUrl, log: { log: say } })).paths); } } finally { await closeHosts(hosts); }
        if (picked.length) { released = addWave(released, picked, today); const w = released.waves.at(-1); say(`wave ${w.n} ${dry ? 'would go' : 'goes'} out: ${Object.entries(w.families).map(([f, n]) => `${n} ${f}`).join(', ')}`); } else say('nothing left in stock that may go out');
      }
      if (!dry && (grow.length || plans.some((p) => p.back.length))) {
        writeState(dir, released);
        // the running site reads the new file within seconds
        if (fetchImpl === fetch) await new Promise((r) => { setTimeout(r, 15_000); });
      }
      if (!dry) try { await ping({ dir, siteUrl, state: released, today, fetchImpl, most: pace.indexnow.per_day, per: pace.indexnow.per_request, log: { log: say } }); } catch (err) { say(`indexnow: ${err.message}`); }
    }
    // a copy in the private folder, in case the data folder is lost
    state.write('released.json', released);
    state.writeText('report.md', `# pages made from data, ${today}\n\n${lines.map((l) => `- ${l}`).join('\n')}\n\n${statusText(released, dir)}\n`);
    state.writeText(`reports/${today}.md`, state.readText('report.md'));
    return { state: stop.length || hold ? 'stopped' : 'ok', plans, stop, released };
  });
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const settings = loadSettings(env), today = localDay(), dry = argv.includes('--dry-run'), dir = env.DUSK_CATALOG_DIR;
  if (!dir) { console.log('DUSK_CATALOG_DIR is not set: there is no catalog here'); return 0; }
  if (!gscConfigured()) { console.log('NEEDS A PERSON: the catalog job has no search console (DUSK_GSC_CREDENTIALS, DUSK_GSC_SITE)'); return 2; }
  const main_ = new State(settings.state, { dry: true, today }), stopped = main_.stopped();
  if (stopped) { console.log(`stopped with the seo loop (${stopped})`); return 0; }
  const state = new State(path.join(settings.state, 'catalog'), { dry, today, caps: { inspect: numbers.look.inspect_per_day } });
  try {
    const out = await run({ dir, siteUrl: settings.siteUrl, state, gsc: gscClient(), today, mainSpent: main_.spent('inspect'), dry, again: argv.includes('--again') });
    if (out.state === 'stopped' && out.stop) { console.log('NEEDS A PERSON: the pages made from data are on hold, see above'); return 2; }
    return 0;
  } catch (err) { console.log(`NEEDS A PERSON: the catalog job broke: ${err.stack || err}`); return 2; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) process.exit(await main());
