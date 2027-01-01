// what github says about each repository, 50 at a time through the owner's gh sign-in, never past half of the hour's limit:
// node mcpbook/tools/github.mjs <work folder>
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { pick } from '../build.js';
import { json, lines, ranks } from './files.mjs';
const dir = process.argv[2], file = path.join(dir, 'github.jsonl'), FRESH = 6 * 864e5, had = lines(dir, 'github.jsonl', 'repo'), all = new Set();
for (const s of pick(json(dir, 'registry.json'), ranks(dir)).entries) if (s.r?.at) all.add(s.r.at);
const todo = [...all].filter((r) => !had.has(r) || Date.now() - had.get(r).t > FRESH), out = fs.createWriteStream(file, { flags: 'a' }); console.log(`${all.size} repositories, ${todo.length} to ask about`);
const FIELDS = 'nameWithOwner isArchived isDisabled isFork pushedAt createdAt stargazerCount licenseInfo{spdxId} latestRelease{tagName publishedAt} primaryLanguage{name} defaultBranchRef{target{... on Commit{committedDate}}} owner{__typename login ... on Organization{name}}';
const gh = (query) => new Promise((resolve) => { execFile('gh', ['api', 'graphql', '-f', `query=${query}`], { maxBuffer: 5e7, timeout: 90_000 }, (err, stdout) => { try { resolve(JSON.parse(stdout)); } catch { resolve(null); } }); });
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }); let done = 0;
async function batch(repos, tries = 0) {
  const q = `query{rateLimit{remaining limit resetAt} ${repos.map((r, i) => { const [o, n] = r.split('/'); return `r${i}:repository(owner:${JSON.stringify(o)},name:${JSON.stringify(n)}){${FIELDS}}`; }).join(' ')}}`, d = await gh(q);
  if (!d?.data) { if (tries > 3) { console.log('gave up on', repos.length, repos[0]); return; } await wait(5000 * (tries + 1)); if (repos.length > 10) { const m = repos.length >> 1; await batch(repos.slice(0, m), tries + 1); await batch(repos.slice(m), tries + 1); } else await batch(repos, tries + 1); return; }
  // no answer for one of them is only "not there" when github says so
  const gone = new Set((d.errors || []).filter((e) => e.type === 'NOT_FOUND' || e.type === 'FORBIDDEN').map((e) => e.path?.[0]));
  repos.forEach((r, i) => { const x = d.data[`r${i}`]; if (!x && !gone.has(`r${i}`)) return; out.write(`${JSON.stringify(x ? { repo: r, t: Date.now(), at: x.nameWithOwner, stars: x.stargazerCount, archived: x.isArchived || x.isDisabled || undefined, fork: x.isFork || undefined, licence: x.licenseInfo?.spdxId || null, commit: x.defaultBranchRef?.target?.committedDate?.slice(0, 10) || null, made: x.createdAt.slice(0, 10), release: x.latestRelease ? [x.latestRelease.tagName, x.latestRelease.publishedAt?.slice(0, 10)] : undefined, lang: x.primaryLanguage?.name, org: x.owner.__typename === 'Organization' ? x.owner.name || x.owner.login : undefined } : { repo: r, t: Date.now(), gone: true })}\n`); });
  const l = d.data.rateLimit; done += repos.length; if (done % 1000 < 50) console.log(done, todo.length, `${l.remaining} of ${l.limit} left`);
  if (l.remaining < l.limit / 2) { const ms = Date.parse(l.resetAt) - Date.now() + 5000; console.log(`half of the hour's limit is used, waiting ${Math.round(ms / 60000)} minutes`); await wait(Math.max(5000, ms)); }
}
const groups = []; for (let i = 0; i < todo.length; i += 50) groups.push(todo.slice(i, i + 50));
await Promise.all(Array.from({ length: 3 }, async () => { for (let g; (g = groups.shift());) await batch(g); })); out.end(() => { console.log('done', done); process.exit(0); });
