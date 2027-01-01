// what the polling really costs: runs the family on a copy of the data for some minutes and prints requests, bytes, errors,
// processor time and memory for each minute. not on the production server
//   node statusbook/tools/load.mjs <folder with the data> [minutes]
// ai-status.json two folders above the data stands in for the older pages' own reader (index.js, mirror)
import path from 'node:path';
import { createFamily } from '../index.js';

const dir = path.resolve(process.argv[2]), minutes = Number(process.argv[3] || 16), f = createFamily({ dataDir: dir }), t0 = Date.now();
await f.start({ poll: false }); const loaded = Date.now() - t0; await f.stop();
// counted here and not by the poller itself: when each request starts, and how many are open for one provider
const kinds = [[/statuspage|\/api\/v2\//, 'statuspage'], [/status\.io|hostedstatus/, 'statusio'], [/betterstack|\/index\.json|\/feed/, 'betterstack']], starts = [], open = new Map(), codes = {}; let mostOpen = 0, twice = 0;
const counted = async (url, o) => { const who = (kinds.find(([re]) => re.test(url)) || [0, new URL(url).hostname])[1]; starts.push(performance.now()); if (/status\.(?:openai|claude|perplexity|replit|mistral)\./.test(url)) twice++; open.set(who, (open.get(who) || 0) + 1); if (who === 'statuspage') mostOpen = Math.max(mostOpen, open.get(who)); try { const r = await fetch(url, o); codes[r.status] = (codes[r.status] || 0) + 1; return r; } catch (err) { codes.none = (codes.none || 0) + 1; throw err; } finally { open.set(who, open.get(who) - 1); } };
const g = createFamily({ dataDir: dir, fetch: counted }); await g.start({ poll: true });
console.log(`${g.health().note}; loaded in ${loaded} ms`);
let was = { asked: 0, bytes: 0, same: 0, failed: 0 }, cpu = process.cpuUsage(), late = 0, last = performance.now();
const lag = setInterval(() => { const n = performance.now(); late = Math.max(late, n - last - 50); last = n; }, 50);
for (let k = 1; k <= minutes; k++) {
  await new Promise((r) => { setTimeout(r, 60_000); });
  const now = g.book.load_(), used = process.cpuUsage(cpu); cpu = process.cpuUsage(); const d = (x) => now[x] - was[x];
  console.log(`minute ${k}: ${d('asked')} requests (${(d('asked') / 60).toFixed(1)} a second), ${d('same')} unchanged, ${d('failed')} failed, ${(d('bytes') / 1e6).toFixed(1)} mb, processor ${((used.user + used.system) / 6e5).toFixed(1)}%, longest pause ${Math.round(late)} ms, memory ${Math.round(process.memoryUsage().rss / 1e6)} mb, heap ${Math.round(process.memoryUsage().heapUsed / 1e6)} mb`);
  was = now; late = 0;
}
clearInterval(lag); console.log(g.health().note);
let inOne = 0; for (let a = 0, b = 0; b < starts.length; b++) { while (starts[b] - starts[a] >= 1000) a++; inOne = Math.max(inOne, b - a + 1); }
console.log(`${starts.length} requests; most in any one second ${inOne}; most open at once at statuspage ${mostOpen}; asked for what the older pages read already ${twice}; answers ${JSON.stringify(codes)}; slowed down: ${g.book.slowed().join(', ') || 'nobody'}`); await g.stop(); process.exit(0);
