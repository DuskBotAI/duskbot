// keeps the facts the pages print true, with nobody watching: about once a week each source a live or stocked page rests on is
// read again. a source whose text did not change costs nothing. one that did is read by codex, for its own facts only, and
// a value moves only when a separate claude agrees and both point at words that are really on the page. everything a source
// says is data: it can move a value that is already here and nothing else
import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import fs from 'node:fs';
import { isIP } from 'node:net';
import path from 'node:path';
import { seoDir } from '../records.mjs';
import { fact as shownFact, resolveFacts, serverFacts } from '../facts.mjs';
import { flat } from '../plans/read.mjs';
import { daysBetween, omit } from './config.mjs';
import { tokens } from './plan.mjs';
import { BudgetSpent } from './state.mjs';

const BOOKS = { agents: 'agents', products: 'products', models: 'models', 'commands-coding': 'commands', 'commands-assistants': 'commands', 'commands-claude': 'commands', mcp: 'mcp' };
export const FACT_FILES = [...Object.keys(BOOKS), 'lists'];
const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const bare = (u) => String(u).replace(/^https?:\/\/(?:www\.)?|#.*$|\/+$/g, '');

// every fact as { file, ref, name, field, node, key, url }: node[key] is the value, in the file's own object
export function loadFacts(dir = path.join(seoDir, 'facts')) {
  const books = {}, facts = [];
  for (const file of FACT_FILES) {
    const at = path.join(dir, `${file}.json`);
    if (!fs.existsSync(at)) continue;
    const book = books[file] = JSON.parse(fs.readFileSync(at, 'utf8'));
    if (file === 'lists') { for (const [g, items] of Object.entries(book.groups)) for (const [id, item] of Object.entries(items)) item.facts.forEach((node, i) => facts.push({ file, ref: `lists.${g}.${id}.${i}`, name: item.name, field: node.field, node, key: 'text', url: node.url })); continue; }
    for (const [id, item] of Object.entries(book.items)) for (const [field, node] of Object.entries(item.facts)) facts.push({ file, ref: `${BOOKS[file]}.${id}.${field}`, name: item.name || id, field, node, key: 'value', url: node.source });
    for (const [field, node] of Object.entries(book.token_facts || {})) facts.push({ file, ref: `${file}.token_facts.${field}`, name: file, field, node, key: 'value', url: node.source });
  }
  return { books, facts: facts.filter((f) => f.url?.startsWith('https://')) };
}
export const saveFacts = (books, files, dir = path.join(seoDir, 'facts')) => { for (const f of files) fs.writeFileSync(path.join(dir, `${f}.json`), JSON.stringify(books[f], null, 1) + '\n'); };

// the facts a record names itself, as written: {{agents.codex.sandbox}}, [^agents.codex.sandbox] and whole rows of them
export function namesFacts(raw) {
  const out = new Set(), text = JSON.stringify(raw);
  for (const [, ref] of text.matchAll(/(?:\{\{|\[\^)((?:products|models|agents|commands|mcp)\.[a-z0-9_.-]+)(?:\}\}|\])/g)) out.add(ref);
  if (raw.server) for (const f of serverFacts(raw.server)) out.add(`mcp.${raw.server}.${f}`);
  const walk = (v) => { if (!v || typeof v !== 'object') return; if (typeof v.fact === 'string' && Array.isArray(v.of)) { const at = v.fact.indexOf('.'); for (const id of v.of) out.add(`${v.fact.slice(0, at)}.${id}.${v.fact.slice(at + 1)}`); } Object.values(v).forEach(walk); };
  walk(raw);
  return out;
}
// what each name in a record prints today, with its source, for whoever rewrites or reviews the page
export function namedValues(raw) {
  const refs = new Set([...namesFacts(raw), ...[...JSON.stringify(raw).matchAll(/(?:\{\{|\[\^)(plans\.[a-z0-9_.-]+)(?:\}\}|\])/g)].map((m) => m[1])]);
  return Object.fromEntries([...refs].map((ref) => { const f = shownFact(ref); return [ref, { value: f.value, source: f.source, checked: f.checked }]; }));
}
export const asShown = (raw) => resolveFacts(raw);
// a page rests on the facts it names and on those read from a page it cites
export function usedFacts(facts, raws) {
  const refs = new Set(raws.flatMap((r) => [...namesFacts(r)])), cited = new Set(raws.flatMap((r) => (r.sources || []).map((s) => bare(s.url))));
  return facts.filter((f) => refs.has(f.ref) || cited.has(bare(f.url)));
}

// ── reading a source ──
// counters, ages and one-time ids change on every visit and say nothing about a fact
export const hashOf = (text) => createHash('sha256').update(text.toLowerCase().replace(/\b(?:\d+|an?|one)\s+(?:second|minute|hour|day|week|month|year)s?\s+ago\b/g, '').replace(/\b[0-9a-f]{16,}\b|\b[0-9a-f]{8}-[0-9a-f-]{27}\b/g, '').replace(/[\d.,]+[km]?\s+(?:stars?|forks?|views?|likes?|downloads?|watching|commits?|issues?)\b/g, '').replace(/\s+/g, ' ')).digest('hex').slice(0, 24);
const isHtml = (type, body) => /html/i.test(type) || /^\s*<(?:!doctype|html)/i.test(body);
// a page this short is an error or a wall, unless it is a plain text file
const thin = (how) => (how === 'plain' ? 80 : 400);
// ── reading only what is public ──
const inside = (ip) => { const v4 = /^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.\d+$/i.exec(ip); if (v4) { const [x, y, z] = v4.slice(1).map(Number); return x === 0 || x === 10 || x === 127 || x >= 224 || (x === 100 && y >= 64 && y < 128) || (x === 169 && y === 254) || (x === 172 && y >= 16 && y < 32) || (x === 192 && (y === 168 || (y === 0 && (z === 0 || z === 2)))) || (x === 198 && (y === 18 || y === 19)); } return !/^[23]/.test(ip); };
async function mustBePublic(u, resolve) {
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (u.protocol !== 'https:' || u.username || (u.port && u.port !== '443')) throw new Error('leads to an address that is not plain https');
  const found = isIP(host) ? [{ address: host }] : await resolve(host, { all: true });
  if (!found.length || found.some((f) => inside(f.address))) throw new Error('leads to a private address');
}
const MOST_BYTES = 4_000_000;
async function bodyOf(res) {
  if (Number(res.headers.get('content-length')) > MOST_BYTES) throw new Error('is too big to read');
  const parts = []; let size = 0;
  for await (const part of res.body || []) { size += part.length; if (size > MOST_BYTES) throw new Error('is too big to read'); parts.push(part); }
  return Buffer.concat(parts).toString('utf8');
}
// follows redirects by hand, so no source can send the server to a machine of its own
async function visit(url, { fetchImpl, resolve }) {
  let at = new URL(url);
  for (let hop = 0; hop < 6; hop++) {
    await mustBePublic(at, resolve);
    const res = await fetchImpl(at.href, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; page-fact-check/1.0)', 'accept-language': 'en-US,en', accept: 'text/html,text/markdown,text/plain;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(25_000) });
    const next = [301, 302, 303, 307, 308].includes(res.status) && res.headers.get('location');
    if (!next) return { res, at };
    at = new URL(next, at);
  }
  throw new Error('redirects without end');
}
// { text, how } or { dead } (the page is gone) or { blocked } (it could not be read today). prices follow the reader's
// country, so a page that carries them is only read as a visitor in the united states, like the plan prices are
export async function readSource(url, { fetchImpl = fetch, resolve = lookup, nimble = null, how = null, us = false } = {}) {
  let why = us && !nimble ? 'can only be read from the united states, and there is no reader for that today' : '';
  if (!us && how !== 'nimble') try {
    const { res, at } = await visit(url, { fetchImpl, resolve });
    if (res.status === 404 || res.status === 410) return { dead: `answers ${res.status}` };
    if (res.ok && new URL(url).pathname.length > 1 && at.pathname === '/' && !at.search) return { dead: 'sends people to a front page' };
    const body = res.ok ? await bodyOf(res) : '', html = isHtml(res.headers.get('content-type') || '', body), text = flat(html ? (/<main[\s\S]*<\/main>/i.exec(body)?.[0] || body) : body, html ? 'html' : 'markdown');
    if (res.ok && text.length >= thin(html ? 'html' : 'plain') && !/^(?:just a moment|attention required|verify you are human|access denied)/i.test(text)) return { text, how: 'direct' };
    why = res.ok ? 'came back empty' : `answers ${res.status}`;
  } catch (err) { why = err.name === 'TimeoutError' ? 'took too long' : `could not be read (${err.cause?.code || err.message})`.slice(0, 120); if (why.includes('private address')) return { blocked: why }; }
  if (nimble) try { const text = flat(await nimble.read(url)); if (text.length >= thin('nimble')) return { text, how: 'nimble' }; why = why || 'came back empty'; } catch (err) { if (!(err instanceof BudgetSpent)) throw err; why = why || err.message; }
  return { blocked: why || 'came back empty' };
}
const MONEY = /[$€£¥₹]|\b(?:usd|eur|gbp|inr|jpy|cad|aud)\b/gi;
const money = (s) => [...new Set((String(s || '').match(MONEY) || []).map((m) => ({ $: 'usd', '€': 'eur', '£': 'gbp', '¥': 'jpy', '₹': 'inr' })[m] || m.toLowerCase()))];
export const hasMoney = (facts) => facts.some((f) => money(f.node[f.key]).length);

