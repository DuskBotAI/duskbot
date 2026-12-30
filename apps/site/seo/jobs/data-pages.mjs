// which pages made from data (catalog/) the written pages may link to: the ones that are out and answer, as the live site itself lists them in its
// wave sitemaps. a page that is taken back leaves the list at the next look, and the links to it go with the next build
//   node seo/jobs/data-pages.mjs            look, and say what would change
//   node seo/jobs/data-pages.mjs --write    write seo/data-pages.json (the seo loop does this once a day)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const FILE = path.join(here, '..', 'data-pages.json');
// services, models and their makers. months, parts, single notices and pairs are reached from these
const WANTED = /^\/(?:status\/(?!all$)(?!.*-vs-)[a-z0-9-]+|models\/(?!.*-vs-)(?:provider\/)?[a-z0-9.-]+)$/;

export async function look({ siteUrl = 'https://dusk.bot', fetchImpl = fetch, services = JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'statusbook', 'services.json'), 'utf8')).services } = {}) {
  const get = async (at) => { const r = await fetchImpl(siteUrl + at, { signal: AbortSignal.timeout(30_000) }); if (r.status !== 200) throw new Error(`${at} answered ${r.status}`); return r.text(); }, locs = (t) => [...t.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => decodeURI(m[1]));
  const waves = locs(await get('/sitemap.xml')).filter((p) => /^\/sitemaps\/wave-\d+\.xml$/.test(p)); if (!waves.length) throw new Error('the live site lists no wave');
  const out = (await Promise.all(waves.map(async (w) => locs(await get(w))))).flat().filter((p) => WANTED.test(p)), data = JSON.parse(await get('/models/data.json')), at = (k) => data.fields.indexOf(k);
  const names = new Map([...services.map((s) => [`/status/${s.id}`, s.name]), ...data.models.map((m) => [`/models/${m[at('slug')]}`, m[at('name')]])]);
  return Object.fromEntries([...new Set(out)].sort().map((p) => [p, names.get(p) || (p.startsWith('/models/provider/') ? p.split('/').pop().replace(/-/g, ' ') : null)]).filter(([, n]) => n));
}
// a list that lost more than a fifth at once may be a site in trouble and not a decision: the old one stays for that day (held). when it is
// still small on another day it was a decision, and is taken (accept)
export function next(was, now, { accept = false } = {}) {
  const had = Object.keys(was), gone = had.filter((p) => !now[p]); if (!accept && had.length > 20 && gone.length > had.length / 5) return { pages: was, gone, more: [], changed: false, held: true };
  return { pages: now, gone, more: Object.keys(now).filter((p) => !was[p]), changed: JSON.stringify(was) !== JSON.stringify(now) };
}
export const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')).pages; } catch { return {}; } };
// accept may be a function of what is gone
export async function refresh(options = {}) {
  const now = await look(options), was = read(), accept = typeof options.accept === 'function' ? options.accept(Object.keys(was).filter((p) => !now[p])) : options.accept, r = next(was, now, { accept }); if (r.changed) fs.writeFileSync(FILE, `${JSON.stringify({ _about: 'pages made from data that are out, and what they are called. seo/jobs/data-pages.mjs writes it; the written pages link to nothing else of them', pages: r.pages }, null, 1)}\n`); return r;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const r = process.argv.includes('--write') ? await refresh() : next(read(), await look());
  console.log(`${Object.keys(r.pages).length} pages may be linked; ${r.more.length} new, ${r.gone.length} gone${r.held ? ' (more than a fifth, so the old list stays for today)' : ''}${r.gone.length ? `: ${r.gone.slice(0, 5).join(', ')}` : ''}`);
}
