// the work folder's files, read the same way by every tool
import fs from 'node:fs';
import path from 'node:path';
export const json = (dir, f, or) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { if (or !== undefined) return or; throw e; } };
export const lines = (dir, f, key) => { const m = new Map(), file = path.join(dir, f); if (fs.existsSync(file)) for (const l of fs.readFileSync(file, 'utf8').split('\n')) if (l) try { const x = JSON.parse(l); m.set(x[key], x); } catch { /* a line cut off by a stop */ } return m; };
// how well known a domain is: the tranco list, one "rank,domain" a line (https://tranco-list.eu). only used to order pages
export const ranks = (dir) => { const m = new Map(), file = path.join(dir, 'top.csv'); if (fs.existsSync(file)) for (const l of fs.readFileSync(file, 'utf8').split('\n').slice(0, 300_000)) { const i = l.indexOf(','); if (i > 0) m.set(l.slice(i + 1).trim(), Number(l.slice(0, i))); } return m; };
