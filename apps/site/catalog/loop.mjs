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
import { FAMILIES } from './config.js';
import { isBlank, readState, sizeOf, writeState } from './state.js';
import { addDays, checkBatch, daysBetween, decide, localDay, perDay, reasonsToStop, toInspect, weakKinds } from './rules.mjs';
import { addWave, choose, closeHosts, familyOf, heldBack, holdFile, laterWave, locked, openHosts, pace as numbers, silence, ping, statusText, takeBack } from './release.mjs';

const pathOf = (url) => { try { return decodeURIComponent(new URL(url).pathname); } catch { return url; } };
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// what search console says, and today's share of the index looks
// moved: a released page's older address to the one it has now, which is the one google knows by now
export async function measure({ gsc, state, released, moved = new Map(), pace, today, siteUrl, mainSpent, dry = false, log }) {
  const until = addDays(today, -LAG_DAYS), days = pace.stop.recent_days + pace.stop.usual_days + 7;
  const brandPages = `^${quote(siteUrl)}(?:${pace.stop.brand_pages.map((p) => quote(p)).join('|')})$`;
  const [site, brand, rows] = await Promise.all([
    gsc.query({ startDate: addDays(until, -days), endDate: until, dimensions: ['date'] }),
    gsc.query({ startDate: addDays(until, -days), endDate: until, dimensions: ['date'], filters: [{ dimension: 'page', operator: 'includingRegex', expression: brandPages }] }),
    gsc.pages(addDays(today, -pace.look.window_days), today)]);
  const seen = {}; for (const [url, r] of Object.entries(rows)) seen[pathOf(url)] = r;
  for (const [old, now] of moved) if (seen[now]) seen[old] = { impressions: (seen[old]?.impressions || 0) + seen[now].impressions, clicks: (seen[old]?.clicks || 0) + seen[now].clicks };
  const byFamily = {}; for (const [p, [wave, day]] of Object.entries(released.pages)) { const f = familyOf(p); if (f) (byFamily[f] ??= []).push({ path: p, wave, day }); }
  const index = state.read('index.json', {});
  for (const p of Object.keys(index)) if (!released.pages[p]) delete index[p];
  const room = Math.max(0, Math.min(state.left('inspect'), pace.look.site_total_per_day - mainSpent - state.spent('inspect')));
  // a dry run remembers nothing, so what it asked google could not be counted: it asks nothing
  const wanted = toInspect({ byFamily, index, pace, today, most: room }), todo = dry ? [] : wanted; let next = 0, failed = 0, done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < todo.length && failed < 6) {
      const p = todo[next++]; state.spend('inspect');
      try { const r = await gsc.inspect(siteUrl + encodeURI(moved.get(p) || p)); index[p] = { indexed: r.indexed, coverage: r.coverage, checked: today }; done++; } catch (err) { failed++; log.log(`inspect ${p}: ${err.message.slice(0, 160)}`); }
    }
  }));
  state.write('index.json', index);
  log.log(dry ? `would look at ${wanted.length} pages in google's index` : `looked at ${done} of ${todo.length} pages in google's index${failed ? `, ${failed} calls failed` : ''}`);
  return { site: perDay(site, site, 'impressions'), brand: perDay(site, brand, 'clicks'), seen, byFamily, index };
}

// why the live site does not show what is released, or null. asked before anything new goes out
export async function hidden({ siteUrl, released, fetchImpl, pace = numbers }) {
  const get = (at) => fetchImpl(`${siteUrl}${at}?seo-loop=${Date.now()}`, { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(20_000) });
  try {
    const r = await get('/catalog/health.json'); if (r.status !== 200) return `the live site has no catalog (${r.status})`;
    const h = await r.json(), ill = Object.entries(h.families || {}).filter(([id, f]) => !f.ok && pace.families[id]?.on !== false);
    // a family that waits in stock does not hold up the others
    if (h.stopped || ill.length || (!h.ok && !h.families)) return `the live catalog is not well: ${h.stopped ? 'stopped' : ill.map(([id, f]) => `${id} (${f.note})`).join(', ') || 'it does not say why'}`;
    const all = Object.keys(released.pages), some = all.filter((_, i) => i % Math.ceil(all.length / 6) === 0); let bad = 0, last = '';
    for (const p of some) { const x = await get(encodeURI(p)), html = await x.text(); if (x.status !== 200 || /noindex/i.test(x.headers.get('x-robots-tag') || '') || /<meta name="robots" content="[^"]*noindex/i.test(html)) { bad++; last = `${p} (${x.status})`; } }
    // one page may just have gone; half of them is the site
    return some.length && bad * 2 >= some.length ? `${bad} of ${some.length} released pages are not shown as released, for example ${last}` : null;
  } catch (err) { return `the live site could not be read (${err.message})`; }
}

