// puts what the other tools fetched together into the store the site reads: node mcpbook/tools/build.mjs <work folder> <data folder>/mcp
import fs from 'node:fs';
import path from 'node:path';
import { pick, finish } from '../build.js';
import { openStore, writeStore } from '../store.js';
import { json, lines, ranks } from './files.mjs';
const [work, out] = process.argv.slice(2); if (!work || !out) { console.error('usage: node mcpbook/tools/build.mjs <work folder> <data folder>/mcp'); process.exit(1); }
const today = new Date().toISOString().slice(0, 10), rank = ranks(work), list = json(work, 'registry.json'), packages = lines(work, 'packages.jsonl', 'key'), guides = JSON.parse(fs.readFileSync(new URL('../data/guides.json', import.meta.url), 'utf8')).servers;
for (const [id, d] of lines(work, 'downloads.jsonl', 'id')) { const p = packages.get(`npm ${id}`); if (p) p.month = d.month; }
let kept = new Map(); try { const s = openStore(out); kept = new Map(s.rows.map((r, i) => [s.read(i).n, r[0]])); s.close(); } catch { /* the first time */ }
const picked = pick(list, rank), done = finish(picked, { probes: lines(work, 'probes.jsonl', 'url'), github: lines(work, 'github.jsonl', 'repo'), packages, kept, rank, guides, today });
const seen = fs.statSync(path.join(work, 'registry.json')).mtime.toISOString(), counts = { registry: list.length, pages: done.records.length, dropped: { ...picked.dropped, shown: done.makers.reduce((n, m) => n + (m.series?.length || 0), 0) } }; for (const [k, n] of Object.entries(done.dropped)) counts.dropped[k] = (counts.dropped[k] || 0) + n;
const sum = counts.pages + Object.values(counts.dropped).reduce((a, b) => a + b, 0); if (sum !== counts.registry) console.warn(`${counts.registry - sum} entries are not accounted for`);
writeStore(out, done, { day: today, seen, counts });
console.log(counts); console.log(`${done.makers.length} makers, ${done.makers.filter((m) => m.series).length} with a long series. kept ${kept.size} addresses`);
