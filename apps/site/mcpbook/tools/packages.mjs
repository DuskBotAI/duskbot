// is the package there, and what does its public registry say: npm, pypi, nuget, crates.io, container registries and .mcpb files.
// node mcpbook/tools/packages.mjs <work folder>
import fs from 'node:fs';
import path from 'node:path';
import { refuse } from '../probe.js';
import { pick } from '../build.js';
import { json, lines as readLines, ranks } from './files.mjs';
const dir = process.argv[2], file = path.join(dir, 'packages.jsonl'), FRESH = 6 * 864e5, had = readLines(dir, 'packages.jsonl', 'key'), UA = { 'user-agent': 'dusk.bot mcp directory (+https://dusk.bot/mcp/servers)' };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
async function get(url, o = {}) { for (let t = 0; t < 4; t++) { try { const r = await fetch(url, { ...o, headers: { ...UA, ...o.headers }, signal: AbortSignal.timeout(40_000) }); if (r.status === 429 || r.status >= 500) { await wait((Number(r.headers.get('retry-after')) || 4 * (t + 1)) * 1000); continue; } return r; } catch { await wait(1500 * (t + 1)); } } return null; }
// npx starts a package's only command, or the one named like the package. one with others needs its command said, one with none cannot start
const startOf = (id, x) => { const b = typeof x.bin === 'string' ? [id.split('/').pop()] : Object.keys(x.bin || {}); return b.length === 0 ? { nobin: true } : b.length === 1 || b.includes(id.split('/').pop()) ? {} : { bin: b.find((n) => /mcp/i.test(n)) || b[0] }; };
const ASK = {
  async npm(id, v) {
    const r = await get(`https://registry.npmjs.org/${id.replace('/', '%2F')}`); if (!r) return null; if (r.status !== 200) return r.status === 404 ? { gone: true } : null;
    const d = await r.json(), latest = d['dist-tags']?.latest, x = d.versions?.[latest]; if (!x) return { gone: true };
    const s = x.scripts || {}, lic = x.license?.type || x.license || d.license?.type || d.license;
    return { latest, has: v ? Boolean(d.versions[v]) : true, day: day(d.time?.[latest]), first: day(d.time?.created), n: Object.keys(d.versions).length, licence: typeof lic === 'string' ? lic.slice(0, 40) : null, node: typeof x.engines?.node === 'string' ? x.engines.node.slice(0, 40) : undefined, dead: x.deprecated ? String(x.deprecated).slice(0, 200) : undefined, script: Boolean(s.preinstall || s.install || s.postinstall) || undefined, proof: Boolean(x.dist?.attestations) || undefined, size: x.dist?.unpackedSize, deps: Object.keys(x.dependencies || {}).length, ...startOf(id, x) };
  },
  async pypi(id, v) {
    const r = await get(`https://pypi.org/pypi/${encodeURIComponent(id)}/json`); if (!r) return null; if (r.status !== 200) return r.status === 404 ? { gone: true } : null;
    const d = await r.json(), files = d.urls || [], days = Object.values(d.releases || {}).flat().map((f) => f.upload_time).sort(), lic = d.info.license_expression || (d.info.classifiers || []).filter((c) => c.startsWith('License ::')).map((c) => c.split(' :: ').at(-1)).filter((c) => c !== 'OSI Approved')[0] || (d.info.license && d.info.license.length < 40 ? d.info.license : null);
    return { latest: d.info.version, has: v ? v in (d.releases || {}) : true, day: day(files[0]?.upload_time), first: day(days[0]), n: Object.keys(d.releases || {}).length, licence: lic, python: d.info.requires_python?.slice(0, 40) || undefined, dead: d.info.yanked ? d.info.yanked_reason || 'withdrawn by its maker' : undefined };
  },
  async nuget(id, v) {
    const r = await get(`https://api.nuget.org/v3/registration5-gz-semver2/${id.toLowerCase()}/index.json`); if (!r) return null; if (r.status !== 200) return r.status === 404 ? { gone: true } : null;
    const d = await r.json(), last = d.items.at(-1), page = last.items ? last : await (await get(last['@id']))?.json(), e = page?.items?.at(-1)?.catalogEntry; if (!e) return { gone: true };
    return { latest: e.version, has: true, day: day(e.published), n: d.items.reduce((n, x) => n + x.count, 0), licence: e.licenseExpression || null };
  },
  async cargo(id) {
    await wait(1100); const r = await get(`https://crates.io/api/v1/crates/${id}`); if (!r) return null; if (r.status !== 200) return r.status === 404 ? { gone: true } : null;
    const d = await r.json(), v = d.versions[0]; return { latest: d.crate.max_stable_version || d.crate.max_version, has: true, day: day(v.created_at), first: day(d.crate.created_at), n: d.versions.length, licence: v.license, month: Math.round((d.crate.recent_downloads || 0) / 3) };
  },
  async oci(id, v) {
    let [, host, name, tag] = /^(?:([\w.-]+\.[\w.-]+(?::\d+)?)\/)?([^:@]+)(?:[:@](.+))?$/.exec(id) || []; if (!name) return { gone: true };
    if (!host || host === 'docker.io') { host = 'registry-1.docker.io'; if (!name.includes('/')) name = `library/${name}`; } if (refuse(`https://${host}/`)) return { gone: true };
    const at = `https://${host}/v2/${name}/manifests/${tag || v || 'latest'}`, headers = { accept: 'application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json' };
    let r = await get(at, { method: 'HEAD', headers }); if (!r) return null;
    // a public image is read with a pass anyone gets without signing in
    if (r.status === 401) { const w = r.headers.get('www-authenticate') || '', p = (k) => new RegExp(`${k}="([^"]*)"`).exec(w)?.[1], realm = p('realm'); if (!realm || refuse(realm)) return { gone: true }; const t = await get(`${realm}?service=${encodeURIComponent(p('service') || '')}&scope=${encodeURIComponent(`repository:${name}:pull`)}`), j = t?.ok ? await t.json().catch(() => null) : null, pass = j?.token || j?.access_token; if (!pass) return { gone: true, shut: true }; r = await get(at, { method: 'HEAD', headers: { ...headers, authorization: `Bearer ${pass}` } }); if (!r) return null; }
    return r.ok ? { has: true, latest: tag || v || 'latest' } : [401, 403, 404].includes(r.status) ? { gone: true } : null;
  },
  async mcpb(id) { if (refuse(id)) return { gone: true }; const r = await get(id, { method: 'HEAD' }); return r ? (r.ok ? { has: true, size: Number(r.headers.get('content-length')) || undefined } : { gone: true }) : null; },
};
const lines = {};
for (const s of pick(json(dir, 'registry.json'), ranks(dir)).entries) for (const p of s.pkg || []) { const key = `${p.type} ${p.id}`; if (!ASK[p.type] || (had.has(key) && Date.now() - had.get(key).t < FRESH)) continue; had.set(key, { t: Date.now() }); (lines[p.type] ??= []).push([key, p.id, p.v]); }
const out = fs.createWriteStream(file, { flags: 'a' }), many = { npm: 10, pypi: 8, nuget: 3, cargo: 1, oci: 4, mcpb: 6 }; console.log(Object.entries(lines).map(([k, l]) => `${l.length} ${k}`).join(', ') || 'nothing to ask'); let done = 0;
await Promise.all(Object.entries(lines).flatMap(([k, l]) => Array.from({ length: many[k] }, async () => { for (let x; (x = l.shift());) { let r = null; try { r = await ASK[k](x[1], x[2]); } catch { r = null; } if (r) out.write(`${JSON.stringify({ key: x[0], t: Date.now(), ...r })}\n`); if (++done % 1000 === 0) console.log(done); } })));
out.end(() => { console.log('done', done); process.exit(0); });
