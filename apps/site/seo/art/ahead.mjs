// pages whose record is still on another branch can have their pictures drawn first. their records are read from that
// checkout, never copied; ahead.json remembers which addresses were drawn that way, so render.py does not clear them away,
// and forgets each one when its record arrives here
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TYPES } from '../records.mjs';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ahead.json');
export const checkouts = () => (process.env.SEO_FROM || '').split(',').filter(Boolean);
export function recordsAhead(have) {
  const known = new Set(have.map((r) => r.path)), out = [];
  for (const dir of checkouts()) {
    const pages = path.join(dir, 'apps', 'site', 'seo', 'pages');
    for (const type of fs.readdirSync(pages)) for (const f of fs.readdirSync(path.join(pages, type)).filter((x) => x.endsWith('.json')).sort()) {
      let r; try { r = JSON.parse(fs.readFileSync(path.join(pages, type, f), 'utf8')); } catch { console.warn(`half written, skipped: ${path.join(pages, type, f)}`); continue; }
      if (known.has(r.path) || !r.h1 || !TYPES[type]) continue;
      known.add(r.path); out.push({ ...r, type, kind: TYPES[type].kind });
    }
  }
  return out;
}
export function rememberAhead(have, ahead) {
  const here = new Set(have.map((r) => r.path)), old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
  fs.writeFileSync(FILE, `${JSON.stringify([...new Set([...old, ...ahead.map((r) => r.path)])].filter((p) => !here.has(p)).sort(), null, 1)}\n`);
}