// how many released status pages have no answer that is fresh enough, and the words for a person when it is more than one in twenty. on 30 december 2026 it was
// 40% for four hours, and nothing said so
export function cannotTell(hosts) {
  const l = hosts.find((h) => h.family.late)?.family.late(); if (!l?.pages) return null; const n = l.late.length, said = `${n} of ${l.pages} released status pages cannot tell how things are now`;
  return { said, alarm: n * 20 > l.pages ? `${said}, ${Math.round((n / l.pages) * 100)}%: ${l.late.slice(0, 5).join(', ')}${n > 5 ? ' and others' : ''}. the oldest answer is ${l.oldest.times} times its pace old` : null };
}

export async function run({ dir, siteUrl, state, gsc, pace = numbers, today = localDay(), mainSpent = 0, dry = false, again = false, families = FAMILIES, named = null, root, fetchImpl = fetch, log = console }) {
  const lines = [], say = (t) => { lines.push(t); log.log(t); };
  if (!again && !dry && state.read('ran.json', { day: null }).day === today) return say('the catalog has already had its day'), { state: 'done' };
  if (fs.existsSync(path.join(dir, 'STOP'))) return say('the catalog is stopped by its STOP file; nothing was looked at'), { state: 'stopped' };
  return locked(dir, today, async () => {
    // the day is written down first: a run that dies halfway is not done twice
    state.write('ran.json', { day: today });
    let released = readState(dir); checkBatch(pace.batch);
    // the whole folder may be lost, backup and all: the private copy still knows better
    const kept = sizeOf(state.read('released.json', null)); if (kept > 20 && isBlank(released)) throw new Error(`the release file says nothing is released, but the copy of the last run has ${kept} pages. put it back: node catalog/release.mjs --restore ${state.file('released.json')}`);
    const hosts = await openHosts({ dir, siteUrl, root, named, families, log }), answers = cannotTell(hosts); let person = null; if (answers) { say(answers.alarm || answers.said); person = answers.alarm; }
    try {
    const moved = new Map(); for (const h of hosts) if (h.family.former) for (const x of h.family.list()) for (const old of h.family.former(x.path)) if (released.pages[old]) moved.set(old, x.path);
    const m = await measure({ gsc, state, released, moved, pace, today, siteUrl, mainSpent, dry, log: { log: say } });
    const notice = state.readText('MANUAL_ACTION', '').trim(), hold = heldBack(dir), stop = reasonsToStop({ ...m, notice, pace });
    if (stop.length && !hold && !dry) fs.writeFileSync(holdFile(dir), `${today}: ${stop.join('; ')}\n`);
    const all = Object.values(m.byFamily).flat(), settled = all.filter((p) => p.day <= addDays(today, -pace.look.settled_days));
    const clicksPerPage = settled.length ? settled.reduce((n, p) => n + (m.seen[p.path]?.clicks || 0), 0) / settled.length : 0;
    const plans = Object.keys(pace.families).map((family) => decide({ family, pages: m.byFamily[family] || [], index: m.index, seen: m.seen, pace, today, clicksPerPage }));
    if (stop.length || hold) say(`EVERYTHING STOPS: ${stop.join('; ') || hold}. no page goes out or back until a person has looked (release.mjs --go)`);
    for (const p of plans) say(`${p.family}: ${p.state}. ${p.why}. ${p.numbers.out} out`);
    if (!stop.length && !hold) {
      for (const p of plans) if (p.back.length) { const r = takeBack(released, p.back, { why: 'google did not take it', today, families }); released = r.state; say(`${p.family}: ${r.n} pages ${dry ? 'would go' : 'went'} back into stock`); }
      const hush = pace.silent ? await silence({ hosts, state: released, siteUrl, today, rule: pace.silent, families }) : { back: [], again: [], stay: [], trouble: null };
      if (hush.trouble) { say(hush.trouble); person = [person, hush.trouble].filter(Boolean).join('; '); }
      if (hush.back.length || hush.again.length || hush.stay.length) { released = hush.state; say(`${hush.back.length} pages ${dry ? 'would go' : 'went'} back because their feeds are silent${hush.back.length ? `: ${hush.back.slice(0, 5).join(', ')}` : ''}; ${hush.again.length} ${dry ? 'would go' : 'went'} out again because theirs answer${hush.stay.length ? `; ${hush.stay.length} answer but stay in stock: gone, not whole, or taken back by a person` : ''}`); }
      let grow = plans.filter((p) => p.count), made = null;
      // no new pages for a site that does not show the ones it has
      const dark = grow.length ? await hidden({ siteUrl, released, fetchImpl, pace }) : null; if (dark) { say(`no page goes out: ${dark}`); grow = []; }
      if (grow.length) {
        const picked = [], batches = state.read('batches.json', {});
        for (const p of grow) { const host = hosts.filter((h) => h.id === p.family); if (!host.length) { say(`${p.family}: its folder is not here`); continue; } 
          // batches.json: how many this family has had, and when the last one was
          const past = batches[p.family] || { n: 0, day: null }; if (past.day && daysBetween(past.day, today) < pace.grow.rest_days) { say(`${p.family}: its last batch was made ${daysBetween(past.day, today)} days ago`); continue; }
          const floor = pace.batch.floors[Math.min(past.n, pace.batch.floors.length - 1)], groups = new Map(); for (const h of host) for (const x of h.family.list()) for (const at of [x.path, ...(h.family.former?.(x.path) || [])]) groups.set(at, x.group);
          const weak = weakKinds({ family: p.family, pages: m.byFamily[p.family] || [], groupOf: (at) => groups.get(at), index: m.index, seen: m.seen, pace, today }); for (const w of weak.why) say(`${p.family}, ${w}`);
          const { paths } = await choose({ hosts: host, state: released, count: p.count, siteUrl, limits: laterWave({ floor, ...weak, partsEach: pace.batch.parts_each, released: Object.keys(released.pages) }), log: { log: say } }), kinds = {}; for (const x of paths) kinds[x.group] = (kinds[x.group] || 0) + 1;
          say(`${p.family}: batch ${past.n + 1}, pages of ${floor} expected visits a month and more: ${paths.length ? Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', ') : 'none is left'}`); const lowest = pace.batch.floors.at(-1); let under = 0; for (const h of host) for (const x of h.family.list()) if (x.score < lowest && !released.pages[x.path]) under++; if (under) say(`${p.family}: ${under} pages wait under the lowest floor (${lowest})`); picked.push(...paths); batches[p.family] = { n: past.n + 1, day: today };
        }
        if (picked.length) { released = addWave(released, picked, today); const w = released.waves.at(-1); say(`wave ${w.n} ${dry ? 'would go' : 'goes'} out: ${Object.entries(w.families).map(([f, n]) => `${n} ${f}`).join(', ')}`); } else say('nothing in stock may go out today');
        made = batches;
      }
      if (!dry && (grow.length || hush.back.length || hush.again.length || hush.stay.length || plans.some((p) => p.back.length))) {
        writeState(dir, released); if (made) state.write('batches.json', made);
        // the running site reads the new file within seconds
        if (fetchImpl === fetch) await new Promise((r) => { setTimeout(r, 15_000); });
      }
      if (!dry) try { await ping({ dir, siteUrl, state: released, today, fetchImpl, most: pace.indexnow.per_day, per: pace.indexnow.per_request, log: { log: say } }); } catch (err) { say(`indexnow: ${err.message}`); }
    }
    // a copy in the private folder, in case the data folder is lost
    state.write('released.json', released);
    state.writeText('report.md', `# pages made from data, ${today}\n\n${lines.map((l) => `- ${l}`).join('\n')}\n\n${statusText(released, dir)}\n`);
    state.writeText(`reports/${today}.md`, state.readText('report.md'));
    return { state: stop.length || hold ? 'stopped' : 'ok', plans, stop, released, person };
    } finally { await closeHosts(hosts); }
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
    if (out.person) { console.log(`NEEDS A PERSON: ${out.person}`); return 2; }
    return 0;
  } catch (err) { console.log(`NEEDS A PERSON: the catalog job broke: ${err.stack || err}`); return 2; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) process.exit(await main());
