// the plan tracker (seo/plans/refresh.mjs, when it is there) looks at what the ai plans cost today. it prints json and
// changes its own data files; the pages it names go out again the same day through the usual checks
import fs from 'node:fs';
import path from 'node:path';
import { siteDir } from './config.mjs';
import { sh } from './ship.mjs';

// every address of ours the answer names under a "pages", "page", "paths" or "path" key, wherever it sits
export function pagesIn(value, key = '') {
  if (typeof value === 'string') return /^(?:pages?|paths?)$/.test(key) && /^\/[a-z0-9/-]*$/.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap((v) => pagesIn(v, key));
  return value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => pagesIn(v, k)) : [];
}
export function readOutput(text) {
  const at = [text.indexOf('{'), text.indexOf('[')].filter((i) => i >= 0);
  if (!at.length) throw new Error('the plan tracker printed no json');
  return JSON.parse(text.slice(Math.min(...at)));
}
export async function refreshPrices({ file = path.join(siteDir, 'seo', 'plans', 'refresh.mjs'), run = (f) => sh(process.execPath, [f], { cwd: siteDir, minutes: 20 }) } = {}) {
  if (!fs.existsSync(file)) return null;
  return [...new Set(pagesIn(readOutput(await run(file))))];
}
