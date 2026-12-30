// reads the whole official mcp registry once, politely: node mcpbook/tools/registry.mjs <work folder>
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2], API = 'https://registry.modelcontextprotocol.io/v0.1/servers?limit=100&version=latest', all = []; let cursor = '';
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
fs.mkdirSync(dir, { recursive: true });
for (;;) {
  let d = null;
  for (let t = 1; t <= 8 && !d; t++) { try { const r = await fetch(API + (cursor && `&cursor=${encodeURIComponent(cursor)}`), { headers: { 'user-agent': 'dusk.bot mcp directory (+https://dusk.bot/mcp/servers)' }, signal: AbortSignal.timeout(30_000) }); if (r.ok) d = await r.json(); else await wait(3000 * t); } catch { await wait(3000 * t); } }
  if (!d) { console.error(`the registry stopped answering at ${cursor}`); process.exit(1); }
  all.push(...d.servers); cursor = d.metadata.nextCursor || ''; if (all.length % 5000 < 100) console.log(all.length, cursor);
  if (!cursor || !d.servers.length) break; await wait(250);
}
const file = path.join(dir, 'registry.json'); fs.writeFileSync(`${file}.new`, JSON.stringify(all)); fs.renameSync(`${file}.new`, file); console.log(`${all.length} servers`);
