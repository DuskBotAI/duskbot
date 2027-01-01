// the scripts of the seo folder's other parts, run when they are there: the ai plan tracker every day and the ai answer
// tracker once a week. both print json with --json and may say with their exit code that something was found
import fs from 'node:fs';
import path from 'node:path';
import { siteDir } from './config.mjs';
import { sh } from './ship.mjs';

export async function runJson(file, args = ['--json'], { minutes = 30 } = {}) {
  let text;
  try { text = await sh(process.execPath, [file, ...args], { cwd: siteDir, minutes }); } catch (err) { if (!(err.code > 1)) throw err; text = err.stdout; }
  const at = [text.indexOf('{'), text.indexOf('[')].filter((i) => i >= 0);
  if (!at.length) throw new Error(`${path.basename(file)} printed no json`);
  return JSON.parse(text.slice(Math.min(...at)));
}

// seo/plans/refresh.mjs keeps seo/facts/plans.json true: exit 10 when values changed, 20 when it held some back for a person
export async function refreshPrices({ file = path.join(siteDir, 'seo', 'plans', 'refresh.mjs'), run = runJson } = {}) {
  if (!fs.existsSync(file)) return null;
  const { changed = [], held = [], failed = [] } = await run(file);
  return { changed, notes: [...(held.length ? [`the plan tracker keeps ${held.length} old values because the pages were unclear: ${held.slice(0, 3).map((h) => h.ref).join(', ')}`] : []), ...(failed.length ? [`the plan tracker could not read ${failed.length} pages`] : [])] };
}

const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const bare = (u) => String(u).replace(/^https?:\/\/(?:www\.)?|\.md$|\/+$/g, '');
// written pages that say the old number: they cite the page it was read from, or name the product beside the old price
export function pagesWith(all, records) {
  // a price in another country's money is on no english page; the pages that show it are built from the file
  const changed = all.filter((c) => !c.ref.startsWith('local.'));
  return records.filter((r) => r.indexable && changed.some((c) => {
    if (typeof c.from !== 'number') return (r.sources || []).some((s) => bare(s.url) === bare(c.url));
    const product = c.ref.split('.')[0].replace(/[-_]/g, ' '), say = strings({ ...r, sources: 0, state: 0 }).join('\n').toLowerCase(), old = new RegExp(`(?<![\\d.,])${String(c.from).replace('.', '\\.')}(?![\\d]|[.,]\\d)`);
    return old.test(say) && (say.includes(product) || (r.sources || []).some((s) => bare(s.url) === bare(c.url)));
  })).map((r) => r.path);
}
