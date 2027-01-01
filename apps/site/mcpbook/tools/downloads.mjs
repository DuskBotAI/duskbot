// downloads in the last month of the npm packages that are there, from npm's own counter: node mcpbook/tools/downloads.mjs <work folder>
import fs from 'node:fs';
import path from 'node:path';
import { lines } from './files.mjs';
const dir = process.argv[2], file = path.join(dir, 'downloads.jsonl'), had = lines(dir, 'downloads.jsonl', 'id'), FRESH = 6 * 864e5, wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
// the counter lets one ask about scoped names only one at a time and slowly, so the ones with the most releases go first. stop it when you like
const ids = [...lines(dir, 'packages.jsonl', 'key').values()].filter((p) => p.key.startsWith('npm ') && !p.gone).sort((a, b) => (b.n || 0) - (a.n || 0)).map((p) => p.key.slice(4)).filter((id) => !had.has(id) || Date.now() - had.get(id).t > FRESH), plain = ids.filter((x) => !x.startsWith('@')), scoped = ids.filter((x) => x.startsWith('@')), out = fs.createWriteStream(file, { flags: 'a' }), say = (id, month) => out.write(`${JSON.stringify({ id, t: Date.now(), month })}\n`);
async function get(what) { for (let t = 0; t < 7; t++) { try { const r = await fetch(`https://api.npmjs.org/downloads/point/last-month/${what}`, { headers: { 'user-agent': 'dusk.bot mcp directory (+https://dusk.bot/mcp/servers)' }, signal: AbortSignal.timeout(30_000) }); if (r.status === 404) return { downloads: 0 }; if (r.ok) return await r.json(); } catch { /* again */ } await wait(8000 * (t + 1)); } return null; }
console.log(`${plain.length} plain, ${scoped.length} with a scope`);
for (let i = 0; i < plain.length; i += 120) { const part = plain.slice(i, i + 120), d = await get(part.join(',')); if (d) for (const id of part) { const n = part.length === 1 ? d.downloads : d[id]?.downloads; if (n !== undefined) say(id, n); } await wait(400); }
let n = 0; await Promise.all([1].map(async () => { for (let id; (id = scoped.shift());) { const d = await get(id); if (d) say(id, d.downloads); if (++n % 200 === 0) console.log(n); await wait(700); } }));
out.end(() => { console.log('done'); process.exit(0); });
