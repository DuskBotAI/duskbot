// one day of the loop. seo/loop/README.md says what it does and how to run, stop and undo it
//   node seo/loop/run.mjs --dry-run              look and plan, change nothing anywhere
//   node seo/loop/run.mjs --try=/guides/x --out=<folder>   write and review one page into a folder, leave the site alone
//   seo/loop/daily.sh                            the real day, in a fresh copy of the repo
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRecords, loadRelease, plan as pagePlan, saveRelease, seoDir } from '../records.mjs';
import { localDay } from '../quality.mjs';
import { gscClient, gscConfigured } from '../jobs/gsc.mjs';
import { run as releaseGate } from '../jobs/release.mjs';
import { run as indexnow } from '../jobs/indexnow.mjs';
import { sceneId } from '../art/scene.mjs';
import { anyapiClient } from './anyapi.mjs';
import { ClaudeDown, runClaude } from './claude.mjs';
import { addDays, daysBetween, loadSettings, NeedsPerson, repoDir, RIVALS, siteDir } from './config.mjs';
import { addLesson, dueLook, judge, lesson, reverts, untouched, windows } from './judge.mjs';
import { measure, readPages } from './measure.mjs';
import { nimbleClient } from './nimble.mjs';
import { findOpenings } from './openings.mjs';
import { buildPlan, gateSnapshot, isOurs, loopCohortId } from './plan.mjs';
import { refreshPrices } from './prices.mjs';
import { weeklyReport } from './report.mjs';
import { buildAndCheck, checkRecord, draw, gitIn, fileOf, isLive, mergeMain, olderThanLive, readBuild, readLive, release, sh, Undo, waitLive } from './ship.mjs';
import { BudgetSpent, State } from './state.mjs';
import { writerFor } from './writer.mjs';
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
  if (fs.existsSync(settings.nimbleKey)) nimble = nimbleClient({ keyFile: settings.nimbleKey, state, ...look }); else log(`no nimble key at ${settings.nimbleKey}: no google ranks, ai answers or rival pages today`);
  const anyapi = anyapiClient({ key: settings.anyapiKey, state, monthlyUsd: settings.anyapiMonthlyUsd, ...look });
  const claude = async (options) => {
    const why = state.stopped(); if (why) throw new Stopped(why);
    return runClaude({ bin: settings.claude, model: settings.model, state, ...options });
  };
  return { settings, today, state, log, gsc: gscClient(), nimble, anyapi, claude, write: writerFor({ settings, state, claude, log }), seeds: readJson(path.join(seoDir, 'loop', 'tracked.json')), person: [] };
}

const livePaths = () => [...readBuild().pages.keys()];
const look = (ctx, extra = {}) => measure({ ...ctx, siteUrl: ctx.settings.siteUrl, paths: livePaths(), openings: (tracked) => findOpenings({ ...ctx, tracked, ours: isOurs }), ...extra });
// pages of ours that are not seo records (docs, pricing, pages other tools make), so nothing is written twice
function otherPages(records) {
  const known = new Set(records.map((r) => r.path)), read = (html, re) => (re.exec(html)?.[1] || '').replace(/<[^>]+>/g, ' ');
  return livePaths().filter((p) => !known.has(p)).map((p) => { const html = fs.readFileSync(fileOf(p), 'utf8'); return { path: p, type: 'page', title: read(html, /<title>([^<]*)/), h1: read(html, /<h1[^>]*>([\s\S]*?)<\/h1>/) }; });
}
const products = () => Object.values(readJson(path.join(seoDir, 'facts', 'competitors.json')).products).map((p) => p.name);
function choose(ctx, snapshot, ledger, repriced = []) {
  const { records, release: cohorts } = pagePlan({ preview: false });
  return buildPlan({ snapshot, records, release: cohorts, ledger, tries: ctx.state.read('tries.json', []), growth: readJson(path.join(seoDir, 'growth.json')), today: ctx.today, siteUrl: ctx.settings.siteUrl, products: products(), planned: readJson(plannedFile).paths, others: otherPages(records), repriced });
}
const showFamilies = (families) => Object.entries(families).filter(([, f]) => f.pages).sort((a, b) => b[1].weight - a[1].weight).map(([n, f]) => `${n} ${f.weight} (${f.clicks} clicks, ${f.pages} pages${f.stopped ? ', no new ones' : ''})`).join('; ');
const show = (a) => `  ${String(a.score).padStart(6)}  ${a.kind.padEnd(8)} ${a.path}${a.to ? ` into ${a.to}` : ''}  (${a.why})`;

