// everything between an approved page and the live site: the merge with main, the site's checks, the guard that refuses to
// put an older site over a newer one, the deploy, the look at the live pages and the way back
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { mainText } from '../../check-index.mjs';
import { NeedsPerson, repoDir, siteDir } from './config.mjs';

const execute = promisify(execFile);
export async function sh(cmd, args, { cwd = repoDir, minutes = 10, env = process.env } = {}) {
  try { return (await execute(cmd, args, { cwd, env, maxBuffer: 64 * 1024 * 1024, timeout: minutes * 60_000 })).stdout; } catch (err) {
    const said = `${err.stdout || ''}\n${err.stderr || err.message}`.trim().split('\n').slice(-12).join('\n');
    throw Object.assign(new Error(`${cmd} ${args.slice(0, 3).join(' ')} failed: ${said}`), { stdout: String(err.stdout || ''), stderr: String(err.stderr || ''), code: err.code });
  }
}
export const gitIn = (cwd) => (...args) => sh('git', args, { cwd });

// remembers files as they were, so one page that fails leaves no trace for the next
export class Undo {
  constructor() { this.files = new Map(); }
  keep(...files) { for (const f of files) if (!this.files.has(f)) this.files.set(f, fs.existsSync(f) ? fs.readFileSync(f) : null); }
  restore() { for (const [f, was] of this.files) { if (was === null) fs.rmSync(f, { force: true }); else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, was); } } this.files.clear(); }
}

// ── merging main ──
const BUILT = [/^apps\/site\/public\/landing\//, /^apps\/site\/art-src\/og6\/rendered\.json$/, /^apps\/site\/seo\/art\/(?:og6|rendered)\.json$/, /^apps\/site\/seo\/data-pages\.json$/];
const LEDGERS = [/^apps\/site\/seo\/(?:release|lastmod|planned|indexnow-sent)\.json$/, /^apps\/site\/seo\/loop\/ledger\.json$/];
const FACTS = /^apps\/site\/seo\/facts\/(?:agents|products|models|commands-coding|commands-assistants|commands-claude|mcp|lists|plans)\.json$/;
const RECORD = /^apps\/site\/seo\/pages\/[a-z-]+\/[a-z0-9-]+\.json$/;

// one json file changed on both sides: each entry follows the side that changed it, and main wins when both did
export function merge3(base, ours, theirs) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (Array.isArray(ours) && Array.isArray(theirs)) {
    const key = (v) => (plain(v) && 'id' in v ? `id:${v.id}` : JSON.stringify(v)), was = new Map((base || []).map((v) => [key(v), v])), mine = new Map(ours.map((v) => [key(v), v])), main = new Map(theirs.map((v) => [key(v), v]));
    const out = theirs.filter((v) => mine.has(key(v)) || !was.has(key(v)) || !same(was.get(key(v)), v)).map((v) => (mine.has(key(v)) && same(was.get(key(v)), v) ? mine.get(key(v)) : v));
    for (const v of ours) if (!main.has(key(v)) && (!was.has(key(v)) || !same(was.get(key(v)), v))) out.push(v);
    return out;
  }
  if (!plain(ours) || !plain(theirs)) return same(ours, base) ? theirs : same(theirs, base) ? ours : theirs;
  const out = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
    const b = base?.[k], o = ours[k], t = theirs[k];
    const v = same(o, b) ? t : same(t, b) ? o : plain(o) && plain(t) || Array.isArray(o) && Array.isArray(t) ? merge3(b, o, t) : t ?? o;
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// facts files: one fact is one thing, so its value never ends up beside the other side's source or date. main wins a clash,
// but a side that only wrote a new date on a fact did not change it. the loop never adds or drops a fact, so a list is main's,
// with the loop's version of each entry main left alone
export function mergeFacts(base, ours, theirs) {
  const plain = (v) => v && typeof v === 'object' && !Array.isArray(v), one = (v) => plain(v) && ('value' in v || 'quote' in v);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), undated = (v) => (one(v) ? { ...v, checked: '' } : v), alike = (a, b) => same(undated(a), undated(b));
  if (same(ours, base)) return theirs;
  if (same(theirs, base)) return ours;
  if (one(theirs) || one(ours)) return alike(theirs, base) && !alike(ours, base) ? ours : theirs;
  if (Array.isArray(theirs) && Array.isArray(ours) && Array.isArray(base)) return theirs.map((t) => { const i = base.findIndex((b) => alike(b, t)); return i >= 0 && i < ours.length ? mergeFacts(base[i], ours[i], t) : t; });
  if (!plain(theirs) || !plain(ours)) return theirs;
  return Object.fromEntries(Object.keys(theirs).map((k) => [k, k in ours ? mergeFacts(base?.[k], ours[k], theirs[k]) : theirs[k]]));
}

