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
let done = 0, bad = 0, same = 0;
for (const [at, { figures }] of Object.entries(plan)) {
  const file = files.get(at), r = byPath.get(at);
  if (!file) { console.log(`waits for its record: ${at}`); continue; }
  const heads = [r.table?.h, r.compare && (r.compare.h || 'side by side'), r.compare && 'the short version', r.steps?.h, ...(r.sections || []).map((s) => s.h)].filter(Boolean).map((h) => h.toLowerCase());
  const lost = figures.filter((f) => f.at !== 'last' && !heads.includes(f.at.toLowerCase()));
  if (lost.length) { bad++; console.log(`${at}: no heading "${lost.map((f) => f.at).join('", "')}" any more (has: ${heads.join('; ')})`); continue; }
  // only the new field goes in, before the record's last brace, so a record keeps its own layout and its diff stays small
  const text = fs.readFileSync(file, 'utf8'), record = JSON.parse(text), pad = /^\{\n( +)/.exec(text)?.[1] ?? '  ';
  if (JSON.stringify(record.figures) === JSON.stringify(figures)) { same++; continue; }
  if (record.figures) { console.log(`${at}: has other figures already, left alone`); continue; }
  const lines = figures.map((x) => `${pad}${pad}${JSON.stringify(x)}`).join(',\n'), next = text.replace(/\s*\}\s*$/, () => `,\n${pad}"figures": [\n${lines}\n${pad}]\n}\n`);
  if (JSON.stringify(JSON.parse(next)) !== JSON.stringify({ ...record, figures })) throw new Error(`${file}: could not add its figures`);
  if (!process.argv.includes('--dry')) fs.writeFileSync(file, next);
  done++;
}
console.log(`${done} pages ${process.argv.includes('--dry') ? 'would get' : 'got'} their figures${same ? `, ${same} had them` : ''}${bad ? `, ${bad} need a new heading` : ''}`);
process.exitCode = bad ? 1 : 0;
