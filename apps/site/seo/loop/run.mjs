// one day of the loop. seo/loop/README.md says what it does and how to run, stop and undo it
//   node seo/loop/run.mjs --dry-run              look and plan, change nothing anywhere
//   node seo/loop/run.mjs --dry-run --facts --most=100   only hold about 100 facts against their sources, change nothing
//   node seo/loop/run.mjs --try=/guides/x --out=<folder>   write and review one page into a folder, leave the site alone
//   seo/loop/daily.sh                            the real day, in a fresh copy of the repo
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRecords, loadRelease, plan as pagePlan, saveRelease, seoDir } from '../records.mjs';
import { localDay } from '../quality.mjs';
import { gscClient, gscConfigured } from '../jobs/gsc.mjs';
import { run as indexnow } from '../jobs/indexnow.mjs';
import { sceneId } from '../art/scene.mjs';
import { anyapiClient } from './anyapi.mjs';
import { ClaudeDown, runClaude } from './claude.mjs';
import { addDays, daysBetween, loadSettings, NeedsPerson, repoDir, RIVALS, siteDir } from './config.mjs';
import { addLesson, dueLook, judge, lesson, reverts, untouched, windows } from './judge.mjs';
import { measure, readPages } from './measure.mjs';
import { nimbleClient } from './nimble.mjs';
import { findOpenings } from './openings.mjs';
import { buildPlan, gateSnapshot, isOurs } from './plan.mjs';
import { pagesWith, refreshPrices, runJson } from './prices.mjs';
import { afterFailure, afterSuccess, awake, ended, endings, rememberStart, resting, sameLoss } from './due.mjs';
import { refresh as refreshDataPages } from '../jobs/data-pages.mjs';
import { weeklyReport } from './report.mjs';
import { asDeployed, buildAndCheck, checkRecord, draw, gitIn, fileOf, isLive, mergeMain, olderThanLive, putBack, readBuild, readLive, release, sample, settledAt, sh, Undo, waitLive } from './ship.mjs';
import { BudgetSpent, State } from './state.mjs';
import { reloadFacts } from '../facts.mjs';
import { apply, asShown, checkFacts, clearRight, lastDay, lostValues, oldValues, loadFacts, namedValues, readSource, saveFacts, saysOld, sourceMemory, usedFacts } from './truth.mjs';
import { inStock, markLive, readQueue, releasePace, toWrite } from './stock.mjs';
import { CodexDown, runCodex, writerFor } from './writer.mjs';
import { refreshFacts, writeAndReview } from './write.mjs';

const ledgerFile = path.join(seoDir, 'loop', 'ledger.json'), plannedFile = path.join(seoDir, 'planned.json'), releaseFile = path.join(seoDir, 'release.json');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, v, space = 1) => fs.writeFileSync(f, JSON.stringify(v, null, space) + '\n');
const inSite = (file) => path.join(siteDir, file);
class Stopped extends Error {}

function context({ settings, today, dry, log }) {
  const state = new State(settings.state, { dry, caps: settings.caps, today, log });
  if (!gscConfigured()) throw new NeedsPerson('search console is not connected: set DUSK_GSC_CREDENTIALS and DUSK_GSC_SITE');
  const look = { site: new URL(settings.siteUrl).hostname, rivals: RIVALS };
  let nimble = null;
  if (!settings.paid) log('a dry run or a rehearsal: no paid service is called, so no google ranks, no ai answers and no plan prices'); else if (fs.existsSync(settings.nimbleKey)) nimble = nimbleClient({ keyFile: settings.nimbleKey, state, ...look }); else log(`no nimble key at ${settings.nimbleKey}: no google ranks, ai answers or rival pages today`);
  const anyapi = !settings.paid ? null : anyapiClient({ key: settings.anyapiKey, state, monthlyUsd: settings.anyapiMonthlyUsd, ...look });
  const claude = async (options) => {
    const why = state.stopped(); if (why) throw new Stopped(why);
    return runClaude({ bin: settings.claude, model: settings.model, state, ...options });
  };
  return { settings, today, state, log, gsc: gscClient(), nimble, anyapi, claude, sources: sourceMemory(state), write: writerFor({ settings, state, claude, log }), seeds: readJson(path.join(seoDir, 'loop', 'tracked.json')), person: [] };
}

