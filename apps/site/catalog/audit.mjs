// makes every page a family lists, once, the way the site would, and says what is wrong: thin or empty pages, twin titles,
// links that lead nowhere, inline styles the content policy blocks, slow pages. run it on the Mac before data goes up
//   DUSK_CATALOG_DIR=<folder> node catalog/audit.mjs <family>
import fs from 'node:fs';
import path from 'node:path';
import { covers, FAMILIES } from './config.js';
import { openHosts, closeHosts, landing } from './release.mjs';
import { problems } from '../check-index.mjs';

const id = process.argv[2], siteUrl = 'https://dusk.bot', dir = process.env.DUSK_CATALOG_DIR;
if (!dir || !FAMILIES[id]) { console.error('usage: DUSK_CATALOG_DIR=<folder> node catalog/audit.mjs <family>'); process.exit(1); }
const [host] = await openHosts({ dir, siteUrl, only: id, named: [id] }), bad = {}, note = (what, at) => { (bad[what] ??= []).push(at); };
const redirects = JSON.parse(fs.readFileSync(path.join(landing, '_redirects.json'), 'utf8')), built = (at) => at in redirects || fs.existsSync(path.join(landing, at, 'index.html')) || fs.existsSync(path.join(landing, at)) || fs.existsSync(path.join(landing, `${at}.md`));
const t0 = Date.now(), all = [...host.family.list()], listMs = Date.now() - t0, titles = new Map(), links = new Map(), times = [], sizes = [], groups = {};
const seen = new Set(); for (const x of all) { if (seen.has(x.path)) note('listed twice', x.path); seen.add(x.path); groups[x.group] = (groups[x.group] || 0) + 1; if (!(x.score > 0)) note('no score', x.path); if (!x.updatedAt || Number.isNaN(new Date(x.updatedAt).getTime())) note('no true last change', x.path); }
for (const x of all) {
  const t = performance.now(); let out; try { out = await host.answer(x.path); } catch (err) { note(`throws: ${err.message.slice(0, 80)}`, x.path); continue; }
  times.push(performance.now() - t);
  if (!out) { note('no page', x.path); continue; } if (out.location) { note('a redirect', x.path); continue; }
  const html = String(out.body), title = /<title>([^<]*)/.exec(html)[1]; sizes.push(html.length);
  for (const why of problems(siteUrl + encodeURI(x.path), { status: out.status, headers: { 'content-type': out.type }, body: html.replace('content="noindex, follow"', 'content="max-image-preview:large"') })) note(why.replace(/\d+ words/, 'few words'), x.path);
  if (titles.has(title)) note('same title as another page', `${x.path} and ${titles.get(title)}`); titles.set(title, x.path);
  if (/<style|\sstyle="|\son[a-z]+="/.test(html)) note('inline style or script, blocked by the content policy', x.path);
  if (/undefined|NaN|\[object [A-Z]|Invalid Date/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) note('says undefined or NaN', x.path);
  if (html.includes('\u2014')) note('an em dash', x.path);
  for (const [, href] of html.matchAll(/\shref="(\/[^"#?]*)/g)) if (!links.has(href)) links.set(href, x.path);
}
for (const [href, from] of links) {
  const at = decodeURIComponent(href), ours = Object.entries(FAMILIES).find(([, f]) => f.prefixes.some((p) => covers(p, at)));
  if (at.startsWith('/dashboard') || at.startsWith('/catalog/') || built(at)) continue;
  if (ours && ours[0] === id && await host.answer(at)) continue;
  if (!ours || ours[0] === id) note('a link that leads nowhere', `${href} on ${from}`);
}
times.sort((a, b) => a - b); sizes.sort((a, b) => a - b); const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
console.log(`${id}: ${all.length} addresses listed in ${listMs} ms (${Object.entries(groups).map(([g, n]) => `${n} ${g}`).slice(0, 20).join(', ')}), ${links.size} different links`);
console.log(`a page takes ${q(times, 0.5).toFixed(1)} ms, 95% under ${q(times, 0.95).toFixed(1)}, slowest ${times.at(-1).toFixed(1)}. html ${Math.round(q(sizes, 0.5) / 1000)} kb, largest ${Math.round(sizes.at(-1) / 1000)} kb. memory ${Math.round(process.memoryUsage().rss / 1e6)} mb`);
for (const [what, list] of Object.entries(bad).sort((a, b) => b[1].length - a[1].length)) console.log(`${list.length} x ${what}: ${list.slice(0, 4).join(' ; ')}`);
if (!Object.keys(bad).length) console.log('nothing wrong');
await closeHosts([host]); process.exit(Object.keys(bad).length ? 1 : 0);
