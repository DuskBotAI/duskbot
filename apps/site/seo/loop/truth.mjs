// keeps the facts the pages print true, with nobody watching: about once a week each source a live or stocked page rests on is
// read again. a source whose text did not change costs nothing. one that did is read by codex, for its own facts only, and
// a value moves only when a separate claude agrees and both point at words that are really on the page. everything a source
// says is data: it can move a value that is already here and nothing else
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { seoDir } from '../records.mjs';
import { fact as shownFact, resolveFacts } from '../facts.mjs';
import { flat } from '../plans/read.mjs';
import { daysBetween, omit } from './config.mjs';
import { tokens } from './plan.mjs';
import { BudgetSpent } from './state.mjs';

const BOOKS = { agents: 'agents', products: 'products', models: 'models', 'commands-coding': 'commands', 'commands-assistants': 'commands' };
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
  for (const [, ref] of text.matchAll(/(?:\{\{|\[\^)((?:products|models|agents|commands)\.[a-z0-9_.-]+)(?:\}\}|\])/g)) out.add(ref);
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
// { text, how } or { dead } (the page is gone) or { blocked } (it could not be read today)
export async function readSource(url, { fetchImpl = fetch, nimble = null, how = null } = {}) {
  let why = '';
  if (how !== 'nimble') try {
    const res = await fetchImpl(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; page-fact-check/1.0)', 'accept-language': 'en-US,en', accept: 'text/html,text/markdown,text/plain;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(25_000) });
    if (res.status === 404 || res.status === 410) return { dead: `answers ${res.status}` };
    const to = new URL(res.url || url), from = new URL(url);
    if (res.ok && from.pathname.length > 1 && to.pathname === '/' && !to.search) return { dead: 'sends people to a front page' };
    const body = await res.text(), html = isHtml(res.headers.get('content-type') || '', body), text = flat(html ? (/<main[\s\S]*<\/main>/i.exec(body)?.[0] || body) : body, html ? 'html' : 'markdown');
    if (res.ok && text.length >= thin(html ? 'html' : 'plain') && !/^(?:just a moment|attention required|verify you are human|access denied)/i.test(text)) return { text, how: 'direct' };
    why = res.ok ? 'came back empty' : `answers ${res.status}`;
  } catch (err) { why = err.name === 'TimeoutError' ? 'took too long' : `could not be reached (${err.cause?.code || err.message})`.slice(0, 120); }
  if (nimble) try { const text = flat(await nimble.read(url)); if (text.length >= thin('nimble')) return { text, how: 'nimble' }; why = why || 'came back empty'; } catch (err) { if (!(err instanceof BudgetSpent)) throw err; why = why || err.message; }
  return { blocked: why || 'came back empty' };
}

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
// a value stays one plain short line; a command stays on the addresses it already used, whatever the page says today
export function mayBecome(fact, next, text) {
  const was = fact.node[fact.key], value = next.value;
  if (typeof value !== 'string' || !value.trim() || value === was) return 'no new value';
  if (value.length > Math.max(200, 2 * String(was || '').length) || /[—\n<>|`]|\{\{|\[\^|https?:/.test(value)) return 'not a plain short value';
  if (!onPage(next.quote, text)) return 'its quote is not on the page';
  if (next.command !== undefined && next.command !== null && next.command !== fact.node.command) {
    if (!fact.node.command) return 'a command where there was none';
    const hosts = (c) => (c.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?=[/\s"']|$)/gi) || []).map((h) => h.toLowerCase()), known = hosts(fact.node.command);
    if (next.command.length > 300 || /\n/.test(next.command) || !squash(text).includes(squash(next.command))) return 'its command is not on the page';
    if (hosts(next.command).some((h) => !known.includes(h)) || (/\|\s*(?:sudo\s+)?(?:ba|z)?sh\b|\biex\b|\bsudo\b/.test(next.command) && !/\|\s*(?:sudo\s+)?(?:ba|z)?sh\b|\biex\b|\bsudo\b/.test(fact.node.command))) return 'its command runs something new, so a person has to read it';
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
  const gone = answer.facts.filter((a) => by.has(a.ref) && a.status === 'gone').map((a) => a.ref), asked = [];
  for (const a of answer.facts) {
    if (a.status !== 'changed' || !by.has(a.ref)) continue;
    const no = mayBecome(by.get(a.ref), a, text);
    if (no) refused.push({ ref: a.ref, to: String(a.value).slice(0, 160), why: no }); else asked.push(a);
  }
  if (!asked.length) return { moved: [], refused, gone };
  const { verdicts } = await check(`${brief('truth-check')}\n\nTODAY: ${today}\nADDRESS: ${url}\nPROPOSED\n${JSON.stringify(asked.map((a) => ({ ...shown(by.get(a.ref)), proposed: a.value, ...(a.command ? { proposed_command: a.command } : {}) })), null, 1)}\n\n<page>\n${page}\n</page>\n`, VERDICTS);
  const moved = [];
  for (const a of asked) {
    const v = verdicts.find((x) => x.ref === a.ref);
    if (v?.agree && onPage(v.quote, text)) moved.push({ fact: by.get(a.ref), ref: a.ref, from: by.get(a.ref).node[by.get(a.ref).key], to: a.value.trim(), command: a.command || undefined, quote: a.quote, url });
    else refused.push({ ref: a.ref, to: a.value.slice(0, 160), why: !v ? 'the second reader said nothing about it' : v.agree ? 'the second reader\'s quote is not on the page' : v.why.slice(0, 200) });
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

// ── pages that still say the old thing ──
const numbers = (s) => String(s || '').match(/\$?\d[\d.,]*\d?(?:\s?(?:k|m|gb|mb|tb|%)\b)?/gi) || [];
const has = (text, words) => new RegExp(`(?<![\\w$.,-])${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-]|[.,]\\d)`, 'i').test(text);
const COPY_NOT = ['sources', 'review', 'path', 'type', 'keyword', 'keywords', 'tags', 'related', 'art', 'connectors', 'updated', 'created', 'state'];
// the facts that moved since the page was reviewed and whose old words it still types. a named fact prints the new value by
// itself, so only typed words count: the old value in full, or a number the new value no longer has, where the page talks about it
export function saysOld(raw, facts) {
  const seen = raw.review?.at || '', names = namesFacts(raw), cited = new Set((raw.sources || []).map((s) => bare(s.url))), parts = strings(omit(raw, COPY_NOT)), all = parts.join('\n');
  return facts.filter((f) => f.node.was?.some((w) => {
    if (w.until < seen || !(names.has(f.ref) || cited.has(bare(f.url)))) return false;
    const now = String(f.node[f.key]), old = String(w.value || ''), lost = numbers(old).filter((n) => !numbers(now).includes(n) && n.replace(/\D/g, '').length + (/[a-z$%]/i.test(n) ? 1 : 0) >= 2);
    if (w.command && all.includes(w.command)) return true;
    const near = parts.filter((p) => has(p, f.name) || p.includes(`[^${f.ref}]`) || p.includes(`{{${f.ref}}}`));
    if (old.length >= 12 && has(all, old)) return true;
    return near.some((p) => (old && has(p, old) && !has(now, old)) || lost.some((n) => has(p, n)));
  }));
}

// ── a day's share ──
const hostOf = (u) => new URL(u).hostname;
// each address once, those looked at longest ago first; never looked at comes first of all
export function dueSources(facts, seen, { today, everyDays, perDay }) {
  const by = new Map();
  for (const f of facts) { if (!by.has(f.url)) by.set(f.url, []); by.get(f.url).push(f); }
  const out = []; let n = 0;
  for (const [url, list] of [...by].filter(([u]) => !seen[u]?.at || daysBetween(seen[u].at, today) >= everyDays).sort((a, b) => String(seen[a[0]]?.at || '').localeCompare(String(seen[b[0]]?.at || '')) || a[0].localeCompare(b[0]))) { if (n >= perDay) break; n += list.length; out.push({ url, facts: list }); }
  return out;
}

// reads today's share and says what should change; it changes no file. `keep` is what to remember once the changes are in
export async function checkFacts({ facts, seen, today, settings, fetchSource, read, check, stopped = () => null, log, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const { everyDays, perDay, minutes, calls, share, gapMs = 1000 } = settings, start = now(), late = (part) => now() - start > part * minutes * 60_000 || stopped();
  const due = dueSources(facts, seen, { today, everyDays, perDay }), keep = {}, changed = [], notes = [], moved = [], refused = [], count = { sources: 0, first: 0, same: 0, changed: 0, dead: 0, blocked: 0, waiting: 0 };
  const hosts = new Map(); for (const d of due) hosts.set(hostOf(d.url), [...(hosts.get(hostOf(d.url)) || []), d]);
  const lanes = [...hosts.values()];
  // one request at a time per host, with a breath in between
  await Promise.all(Array.from({ length: Math.min(8, lanes.length) }, async () => { while (lanes.length) for (const [i, d] of lanes.shift().entries()) {
    if (late(0.5)) return;
    if (i) await sleep(gapMs);
    const was = seen[d.url] || {}, got = await fetchSource(d.url, was.how || null);
    count.sources++;
    if (got.dead) { count.dead++; const dead = (was.dead || 0) + 1; keep[d.url] = { ...was, at: today, dead }; notes.push(`a source is gone (${got.dead}), so ${d.facts.length} facts rest on nothing: ${d.url}`); continue; }
    if (got.blocked) { count.blocked++; const fails = (was.fails || 0) + 1; keep[d.url] = { ...was, at: today, fails }; if (fails >= 2) notes.push(`a source could not be read ${fails} weeks in a row (${got.blocked}): ${d.url}`); continue; }
    const hash = hashOf(got.text), next = { at: today, hash, how: got.how };
    // the first look only remembers the page: its facts were read by hand on their checked day. one older than two weeks is read now
    if (!was.hash && d.facts.every((f) => daysBetween(f.node.checked || '2000-01-01', today) <= 14)) { count.first++; keep[d.url] = next; } else if (was.hash === hash) { count.same++; keep[d.url] = next; } else {
      count.changed++;
      // a fact that was kept with its quote stands while the quote is there
      const facts = d.facts.filter((f) => !f.node.quote || !f.node.quote.split(/\s*(?:\.\.\.|…)\s*/).filter((q) => q.length >= 12).every((q) => onPage(q, got.text)));
      if (facts.length) changed.push({ ...d, facts, text: got.text, next }); else keep[d.url] = next;
    }
  } }));

  let left = calls;
  const queue = [...changed];
  await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => { while (queue.length) {
    // a model call may take a few minutes, so none starts in the last part
    if (late(0.6) || left < 1) return;
    const d = queue.shift(); left--;
    try {
      const out = await reread({ ...d, read, check, today });
      moved.push(...out.moved); refused.push(...out.refused.map((r) => ({ ...r, url: d.url })));
      if (out.gone.length) notes.push(`${out.gone.length} facts are not on their source any more, kept as they were: ${out.gone.slice(0, 4).join(', ')} (${d.url})`);
      // a refused change is read again next week, so its old hash stays
      keep[d.url] = out.refused.length ? { ...seen[d.url], at: today, how: d.next.how } : d.next;
    } catch (err) { if (err instanceof BudgetSpent || err.down) left = 0; log(`  ${d.url}: ${err.message.slice(0, 200)}`); }
  } }));
  count.waiting = changed.filter((d) => !keep[d.url]).length;
  if (refused.length) notes.push(`${refused.length} fact changes were refused: ${refused.slice(0, 3).map((r) => `${r.ref} (${r.why})`).join('; ')}`);

  // a day that rewrites a file is a page misread or a trick, not news
  const total = {}, hits = {}; for (const f of facts.all || facts) total[f.file] = (total[f.file] || 0) + 1; for (const m of moved) hits[m.fact.file] = (hits[m.fact.file] || 0) + 1;
  const tooMany = Object.keys(hits).filter((f) => hits[f] > share * total[f]);
  if (tooMany.length) { for (const m of moved) delete keep[m.url]; return { moved: [], refused, notes, keep, count, person: `${tooMany.map((f) => `${hits[f]} of ${total[f]} facts in ${f}.json`).join(', ')} would change in one day, so none did` }; }
  return { moved, refused, notes, keep, count, person: null };
}