const livePaths = () => [...readBuild().pages.keys()];
const look = (ctx, extra = {}) => measure({ ...ctx, siteUrl: ctx.settings.siteUrl, paths: livePaths(), openings: (tracked) => findOpenings({ ...ctx, tracked, ours: isOurs }), ...extra });
// pages of ours that are not seo records (docs, pricing, pages other tools make), so nothing is written twice
function otherPages(records) {
  const known = new Set(records.map((r) => r.path)), read = (html, re) => (re.exec(html)?.[1] || '').replace(/<[^>]+>/g, ' ');
  return livePaths().filter((p) => !known.has(p)).map((p) => { const html = fs.readFileSync(fileOf(p), 'utf8'); return { path: p, type: 'page', title: read(html, /<title>([^<]*)/), h1: read(html, /<h1[^>]*>([\s\S]*?)<\/h1>/) }; });
}
const products = () => Object.values(readJson(path.join(seoDir, 'facts', 'competitors.json')).products).map((p) => p.name);
// a record as it is written, with the names of facts still in it
const asWritten = (r) => readJson(inSite(r.file));
// live and stocked pages whose own words still say a fact as it was before it changed, unless somebody read them and said no
function outOfDate(records, state) {
  const { facts } = loadFacts(), moved = facts.filter((f) => f.node.was), cleared = state.read('cleared.json', {});
  if (!moved.length) return [];
  return records.filter((r) => r.indexable || waitsInStock(r)).map((r) => { const raw = asWritten(r); return { path: r.path, raw, facts: saysOld(raw, moved, cleared[r.path]) }; }).filter((o) => o.facts.length);
}
const whatChanged = (facts) => facts.slice(0, 4).map((f) => `${f.name}, ${f.field.replace(/_/g, ' ')}: "${oldValues(f).join('" or "')}" is now "${f.node[f.key]}"`).join('; ');
const clear = (state, more) => { const all = state.read('cleared.json', {}); for (const [p, refs] of Object.entries(more)) all[p] = { ...all[p], ...refs }; state.write('cleared.json', all); };
const waitsInStock = (r) => r.review?.status === 'approved' && ['draft', 'queued'].includes(r.state.status);
const stockOf = (ctx, snapshot, records, release) => inStock({ records, release, queue: readQueue(), tracked: [...ctx.seeds.keywords, ...(snapshot.tracked?.keywords || [])], hold: new Set(outOfDate(records, ctx.state).map((o) => o.path)) });
function choose(ctx, snapshot, ledger, repriced = [], reasons = {}) {
  const { records, release: cohorts } = pagePlan({ preview: false });
  const growth = readJson(path.join(seoDir, 'growth.json')), queue = readQueue(), { pace } = ctx.settings, stock = stockOf(ctx, snapshot, records, cohorts);
  const going = releasePace({ release: cohorts, records, index: snapshot.index, snapshot: gateSnapshot(snapshot, ctx.settings.siteUrl), growth, today: ctx.today, siteUrl: ctx.settings.siteUrl, pace });
  const writing = { room: toWrite({ stock: stock.length, daily: going.daily ?? 0, pace }), why: `${stock.length} pages in stock; ${going.why}` };
  const plan = buildPlan({ snapshot, records, ledger, writing, queue, pace, growth, tries: ctx.state.read('tries.json', []), today: ctx.today, products: products(), planned: readJson(plannedFile).paths, others: otherPages(records), repriced, reasons });
  return { ...plan, going, stock };
}
const showFamilies = (families) => Object.entries(families).filter(([, f]) => f.pages).sort((a, b) => b[1].weight - a[1].weight).map(([n, f]) => `${n} ${f.weight} (${f.clicks} clicks, ${f.pages} pages${f.stopped ? ', no new ones' : ''})`).join('; ');
const show = (a) => `  ${String(a.score).padStart(6)}  ${a.kind.padEnd(8)} ${a.path}${a.to ? ` into ${a.to}` : ''}  (${a.why})`;

// puts a candidate record in the tree just long enough to hold it to the site's checks. a new page also needs its
// address, a place in the stock and its two pictures before the build will look at it
function placer(action, file, ctx, undo) {
  const target = inSite(file);
  return async (record) => {
    undo.keep(target);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    // the checks refuse a live page nobody approved, and the review only comes after them, so this passing copy says yes
    fs.writeFileSync(target, JSON.stringify({ ...record, review: { ...record.review, status: 'approved' } }, null, 2) + '\n');
    if (action.kind === 'new') {
      const id = sceneId(action.path), art = path.join(siteDir, 'public', 'landing', 'art');
      undo.keep(plannedFile, releaseFile, path.join(seoDir, 'art', 'rendered.json'), path.join(seoDir, 'art', 'og6.json'), path.join(siteDir, 'art-src', 'og6', 'rendered.json'), path.join(art, 'og.jpg'), path.join(art, 'seo', `${id}.webp`), path.join(art, 'seo', `${id}-660.webp`), path.join(art, 'og6', `${id}.jpg`));
      const planned = readJson(plannedFile); if (!planned.paths.includes(action.path)) writeJson(plannedFile, { ...planned, paths: [...planned.paths, action.path] });
      const cohorts = loadRelease();
      cohorts.pages[action.path] = { status: 'queued', stock: 'loop', score: action.score };
      saveRelease(cohorts);
      await draw({ python: ctx.settings.python, ids: [id] });
    }
    return checkRecord(target);
  };
}

async function writePage(ctx, action, folder, undo) {
  const records = loadRecords(), known = records.find((r) => r.path === action.path), before = known ? { ...asWritten(known), file: known.file } : null;
  const file = before?.file || `seo/pages/${action.type}/${action.path.split('/').at(-1)}.json`;
  const live = pagePlan({ preview: false }).indexable.map((r) => ({ path: r.path, title: r.title }));
  const extra = [...readBuild().pages.keys()].filter((p) => !live.some((r) => r.path === p)).map((p) => ({ path: p, title: '' }));
  const out = await writeAndReview({ action, before, folder, livePages: [...live, ...extra], write: ctx.write, claude: ctx.claude, check: placer(action, file, ctx, undo), nimble: ctx.nimble, lessons: ctx.state.readText('lessons.md'), today: ctx.today, site: new URL(ctx.settings.siteUrl).hostname, log: ctx.log, named: namedValues, shown: asShown });
  return { ...out, file };
}

