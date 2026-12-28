// asks every remote address once and writes what it heard: node mcpbook/tools/probe.mjs <work folder>. one request at a time for
// each host, half a second apart; what went wrong is asked again at the end. stop and start it as you like
import fs from 'node:fs';
import path from 'node:path';
import { probe, refuse } from '../probe.js';
import { pick } from '../build.js';
import { rootOf } from '../rules.js';
import { json, lines, ranks } from './files.mjs';
const dir = process.argv[2], file = path.join(dir, 'probes.jsonl'), AT_ONCE = Number(process.env.AT_ONCE || 40), FRESH = 20 * 3600e3;
const had = lines(dir, 'probes.jsonl', 'url'), todo = new Map(); for (const s of pick(json(dir, 'registry.json'), ranks(dir)).entries) for (const r of s.net || []) if (!todo.has(r.url)) todo.set(r.url, r.type);
const again = process.argv.includes('--again'), hosts = new Map();
for (const [url, type] of todo) { const h = had.get(url); if (h && Date.now() - h.t < FRESH && !(again && h.is !== 'up' && h.is !== 'skip' && (h.n || 1) < 3)) continue; let host = '?'; try { host = rootOf(new URL(url).host); } catch { /* refused below */ } (hosts.get(host) || hosts.set(host, []).get(host)).push([url, type]); }
// a host with hundreds is asked by three at once, or it would keep us all night
const queues = [...hosts.values()].flatMap((q) => (q.length > 150 ? [0, 1, 2].map((k) => q.filter((_, i) => i % 3 === k)) : [q])).sort((a, b) => b.length - a.length), total = queues.reduce((n, q) => n + q.length, 0); let done = 0; console.log(`${total} addresses on ${queues.length} hosts`);
const out = fs.createWriteStream(file, { flags: 'a' });
async function work() { for (let q; (q = queues.shift());) for (const [url, type] of q) { const r = await probe(url, type), n = had.get(url)?.n || 0; out.write(`${JSON.stringify({ url, t: Date.now(), n: n + 1, ...r })}\n`); if (++done % 500 === 0) console.log(done, total); if (!refuse(url) && q.length > 1) await new Promise((s) => setTimeout(s, q.length > 300 ? 200 : 500)); } }
await Promise.all(Array.from({ length: AT_ONCE }, work)); out.end(() => { console.log('done', done); process.exit(0); });