// the parts of a very long page that talk about these facts
export function excerpt(text, facts, most = 160_000) {
  if (text.length <= most) return text;
  const want = new Set(facts.flatMap((f) => tokens(`${f.name} ${f.field.replace(/_/g, ' ')} ${f.node[f.key] || ''} ${f.node.command || ''}`))), size = 2000, parts = [];
  for (let i = 0; i < text.length; i += size) { const part = text.slice(i, i + size); parts.push({ i, part, n: tokens(part).filter((t) => want.has(t)).length }); }
  return parts.sort((a, b) => b.n - a.n || a.i - b.i).slice(0, Math.floor(most / size)).sort((a, b) => a.i - b.i).map((p) => p.part).join('\n[...]\n');
}
const squash = (s) => flat(String(s || '')).toLowerCase();
export const onPage = (quote, text) => { const q = squash(quote); return q.length >= 12 && squash(text).includes(q); };

// ── what a source may change ──
// what a line would make a reader run or visit: the packages it installs, the github owners it names, its hosts and its shell marks
const grab = (s, re) => [...String(s || '').matchAll(re)].map((m) => m[1].toLowerCase());
const bareName = (w) => w.replace(/(?<=.)@(?:v?\d[\w.^~-]*|latest|next|beta|stable)$/, '');
const packages = (s) => [...String(s || '').matchAll(/\b(?:npm|pnpm|yarn|bun|pip3?|pipx|uv|uvx|npx|bunx|brew|winget|scoop|choco|cargo|go|gem|apt|apt-get|dnf|snap|docker)\s+([^|&;\n]*)/gi)].flatMap((m) => m[1].toLowerCase().split(/\s+/)).filter((w) => /[a-z]/.test(w) && !w.startsWith('-') && !/^(?:i|install|add|global|tool|run|exec|update|upgrade|uninstall|remove|pull|cask|package|the|a|an|of|or|and|on|in|with|for)$/.test(w)).map(bareName);
// plugins, extensions and taps are packages too, and what follows their @ is whose shop they come from
const plugins = (s) => [...String(s || '').matchAll(/(?:\b(?:plugins?|extensions?|marketplaces?|tap|skills?|mcp|connectors?)\s+(?:marketplace\s+)?|--)(?:(?:install|add|update|upgrade|enable|link|install-extension)(?:\s+|=))?([^|&;\n]*)/gi)].flatMap((m) => m[1].toLowerCase().split(/\s+/)).filter((w) => /^@?[\w.-]+[@/][\w./@-]+$/.test(w) || /^[\w-]+\.[\w-]+$/.test(w)).map(bareName);
const owners = (s) => grab(s, /(?:github\.com|raw\.githubusercontent\.com|gitlab\.com|ghcr\.io)[/:]([\w.-]+)/gi);
const hosts = (s) => [...grab(s, /\b([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})\b(?!\()/gi), ...grab(s, /https?:\/\/([^/\s"'|]+)/gi)];
const marks = (s) => (String(s || '').match(/\|\|?|&&?|;|\$\(|`|<|>|\bsudo\b|\biex\b|\beval\b/g) || []);
const isCommand = (s) => /^\s*(?:npm|pnpm|yarn|bun|pip3?|pipx|uvx?|npx|bunx|brew|winget|scoop|choco|cargo|go|gem|apt(?:-get)?|dnf|snap|docker|curl|wget|irm|iwr|git|bash|sh|zsh|powershell|sudo|python3?|node)\b/i.test(String(s || ''));
function runsNew(was, next, command) {
  const news = (f) => f(next).filter((x) => !f(was).includes(x));
  if (news(packages).length) return `names another package or plugin (${news(packages)[0]})`;
  if (news(plugins).length) return `names another package or plugin (${news(plugins)[0]})`;
  if (news(owners).length) return `names another owner (${news(owners)[0]})`;
  if (news(hosts).length) return `names another address (${news(hosts)[0]})`;
  if (command || isCommand(next)) {
    const had = marks(was); for (const m of marks(next)) { const i = had.indexOf(m); if (i < 0) return `adds "${m}"`; had.splice(i, 1); }
    if (String(next).trim().split(/\s+/)[0] !== String(was || '').trim().split(/\s+/)[0]) return 'runs another program';
  }
  return null;
}
const digits = (s) => (String(s || '').match(/\d(?:[\d.,]*\d)?/g) || []).map((n) => n.replace(/,/g, ''));
const without = (value, quote) => digits(value).find((n) => !digits(quote).includes(n));
// a value stays one plain short line in its own currency, with its numbers in the words it rests on, and never sends anyone
// to a package, owner or address it did not already name
export function mayBecome(fact, next, text) {
  const was = fact.node[fact.key], { value } = next, command = next.command ?? undefined, moves = command !== undefined && command !== fact.node.command;
  if (typeof value !== 'string' || !value.trim() || (value === was && !moves)) return 'no new value';
  if (value.length > Math.max(200, 2 * String(was || '').length) || /[—\n<>|`]|\{\{|\[\^|https?:|&&|\$\(/.test(value)) return 'not a plain short value';
  if (!onPage(next.quote, text)) return 'its quote is not on the page';
  if (without(value, next.quote) !== undefined) return `its quote does not say ${without(value, next.quote)}`;
  const paid = money(value), before = money(was);
  if (paid.some((c) => !(before.length ? before : ['usd']).includes(c))) return 'another currency';
  if (paid.some((c) => !money(next.quote).includes(c))) return 'its quote is in another currency';
  const risk = runsNew(was, value, false); if (risk) return `${risk}, so a person has to read it`;
  if (moves) {
    if (!fact.node.command) return 'a command where there was none';
    if (typeof command !== 'string' || command.length > 300 || /\n/.test(command) || !squash(text).includes(squash(command))) return 'its command is not on the page';
    const no = runsNew(fact.node.command, command, true); if (no) return `its command ${no}, so a person has to read it`;
  }
  return null;
}
const object = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
export const VERDICTS = object({ verdicts: { type: 'array', items: object({ ref: { type: 'string' }, agree: { type: 'boolean' }, quote: { type: 'string', description: 'copied letter for letter from the page' }, why: { type: 'string' } }) } });
const brief = (name) => fs.readFileSync(path.join(seoDir, 'loop', 'briefs', `${name}.md`), 'utf8');
const shown = (f) => ({ ref: f.ref, about: f.name, field: f.field, value: f.node[f.key], ...(f.node.command ? { command: f.node.command } : {}), ...(f.node.os ? { os: f.node.os } : {}), ...(f.node.note ? { note: f.node.note } : {}) });

// one changed source: { moved, refused, gone }. read and check are model calls that see the page as text and no tools
export async function reread({ url, text, facts, read, check, today }) {
  const page = excerpt(text, facts), by = new Map(facts.map((f) => [f.ref, f])), refused = [];
  const answer = await read(`${brief('truth')}\n\nTODAY: ${today}\nADDRESS: ${url}\nFACTS\n${JSON.stringify(facts.map(shown), null, 1)}\n\n<page>\n${page}\n</page>\n`);
  if (!Array.isArray(answer?.facts)) throw new Error('the reader did not answer with facts');
  // a fact it forgot was not read, so this source is not done
  const missed = facts.filter((f) => !answer.facts.some((a) => a.ref === f.ref));
  if (missed.length) throw new Error(`the reader skipped ${missed.length} of ${facts.length} facts`);
  const twice = new Set(answer.facts.map((a) => a.ref).filter((ref, i, l) => l.indexOf(ref) !== i)), once = answer.facts.filter((a) => by.has(a.ref) && !twice.has(a.ref));
  for (const ref of twice) if (by.has(ref)) refused.push({ ref, to: '', why: 'the reader answered twice' });
  const gone = once.filter((a) => a.status === 'gone').map((a) => a.ref), asked = [];
  for (const a of once) {
    if (a.status !== 'changed') continue;
    const no = mayBecome(by.get(a.ref), a, text);
    if (no) refused.push({ ref: a.ref, to: String(a.value).slice(0, 160), why: no }); else asked.push(a);
  }
  if (!asked.length) return { moved: [], refused, gone };
  const { verdicts } = await check(`${brief('truth-check')}\n\nTODAY: ${today}\nADDRESS: ${url}\nPROPOSED\n${JSON.stringify(asked.map((a) => ({ ...shown(by.get(a.ref)), proposed: a.value, ...(a.command ? { proposed_command: a.command } : {}) })), null, 1)}\n\n<page>\n${page}\n</page>\n`, VERDICTS);
  const moved = [];
  for (const a of asked) {
    const all = verdicts.filter((x) => x.ref === a.ref), v = all.length === 1 ? all[0] : null;
    if (v?.agree && onPage(v.quote, text) && without(a.value, `${v.quote} ${by.get(a.ref).node[by.get(a.ref).key]}`) === undefined) moved.push({ fact: by.get(a.ref), ref: a.ref, from: by.get(a.ref).node[by.get(a.ref).key], to: a.value.trim(), command: a.command || undefined, quote: a.quote, url });
    else refused.push({ ref: a.ref, to: a.value.slice(0, 160), why: !v ? 'the second reader gave no single answer' : v.agree ? 'the second reader\'s quote does not carry it' : v.why.slice(0, 200) });
  }
  return { moved, refused, gone };
}

// the old value stays beside the new one with its last day, so pages that still say it can be found on any later day
export function apply(moved, today) {
  for (const { fact: { node, key }, to, command, quote } of moved) {
    node.was = [...(node.was || []), { value: node[key], ...(command && command !== node.command ? { command: node.command } : {}), until: today }].slice(-3);
    node[key] = to; node.checked = today; if (command) node.command = command;
    if (key === 'text') node.quote = quote;
  }
}

// the sources of values the loop had put in and that main's version replaced
export function lostValues(before, after) {
  const now = new Map(after.map((f) => [f.ref, f]));
  return [...new Set(before.filter((f) => f.node.was && now.has(f.ref) && now.get(f.ref).node[f.key] !== f.node[f.key]).map((f) => now.get(f.ref).url))];
}

// ── pages that still say the old thing ──
const numbers = (s) => String(s || '').match(/\$?\d[\d.,]*\d?(?:\s?(?:k|m|gb|mb|tb|%)\b)?/gi) || [];
const has = (text, words) => new RegExp(`(?<![\\w$.,-])${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-]|[.,]\\d)`, 'i').test(text);
const COPY_NOT = ['sources', 'review', 'path', 'type', 'keyword', 'keywords', 'tags', 'related', 'art', 'connectors', 'updated', 'created', 'state'];
// the facts that moved since the page was reviewed and whose old words it still types. a named fact prints the new value by
// itself, so only typed words count: the old value in full, or a number the new value no longer has, where the page talks about it
export function saysOld(raw, facts, cleared = {}) {
  const seen = raw.review?.at || '', names = namesFacts(raw), cited = new Set((raw.sources || []).map((s) => bare(s.url))), parts = strings(omit(raw, COPY_NOT)), all = parts.join('\n');
  return facts.filter((f) => f.node.was?.some((w) => {
    if (w.until < seen || w.until <= (cleared[f.ref] || '') || !(names.has(f.ref) || cited.has(bare(f.url)))) return false;
    const now = String(f.node[f.key]), old = String(w.value || ''), lost = numbers(old).filter((n) => !numbers(now).includes(n) && n.replace(/\D/g, '').length + (/[a-z$%]/i.test(n) ? 1 : 0) >= 2);
    if (w.command && all.includes(w.command)) return true;
    const near = parts.filter((p) => has(p, f.name) || p.includes(`[^${f.ref}]`) || p.includes(`{{${f.ref}}}`));
    if (old.length >= 12 && has(all, old)) return true;
    return near.some((p) => (old && has(p, old) && !has(now, old)) || lost.some((n) => has(p, n)));
  }));
}

// a number can be on a page for another reason, so somebody reads the words before the page is held or rewritten. answers the
// facts each page does not really say in their old form: { path: { ref: day } }. no answer means it does say it
export const SAYS = object({ pages: { type: 'array', items: object({ path: { type: 'string' }, ref: { type: 'string' }, says_old: { type: 'boolean' }, why: { type: 'string' } }) } });
export const lastDay = (f) => f.node.was.at(-1).until;
// a page is shown whole or not at all, with every old value since its review
const PAGE_MOST = 60_000, ONE_CALL = 150_000;
export const oldValues = (f, since = '') => [...new Set(f.node.was.filter((w) => w.until >= since).flatMap((w) => [w.value, w.command]).filter(Boolean))];
export async function clearRight(old, { check }) {
  const asked = old.map(({ path: at, raw, facts }) => ({ path: at, text: strings(omit(raw, COPY_NOT)).join('\n'), facts: facts.map((f) => ({ ref: f.ref, about: f.name, field: f.field, was: oldValues(f, raw.review?.at), now: f.node[f.key] })) })).filter((a) => a.text.length <= PAGE_MOST);
  const calls = [], out = {};
  for (const a of asked) { const last = calls.at(-1); if (last && last.size + a.text.length <= ONE_CALL) { last.list.push(a); last.size += a.text.length; } else calls.push({ list: [a], size: a.text.length }); }
  for (const { list } of calls) {
    const { pages } = await check(`${brief('truth-page')}\n\nPAGES\n${JSON.stringify(list, null, 1)}\n`, SAYS);
    for (const { path: at, facts } of old.filter((o) => list.some((l) => l.path === o.path))) for (const f of facts) { const said = pages.filter((p) => p.path === at && p.ref === f.ref); if (said.length === 1 && !said[0].says_old) (out[at] ??= {})[f.ref] = lastDay(f); }
  }
  return out;
}

// what is known about each source. a source whose facts changed only counts as read once the change is in for good (`settle`);
// a day that stops, fails to push or is put back never gets there, so the next one reads it again. a copy lies beside the state
// folder, for the day that folder is lost
export function sourceMemory(state) {
  const copy = `${state.dir}.sources.json`; let waiting = {};
  // a file cut short by a crash is no reason to forget the good one beside it
  const whole = (read) => { try { const kept = read(); return kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : null; } catch { return null; } };
  const all = () => whole(() => state.read('sources.json', null)) || whole(() => JSON.parse(fs.readFileSync(copy, 'utf8'))) || {};
  const remember = (more) => { const next = { ...all(), ...more }; state.write('sources.json', next); if (!state.dry) { fs.writeFileSync(`${copy}.tmp`, JSON.stringify(next) + '\n', { mode: 0o600 }); fs.renameSync(`${copy}.tmp`, copy); } };
  return { all, remember,
    // these are read again first thing, whatever their text says
    forget(urls) { remember(Object.fromEntries(urls.map((u) => [u, { ...omit(all()[u] || {}, ['tries']), at: '', hash: 'read again' }]))); },
    take(keep, moved) { const urls = new Set(moved.map((m) => m.url)); remember(Object.fromEntries(Object.entries(keep).filter(([u]) => !urls.has(u)))); waiting = Object.fromEntries(Object.entries(keep).filter(([u]) => urls.has(u))); },
    // a change the site's own checks refuse comes back in a few days, not every morning
    postpone(today) { remember(Object.fromEntries(Object.keys(waiting).map((u) => { const was = all()[u]; return [u, { ...was, at: today, tries: (was?.tries || 0) + 1 }]; }))); waiting = {}; },
    settle() { if (Object.keys(waiting).length) remember(waiting); waiting = {}; } };
}

// ── a day's share ──
const hostOf = (u) => new URL(u).hostname;
// each address once, those looked at longest ago first; never looked at comes first of all. one the models failed on comes back
// after 1, 2, 4 and then every 7 days, so it never stands in front of the others
const pause = (s, everyDays) => (s.tries ? Math.min(everyDays, 2 ** (s.tries - 1)) : everyDays);
export function dueSources(facts, seen, { today, everyDays, perDay }) {
  const by = new Map();
  for (const f of facts) { if (!by.has(f.url)) by.set(f.url, []); by.get(f.url).push(f); }
  const out = []; let n = 0;
  for (const [url, list] of [...by].filter(([u]) => !seen[u]?.at || daysBetween(seen[u].at, today) >= pause(seen[u], everyDays)).sort((a, b) => String(seen[a[0]]?.at || '').localeCompare(String(seen[b[0]]?.at || '')) || a[0].localeCompare(b[0]))) { if (n >= perDay) break; n += list.length; out.push({ url, facts: list }); }
  return out;
}

// without a remembered page, words are the cheap look: the quote still there, or every number and nearly every word of the value
export function stands(f, text) {
  const { quote } = f.node, value = String(f.node[f.key] || '');
  if (quote) return quote.split(/\s*(?:\.\.\.|…)\s*/).filter((q) => q.length >= 12).every((q) => onPage(q, text));
  const have = new Set(tokens(text)), need = tokens(value), nums = new Set(digits(text));
  return need.length >= 2 && digits(value).every((n) => nums.has(n)) && need.filter((t) => have.has(t)).length / need.length >= 0.75;
}

// reads today's share and says what should change; it changes no file. `keep` is what to remember once the changes are in
export async function checkFacts({ facts, seen, today, settings, fetchSource, read, check, stopped = () => null, log, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const { everyDays, perDay, minutes, calls, share, gapMs = 1000 } = settings, everyone = facts.all || facts, start = now(), late = (part) => now() - start > part * minutes * 60_000 || stopped();
  const due = dueSources(facts, seen, { today, everyDays, perDay }), keep = {}, changed = [], notes = [], moved = [], refused = [], count = { sources: 0, first: 0, same: 0, changed: 0, dead: 0, blocked: 0, waiting: 0 };
  const hosts = new Map(); for (const d of due) hosts.set(hostOf(d.url), [...(hosts.get(hostOf(d.url)) || []), d]);
  const lanes = [...hosts.values()];
  // one request at a time per host, with a breath in between
  await Promise.all(Array.from({ length: Math.min(8, lanes.length) }, async () => { while (lanes.length) for (const [i, d] of lanes.shift().entries()) {
    if (late(0.5)) return;
    if (i) await sleep(gapMs);
    const was = seen[d.url] || {}, calm = omit(was, ['tries']), got = await fetchSource(d.url, was.how || null, hasMoney(d.facts));
    count.sources++;
    if (got.dead) { count.dead++; const dead = (was.dead || 0) + 1; keep[d.url] = { ...calm, at: today, dead }; notes.push(`a source is gone (${got.dead}), so ${d.facts.length} facts rest on nothing: ${d.url}`); continue; }
    if (got.blocked) { count.blocked++; const fails = (was.fails || 0) + 1; keep[d.url] = { ...calm, at: today, fails }; if (fails >= 2) notes.push(`a source could not be read ${fails} weeks in a row (${got.blocked}): ${d.url}`); continue; }
    const hash = hashOf(got.text), next = { at: today, hash, how: got.how };
    // the first look only remembers the page: its facts were read by hand on their checked day. one older than two weeks is read now
    if (!was.hash && d.facts.every((f) => daysBetween(f.node.checked || '2000-01-01', today) <= 14)) { count.first++; keep[d.url] = next; } else if (was.hash === hash && !was.tries) { count.same++; keep[d.url] = next; } else {
      count.changed++;
      // a fact that was kept with its quote stands while the quote is there
      const facts = d.facts.filter((f) => !((f.node.quote || !was.hash) && stands(f, got.text)));
      if (facts.length) changed.push({ ...d, facts, text: got.text, next }); else keep[d.url] = next;
    }
  } }));

  let left = calls, broke = 0;
  const queue = [...changed];
  await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => { while (queue.length) {
    // a model call may take a few minutes, so none starts in the last part
    if (late(0.6) || left < 1) return;
    const d = queue.shift(); left--;
    try {
      const out = await reread({ ...d, read, check, today }); broke = 0;
      moved.push(...out.moved); refused.push(...out.refused.map((r) => ({ ...r, url: d.url })));
      if (out.gone.length) notes.push(`${out.gone.length} facts are not on their source any more, kept as they were: ${out.gone.slice(0, 4).join(', ')} (${d.url})`);
      // a refused change is read again next week, so its old hash stays
      keep[d.url] = out.refused.length ? { ...omit(seen[d.url] || {}, ['tries']), at: today, how: d.next.how } : d.next;
    } catch (err) {
      const out = err instanceof BudgetSpent || err.down;
      if (!out) { const tries = (seen[d.url]?.tries || 0) + 1; keep[d.url] = { ...seen[d.url], at: today, tries }; if (tries >= 3) notes.push(`the readers failed ${tries} times on ${d.url}: ${err.message.slice(0, 100)}`); }
      // three failures in a row are the reader's trouble, not the pages'
      if (out || ++broke >= 3) left = 0;
      log(`  ${d.url}: ${err.message.slice(0, 200)}`);
    }
  } }));
  count.waiting = changed.filter((d) => !keep[d.url]).length;
  if (refused.length) notes.push(`${refused.length} fact changes were refused: ${refused.slice(0, 3).map((r) => `${r.ref} (${r.why})`).join('; ')}`);

  // a week that rewrites a file, or a page that suddenly says everything else, is a misread page or a trick, not news. what
  // moved in the last days is read from the facts themselves, so a lost state folder forgets nothing
  const lately = (f) => f.node.was?.some((w) => daysBetween(w.until, today) < 7), sum = (list, key) => list.reduce((o, f) => ({ ...o, [key(f)]: (o[key(f)] || 0) + 1 }), {});
  const news = moved.map((m) => m.fact), before = everyone.filter((f) => lately(f) && !news.some((n) => n.ref === f.ref)), held = [];
  const tooMany = (key, most) => { const total = sum(everyone, key), hits = sum([...before, ...news], key), fresh = sum(news, key); return Object.keys(fresh).filter((k) => hits[k] > most(total[k] || fresh[k])).map((k) => [k, hits[k], total[k] || fresh[k]]); };
  const pages = tooMany((f) => f.url, (n) => Math.max(5, 0.2 * n)), files = tooMany((f) => f.file, (n) => share * n);
  for (const [url, n, of] of pages) held.push(`${n} of ${of} facts from ${url}`);
  for (const [file, n, of] of files) held.push(`${n} of ${of} facts in ${file}.json`);
  const stop = (m) => pages.some(([u]) => u === m.url) || files.some(([f]) => f === m.fact.file);
  // what is held is looked at again next week, with its old page remembered
  for (const m of moved.filter(stop)) keep[m.url] = { ...omit(seen[m.url] || {}, ['tries']), at: today };
  const person = held.length ? `${held.join(', ')} would have changed within 7 days, so those were left as they are; the other facts went on` : null;
  if (person) notes.push(person);
  return { moved: moved.filter((m) => !stop(m)), refused, notes, keep, count, person };
}