// ── the real day ──
async function day(ctx) {
  const { settings, state, today, log } = ctx, git = gitIn(repoDir), ref = `origin/${settings.base}`;
  if (!fs.realpathSync(repoDir).startsWith(fs.realpathSync(settings.state) + path.sep)) throw new NeedsPerson('the real day only runs in a copy of the repo made by seo/loop/daily.sh; use --dry-run here');
  // this folder is the run's own copy, thrown away afterwards, so going back to the last commit loses nobody's work
  const clean = async () => { await git('restore', '--source=HEAD', '--staged', '--worktree', '--', 'apps/site'); await git('clean', '-fdq', '--', 'apps/site'); };
  const commit = async (message) => { await git('add', '-A', '--', 'apps/site'); if ((await git('diff', '--cached', '--name-only')).trim() || fs.existsSync(path.resolve(repoDir, (await git('rev-parse', '--git-path', 'MERGE_HEAD')).trim()))) await git('commit', '-q', '-m', message); };
  const push = async () => { try { await git('push', '-q', 'origin', `HEAD:refs/heads/${settings.branch}`); } catch (err) { throw new NeedsPerson(`could not push ${settings.branch}: ${err.message}`); } };
  const readLedger = () => (fs.existsSync(ledgerFile) ? readJson(ledgerFile) : []), saveLedger = (l) => writeJson(ledgerFile, l);
  const blob = async (file) => (await git('hash-object', '-w', inSite(file))).trim();
  const giveUp = (action, why) => { log(`  dropped: ${why.join('; ').slice(0, 900)}`); state.write('tries.json', [...state.read('tries.json', []), { path: action.path, kind: action.kind, at: today, why: why.slice(0, 8) }].slice(-300)); };

  // 1. the newest released site, plus the loop's own changes
  const factsBefore = loadFacts().facts, { merged, replaced } = await mergeMain({ ref, log });
  let ledger = readLedger();
  for (const e of ledger) if (!e.verdict && replaced.some((f) => f.endsWith(e.file))) e.verdict = 'replaced';
  if (merged) {
    reloadFacts();
    const lost = lostValues(factsBefore, loadFacts().facts);
    if (lost.length) { ctx.sources.forget(lost); log(`facts: main's version replaced the loop's, so these are read again: ${lost.join(', ')}`); }
    saveLedger(ledger);
    try { await draw({ python: settings.python }); await buildAndCheck(); } catch (err) { throw new NeedsPerson(`${settings.base} with the loop's pages on it does not pass the site's checks: ${err.message}`); }
    await commit(`seo loop: ${settings.base} merged in, ${today}`);
  }

  // 2. what is live, what google and the assistants say
  const spotOf = (e) => ({ path: e.kind === 'link' ? e.from[0] : e.path, to: e.kind === 'merge' ? e.to : undefined });
  const standing = (e) => !['replaced'].includes(e.verdict) && !e.reverted_at;
  const seen = new Map(await Promise.all([...new Map(ledger.filter(standing).map((e) => [e.path, e])).values()].map(async (e) => [e.path, await isLive(spotOf(e).path, settings.liveUrl, spotOf(e))])));
  for (const e of ledger) if (!e.live_at && seen.get(e.path)) e.live_at = today;
  // pages that were wrong after a deploy rest. one that is right again is free; the others are told to a person every day and hold up nobody
  const backToStart = rememberStart(state), marked = resting(state.read('relinked-broken.json', {}), today), well = await Promise.all(Object.keys(marked).map((p) => isLive(p, settings.liveUrl))), broken = Object.fromEntries(Object.entries(marked).filter((_, i) => !well[i]));
  if (Object.keys(broken).length) ctx.person.push(`still wrong on the live site and left out of every deploy's checks: ${Object.entries(broken).map(([p, day]) => `${p} (since ${day})`).join(', ')}`);
  const missing = awake([...seen].filter(([, ok]) => !ok).map(([p]) => p), broken);
  if (missing.length) log(`not live yet, or replaced by another deploy: ${missing.join(', ')}`);
  const snapshot = await look(ctx);
  await askAssistants(ctx);

  // 3. judge what is old enough, and put back what made things worse
  const results = state.read('results.json', {});
  for (const e of ledger) {
    const days = dueLook(e, today); if (!days) continue;
    const records = pagePlan({ preview: false }).records, w = windows(e, days), last = days === 28;
    const [before, after] = await Promise.all([readPages(ctx.gsc, ...w.before), readPages(ctx.gsc, ...w.after)]);
    const out = judge({ entry: e, before, after, others: untouched({ entry: e, records, ledger, days }), indexed: snapshot.index[e.path]?.indexed, last });
    e.looked = days; results[e.id] = out.numbers;
    log(`judged ${e.kind} ${e.path} at day ${days}: ${out.verdict || 'too early to say'} ${JSON.stringify(out.numbers)}`);
    if (!out.verdict) continue;
    e.verdict = out.verdict; e.judged_at = today;
    if (e.note) state.writeText('lessons.md', addLesson(state.readText('lessons.md'), lesson(e, out, records.find((r) => r.path === e.path)?.type || 'page', today)));
    if (!reverts(e, out.verdict)) continue;
    if ((await blob(e.file)) !== e.after) { log(`  ${e.path} has changed since, so it stays`); continue; }
    fs.writeFileSync(inSite(e.file), await git('cat-file', 'blob', e.before));
    try { await draw({ python: settings.python }); await buildAndCheck(); e.reverted_at = today; saveLedger(ledger); await commit(`seo loop: put back ${e.path}, its ${e.kind} lost traffic`); } catch (err) { await clean(); log(`  could not put it back: ${err.message}`); ctx.person.push(`${e.path} lost traffic after its ${e.kind} and could not be put back`); }
  }
  state.write('results.json', results); saveLedger(ledger); await commit(`seo loop: results, ${today}`);
  const settled = await settledAt({ state, git, today });

  // 4. what new releases let the pages say
  const notes = state.read('notes.json', []);
  try {
    const facts = path.join(seoDir, 'facts', 'dusk.md');
    const fresh = await refreshFacts({ text: fs.readFileSync(facts, 'utf8'), changelog: readJson(path.join(siteDir, 'public', 'landing', 'releases', 'changelog.json')), claude: ctx.claude, folder: state.file('work/facts'), log });
    if (fresh) { fs.writeFileSync(facts, fresh.text); await buildAndCheck(); await commit(`seo loop: facts from the release notes up to ${fresh.version}`); state.write('notes.json', [...notes, ...fresh.outdated.map((l) => ({ at: today, text: `a release may have made this fact out of date: ${l}` }))].slice(-40)); }
  } catch (err) { if (err instanceof Stopped) throw err; await clean(); log(`facts: ${err.message}`); if (err instanceof ClaudeDown) { ctx.claudeDown = true; ctx.person.push(`claude is not available: ${err.message}`); } }

  const rebuilt = async () => (await git('status', '--porcelain', '--', 'apps/site/public/landing')).split('\n').map((l) => /landing(\/.*)\/index\.html$/.exec(l)?.[1]).filter((p) => p && livePaths().includes(p));
  // the pages made from data that written pages may link to: one that was taken back loses its links today
  try {
    const small = state.read('data-pages-held.json', null), { changed, more, gone, held } = await refreshDataPages({ siteUrl: settings.liveUrl, accept: (lost) => sameLoss(small, lost, today) });
    if (held) { state.write('data-pages-held.json', { day: today, gone }); ctx.person.push(`${gone.length} pages made from data are not in the live sitemap any more${small ? ', and most of them are others than last time' : ''}. the written pages keep their links to them for today; if the same ones are still missing at the next run, the links go`); } else if (small) { state.write('data-pages-held.json', null); if (changed && gone.length) ctx.person.push(`${gone.length} pages made from data were still missing, so the links to them are gone`); }
    if (changed) { await buildAndCheck(); state.write('relinked.json', [...new Set([...state.read('relinked.json', []), ...(await rebuilt())])]); await commit(`seo loop: data pages that may be linked, ${more.length} new and ${gone.length} gone, ${today}`); log(`data pages: ${more.length} new, ${gone.length} gone`); }
  } catch (err) { if (err instanceof Stopped) throw err; await clean(); log(`data pages: ${err.message}; the list stays as it is`); }

  // words that held until a day, like an offer: the build leaves them out by itself, but the live site only changes with a deploy
  try {
    const over = ended(endings(path.join(seoDir, 'pages')), state.read('ended.json', null), today), due = over.due.filter((p) => livePaths().includes(p));
    if (due.length) { await buildAndCheck(); state.write('relinked.json', [...new Set([...state.read('relinked.json', []), ...due])]); await commit(`seo loop: words that held until yesterday are gone from ${due.length} pages, ${today}`); log(`words that held until a day are over on ${due.join(', ')}`); }
    state.write('ended.json', over.done);
  } catch (err) { if (err instanceof Stopped) throw err; await clean(); log(`words that end on a day: ${err.message}`); }

  // 5. what the ai plans cost today, when the plan tracker is there
  let repriced = [], repricedPages = [], moved = '';
  try {
    const prices = settings.paid ? await refreshPrices() : null;
    if (prices) {
      repriced = pagesWith(prices.changed, pagePlan({ preview: false }).records);
      await draw({ python: settings.python }); await buildAndCheck();
      // pages built straight from the numbers changed with them
      if (prices.changed.length) repricedPages = await rebuilt();
      await commit(`seo loop: ai plan prices, ${today}`);
      if (prices.notes.length) state.write('notes.json', [...state.read('notes.json', []), ...prices.notes.map((t) => ({ at: today, text: t }))].slice(-40));
      moved = prices.changed.map((c) => `${c.ref} ${c.from} to ${c.to}`).join(', ');
      log(`plan prices: ${moved || 'nothing changed'}${repriced.length ? `; written pages to put right: ${repriced.join(', ')}` : ''}`);
    }
  } catch (err) { await clean(); log(`plan prices: ${err.message}`); state.write('notes.json', [...state.read('notes.json', []), { at: today, text: `the plan tracker failed: ${err.message.slice(0, 200)}` }].slice(-40)); }

  const reasons = Object.fromEntries(repriced.map((p) => [p, moved]));

  // a week's share of the facts is held against its sources, and pages that still say an old one are put right first
  // pages rebuilt from a changed number or fact stay on this list until a deploy has carried them
  const waiting = state.read('undeployed.json', []);
  repricedPages = [...new Set([...waiting, ...repricedPages, ...(await holdFacts(ctx, { commit, clean, rebuilt }))])];
  state.write('undeployed.json', repricedPages);
  const tried = state.read('tries.json', []), found = outOfDate(pagePlan({ preview: false }).records, state).filter((o) => !tried.some((t) => t.path === o.path && daysBetween(t.at, today) < 7)).slice(0, 10);
  if (found.length) try { const right = await clearRight(found, factReaders(ctx)); clear(state, right); if (Object.keys(right).length) log(`facts: the words are right on ${Object.keys(right).join(', ')}`); } catch (err) { if (err instanceof Stopped) throw err; log(`facts: nobody read the pages with old words: ${err.message.slice(0, 200)}`); }
  const old = new Map(outOfDate(pagePlan({ preview: false }).records, state).filter((o) => found.some((f) => f.path === o.path)).map((o) => [o.path, o.facts]));
  for (const [p, facts] of old) { reasons[p] = [reasons[p], `${whatChanged(facts)}. if no words on the page say the old fact, reply SKIP: TEXT IS RIGHT`].filter(Boolean).join('; '); if (!repriced.includes(p)) repriced.push(p); }

  // 6. today's changes, one commit each
  const plan = choose(ctx, snapshot, ledger, repriced, reasons), shipped = [];
  log(`page kinds: ${showFamilies(plan.families)}`);
  log(`today's plan (new pages to write: ${plan.writing.room}. ${plan.writing.why}):\n${plan.actions.map(show).join('\n') || '  nothing worth changing'}`);
  for (const action of ctx.claudeDown ? plan.actions.filter((a) => ['link', 'merge'].includes(a.kind)) : plan.actions) {
    const why = state.stopped(); if (why) throw new Stopped(why);
    log(`${action.kind} ${action.path}`);
    try {
      const entry = { id: `${today}-${action.kind}-${sceneId(action.path)}`, path: action.path, kind: action.kind, at: today, live_at: null };
      if (action.kind === 'link') {
        const records = loadRecords();
        for (const p of action.from) { const { file } = records.find((r) => r.path === p), rec = readJson(inSite(file)); fs.writeFileSync(inSite(file), JSON.stringify({ ...rec, related: [...(rec.related || []), action.path] }, null, 2) + '\n'); }
        Object.assign(entry, { from: action.from, note: `linked from ${action.from.length} related pages` });
      } else if (action.kind === 'merge') {
        const cohorts = loadRelease(); cohorts.pages[action.path] = { ...cohorts.pages[action.path], status: 'pruned', to: action.to }; saveRelease(cohorts);
        Object.assign(entry, { to: action.to, note: `folded into ${action.to}: nobody found or clicked it`, verdict: 'done' });
      } else {
        const done = await writePage(ctx, action, state.file(`work/${today}/${sceneId(action.path)}`), new Undo());
        if (!done.ok && old.has(action.path) && /TEXT IS RIGHT|changed nothing/.test(done.why[0])) { clear(state, { [action.path]: Object.fromEntries(old.get(action.path).map((f) => [f.ref, lastDay(f)])) }); log('  the writer says its words are right'); await clean(); continue; }
        if (!done.ok) { giveUp(action, done.why); await clean(); continue; }
        fs.writeFileSync(inSite(done.file), JSON.stringify(done.record, null, 2) + '\n');
        if (action.kind !== 'new') entry.before = (await git('rev-parse', `HEAD:apps/site/${done.file}`)).trim();
        Object.assign(entry, { file: done.file, after: await blob(done.file), note: done.note });
      }
      await draw({ python: settings.python }); await buildAndCheck();
      // a new page only joins the stock here; it is a change to the site on the day it goes out
      if (!pagePlan({ preview: false }).records.find((r) => r.path === action.path)?.indexable && !['link', 'merge'].includes(action.kind)) { await commit(`seo loop: ${action.kind === 'new' ? 'wrote' : 'put right'} ${action.path}`); log('  in stock'); continue; }
      if (repriced.includes(action.path)) for (const e of ledger) if (e.path === action.path && !e.verdict) e.verdict = 'replaced';
      ledger = [...ledger, entry]; saveLedger(ledger);
      await commit(`seo loop: ${action.kind} ${action.path}`);
      shipped.push(entry); log(`  committed: ${entry.note}`);
    } catch (err) {
      if (err instanceof Stopped) throw err;
      ledger = ledger.filter((e) => shipped.includes(e) || e.at !== today || !e.id.endsWith(`-${action.kind}-${sceneId(action.path)}`));
      await clean();
      if (err instanceof BudgetSpent) { log(`  ${err.message}: the rest waits for tomorrow`); break; }
      if (err instanceof ClaudeDown) { ctx.person.push(`claude is not available: ${err.message}`); log(`  ${err.message}`); break; }
      giveUp(action, [err.message]);
    }
  }
  // 7. today's share of the stock goes out
  ledger = await putOut({ ctx, snapshot, ledger, shipped, commit, clean, saveLedger });

  // the loop owns the seo files and nothing else, whatever went wrong above
  const strays = (await git('diff', '--name-only', ref, 'HEAD')).split('\n').filter((f) => f && !/^apps\/site\/(?:seo|public\/landing|art-src\/og6)\//.test(f));
  if (strays.length) throw new NeedsPerson(`the loop's branch changes files that are not its own: ${strays.slice(0, 5).join(', ')}`);
  await push();
  await pullRequest(ctx, ledger, git);
  // sources whose facts changed count as read once the change is where the next run finds it, and not when it is put back
  const relinked = awake(state.read('relinked.json', []), broken), deploys = settings.deploy && (shipped.length || missing.length || repricedPages.length || relinked.length || ledger.some((e) => e.reverted_at === today));
  if (!deploys) ctx.sources.settle();

  // 8. out, looked at, and back again if it is wrong
  if (deploys) {
    const why = state.stopped(); if (why) throw new Stopped(why);
    let live = null, older = [];
    try { await asDeployed(); } catch (err) { ctx.sources.settle(); ctx.person.push(`nothing deployed, the deploy cannot start; the pages wait for the next run: ${`${err.stderr || err.message}`.match(/^.*Error.*$/m)?.[0] || err.message}`.slice(0, 400)); return { snapshot, plan, ledger, results }; }
    try { live = await readLive(settings.liveUrl); older = olderThanLive(readBuild(), live); } catch (err) { older = [`the live site could not be read (${err.message})`]; }
    if (older.length) { ctx.sources.settle(); ctx.person.push(`nothing deployed, the live site may have work that ${settings.base} does not: ${older.join('; ')}`); return { snapshot, plan, ledger, results }; }
    const touched = ledger.filter((e) => shipped.includes(e) || missing.includes(e.path) || e.reverted_at === today).map(spotOf).concat([...repricedPages, ...relinked.slice(0, 10)].filter((p) => readBuild().pages.has(p)).map((p) => ({ path: p }))), others = awake(sample(live), broken).map((p) => ({ path: p }));
    const checks = [...new Map([{ path: '/' }, ...others, ...touched].map((c) => [c.path, c])).values()];
    // a page that was broken before the deploy is broken after the way back too, and then release() throws: what was wrong is written down first
    const remember = (wrong) => { backToStart(); const after = afterFailure({ waiting: [...new Set([...relinked, ...missing])], wrong, broken, today }); state.write('relinked.json', after.waiting.filter((p) => relinked.includes(p))); state.write('relinked-broken.json', after.broken); return after.bad.length ? `${after.bad.join(', ')} did not answer rightly after the deploy and is no reason for another one for four weeks. look at it` : ''; };
    const out = await release({ log, live,
      deploy: () => sh('bash', ['-c', settings.deploy], { cwd: repoDir, minutes: 20, env: { ...process.env, DUSK_REPO: repoDir, DUSK_INDEXNOW: '0' } }),
      checks: () => waitLive(checks, settings.liveUrl),
      undo: async () => { await clean(); await git('restore', `--source=${settled}`, '--staged', '--worktree', '--', 'apps/site', ':(exclude,glob)apps/site/seo/loop/**/*.mjs'); await commit(`seo loop: ${today}'s changes put back, the live site did not answer rightly`); await push(); await asDeployed(); },
      baseline: () => waitLive(checks.filter((c) => !c.to && readBuild().pages.has(c.path)), settings.liveUrl) }).catch((err) => { const more = err.wrong && remember(err.wrong); if (more) err.message += `. ${more}`; throw err; });
    if (out.ok) {
      ledger = readLedger(); for (const e of ledger) if (!e.live_at) e.live_at = today; saveLedger(ledger);
      state.write('undeployed.json', []); state.write('relinked.json', []); state.write('relinked-broken.json', afterSuccess({ checked: checks.map((c) => c.path), broken }));
      log(`live and checked: ${checks.length} pages`);
      if (settings.liveUrl === settings.siteUrl) try { await indexnow({ send: true, siteUrl: settings.siteUrl, log }); } catch (err) { log(`indexnow: ${err.message}`); }
      await putBack({ keep: ['seo/loop/ledger.json', 'seo/indexnow-sent.json'] }); await commit(`seo loop: ${today} is live`); await push(); await settledAt({ state, git, today, now: true });
      ctx.sources.settle();
    } else {
      // only the pages that answered wrongly rest; the others may go again tomorrow
      for (const e of shipped) if (out.why.includes(spotOf(e).path)) giveUp(e, ['put back after the deploy']);
      ledger = readLedger(); shipped.length = 0; state.write('undeployed.json', waiting);
      const more = remember(out.why); if (more) ctx.person.push(more);
      ctx.person.push(`today's deploy was put back: ${out.why.slice(0, 3).join('; ').slice(0, 300)}`);
    }
  }
  return { snapshot, plan, ledger, results };
}

// the models as fact readers: codex reads, claude checks, neither with any tool
function factReaders(ctx) {
  const { settings, state } = ctx; let n = 0;
  const desk = () => { const d = path.join(state.dry ? fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-seo-facts-')) : state.file('work/truth'), String(++n)); fs.mkdirSync(d, { recursive: true }); return d; };
  // codex ending badly on one page says nothing about the next; signed out, over its limit or missing does
  const down = (err) => { if (err instanceof ClaudeDown || err instanceof Stopped || (err instanceof CodexDown && /could not start|limit|log ?in|unauthor|401|quota/i.test(err.message))) err.down = true; throw err; };
  return {
    read: async (prompt) => { const text = await runCodex({ bin: settings.codex, model: settings.codexModel, effort: settings.factsEffort, cwd: desk(), prompt, state, search: false, minutes: 3 }).catch(down); try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { throw new Error('the reader did not answer with json'); } },
    check: async (prompt, schema) => (await ctx.claude({ cwd: desk(), prompt, tools: [], schema, minutes: 3 }).catch(down)).data,
  };
}
async function lookAtFacts(ctx, { most = Infinity } = {}) {
  const { settings, state, today, log } = ctx, { books, facts: all } = loadFacts(), { records } = pagePlan({ preview: false });
  const facts = usedFacts(all, records.filter((r) => r.indexable || waitsInStock(r)).map(asWritten)); facts.all = all;
  const seen = ctx.sources.all(), nimble = ctx.nimble && { read: async (url) => { if (state.left('nimble') < 60) throw new BudgetSpent('the rest of today\'s nimble calls are kept for the pages'); return ctx.nimble.read(url); } };
  log(`facts: ${facts.length} of ${all.length} are on live or stocked pages, from ${new Set(facts.map((f) => f.url)).size} sources`);
  const out = await checkFacts({ facts, seen, today, settings: { ...settings.facts, perDay: Math.min(settings.facts.perDay, most) }, fetchSource: (url, how, us) => readSource(url, { nimble, how, us }), ...factReaders(ctx), stopped: () => state.stopped(), log });
  log(`facts: ${out.count.sources} sources read, ${out.count.same} unchanged, ${out.count.first} seen for the first time, ${out.count.changed} changed, ${out.count.dead} gone, ${out.count.blocked} not readable${out.count.waiting ? `, ${out.count.waiting} left for tomorrow` : ''}; ${out.moved.length} facts moved, ${out.refused.length} refused`);
  for (const m of out.moved) log(`  ${m.ref}: "${m.from}" is now "${m.to}" (${m.url})`);
  for (const n of out.notes) log(`  ${n}`);
  return { ...out, books, seen };
}
async function holdFacts(ctx, { commit, clean, rebuilt }) {
  const { state, today, log, settings, sources } = ctx;
  try {
    const out = await lookAtFacts(ctx), why = state.stopped(); if (why) throw new Stopped(why);
    if (out.notes.length) state.write('notes.json', [...state.read('notes.json', []), ...out.notes.map((t) => ({ at: today, text: t }))].slice(-60));
    if (out.person) ctx.person.push(out.person);
    sources.take(out.keep, out.moved);
    if (!out.moved.length) return [];
    apply(out.moved, today); saveFacts(out.books, new Set(out.moved.map((m) => m.fact.file)));
    try { await draw({ python: settings.python }); await buildAndCheck(); } catch (err) { sources.postpone(today); throw err; }
    const pages = await rebuilt();
    await commit(`seo loop: ${out.moved.length} facts changed on their sources, ${today}`);
    reloadFacts();
    return pages;
  } catch (err) {
    if (err instanceof Stopped) throw err;
    await clean(); reloadFacts(); log(`facts: nothing changed: ${err.message.slice(0, 400)}`);
    state.write('notes.json', [...state.read('notes.json', []), { at: today, text: `the weekly look at the facts failed: ${err.message.slice(0, 200)}` }].slice(-60));
    return [];
  }
}

async function putOut({ ctx, snapshot, ledger, shipped, commit, clean, saveLedger }) {
  const { settings, state, today, log } = ctx, { records, release: cohorts } = pagePlan({ preview: false });
  const going = releasePace({ release: cohorts, records, index: snapshot.index, snapshot: gateSnapshot(snapshot, settings.siteUrl), growth: readJson(path.join(seoDir, 'growth.json')), today, siteUrl: settings.siteUrl, pace: settings.pace });
  const tries = state.read('tries.json', []), rests = (p) => tries.some((t) => t.path === p && daysBetween(t.at, today) < settings.pace.retryDays);
  const stock = stockOf(ctx, snapshot, records, cohorts).filter((p) => !rests(p)), paths = stock.slice(0, going.room);
  log(`new pages: ${paths.length} of ${stock.length} in stock go out (${going.why})`);
  const send = async (batch) => {
    saveRelease(markLive(loadRelease(), batch, today));
    await draw({ python: settings.python, ids: batch.map(sceneId) }); await buildAndCheck();
    const entries = batch.map((p) => ({ id: `${today}-new-${sceneId(p)}`, path: p, kind: 'new', at: today, live_at: null }));
    ledger = [...ledger, ...entries]; saveLedger(ledger); shipped.push(...entries);
    await commit(batch.length === 1 ? `seo loop: ${batch[0]} goes out` : `seo loop: ${batch.length} new pages go out`);
  };
  if (!paths.length) return ledger;
  try { await send(paths); } catch (err) {
    // one bad page holds back only itself
    await clean(); log(`  together they fail the checks, so one by one: ${err.message.slice(0, 300)}`);
    for (const p of paths) try { await send([p]); } catch (e) { await clean(); log(`  ${p} stays in: ${e.message.slice(0, 300)}`); state.write('tries.json', [...state.read('tries.json', []), { path: p, kind: 'new', at: today, why: [e.message.slice(0, 400)] }].slice(-300)); }
  }
  return ledger;
}

async function pullRequest({ settings, log }, ledger, git) {
  if (!(await git('rev-list', '--count', `origin/${settings.prBase}..HEAD`)).trim().match(/[1-9]/)) return;
  const rows = ledger.slice(-60).reverse().map((e) => `| ${e.at} | ${e.kind} | ${e.path} | ${e.reverted_at ? 'put back' : e.verdict || (e.live_at ? 'live' : 'waiting')} | ${(e.note || '').replace(/[|\n<>@]/g, ' ')} |`).join('\n');
  const body = `Everything the daily SEO loop (\`apps/site/seo/loop\`) has changed that \`${settings.prBase}\` does not have yet. It adds to this by itself every day. Merge it when you like; the loop carries on either way.\n\n| day | what | page | state | note |\n| --- | --- | --- | --- | --- |\n${rows}\n`;
  try {
    const open = JSON.parse(await sh('gh', ['pr', 'list', '--head', settings.branch, '--base', settings.prBase, '--state', 'open', '--json', 'number']));
    if (open.length) await sh('gh', ['pr', 'edit', String(open[0].number), '--body', body]);
    else log(`pull request: ${(await sh('gh', ['pr', 'create', '--head', settings.branch, '--base', settings.prBase, '--title', 'SEO loop: daily page changes', '--body', body])).trim()}`);
  } catch (err) { log(`pull request: ${err.message}`); }
}

// the ai answer tracker, once a week, when it is there. its answer is kept for the report
async function askAssistants({ settings, state, today, log }) {
  const file = path.resolve(siteDir, settings.aeo), last = state.read('aeo.json', { day: null }).day;
  if (!settings.paid || !fs.existsSync(file) || (last && daysBetween(last, today) < 7)) return;
  try {
    const answer = await runJson(file);
    if (answer?.skipped) return log(`ai answer tracker: ${answer.skipped}`);
    state.write('aeo.json', { day: today, answer }); log(`ai answer tracker: read, in ${state.file('aeo.json')}`);
  } catch (err) { log(`ai answer tracker: ${err.message}`); }
}

function report(ctx, { snapshot, plan, ledger, results }) {
  const { state, today, log } = ctx, last = state.read('reported.json', { day: null }).day;
  if (last && daysBetween(last, today) < 7) return;
  const from = last || addDays(today, -7), days = Array.from({ length: 7 }, (_, i) => state.read(`spend/${addDays(today, -i)}.json`, {})), sum = (k) => days.reduce((n, d) => n + (d[k] || 0), 0);
  const usd = ctx.anyapi ? `, $${ctx.anyapi.spent().toFixed(2)} on anyapi this month` : '';
  const text = weeklyReport({ aeo: state.read('aeo.json', null), today, from, snapshot, ledger, plan, results, history: state.read('history.json', []), tries: state.read('tries.json', []), spent: `${sum('codex')} codex calls, ${sum('claude')} claude calls, ${sum('nimble')} nimble calls${usd}`, notes: [...ctx.person, ...state.read('notes.json', []).filter((n) => n.at > from).map((n) => n.text)] });
  state.writeText(`reports/${today}.md`, text); state.write('reported.json', { day: today });
  log(`weekly report: ${state.file(`reports/${today}.md`)}`);
}

async function dryRun(ctx) {
  const { settings, today, log } = ctx, snapshot = await look(ctx);
  const ledger = fs.existsSync(ledgerFile) ? readJson(ledgerFile) : [], plan = choose(ctx, snapshot, ledger);
  log(`\nplan for ${today}\nnew pages to put out: ${Math.min(plan.going.room, plan.stock.length)} (${plan.going.why}; ${plan.stock.length} in stock)\nnew pages to write: up to ${plan.writing.room}\n${plan.actions.map(show).join('\n') || '  nothing worth changing'}\n\npage kinds: ${showFamilies(plan.families)}\n\nnext in line\n${plan.found.filter((a) => !plan.actions.includes(a)).slice(0, 14).map(show).join('\n')}`);
  for (const e of ledger) if (dueLook(e, today)) log(`would judge ${e.kind} ${e.path} at day ${dueLook(e, today)}`);
  // the answer needs the newest release's files, and a copy with someone's changes in it is left alone
  const git = gitIn(repoDir), own = !(await git('status', '--porcelain', '--', 'apps/site')).trim(), live = await readLive(settings.liveUrl);
  let older; try { if (own) await asDeployed(); older = olderThanLive(readBuild(), live); } catch (err) { older = [`the deploy cannot start (${err.message.slice(0, 300)})`]; } finally { if (own) await putBack(); }
  log(`\nmay this copy replace the live site? ${older.length ? `no: ${older.join('; ')}` : 'yes, it has everything that is live'}`);
  log(`calls used: ${ctx.state.spent('nimble')} nimble, ${ctx.state.spent('inspect')} page inspections, ${ctx.state.spent('claude')} claude. nothing was written`);
}

async function tryOne(ctx, target, out) {
  const [at, kind] = target.split(':'), { log } = ctx;
  const snapshot = await look({ ...ctx, nimble: null, anyapi: null, state: new State(ctx.settings.state, { dry: true, caps: { inspect: 0 }, today: ctx.today }) });
  const found = choose(ctx, snapshot, []).found.filter((a) => a.path === at && (!kind || a.kind === kind) && !['link', 'merge'].includes(a.kind))[0];
  if (!found) throw new Error(`the plan has nothing to ${kind || 'do'} on ${at}`);
  log(`${show(found).trim()}\n${(found.queries || []).slice(0, 8).map((q) => `  ${q.q}`).join('\n')}`);
  const undo = new Undo();
  try {
    const done = await writePage(ctx, found, path.resolve(out), undo);
    if (done.record) writeJson(path.join(out, 'page.json'), done.record, 2);
    fs.writeFileSync(path.join(out, 'outcome.md'), `# ${found.kind} ${at}\n\n${done.ok ? 'approved' : `not approved:\n${done.why.map((w) => `- ${w}`).join('\n')}`}\n\nnote: ${done.note || ''}\n\nthis is a sample. nothing here is on the site.\n`);
    log(`${done.ok ? 'approved' : `not approved: ${done.why.join('; ')}`}\n${done.note || ''}\nsaved in ${path.resolve(out)}; ${ctx.state.spent('codex')} codex, ${ctx.state.spent('claude')} claude and ${ctx.state.spent('nimble')} nimble calls`);
  } finally { undo.restore(); }
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const arg = (n) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3), settings = loadSettings(env), today = localDay();
  const target = arg('try'), dry = argv.includes('--dry-run') || Boolean(target), lines = [];
  // the scripts it starts hear of it too
  if (dry) settings.paid = false; if (!settings.paid) process.env.DUSK_PAID = '0';
  const log = (text) => { console.log(text); if (!dry) { const f = path.join(settings.state, 'logs', `${today}.log`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, `${new Date().toISOString().slice(11, 19)} ${text}\n`, { mode: 0o600 }); } lines.push(text); };
  let ctx, unlock = null;
  try {
    ctx = context({ settings, today, dry, log });
    const why = ctx.state.stopped(); if (why && !dry) { log(`stopped by ${ctx.state.file('STOP')} (${why}). delete that file to start again`); return 0; }
    if (target) { await tryOne(ctx, target, arg('out') || fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-seo-try-'))); return 0; }
    if (argv.includes('--facts')) { if (!dry) throw new NeedsPerson('--facts only looks: add --dry-run'); await lookAtFacts(ctx, { most: Number(arg('most')) || undefined }); return 0; }
    if (dry) { await dryRun(ctx); return 0; }
    unlock = ctx.state.lock();
    if (!unlock) { log('another run is still going; this one stops here'); return 0; }
    report(ctx, await day(ctx));
    if (ctx.person.length) { log(`NEEDS A PERSON: ${ctx.person.join(' / ')}`); return 2; }
    log('done'); return 0;
  } catch (err) {
    if (err instanceof Stopped) { log(`stopped by the kill switch (${err.message}); the live site was left as it is`); return 0; }
    log(err instanceof NeedsPerson ? `NEEDS A PERSON: ${err.message}` : `NEEDS A PERSON: the run broke: ${err.stack || err}`);
    return 2;
  } finally { unlock?.(); }
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
