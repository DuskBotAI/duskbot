// makes or refreshes the store by hand: node models/refresh.mjs <data folder> [--from api.json]. the server does the same
// by itself every six hours; this is for the first data and for looking at what a new list would change
import fs from 'node:fs';
import path from 'node:path';
import { take, writeJson } from './index.js';

const [dir] = process.argv.slice(2).filter((a) => !a.startsWith('--')), i = process.argv.indexOf('--from');
if (!dir) { console.error('usage: node models/refresh.mjs <data folder> [--from api.json]'); process.exit(1); }
const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
const api = i > 0 ? JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8')) : await (await fetch('https://models.dev/api.json')).json();
const retired = JSON.parse(fs.readFileSync(new URL('./data/retired.json', import.meta.url), 'utf8')).models;
const out = take(api, { was: read('models.json'), log: read('changes.json') || [], retired, today: new Date().toISOString().slice(0, 10) });
if (out.refused) { console.error(`not taken: ${out.refused}`); process.exit(1); }
out.store.readAt = Date.now();
writeJson(path.join(dir, 'models.json'), out.store);
writeJson(path.join(dir, 'changes.json'), out.changes);
console.log(JSON.stringify(out.store.counts));
console.log(`${out.fresh} changes since the last time`);
