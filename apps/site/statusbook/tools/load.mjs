// what the polling really costs: runs the family on a copy of the data for some minutes and prints requests, bytes, errors,
// processor time and memory for each minute. not on the production server
//   node statusbook/tools/load.mjs <folder with the data> [minutes]
import path from 'node:path';
import { createFamily } from '../index.js';

const dir = path.resolve(process.argv[2]), minutes = Number(process.argv[3] || 16), f = createFamily({ dataDir: dir }), t0 = Date.now();
await f.start({ poll: false }); const loaded = Date.now() - t0; await f.stop();
const g = createFamily({ dataDir: dir }); await g.start({ poll: true });
console.log(`${g.health().note}; loaded in ${loaded} ms`);
let was = { asked: 0, bytes: 0, same: 0, failed: 0 }, cpu = process.cpuUsage(), late = 0, last = performance.now();
const lag = setInterval(() => { const n = performance.now(); late = Math.max(late, n - last - 50); last = n; }, 50);
for (let k = 1; k <= minutes; k++) {
  await new Promise((r) => { setTimeout(r, 60_000); });
  const now = g.book.load_(), used = process.cpuUsage(cpu); cpu = process.cpuUsage(); const d = (x) => now[x] - was[x];
  console.log(`minute ${k}: ${d('asked')} requests (${(d('asked') / 60).toFixed(1)} a second), ${d('same')} unchanged, ${d('failed')} failed, ${(d('bytes') / 1e6).toFixed(1)} mb, processor ${((used.user + used.system) / 6e5).toFixed(1)}%, longest pause ${Math.round(late)} ms, memory ${Math.round(process.memoryUsage().rss / 1e6)} mb, heap ${Math.round(process.memoryUsage().heapUsed / 1e6)} mb`);
  was = now; late = 0;
}
clearInterval(lag); console.log(g.health().note); await g.stop(); process.exit(0);