// brings main in. files the build writes come from main and are built again; ledgers merge entry by entry; a page changed
// on both sides is main's, unless main only has an earlier version of ours. anything else is for a person
export async function mergeMain({ ref, repo = repoDir, log }) {
  const git = gitIn(repo);
  if ((await git('rev-list', '--count', `HEAD..${ref}`)).trim() === '0') return { merged: false, replaced: [] };
  const replaced = [];
  try { await git('merge', '--no-ff', '--no-commit', ref); } catch (err) {
    const open = (await git('diff', '--name-only', '--diff-filter=U', '-z')).split('\0').filter(Boolean);
    if (!open.length) throw new NeedsPerson(`main could not be merged: ${err.message}`);
    const stages = async (file) => new Set((await git('ls-files', '-u', '--', file)).split('\n').filter(Boolean).map((l) => l.split(/\s+/)[2]));
    const theirs = async (file, has) => { if (has.has('3')) { await git('checkout', '--theirs', '--', file); await git('add', '--', file); } else await git('rm', '-q', '-f', '--', file); };
    for (const file of open) {
      const has = await stages(file);
      if (BUILT.some((re) => re.test(file))) await theirs(file, has);
      else if ((FACTS.test(file) || LEDGERS.some((re) => re.test(file))) && has.has('2') && has.has('3')) {
        const read = async (n) => (has.has(n) ? JSON.parse(await git('show', `:${n}:${file}`)) : null);
        const [base, ours, main] = await Promise.all(['1', '2', '3'].map(read));
        fs.writeFileSync(path.join(repo, file), JSON.stringify((FACTS.test(file) ? mergeFacts : merge3)(base, ours, main), null, file.endsWith('release.json') ? 2 : 1) + '\n');
        await git('add', '--', file);
      } else if (RECORD.test(file)) {
        const main = has.has('3') ? (await git('rev-parse', `${ref}:${file}`)).trim() : null;
        const earlier = main && (await git('log', 'HEAD', '--format=', '--raw', '--no-abbrev', '--', file)).includes(main);
        if (earlier) { await git('checkout', '--ours', '--', file); await git('add', '--', file); } else { await theirs(file, has); replaced.push(file); }
      } else { await git('merge', '--abort'); throw new NeedsPerson(`main and the loop's branch both changed ${file}; merge them by hand`); }
    }
    log(`merged main; ${open.length} files needed sorting out${replaced.length ? `, and main's version of ${replaced.join(', ')} replaced the loop's` : ''}`);
  }
  return { merged: true, replaced };
}

// ── the site's own checks ──
export async function draw({ python, ids = [], env = process.env }) {
  if (ids.length) { await sh(process.execPath, ['seo/art/scenes.mjs'], { cwd: siteDir }); await sh(python, ['seo/art/render.py', ...ids], { cwd: siteDir, env }); }
  await sh(python, ['art-src/og6/render.py'], { cwd: siteDir, env: { ...env, PATH: `${path.dirname(process.execPath)}:${env.PATH}` } });
}
export async function buildAndCheck() {
  await sh(process.execPath, ['build-pages.mjs', repoDir], { cwd: siteDir });
  await sh(process.execPath, ['check-links.mjs'], { cwd: siteDir });
  await sh(process.execPath, ['check-index.mjs'], { cwd: siteDir });
  await sh(process.execPath, ['--test', 'seo/test/seo.test.mjs'], { cwd: siteDir, env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
}
export async function checkRecord(file) {
  try { await sh(process.execPath, ['seo/check.mjs', file], { cwd: siteDir }); return []; } catch (err) {
    const lines = err.stdout.split('\n').filter((l) => l.startsWith('problem: ')).map((l) => l.slice(9));
    return lines.length ? lines : [err.message.slice(0, 500)];
  }
}

// ── can a deploy start ──
// deploy.sh begins with scripts/site-release-files.ts, which reads the app's own code, and a run's copy has no packages. so
// that step is tried first: a package it lacks is fetched, only in the version the repo's package.json names, and a copy
// that still cannot start deploys nothing, instead of failing halfway and taking the day's pages back
export async function canDeploy({ repo = repoDir, run = sh } = {}) {
  const wants = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).dependencies || {}, own = path.join(repo, '.seo-packages'), got = new Set();
  for (;;) try { return await run(process.execPath, ['scripts/site-release-files.ts', 'apps/site'], { cwd: repo }); } catch (err) {
    const name = /Cannot find package '([^']+)'/.exec(`${err.stderr || ''}${err.message}`)?.[1], version = wants[name];
    if (!name || got.has(name) || !/^\d+\.\d+\.\d+$/.test(version || '') || (!got.size && fs.existsSync(path.join(repo, 'node_modules')))) throw err;
    got.add(name); fs.mkdirSync(own, { recursive: true });
    if (!fs.existsSync(path.join(own, 'package.json'))) fs.writeFileSync(path.join(own, 'package.json'), '{"private":true}\n');
    await run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', `${name}@${version}`], { cwd: own });
    if (!fs.existsSync(path.join(repo, 'node_modules'))) fs.symlinkSync(path.join(own, 'node_modules'), path.join(repo, 'node_modules'), 'dir');
  }
}

