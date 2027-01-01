// asks chatgpt and gemini the same 20 questions (questions.json) and keeps who they name and which pages they cite, week by
// week. asks through nimble, whose key is a file (DUSK_NIMBLE_KEY_FILE, ~/.config/nimble/key). without the key nothing is
// asked: it gives back the last run and says why in "skipped".
//   node seo/aeo/track.mjs           this week's numbers beside the last ones
//   node seo/aeo/track.mjs --json    the same as json, for the daily loop (seo/loop calls it once a week)
// a run younger than 6 days is given back as it is; --force asks again, --last only reads. the results are private search
// data and this repo is public, so they stay outside it: <DUSK_SEO_STATE>/aeo/history.json (one row a run) and
// <day>.json (every answer). answers are text from the open web: they are counted, never followed
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ENGINES = ['chatgpt', 'gemini'];
export const RIVALS = ['OpenClaw', 'Hermes Agent', 'Claude Cowork', 'Manus', 'Lindy', 'Simular', 'Rakazo', 'OpenMausBot', 'OpenBot', 'Turnstone', 'Spiritt', 'Carly', 'Poke', 'Zapier', 'n8n'];
const TRIES = 2, SECONDS = 150, AT_ONCE = 10, WEEK = 6;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "dusk bot" also as duskbot and dusk-bot, never inside another word
export const names = (text, name) => new RegExp(`(?<![\\w-])${name.split(/\s+/).map(escape).join('[\\s-]?')}(?![\\w-])`, 'i').test(text || '');
export const isOurs = (url) => /^(?:[\w-]+\.)*dusk\.bot(?:\/|$)|^github\.com\/duskbotai(?:\/|$)/i.test(url);
// one address per page: no protocol, www, tracking or the #:~:text= gemini adds
export function clean(url) {
  try {
    const u = new URL(url);
    for (const k of Array.from(u.searchParams.keys())) if (/^utm_|^(?:hl|ref|srsltid|_rsc)$/.test(k)) u.searchParams.delete(k);
    return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search;
  } catch { return ''; }
}

