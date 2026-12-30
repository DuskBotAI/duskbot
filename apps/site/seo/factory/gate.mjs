// the gate every factory page passes before it counts as ready:
//   node seo/factory/gate.mjs seo/pages/guide/x.json [more ...]
// runs seo/check.mjs with the strict 20% likeness limit, then the rules a pattern can hold. exits 1 on any problem.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const seo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['path', 'type', 'keyword', 'keywords', 'tags', 'related', 'art', 'sources', 'review', 'updated', 'competitor', 'nav', 'title', 'description', 'og_line']);
const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
// the kinds that are about giving a bot a job, where dusk bot is the subject
const OURS = new Set(['role', 'use-case', 'routine', 'integration']);
const DANGER = /--dangerously-[a-z-]+|--yolo\b|bypassPermissions|danger-full-access|csrutil disable/;
const RISK = /\brisk|\bdelet|\bwithout asking|\bno undo|\bcan't be undone|\bunsafe|\bdamage|\bwipe/i;

export function lint(r) {
  const out = [], body = strings(Object.fromEntries(Object.entries(r).filter(([k]) => !SKIP.has(k)))), text = body.join('\n');
  // a server page's own row about dusk bot stands under "dusk bot, which we make", so its words are not counted
  const ours = r.type === 'mcp' ? strings(Object.values(r.apps || {}).map((v) => v?.dusk)).join('\n') : '';
  const dusk = (text.match(/\bdusk (?:bot|cloud)\b/gi) || []).length - (ours.match(/\bdusk (?:bot|cloud)\b/gi) || []).length;
  if (!OURS.has(r.type)) {
    if (dusk > 1) out.push(`names dusk bot ${dusk} times in the body (once at most)`);
    if (dusk && !/\bwe make\b|\bour own\b/i.test(text)) out.push('names dusk bot without saying we make it');
  }
  if (/\bdusk bot\b[^.\n]{0,40}\bis (?:an? )?(?:fully )?open[- ]source/i.test(text)) out.push('calls dusk bot open source');
  if (/\b(?:we|i)(?:'ve| have)? (?:tested|tried|measured|benchmarked|timed)\b|\bin our tests?\b/i.test(text)) out.push('says something was tested');
  if ([...(r.table?.rows || []), ...(r.compare?.rows || [])].some((row) => (row.cells || []).some((c) => /```/.test(c)))) out.push('a table cell holds a code block, which gets cut off: use `one line` in the cell, or put the block in the text');
  if (/nothing to report/i.test(text)) out.push('says "nothing to report", which the publish check reads as an empty page');
  if (/grok bot.s own/i.test(JSON.stringify(r))) out.push('says "grok bot\'s own", which the repo\'s own test refuses');
  const order = [r.answer, ...(r.verdict ? strings(r.verdict) : []), ...(r.table ? strings(r.table) : []), ...(r.compare ? strings(r.compare) : []), ...strings(r.sections), ...strings(r.steps), ...strings(r.faq)].filter(Boolean).join('\n');
  const danger = DANGER.exec(order), risk = RISK.exec(order);
  if (danger && (!risk || risk.index > danger.index)) out.push(`shows ${danger[0]} before it says what the risk is`);
  for (const s of text.replace(/```[\s\S]*?```/g, ' ').split(/(?<=[.?!:](?:\[\^[^\]]+\])*)\s+|\n+/)) if ((s.match(/\[\^/g) || []).length > 2) out.push(`more than two source marks on "${s.slice(0, 70)}"`);
  // plan prices live in plans.json: a record names them ({{plans.claude.pro.month}}) and never types one
  for (const m of text.matchAll(/\$\d[\d.,]*[^|\n$.]{0,20}\b(?:a|per|each|every) (?:month|year|seat)\b/gi)) out.push(`types a plan price: "${m[0]}"`);
  if (r.review?.status !== 'needs_review' && r.review?.status !== 'approved') out.push('review.status is missing');
  return out;
}
// two builds at once read each other's half-written files, so checks take turns. a lock older than two minutes is a dead one
const LOCK = path.join(os.tmpdir(), 'dusk-seo-gate.lock'), nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export function alone(fn) {
  for (;;) {
    try { fs.mkdirSync(LOCK); break; } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      let age = 0; try { age = Date.now() - fs.statSync(LOCK).mtimeMs; } catch { continue; }
      if (age > 120000) fs.rmSync(LOCK, { recursive: true, force: true }); else nap(300);
    }
  }
  try { return fn(); } finally { fs.rmSync(LOCK, { recursive: true, force: true }); }
}
const files = process.argv.slice(2);
if (files.length && process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  for (const f of files) for (const p of lint(JSON.parse(fs.readFileSync(f, 'utf8')))) { bad++; console.log(`problem: ${path.basename(f)}: ${p}`); }
  const run = alone(() => spawnSync(process.execPath, [path.join(seo, 'check.mjs'), ...files], { env: { ...process.env, DUSK_SEO_DRAFT: '1', SEO_ALIKE_MAX: '0.2' }, encoding: 'utf8' }));
  const only = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')).path);
  console.log((run.stdout + run.stderr).split('\n').filter((l) => /^problem|^all checks|^\d+ problems|Error/.test(l) || (l.startsWith('warning') && only.some((p) => l.includes(`${p}:`)))).join('\n'));
  if (bad || run.status) { console.log(`gate: ${bad} rule problems, check exit ${run.status}`); process.exit(1); }
  console.log('gate: ready');
}