// the copy as deploy.sh would send it: the newest signed release's files, and the pages built from them. an app release writes
// those files where it is published and not in main, so a build without this step is older than a site that is right
export async function asDeployed({ repo = repoDir, run = sh } = {}) {
  await canDeploy({ repo, run });
  await run(process.execPath, ['build-pages.mjs', repo], { cwd: path.join(repo, 'apps', 'site') });
}
// what that step and a deploy wrote is the release's to commit, not the loop's: the copy goes back to its last commit, except
// for the files named here
export async function putBack({ repo = repoDir, keep = [] } = {}) {
  const git = gitIn(repo), kept = keep.map((f) => path.join(repo, 'apps', 'site', f)).map((f) => [f, fs.readFileSync(f)]);
  await git('restore', '--source=HEAD', '--staged', '--worktree', '--', 'apps/site'); await git('clean', '-fdq', '--', 'apps/site');
  for (const [f, text] of kept) fs.writeFileSync(f, text);
}

// the commit a bad deploy goes back to: where the day began. a second run finishes what the first could not deploy, so it keeps
// the first one's, until a deploy went well
export async function settledAt({ state, git, today, now = false }) {
  const head = (await git('rev-parse', 'HEAD')).trim(), was = state.read('settled.json', {});
  const same = !now && was.day === today && await git('merge-base', '--is-ancestor', was.commit, 'HEAD').then(() => true, () => false);
  const commit = same ? was.commit : head; state.write('settled.json', { day: today, commit }); return commit;
}

// ── never older than live ──
const entries = (xml) => [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [new URL(m[1]).pathname.replace(/\/+$/, '') || '/', m[2] || '']);
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const topVersion = (log) => (log.releases || []).map((r) => r.version).sort((a, b) => (later(a, b) ? -1 : 1))[0] || null;
export function later(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; }