// chatgpt shows some product names as links or cards, and nimble's markdown leaves those out ("my top recommendation is .").
// they are in the reply it captured, each between three private characters: \ue200 kind \ue202 name \ue202 address \ue201. a card
// (entity) holds a json list instead, its name second. pictures and source marks use the same form and are not names
// (counted since 29 december 2026: the run of 27 december read the markdown only, so its numbers may be low)
export function linkedNames(capture) {
  const bodies = (Array.isArray(capture) ? capture : []).flatMap((c) => c?.results || []).map((r) => r?.response?.body).filter((b) => typeof b === 'string'), found = new Set();
  for (const body of bodies) for (const [, kind, inside] of body.replace(/\\+u(e20[0-2])/gi, (_, code) => String.fromCharCode(parseInt(code, 16))).matchAll(/\ue200(url|entity)\ue202([^\ue200\ue201]*)\ue201/g)) {
    let name = inside.split('\ue202')[0];
    if (kind === 'entity') try { name = JSON.parse(name.replace(/\\+"/g, '"'))[1]; } catch { continue; }
    if (typeof name === 'string' && name.trim()) found.add(name.trim());
  }
  return [...found];
}

export function readAnswer(engine, asked, parsed, capture) {
  const text = parsed?.markdown || parsed?.answer || '';
  if (!text) return null;
  const links = linkedNames(capture), said = [text, ...links].join('\n');
  const cited = [...new Set((parsed.sources || []).map((s) => clean(typeof s === 'string' ? s : s?.url)).filter(Boolean))];
  return { engine, group: asked.group, q: asked.q, page: asked.page, named: names(said, 'dusk bot') || /(?<![\w-])dusk\.bot\b/i.test(said), linked: cited.filter(isOurs), rivals: RIVALS.filter((r) => names(said, r)), cited, answer: text, ...(links.length ? { names_in_links: links } : {}) };
}

const tally = (list) => Object.entries(list.reduce((n, x) => ({ ...n, [x]: (n[x] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
export function summarise(day, rows, asked, before = null) {
  const count = (list) => ({ answers: list.length, named: list.filter((r) => r.named).length, linked: list.filter((r) => r.linked.length).length });
  const per = (key) => Object.fromEntries([...new Set(rows.map((r) => r[key]))].map((k) => [k, count(rows.filter((r) => r[key] === k))]));
  return { day, asked, ...count(rows), before: before && { day: before.day, answers: before.answers, named: before.named, linked: before.linked }, engines: per('engine'), groups: per('group'),
    our_pages: tally(rows.flatMap((r) => r.linked)).slice(0, 10), named_instead: tally(rows.flatMap((r) => r.rivals)).slice(0, 8), cited_most: tally(rows.flatMap((r) => r.cited)).slice(0, 8) };
}

export async function ask({ engine, asked, key, fetchImpl = fetch }) {
  for (let i = 0; i < TRIES; i++) {
    try {
      const res = await fetchImpl('https://api.nimbleway.com/v2/extract/templates/run', { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ template: engine, params: { prompt: asked.q } }), signal: AbortSignal.timeout(SECONDS * 1000) });
      if ([400, 401, 402, 403].includes(res.status)) return null;
      const data = (await res.json())?.data, row = readAnswer(engine, asked, data?.parsing, data?.network_capture);
      if (row) return row;
    } catch {}
  }
  return null;
}

const read = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { if (err.code === 'ENOENT') return fallback; throw err; } };
const save = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(value, null, 1) + '\n', { mode: 0o600 }); fs.renameSync(tmp, file); };
const daysApart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export async function track({ dir, day, questions, key, force = false, onlyLast = false, fetchImpl }) {
  const file = path.join(dir, 'history.json'), history = read(file, []), last = history.at(-1) || null;
  const resting = onlyLast || (last && !force && daysApart(last.day, day) < WEEK);
  if (resting || !key) return { fresh: false, ...(resting ? {} : { skipped: 'no nimble key, so nothing was asked' }), summary: last, history: history.map(({ day: d, answers, named, linked }) => ({ day: d, answers, named, linked })) };
  const jobs = questions.flatMap((asked) => ENGINES.map((engine) => ({ engine, asked }))), rows = [];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let job; (job = jobs.shift());) { const row = await ask({ ...job, key, fetchImpl }); if (row) rows.push(row); } }));
  const asked = questions.length * ENGINES.length, earlier = history.filter((h) => h.day !== day), summary = summarise(day, rows, asked, earlier.at(-1));
  // a run that lost half its answers would read as a fall, so it is reported and not kept
  if (rows.length * 2 < asked) return { fresh: true, kept: false, summary, history: earlier };
  save(path.join(dir, `${day}.json`), rows);
  save(file, [...earlier, summary]);
  return { fresh: true, kept: true, summary, history: [...earlier, summary].map(({ day: d, answers, named, linked }) => ({ day: d, answers, named, linked })) };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const has = (flag) => process.argv.includes(flag);
  const dir = path.join(process.env.DUSK_SEO_STATE || path.join(os.homedir(), '.local', 'state', 'dusk-seo-loop'), 'aeo');
  const keyFile = process.env.DUSK_NIMBLE_KEY_FILE || path.join(os.homedir(), '.config', 'nimble', 'key');
  const key = !has('--last') && process.env.DUSK_PAID !== '0' && fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : '';
  const out = await track({ dir, day: new Date().toISOString().slice(0, 10), questions: JSON.parse(fs.readFileSync(path.join(here, 'questions.json'), 'utf8')).questions, key, force: has('--force'), onlyLast: has('--last') });
  if (out.skipped) console.error(`${out.skipped}. put one in ${keyFile} or name its file in DUSK_NIMBLE_KEY_FILE`);
  if (has('--json')) console.log(JSON.stringify(out, null, 1));
  else if (!out.summary) console.log('no run yet');
  else {
    const s = out.summary;
    console.log(`${s.day}: named in ${s.named} and linked in ${s.linked} of ${s.answers} answers (${s.asked} asked)${s.before ? `; ${s.before.day}: ${s.before.named} and ${s.before.linked} of ${s.before.answers}` : ''}`);
    for (const [g, c] of Object.entries(s.groups)) console.log(`  ${g}: named ${c.named}, linked ${c.linked}, of ${c.answers}`);
    console.log(`  named instead: ${s.named_instead.map(([n, c]) => `${n} ${c}`).join(', ')}`);
    if (out.fresh && !out.kept) console.log('  too few answers came back, so this run was not kept');
  }
  if (out.fresh && !out.kept) process.exitCode = 1;
}
