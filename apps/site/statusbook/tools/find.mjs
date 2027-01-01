// looks for status pages we do not read yet: status.<domain> for the popular domains, one small request to each that exists. on
// another machine than the production server, at low priority; it can be stopped and started again
//   node statusbook/tools/find.mjs <top.csv: rank,domain> <out.jsonl> [--from 0] [--to 100000] [--dns 1.1.1.1]
// what it finds is a list to judge, not a list to publish: whose page it is, whether customers read it, whether it is real
// (test pages and pages of strangers are common), what people call the product. what passes gets its two lines in services.json,
// then tools/build.mjs --only <ids>
import fs from 'node:fs';
import https from 'node:https';
import zlib from 'node:zlib';
import { Resolver } from 'node:dns/promises';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; }, [top, outFile] = args, UA = 'ai-status-reader/1.0';
const dns = new Resolver({ timeout: 3000, tries: 2 }); if (opt('dns')) dns.setServers([opt('dns')]);
const known = new Set(Object.values(JSON.parse(fs.readFileSync(new URL('../services.json', import.meta.url), 'utf8')).sources).map((s) => s.h)), doneFile = `${outFile}.done`, done = new Set(fs.existsSync(doneFile) ? fs.readFileSync(doneFile, 'utf8').split('\n') : []);
const list = fs.readFileSync(top, 'utf8').split('\n').slice(Number(opt('from', 0)), Number(opt('to', 100_000))).map((l) => l.trim().split(',')).filter(([, d]) => d && !done.has(d)), out = fs.createWriteStream(outFile, { flags: 'a' }), mark = fs.createWriteStream(doneFile, { flags: 'a' }), found = new Map();
const lookup = (host, o, cb) => { const have = found.get(host), give = (ip) => (o.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4)); if (have) return give(have); dns.resolve4(host).then(([ip]) => give(ip), cb); };
function get(url, hops = 4) {
  return new Promise((resolve) => {
    const late = setTimeout(() => { req.destroy(); resolve(null); }, 9000), end = (v) => { clearTimeout(late); resolve(v); };
    const req = https.get(url, { lookup, headers: { 'user-agent': UA, 'accept-encoding': 'gzip' } }, (r) => {
      const to = r.headers.location; if (r.statusCode >= 300 && r.statusCode < 400 && to && hops) { r.destroy(); try { const u = new URL(to, url); u.protocol = 'https:'; get(u.href, hops - 1).then(end); } catch { end(null); } return; }
      if (r.statusCode !== 200) { r.destroy(); return end(null); }
      const body = r.headers['content-encoding'] === 'gzip' ? r.pipe(zlib.createGunzip()) : r, c = []; let z = 0;
      body.on('data', (x) => { z += x.length; c.push(x); if (z > 2_000_000) r.destroy(); }); body.on('end', () => end({ url, text: Buffer.concat(c).toString('utf8') })); body.on('error', () => end(null));
    }); req.on('error', () => end(null));
  });
}
const json = (a) => { try { return JSON.parse(a?.text); } catch { return null; } }, hostOf = (a) => new URL(a.url).hostname;
async function kind(host) {
  const a = await get(`https://${host}/api/v2/summary.json`), j = json(a); if (j?.page && Array.isArray(j.components)) return { k: 'statuspage', h: hostOf(a), name: j.page.name, parts: j.components.length };
  const p = await get(`https://${host}/`); if (!p) return null; const h = hostOf(p);
  if (/instatus/i.test(p.text)) { const s = json(await get(`https://${h}/summary.json`)); if (s?.page?.name) return { k: 'instatus', h, name: s.page.name }; }
  if (/betterstack|betteruptime/i.test(p.text)) { const s = json(await get(`https://${h}/index.json`)); if (s?.data?.attributes?.company_name) return { k: 'betterstack', h, name: s.data.attributes.company_name }; }
  if (/status\.io|statusio/i.test(p.text)) { const x = /pages\/(?:\w+\/)?([0-9a-f]{24})/.exec(p.text)?.[1]; if (x) return { k: 'statusio', h, x }; }
  if (/sorryapp|sorry\.com/i.test(p.text)) return { k: 'sorry', h };
  return null;
}
let i = 0, n = 0; const t = Date.now();
await Promise.all(Array.from({ length: 60 }, async () => {
  while (i < list.length) {
    const [rank, d] = list[i++], host = `status.${d}`; let r = null;
    try { found.set(host, (await dns.resolve4(host))[0]); r = await kind(host); } catch { /* most domains have none */ }
    if (r && !known.has(r.h)) { out.write(`${JSON.stringify({ rank: Number(rank), d, ...r })}\n`); n++; } found.delete(host); mark.write(`${d}\n`);
    if (i % 5000 === 0) console.log(`${i} of ${list.length}, ${n} found, ${Math.round((Date.now() - t) / 1000)} s`);
  }
}));
out.end(); mark.end(); console.log(`done: ${n} new ones to judge`); process.exit(0);
