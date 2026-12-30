// shared facts for the pages that compare products, models and coding agents or explain a command. a page names a fact
// instead of typing it, so one correction in seo/facts/<file>.json reaches every page that shows it:
//   {{products.claude.context_window}}    prints the value, anywhere in a record. {{plans.claude.pro.month}} prints a price
//   [^agents.codex.sandbox]               cites the page that fact was read from
//   "server": "linear"                    all of an mcp server's facts, for a page about it (seo/mcp.mjs)
//   { "fact": "agents.sandbox", "of": ["claude-code", "codex"], "label": "sandbox" }    a whole table row, sources included
// prices and limits stay in plans.json (seo/plans/), which has its own daily refresh.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { glanceFacts } from './mcp.mjs';
import { PLANS, entry as planEntry, show as planShow } from './plans/data.mjs';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'facts');
const FILES = { products: ['products'], models: ['models'], agents: ['agents'], commands: ['commands-coding', 'commands-assistants', 'commands-claude'], mcp: ['mcp'] };
const read = () => Object.fromEntries(Object.entries(FILES).map(([ns, files]) => [ns, Object.assign({}, ...files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, `${f}.json`), 'utf8')).items))]));
let books = read();
// after a run changed the files under seo/facts
export const reloadFacts = () => { books = read(); };
// the names of everything known about one mcp server
export const serverFacts = (id) => Object.keys(books.mcp[id]?.facts || {});
export const UNSAID = 'the maker does not say';

// one fact by its name: { value, source, label, checked }. an item's own name may hold dots (gpt-6.3-astra), a field's may not
export function fact(ref) {
  const at = ref.indexOf('.'), ns = ref.slice(0, at), rest = ref.slice(at + 1);
  if (ns === 'plans') { const e = planEntry(rest), s = PLANS.sources[e.source]; return { value: e.value === null ? null : planShow(rest), source: s?.url, label: s?.label, checked: e.checked }; }
  const cut = rest.lastIndexOf('.'), f = books[ns]?.[rest.slice(0, cut)]?.facts[rest.slice(cut + 1)];
  if (!f) throw new Error(`no fact called ${ref} (seo/facts)`);
  return f;
}
const NAME = '(?:products|models|agents|commands|mcp|plans)\\.[a-z0-9_.-]+';
const TOKEN = new RegExp(`\\{\\{(${NAME})\\}\\}`, 'g'), CITE = new RegExp(`\\[\\^(${NAME})\\]`, 'g');
const deep = (v, f) => (typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map((x) => deep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : v);

// a record as written becomes a record as shown. records that name no fact come back as they were
export function resolveFacts(rec) {
  if (!rec.server && !/\{\{|\[\^[a-z]|"fact":/.test(JSON.stringify(rec))) return rec;
  const sources = (rec.sources || []).map((s) => ({ ...s }));
  const number = (ref) => {
    const f = fact(ref);
    if (!f.source) throw new Error(`${rec.path}: ${ref} has no source to cite`);
    let i = sources.findIndex((s) => s.url === f.source);
    if (i < 0) i = sources.push({ label: f.label, url: f.source, checked: f.checked }) - 1;
    else if (f.checked && sources[i].checked && f.checked < sources[i].checked) sources[i].checked = f.checked;
    return i + 1;
  };
  const row = (r) => {
    if (!r || !r.fact) return r;
    const at = r.fact.indexOf('.'), refs = r.of.map((id) => `${r.fact.slice(0, at)}.${id}.${r.fact.slice(at + 1)}`), found = refs.map(fact);
    return { label: r.label || r.fact.slice(at + 1).replaceAll('_', ' '), cells: found.map((f) => f.value ?? UNSAID), src: [...new Set([...(r.src || []), ...refs.filter((_, i) => found[i].source).map(number)])] };
  };
  const words = (s) => s.replace(TOKEN, (_, ref) => { const v = fact(ref).value; if (v === null) throw new Error(`${rec.path}: ${ref} is not published, so no sentence can use it`); return v; }).replace(CITE, (_, ref) => `[^${number(ref)}]`).replace(/(\[\^\d+\])\1+/g, '$1');
  const out = {};
  for (const [k, v] of Object.entries(rec)) out[k] = ['compare', 'table'].includes(k) ? deep({ ...v, rows: v.rows.map(row) }, words) : k === 'sources' ? v : deep(v, words);
  // a page about one mcp server names it once, and gets its facts, numbered with the rest of its sources
  if (rec.server) {
    const item = books.mcp[rec.server];
    if (!item) throw new Error(`${rec.path}: no server called ${rec.server} in seo/facts/mcp.json`);
    out.mcp = { ...item, id: rec.server, glance: glanceFacts(item).map(([f, label, value]) => ({ label, cells: [value], src: [number(`mcp.${rec.server}.${f}`)] })) };
  }
  return { ...out, sources };
}
