// which staging each composed page gets (compose.mjs), remembered in scene-picks.json. a new page takes the drawing, sky,
// frame and cast its neighbours on the hub do not have, and the least used of what is left; one that has a pick keeps it
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { COUNTS, variants } from './compose.mjs';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'scene-picks.json');
export const composed = (r) => ['guide', 'comparison', 'alternative', 'plan-price', 'plan-limits', 'plan-choice', 'plan-tools'].includes(r.type);
const spin = (seed, n) => createHash('sha256').update(seed).digest().readUInt32BE(0) % n;

// near: how many places either way on the hub count as next to each other (three cards a row, so a row and a bit)
export function assign(pages, kept = {}, near = 4) {
  const picks = {}, used = {};
  const count = (k, i, d = 1) => { used[k] ||= []; used[k][i] = (used[k][i] || 0) + d; };
  const take = (p) => { count(p.group, p.v); count('look', p.look, p.look > 11 ? 3 : 1); count('frame', p.frame); count('cast', p.cast); };
  for (const r of pages) { const p = kept[r.path], { group, n } = variants(r); if (p && p.group === group && p.v < n) { picks[r.path] = p; take(p); } }
  pages.forEach((r, i) => {
    if (picks[r.path]) return;
    const { group, n } = variants(r), hub = pages.slice(Math.max(0, i - near), i + near + 1).filter((o) => o !== r && o.type === r.type).map((o) => picks[o.path]).filter(Boolean);
    const least = (k, size, taken) => { const at = spin(r.path + k, size), order = Array.from({ length: size }, (_, j) => (at + j) % size); const free = order.filter((j) => !taken.includes(j)); return (free.length ? free : order).sort((a, b) => (used[k]?.[a] || 0) - (used[k]?.[b] || 0))[0]; };
    const p = { group, v: least(group, n, hub.filter((o) => o.group === group).map((o) => o.v)), look: least('look', COUNTS.looks, hub.map((o) => o.look)), frame: least('frame', COUNTS.frames, hub.slice(-2).map((o) => o.frame)), cast: least('cast', COUNTS.casts, hub.map((o) => o.cast)) };
    picks[r.path] = p; take(p);
  });
  return picks;
}
export function readPicks() { return fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}; }
// a page that is not in this checkout keeps its place in the file: its record may be on another branch
export function savePicks(picks) { const all = { ...readPicks(), ...picks }; fs.writeFileSync(FILE, `{\n${Object.keys(all).sort().map((k) => ` ${JSON.stringify(k)}: ${JSON.stringify(all[k])}`).join(',\n')}\n}\n`); }