export function readBuild(root = path.join(siteDir, 'public', 'landing')) {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const pages = new Map(locs(read('sitemap.xml')).flatMap((u) => entries(read(new URL(u).pathname))));
  return { pages, version: topVersion(JSON.parse(read('releases/changelog.json'))), moved: new Set([...Object.keys(JSON.parse(read('_redirects.json'))), ...JSON.parse(read('_gone.json'))]) };
}
const fetchText = async (url, fetchImpl) => { const r = await fetchImpl(url, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.text(); };
// the day each status page was deployed with. sitemaps/built.json says it, which the server leaves alone. a site from before
// that file: the page names its newest incident's day, and only a sitemap day later than that is the build's own. a page
// that says neither keeps its live day, so doubt stops the build
async function ownDays({ pages, filled, siteUrl, fetchImpl }) {
  let own = {};
  try { own = JSON.parse(await fetchText(`${siteUrl}/sitemaps/built.json?seo-loop=${Date.now()}`, fetchImpl)) || {}; } catch { /* not there yet */ }
  await Promise.all([...filled].map(async (p) => {
    if (/^\d{4}-\d\d-\d\d$/.test(own[p] || '')) return pages.set(p, own[p]);
    const html = await fetchText(`${siteUrl}${p}?seo-loop=${Date.now()}`, fetchImpl).catch(() => ''), said = /"dateModified":"(\d{4}-\d\d-\d\d)/.exec(html)?.[1];
    if (said && said >= pages.get(p)) pages.set(p, '');
  }));
}
export async function readLive(siteUrl, fetchImpl = fetch) {
  // the waves are pages the server makes from data (catalog/); no build has them, so they say nothing about how new it is
  const maps = locs(await fetchText(`${siteUrl}/sitemap.xml`, fetchImpl)).filter((u) => !/\/sitemaps\/wave-\d+\.xml$/.test(u));
  if (!maps.length) throw new Error('the live sitemap lists nothing');
  const parts = await Promise.all(maps.map(async (u) => [u, entries(await fetchText(siteUrl + new URL(u).pathname, fetchImpl))])), pages = new Map(parts.flatMap(([, list]) => list));
  // the server writes the status pages (status/index.js) and dates them by their newest incident, so that day is not the build's
  const filled = new Set(parts.filter(([u]) => /\/sitemaps\/status(?:-\d+)?\.xml$/.test(u)).flatMap(([, list]) => list.map(([p]) => p)).filter((p) => !p.startsWith('/tools/')));
  await ownDays({ pages, filled, siteUrl, fetchImpl });
  const version = topVersion(JSON.parse(await fetchText(`${siteUrl}/releases/changelog.json`, fetchImpl)));
  if (!pages.size || !version) throw new Error('the live sitemap or changelog could not be read');
  return { pages, version, filled };
}
// why this build may not replace what is live; an empty list means it may
export function olderThanLive(build, live) {
  const why = [];
  if (!build.version || later(live.version, build.version)) why.push(`the live changelog is at ${live.version}, this build at ${build.version}`);
  const lost = [...live.pages.keys()].filter((p) => !build.pages.has(p) && !build.moved.has(p));
  if (lost.length) why.push(`${lost.length} live pages are not in this build: ${lost.slice(0, 5).join(', ')}`);
  const newer = [...live.pages].filter(([p, day]) => build.pages.has(p) && day > build.pages.get(p)).map(([p]) => p);
  if (newer.length) why.push(`${newer.length} live pages are newer than this build's: ${newer.slice(0, 5).join(', ')}`);
  return why;
}

// ── live pages ──
// about eight live pages to look at after a deploy, besides the changed ones. never one the server fills in: it is not the
// build's word for word, and that would undo a good deploy
export const sample = (live) => { const all = [...live.pages.keys()].filter((p) => !live.filled?.has(p)).sort(); return all.filter((_, i) => i % Math.ceil(all.length / 8) === 0); };
export const fileOf = (at, root = path.join(siteDir, 'public', 'landing')) => path.join(root, at === '/' ? '' : at, 'index.html');
// does the live site answer this address exactly as this build has it
export async function isLive(at, siteUrl, { fetchImpl = fetch, to, root } = {}) {
  try {
    const r = await fetchImpl(`${siteUrl}${at}?seo-loop=${Date.now()}`, { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(30_000) });
    if (to) return [301, 302, 307, 308].includes(r.status) && new URL(r.headers.get('location'), siteUrl).pathname === to;
    if (r.status !== 200 || /noindex/i.test(r.headers.get('x-robots-tag') || '')) return false;
    const [live, mine] = [await r.text(), fs.readFileSync(fileOf(at, root), 'utf8')], title = (h) => /<title>([^<]*)/.exec(h)?.[1], about = (h) => /<meta name="description" content="([^"]*)/.exec(h)?.[1];
    return title(live) === title(mine) && about(live) === about(mine) && mainText(live) === mainText(mine);
  } catch { return false; }
}
export async function waitLive(checks, siteUrl, { tries = 10, wait = 20_000, fetchImpl = fetch, root } = {}) {
  let left = checks;
  for (let i = 0; i < tries && left.length; i++) {
    if (i) await new Promise((r) => setTimeout(r, wait));
    const ok = await Promise.all(left.map((c) => isLive(c.path, siteUrl, { fetchImpl, to: c.to, root })));
    left = left.filter((_, n) => !ok[n]);
  }
  return left.map((c) => c.path);
}

// puts the build out and looks at it. if anything is wrong, undo() makes the tree what was live before, and that goes out
// instead. says what happened; throws only when the live site could not be put right
export async function release({ deploy, undo, checks, baseline, live, log, build = readBuild }) {
  let wrong;
  try { await deploy(); wrong = await checks(); } catch (err) { wrong = [err.message]; }
  if (!wrong.length) return { ok: true };
  log(`the live site is wrong after the deploy: ${wrong.join('; ').slice(0, 600)}. putting back what was there`);
  try {
    await undo();
    const older = olderThanLive(build(), live);
    if (older.length) throw new Error(older.join('; '));
    await deploy();
    const still = await baseline();
    if (still.length) throw new Error(`still wrong: ${still.join(', ')}`);
  } catch (err) { throw Object.assign(new NeedsPerson(`the deploy went wrong (${wrong[0]}) and putting the old site back failed too: ${err.message}`), { wrong }); }
  return { ok: false, why: wrong };
}
