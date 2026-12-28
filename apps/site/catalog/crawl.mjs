// where a search engine gets to: from the released pages it follows every link that does not say nofollow, and so on, and this counts
// how many stock pages it meets on the way. run it before a family goes up, with the release file of the day
//   DUSK_CATALOG_DIR=<folder> node catalog/crawl.mjs [--steps 3]
import { closeHosts, openHosts } from './release.mjs';
import { isCatalog } from './config.js';

const dir = process.env.DUSK_CATALOG_DIR, i = process.argv.indexOf('--steps'), steps = i > 0 ? Number(process.argv[i + 1]) : 3;
if (!dir) { console.error('usage: DUSK_CATALOG_DIR=<folder> node catalog/crawl.mjs [--steps 3]'); process.exit(1); }
const hosts = await openHosts({ dir, siteUrl: 'https://dusk.bot' }), hostOf = (p) => hosts.find((h) => h.family.owns(p)), isOut = (p) => hosts.some((h) => h.stateOf(p) === 'released');
const listed = hosts.reduce((n, h) => n + [...h.family.list()].length, 0), released = hosts.flatMap((h) => [...h.family.list()].map((x) => x.path).filter(isOut));
let front = released, all = 0, quiet = 0; const seen = new Set(released), stock = new Set(), per = [];
for (let s = 1; s <= steps && front.length; s++) {
  const next = [];
  for (const p of front) {
    const out = await hostOf(p)?.answer(p); if (!out?.body) continue; const mine = new Set();
    for (const [tag, href] of String(out.body).matchAll(/<a\b[^>]*?\shref="(\/[^"#]*)[^"]*"[^>]*>/g)) { const at = href.replace(/&amp;/g, '&'), page = at.split('?')[0]; if (!isCatalog(page)) continue; all++; if (/rel="[^"]*nofollow/.test(tag)) { quiet++; continue; } if (!isOut(page)) mine.add(page); if (!seen.has(at)) { seen.add(at); next.push(at); if (!isOut(page)) stock.add(at); } }
    if (s === 1) per.push(mine.size);
  }
  console.log(`step ${s}: ${front.length} pages read, ${stock.size} stock pages met so far`); front = next;
}
per.sort((a, b) => b - a);
console.log(`${listed} pages, ${released.length} released. links to pages made from data: ${all}, ${quiet} of them say nofollow. a released page leads to ${per[0] ?? 0} stock pages at most, ${per[per.length >> 1] ?? 0} in the middle case`);
await closeHosts(hosts); process.exit(0);
