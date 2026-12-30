// the daily refresh of seo/facts/plans.json:
//   node seo/plans/refresh.mjs [--dry-run] [--confirm] [--only claude,chatgpt] [--json]
// reads every source page and compares. a value changes only when two separate reads agree on the new one; the old value
// goes to its history. a page that fails, is cut short or lost its layout, and a jump of more than half, keep the old value
// and its old date and are reported. nothing is ever guessed.
//   --dry-run  say what would be read; no paid call, nothing written      --read  with --dry-run: read the pages all the same (paid)
//       --confirm  read every page twice, also when nothing changed
// exit codes: 0 all read, nothing changed. 10 values changed and written. 20 something needs a person (good changes are
// still written). 1 the run itself broke, nothing written.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { entries, fetchPage, isNumber, readEntry, whole } from './read.mjs';
import { localDay } from '../quality.mjs';
import { brokenClaims } from './data.mjs';

export const PLANS_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'facts', 'plans.json');
export const MAX_JUMP = 0.5;
const jump = (from, to) => (from === to ? 0 : from === 0 || to === 0 ? Infinity : Math.abs(to - from) / Math.abs(from));

export async function refresh(plans, { read = fetchPage, today = localDay(), confirm = false, only = [], parallel = 6 } = {}) {
  const next = structuredClone(plans), report = { today, pages: 0, values: 0, unchanged: 0, changed: [], held: [], failed: [] };
  const bySource = new Map();
  for (const e of entries(next)) {
    if (only.length && !only.includes(e.ref.split('.')[0])) continue;
    if (!next.sources[e.entry.source]) throw new Error(`${e.ref}: no source called ${e.entry.source}`);
    if (!bySource.has(e.entry.source)) bySource.set(e.entry.source, []);
    bySource.get(e.entry.source).push(e);
  }
  // one read of a page: its text, or why there is none. a page that fails or comes in another layout is
  // tried again: three times, or as often as its source says (gemini.google often leaves the plan table out)
  const get = async (source, tries = source.tries || 3) => { const got = await attempt(source); return got.problem && tries > 1 ? get(source, tries - 1) : got; };
  const attempt = async (source) => {
    try { const text = await read(source), problem = whole(source, text); return problem ? { problem } : { text }; } catch (err) { return { problem: err.message }; }
  };
  const one = async ([id, list]) => {
    const source = next.sources[id];
    report.pages++; report.values += list.length;
    const first = await get(source);
    if (first.problem) { report.failed.push({ source: id, url: source.url, values: list.length, why: first.problem }); return; }
    const a = list.map(({ entry }) => readEntry(entry, first.text));
    const same = (r, entry) => r.found && r.value === entry.value;
    let b = null;
    if (confirm || a.some((r, i) => !same(r, list[i].entry))) {
      const second = await get(source);
      if (second.problem) b = list.map(() => null); else b = list.map(({ entry }) => readEntry(entry, second.text));
    }
    // when most of a page's values cannot be found, its layout moved: what is still found there is not trusted to change
    const moved = a.filter((r) => !r.found).length > list.length / 2;
    list.forEach(({ ref, entry }, i) => {
      const x = a[i], y = b?.[i], hold = (why, seen) => report.held.push({ ref, value: entry.value, ...(seen === undefined ? {} : { seen }), why, url: source.url });
      if (same(x, entry) && (!confirm || (y && same(y, entry)))) { entry.checked = today; report.unchanged++; return; }
      if (!b || !y) return hold('the second read failed', x.found ? x.value : undefined);
      if (!x.found && !y.found) return hold(isNumber(entry) ? 'not on the page any more' : 'the wording changed; read the page and update the quote');
      if (!x.found || !y.found || x.value !== y.value) return hold('two reads disagree', x.found ? x.value : y.value);
      if (moved) return hold('most values of this page moved, so its layout changed', x.value);
      if (jump(entry.value, x.value) > MAX_JUMP) return hold('a jump of more than half', x.value);
      report.changed.push({ ref, from: entry.value, to: x.value, url: source.url });
      entry.history = [...(entry.history || []), { value: entry.value, checked: entry.checked, until: today }];
      entry.value = x.value; entry.checked = today;
    });
  };
  const queue = [...bySource];
  await Promise.all(Array.from({ length: parallel }, async () => { while (queue.length) await one(queue.shift()); }));
  for (const k of ['changed', 'held']) report[k].sort((p, q) => p.ref.localeCompare(q.ref));
  report.code = report.held.length || report.failed.length ? 20 : report.changed.length ? 10 : 0;
  return { plans: next, report };
}