// puts a candidate record in the tree just long enough to hold it to the site's checks. a new page also needs its
// address, its place in this week's cohort and its two pictures before the build will look at it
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
      const cohorts = loadRelease(), id_ = loopCohortId(ctx.today);
      if (!cohorts.cohorts.some((c) => c.id === id_)) cohorts.cohorts.push({ id: id_, label: 'written by the seo loop (seo/loop)', planned: ctx.today });
      cohorts.pages[action.path] ??= { cohort: id_, status: 'queued' };
      saveRelease(cohorts);
      await draw({ python: ctx.settings.python, ids: [id] });
    }
    return checkRecord(target);
  };
}

async function writePage(ctx, action, folder, undo) {
  const records = loadRecords(), before = records.find((r) => r.path === action.path) || null;
  const file = before?.file || `seo/pages/${action.type}/${action.path.split('/').at(-1)}.json`;
  const live = pagePlan({ preview: false }).indexable.map((r) => ({ path: r.path, title: r.title }));
  const extra = [...readBuild().pages.keys()].filter((p) => !live.some((r) => r.path === p)).map((p) => ({ path: p, title: '' }));
  const out = await writeAndReview({ action, before, folder, livePages: [...live, ...extra], write: ctx.write, claude: ctx.claude, check: placer(action, file, ctx, undo), nimble: ctx.nimble, lessons: ctx.state.readText('lessons.md'), today: ctx.today, site: new URL(ctx.settings.siteUrl).hostname, log: ctx.log });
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
  const { merged, replaced } = await mergeMain({ ref, log });
  let ledger = readLedger();
  for (const e of ledger) if (!e.verdict && replaced.some((f) => f.endsWith(e.file))) e.verdict = 'replaced';
  if (merged) {
    saveLedger(ledger);
    try { await draw({ python: settings.python }); await buildAndCheck(); } catch (err) { throw new NeedsPerson(`${settings.base} with the loop's pages on it does not pass the site's checks: ${err.message}`); }
    await commit(`seo loop: ${settings.base} merged in, ${today}`);
  }

  // 2. what is live, what google and the assistants say
  const spotOf = (e) => ({ path: e.kind === 'link' ? e.from[0] : e.path, to: e.kind === 'merge' ? e.to : undefined });
  const standing = (e) => !['replaced'].includes(e.verdict) && !e.reverted_at;
  const seen = new Map(await Promise.all([...new Map(ledger.filter(standing).map((e) => [e.path, e])).values()].map(async (e) => [e.path, await isLive(spotOf(e).path, settings.liveUrl, spotOf(e))])));
  for (const e of ledger) if (!e.live_at && seen.get(e.path)) e.live_at = today;
  const missing = [...seen].filter(([, ok]) => !ok).map(([p]) => p);
  if (missing.length) log(`not live yet, or replaced by another deploy: ${missing.join(', ')}`);
  const snapshot = await look(ctx);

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
    state.writeText('lessons.md', addLesson(state.readText('lessons.md'), lesson(e, out, records.find((r) => r.path === e.path)?.type || 'page', today)));
    if (!reverts(e, out.verdict)) continue;
    if ((await blob(e.file)) !== e.after) { log(`  ${e.path} has changed since, so it stays`); continue; }
    fs.writeFileSync(inSite(e.file), await git('cat-file', 'blob', e.before));
    try { await draw({ python: settings.python }); await buildAndCheck(); e.reverted_at = today; saveLedger(ledger); await commit(`seo loop: put back ${e.path}, its ${e.kind} lost traffic`); } catch (err) { await clean(); log(`  could not put it back: ${err.message}`); ctx.person.push(`${e.path} lost traffic after its ${e.kind} and could not be put back`); }
  }
  state.write('results.json', results); saveLedger(ledger); await commit(`seo loop: results, ${today}`);
  const settled = (await git('rev-parse', 'HEAD')).trim();

  // 4. what new releases let the pages say
  const notes = state.read('notes.json', []);
  try {
    const facts = path.join(seoDir, 'facts', 'dusk.md');
    const fresh = await refreshFacts({ text: fs.readFileSync(facts, 'utf8'), changelog: readJson(path.join(siteDir, 'public', 'landing', 'releases', 'changelog.json')), claude: ctx.claude, folder: state.file('work/facts'), log });
    if (fresh) { fs.writeFileSync(facts, fresh.text); await buildAndCheck(); await commit(`seo loop: facts from the release notes up to ${fresh.version}`); state.write('notes.json', [...notes, ...fresh.outdated.map((l) => ({ at: today, text: `a release may have made this fact out of date: ${l}` }))].slice(-40)); }
  } catch (err) { if (err instanceof Stopped) throw err; await clean(); log(`facts: ${err.message}`); if (err instanceof ClaudeDown) { ctx.claudeDown = true; ctx.person.push(`claude is not available: ${err.message}`); } }

  // 5. what the ai plans cost today, when the plan tracker is there
  let repriced = [], repricedPages = [];
  try {
    const named = await refreshPrices();
    if (named) {
      const files = (await git('status', '--porcelain', '--', 'apps/site')).split('\n').filter(Boolean);
      if (files.length) { await draw({ python: settings.python }); await buildAndCheck(); await commit(`seo loop: ai plan prices, ${today}`); }
      const built = new Set(livePaths()); repricedPages = named.filter((p) => built.has(p));
      // a written page whose record the tracker did not change itself still says the old price
      repriced = loadRecords().filter((r) => named.includes(r.path) && !files.some((f) => f.endsWith(r.file))).map((r) => r.path);
      log(`plan prices: ${named.length ? `changed on ${named.join(', ')}` : 'nothing changed'}`);
    }
  } catch (err) { await clean(); log(`plan prices: ${err.message}`); state.write('notes.json', [...state.read('notes.json', []), { at: today, text: `the plan tracker failed: ${err.message.slice(0, 200)}` }].slice(-40)); }

  // 6. today's changes, one commit each
  const plan = choose(ctx, snapshot, ledger, repriced), shipped = [];
  log(`page kinds: ${showFamilies(plan.families)}`);
  log(`today's plan (new pages: ${plan.room.why}):\n${plan.actions.map(show).join('\n') || '  nothing worth changing'}`);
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
        if (!done.ok) { giveUp(action, done.why); await clean(); continue; }
        fs.writeFileSync(inSite(done.file), JSON.stringify(done.record, null, 2) + '\n');
        if (action.kind !== 'new') entry.before = (await git('rev-parse', `HEAD:apps/site/${done.file}`)).trim();
        Object.assign(entry, { file: done.file, after: await blob(done.file), note: done.note });
        if (action.kind === 'new') {
          state.write('work/gate.json', gateSnapshot(snapshot, settings.siteUrl));
          const gate = await releaseGate({ apply: true, limit: 1, today, snapshotFile: state.file('work/gate.json'), siteUrl: settings.siteUrl, log: (m) => log(`  gate: ${m}`) });
          if (!gate.released?.includes(action.path)) { giveUp(action, [`the release gate held it: ${gate.why || gate.state}`]); await clean(); continue; }
        }
      }
      await draw({ python: settings.python }); await buildAndCheck();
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
  // the loop owns the seo files and nothing else, whatever went wrong above
  const strays = (await git('diff', '--name-only', ref, 'HEAD')).split('\n').filter((f) => f && !/^apps\/site\/(?:seo|public\/landing|art-src\/og6)\//.test(f));
  if (strays.length) throw new NeedsPerson(`the loop's branch changes files that are not its own: ${strays.slice(0, 5).join(', ')}`);
  await push();
  await pullRequest(ctx, ledger, git);

  // 7. out, looked at, and back again if it is wrong
  if (settings.deploy && (shipped.length || missing.length || repricedPages.length || ledger.some((e) => e.reverted_at === today))) {
    const why = state.stopped(); if (why) throw new Stopped(why);
    let live = null, older = [];
    try { live = await readLive(settings.liveUrl); older = olderThanLive(readBuild(), live); } catch (err) { older = [`the live site could not be read (${err.message})`]; }
    if (older.length) { ctx.person.push(`nothing deployed, the live site may have work that ${settings.base} does not: ${older.join('; ')}`); return { snapshot, plan, ledger, results }; }
    const touched = ledger.filter((e) => shipped.includes(e) || missing.includes(e.path) || e.reverted_at === today).map(spotOf).concat(repricedPages.map((p) => ({ path: p }))), others = [...live.pages.keys()].sort().filter((_, i, all) => i % Math.ceil(all.length / 8) === 0).map((p) => ({ path: p }));
    const checks = [...new Map([{ path: '/' }, ...others, ...touched].map((c) => [c.path, c])).values()];
    const out = await release({ log, live,
      deploy: () => sh('bash', ['-c', settings.deploy], { cwd: repoDir, minutes: 20, env: { ...process.env, DUSK_REPO: repoDir, DUSK_INDEXNOW: '0' } }),
      checks: () => waitLive(checks, settings.liveUrl),
      undo: async () => { await clean(); await git('restore', `--source=${settled}`, '--staged', '--worktree', '--', 'apps/site'); await commit(`seo loop: ${today}'s changes put back, the live site did not answer rightly`); await push(); },
      baseline: () => waitLive(checks.filter((c) => !c.to && readBuild().pages.has(c.path)), settings.liveUrl) });
    if (out.ok) {
      ledger = readLedger(); for (const e of ledger) if (!e.live_at) e.live_at = today; saveLedger(ledger);
      log(`live and checked: ${checks.length} pages`);
      if (settings.liveUrl === settings.siteUrl) try { await indexnow({ send: true, siteUrl: settings.siteUrl, log }); } catch (err) { log(`indexnow: ${err.message}`); }
      await commit(`seo loop: ${today} is live`); await push();
    } else {
      for (const e of shipped) giveUp(e, ['put back after the deploy', ...out.why]);
      ledger = readLedger(); shipped.length = 0;
      ctx.person.push(`today's deploy was put back: ${out.why.slice(0, 3).join('; ').slice(0, 300)}`);
    }
  }
  return { snapshot, plan, ledger, results };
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

function report(ctx, { snapshot, plan, ledger, results }) {
  const { state, today, log } = ctx, last = state.read('reported.json', { day: null }).day;
  if (last && daysBetween(last, today) < 7) return;
  const from = last || addDays(today, -7), days = Array.from({ length: 7 }, (_, i) => state.read(`spend/${addDays(today, -i)}.json`, {})), sum = (k) => days.reduce((n, d) => n + (d[k] || 0), 0);
  const usd = ctx.anyapi ? `, $${ctx.anyapi.spent().toFixed(2)} on anyapi this month` : '';
  const text = weeklyReport({ today, from, snapshot, ledger, plan, results, history: state.read('history.json', []), tries: state.read('tries.json', []), spent: `${sum('codex')} codex calls, ${sum('claude')} claude calls, ${sum('nimble')} nimble calls${usd}`, notes: [...ctx.person, ...state.read('notes.json', []).filter((n) => n.at > from).map((n) => n.text)] });
  state.writeText(`reports/${today}.md`, text); state.write('reported.json', { day: today });
  log(`weekly report: ${state.file(`reports/${today}.md`)}`);
}

async function dryRun(ctx) {
  const { settings, today, log } = ctx, snapshot = await look(ctx);
  const ledger = fs.existsSync(ledgerFile) ? readJson(ledgerFile) : [], plan = choose(ctx, snapshot, ledger);
  log(`\nplan for ${today}\nnew pages: ${plan.room.room ? `up to ${plan.room.room} today` : 'none today'} (${plan.room.why}${plan.room.numbers ? `, ${JSON.stringify(plan.room.numbers)}` : ''})\n${plan.actions.map(show).join('\n') || '  nothing worth changing'}\n\npage kinds: ${showFamilies(plan.families)}\n\nnext in line\n${plan.found.filter((a) => !plan.actions.includes(a)).slice(0, 14).map(show).join('\n')}`);
  for (const e of ledger) if (dueLook(e, today)) log(`would judge ${e.kind} ${e.path} at day ${dueLook(e, today)}`);
  const older = olderThanLive(readBuild(), await readLive(settings.liveUrl));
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
  const log = (text) => { console.log(text); if (!dry) { const f = path.join(settings.state, 'logs', `${today}.log`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, `${new Date().toISOString().slice(11, 19)} ${text}\n`, { mode: 0o600 }); } lines.push(text); };
  let ctx, unlock = null;
  try {
    ctx = context({ settings, today, dry, log });
    const why = ctx.state.stopped(); if (why && !dry) { log(`stopped by ${ctx.state.file('STOP')} (${why}). delete that file to start again`); return 0; }
    if (target) { await tryOne(ctx, target, arg('out') || fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-seo-try-'))); return 0; }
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
