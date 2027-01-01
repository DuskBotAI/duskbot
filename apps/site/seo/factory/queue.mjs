// refreshes seo/factory-queue.json: which of its pages are written, reviewed and pass the gate today.
//   node seo/factory/queue.mjs            write it
//   node seo/factory/queue.mjs --reviewed /vs/a /guides/b    these pages were reviewed and their fixes are in
//   node seo/factory/queue.mjs --check    only say what would change (exit 1 if anything would)
// the order is kept: the daily loop releases ready pages from the top, in batches. a page that is not ready keeps its
// spec (search, what it must have, facts to use, questions to answer), so the loop can write it on a later day.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { alone, lint } from './gate.mjs';
import { localDay } from '../quality.mjs';

const seo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), site = path.join(seo, '..'), file = path.join(seo, 'factory-queue.json');
const before = fs.readFileSync(file, 'utf8'), queue = JSON.parse(before);
const marked = process.argv.includes('--reviewed') ? process.argv.slice(process.argv.indexOf('--reviewed') + 1) : [];
for (const at of marked) { const p = queue.pages.find((x) => x.page === at); if (!p) throw new Error(`the queue has no ${at}`); p.reviewed = localDay(); }
const written = queue.pages.filter((p) => fs.existsSync(path.join(site, p.record)));
const problems = new Map(written.map((p) => [p.page, lint(JSON.parse(fs.readFileSync(path.join(site, p.record), 'utf8')))]));
const run = alone(() => spawnSync(process.execPath, [path.join(seo, 'check.mjs'), ...written.map((p) => path.join(site, p.record))], { env: { ...process.env, DUSK_SEO_DRAFT: '1', SEO_ALIKE_MAX: '0.2' }, encoding: 'utf8', maxBuffer: 1 << 26 }));
const found = run.stdout.split('\n').filter((l) => l.startsWith('problem: '));
// a check that did not finish says nothing about any page, so nothing may be called ready
if (!found.length && !/all checks pass/.test(run.stdout)) throw new Error(`seo/check.mjs did not finish: ${(run.stderr || run.stdout).slice(-600)}`);
for (const l of found) for (const [at, list] of problems) if (l.includes(`${at}:`) || l.includes(`${at} `)) list.push(l.slice(9));
for (const p of queue.pages) {
  const list = problems.get(p.page);
  p.written = Boolean(list);
  // nothing goes out unread: a page is ready once someone else reviewed it (reviewed holds the day) and it still passes
  p.ready = Boolean(list && !list.length && p.reviewed);
  if (list?.length) p.problems = list; else delete p.problems;
}
queue.ready = queue.pages.filter((p) => p.ready).length;
queue.written = queue.pages.filter((p) => p.written).length;
const after = JSON.stringify(queue, null, 1) + '\n';
if (process.argv.includes('--check')) { console.log(after === before ? 'the queue is up to date' : 'the queue is out of date'); process.exit(after === before ? 0 : 1); }
fs.writeFileSync(file, after);
console.log(`${queue.ready} ready, ${queue.written} written, ${queue.pages.length} planned`);
for (const p of queue.pages) if (p.problems) console.log(`not ready: ${p.page}: ${p.problems.join(' / ').slice(0, 300)}`);