// pages whose words a changed price made untrue ("half the price", "the same rate"). the site's gate stops on them too
export function pagesToRewrite(plans, dir = path.join(path.dirname(PLANS_FILE), '..', 'pages')) {
  return fs.readdirSync(dir).filter((t) => t.startsWith('plan-')).flatMap((t) => fs.readdirSync(path.join(dir, t)).filter((f) => f.endsWith('.json')).flatMap((f) => { const rec = JSON.parse(fs.readFileSync(path.join(dir, t, f), 'utf8')), why = brokenClaims(rec, plans.vendors); return why.length ? [{ path: rec.path, file: `seo/pages/${t}/${f}`, why }] : []; }));
}

// written beside the file and renamed over it, so a run that dies halfway leaves the old file whole
export function save(file, plans) {
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(plans, null, 1) + '\n');
  fs.renameSync(temp, file);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), known = ['--dry-run', '--read', '--confirm', '--json', '--only'];
  const bad = args.filter((a, i) => a.startsWith('-') && !known.includes(a) && args[i - 1] !== '--only');
  if (bad.length) { console.error(`unknown option ${bad[0]}`); process.exit(1); }
  const has = (f) => args.includes(f), only = has('--only') ? (args[args.indexOf('--only') + 1] || '').split(',').filter(Boolean) : [];
  try {
    if (has('--dry-run') && !has('--read')) { const all = JSON.parse(fs.readFileSync(PLANS_FILE, 'utf8')), ids = new Set(entries(all).filter((e) => !only.length || only.includes(e.ref.split('.')[0])).map((e) => e.entry.source)); console.log(has('--json') ? JSON.stringify({ changed: [], held: [], failed: [], wouldRead: [...ids], written: false }) : `would read ${ids.size} pages with nimble: ${[...ids].join(', ')}. nothing was read or written; --read reads them`); process.exit(0); }
    const { plans, report } = await refresh(JSON.parse(fs.readFileSync(PLANS_FILE, 'utf8')), { confirm: has('--confirm'), only });
    if (!report.pages) throw new Error('nothing to read (check --only)');
    report.rewrite = pagesToRewrite(plans);
    if (report.rewrite.length) report.code = 20;
    if (!has('--dry-run')) save(PLANS_FILE, plans);
    if (has('--json')) console.log(JSON.stringify({ ...report, written: !has('--dry-run') }, null, 1));
    else {
      console.log(`plans: ${report.pages} pages, ${report.values} values, ${report.unchanged} unchanged, ${report.changed.length} changed, ${report.held.length} held, ${report.failed.length} pages failed${has('--dry-run') ? ' (dry run, nothing written)' : ''}`);
      for (const c of report.changed) console.log(`changed ${c.ref}: ${c.from} -> ${c.to}  ${c.url}`);
      for (const h of report.held) console.log(`held ${h.ref}: keeps ${JSON.stringify(h.value)}${h.seen === undefined ? '' : `, page says ${h.seen}`}; ${h.why}  ${h.url}`);
      for (const w of report.rewrite) console.log(`rewrite ${w.file}: ${w.why.join('; ')}`);
      for (const f of report.failed) console.log(`failed ${f.source}: ${f.values} values keep their old date; ${f.why}  ${f.url}`);
    }
    process.exitCode = report.code;
  } catch (err) { console.error(`plans refresh broke: ${err.message}`); process.exitCode = 1; }
}
