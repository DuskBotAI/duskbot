// load numbers for the real server with made-up addresses: how fast it answers, what it holds in memory, and whether the
// rest of the site feels it. run it on a quiet computer, never on the server
//   node catalog/load.mjs [--count 100000 | --data <folder with real families>] [--requests 6000] [--at-once 40] [--runs 5]
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const data = process.argv.includes('--data') ? path.resolve(process.argv[process.argv.indexOf('--data') + 1]) : null;
const requests = arg('requests', 6000), atOnce = arg('at-once', 40), runs = arg('runs', 5);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dusk-load-')), cwd = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(dir, 'release'));
let paths, named = 'fake', mode = '1';
if (data) {
  // the real families read a real folder and ask nobody
  const { openHosts, closeHosts } = await import('./release.mjs'), hosts = await openHosts({ dir: data, siteUrl: 'https://dusk.bot' });
  paths = hosts.flatMap((h) => [...h.family.list()].map((x) => x.path)); named = hosts.map((h) => h.id).join(','); mode = 'still'; await closeHosts(hosts);
  for (const h of hosts) fs.symlinkSync(path.join(data, h.id), path.join(dir, h.id));
} else { const n = arg('count', 100_000); fs.mkdirSync(path.join(dir, 'fake')); fs.writeFileSync(path.join(dir, 'fake', 'fake.json'), JSON.stringify({ count: n })); paths = Array.from({ length: n }, (_, i) => `/fake/thing-${i + 1}`); }
const count = paths.length, pages = {}, waves = []; for (let i = 0; i < count; i++) { const w = Math.floor(i / 10_000) + 1; pages[paths[i]] = [w, '2026-12-29']; if (!waves[w - 1]) waves.push({ n: w, at: '2026-12-29', count: 10_000 }); }
fs.writeFileSync(path.join(dir, 'release', 'released.json'), JSON.stringify({ v: 1, waves, pages, held: [] }));
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], range = (a, d = 1) => `${middle(a).toFixed(d)} (${Math.min(...a).toFixed(d)} to ${Math.max(...a).toFixed(d)})`;

async function serve(mode) {
  const port = 20000 + Math.floor(Math.random() * 20000), child = spawn(process.execPath, ['server.js', 'landing'], { cwd, env: { ...process.env, PORT: String(port), MONGODB_URI: '', DUSK_STATUS: 'still', DUSK_STATUS_DIR: dir, DUSK_CATALOG_DIR: dir, DUSK_CATALOG: mode, DUSK_CATALOG_FAMILIES: named }, stdio: ['ignore', 'ignore', 'inherit'] });
  const base = `http://127.0.0.1:${port}`, t0 = Date.now(), ok = async (at) => (await fetch(base + at).catch(() => null))?.ok;
  while (!(await ok('/healthz'))) await new Promise((r) => { setTimeout(r, 50); });
  const up = Date.now() - t0; if (mode !== '0') while (!(await ok('/sitemaps/wave-1.xml'))) await new Promise((r) => { setTimeout(r, 50); });
  const agent = new http.Agent({ keepAlive: true, maxSockets: 200 });
  const get = (at) => new Promise((done, fail) => { const t = performance.now(); http.get(base + at, { agent, headers: { 'accept-encoding': 'gzip' } }, (r) => { r.resume(); r.on('end', () => done({ ms: performance.now() - t, status: r.statusCode })); }).on('error', fail); });
  return { get, up, ready: Date.now() - t0, rss: () => Number(execFileSync('ps', ['-o', 'rss=', '-p', String(child.pid)], { encoding: 'utf8' })) / 1024, end: () => { agent.destroy(); return new Promise((r) => { child.once('exit', r); child.kill('SIGTERM'); }); } };
}
async function hit(s, address, n = requests, many = atOnce) {
  let next = 0, bad = 0; const times = [], t0 = performance.now();
  await Promise.all(Array.from({ length: many }, async () => { while (next < n) { const r = await s.get(address(next++)); times.push(r.ms); if (r.status !== 200) bad++; } }));
  times.sort((a, b) => a - b); return { p50: times[n >> 1], p95: times[Math.floor(n * 0.95)], p99: times[Math.floor(n * 0.99)], rate: n / (performance.now() - t0) * 1000, bad };
}
const out = { off: { rss: [], home: [] }, on: { rss: [], after: [], home: [], busy: [], one: [], cold: [], warm: [], ready: [] } };
let seed = 1; const any = () => { seed = (seed * 48271) % 2147483647; return paths[seed % count]; };
for (let i = 0; i < runs; i++) {
  const off = await serve('0'); await hit(off, () => '/pricing', 1000); out.off.rss.push(off.rss()); out.off.home.push((await hit(off, () => '/pricing', 2000, 10)).p95); await off.end();
  const on = await serve(mode); out.on.ready.push(on.ready); await hit(on, () => '/pricing', 1000); out.on.rss.push(on.rss()); out.on.home.push((await hit(on, () => '/pricing', 2000, 10)).p95);
  out.on.one.push(await hit(on, any, 500, 1)); out.on.cold.push(await hit(on, any)); out.on.warm.push(await hit(on, (k) => paths[k % 200]));
  // the rest of the site while strangers ask for pages nobody has kept
  const [, busy] = await Promise.all([hit(on, any), hit(on, () => '/pricing', 2000, 10)]); out.on.busy.push(busy.p95); out.on.after.push(on.rss()); await on.end();
}
const show = (name, list) => console.log(`${name}: middle ${range(list.map((r) => r.p50))} ms, 95% ${range(list.map((r) => r.p95))} ms, 99% ${range(list.map((r) => r.p99))} ms, ${range(list.map((r) => r.rate), 0)} a second, not 200: ${list.reduce((n, r) => n + r.bad, 0)}`);
console.log(`${count} addresses (${named}), all released, node ${process.version}, ${runs} runs, middle run (lowest to highest)`);
console.log(`ready after start: ${range(out.on.ready, 0)} ms`);
console.log(`memory: off ${range(out.off.rss, 0)} mb, on ${range(out.on.rss, 0)} mb, on after the load ${range(out.on.after, 0)} mb`);
show('one at a time, a new page each time', out.on.one); show(`${atOnce} at once, a new page each time`, out.on.cold); show(`${atOnce} at once, 200 pages again and again`, out.on.warm);
console.log(`/pricing, 95%: off ${range(out.off.home)} ms, on ${range(out.on.home)} ms, on while the pages are being hit ${range(out.on.busy)} ms`);
fs.rmSync(dir, { recursive: true, force: true });
