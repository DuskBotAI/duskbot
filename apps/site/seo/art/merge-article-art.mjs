// copies the figures planned in seo/art/article-art.json into the page records, as each record's "figures". run it once the
// records' text has settled; it lists any figure whose heading ("at") the text no longer has, and leaves that page alone.
//   node seo/art/merge-article-art.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { loadRecords, seoDir } from '../records.mjs';

const plan = JSON.parse(fs.readFileSync(path.join(seoDir, 'art', 'article-art.json'), 'utf8')).pages;
const files = new Map();
for (const type of fs.readdirSync(path.join(seoDir, 'pages'))) for (const f of fs.readdirSync(path.join(seoDir, 'pages', type))) if (f.endsWith('.json')) { const file = path.join(seoDir, 'pages', type, f); files.set(JSON.parse(fs.readFileSync(file, 'utf8')).path, file); }
const byPath = new Map(loadRecords().map((r) => [r.path, r]));
let done = 0, bad = 0;
for (const [at, { figures }] of Object.entries(plan)) {
  const file = files.get(at), r = byPath.get(at);
  if (!file) { console.log(`waits for its record: ${at}`); continue; }
  const heads = [r.table?.h, r.compare && (r.compare.h || 'side by side'), r.compare && 'the short version', r.steps?.h, ...(r.sections || []).map((s) => s.h)].filter(Boolean).map((h) => h.toLowerCase());
  const lost = figures.filter((f) => f.at !== 'last' && !heads.includes(f.at.toLowerCase()));
  if (lost.length) { bad++; console.log(`${at}: no heading "${lost.map((f) => f.at).join('", "')}" any more (has: ${heads.join('; ')})`); continue; }
  const text = fs.readFileSync(file, 'utf8'), record = JSON.parse(text), indent = /^\{\n( +)/.exec(text)?.[1].length ?? 2;
  if (!process.argv.includes('--dry')) fs.writeFileSync(file, `${JSON.stringify({ ...record, figures }, null, indent)}\n`);
  done++;
}
console.log(`${done} pages ${process.argv.includes('--dry') ? 'would get' : 'got'} their figures${bad ? `, ${bad} need a new heading` : ''}`);
process.exitCode = bad ? 1 : 0;
