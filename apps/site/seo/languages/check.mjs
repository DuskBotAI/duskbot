// checks the pages in other languages against the built site (run build-pages.mjs first):
//   node seo/languages/check.mjs      prints each problem and exits 1 if any
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPages, problems, resolve } from './build.mjs';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'landing'), pages = loadPages();
const built = { has: (at) => pages.some((p) => p.path === at) || fs.existsSync(path.join(site, at, 'index.html')) };
const found = pages.flatMap((p) => problems(p, resolve(p), { builtPaths: built }));
for (const f of found) console.log(`problem: ${f}`);
console.log(found.length ? `${found.length} problems` : `${pages.length} pages, all checks pass`);
process.exit(found.length ? 1 : 0);
