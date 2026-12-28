// pages in other languages: seo/languages/<lang>/<name>.json. they sit apart from seo/pages, so the daily loop never
// rewrites one in english, but their prices come from the same seo/facts files: a changed price reaches them in the next
// build. each page names its english counterpart ("en"), and both name each other with hreflang.
//   {{claude.pro.month}} {{local.de.chatgpt.plus.month}}   a value, written the way the language writes money
//   {{year12 claude.pro}} {{save claude.pro}} {{months claude.pro}} {{times ref 2}} {{sum a b}} {{diff a b}} {{plus ref 19}}   sums
//   [^claude-pricing]   a source by its name in plans.json, or in the record's own "sources"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANS, entry, plan, sourceRead, yearly, DUSK_SOURCES } from '../plans/data.mjs';
import { LANGS } from './words.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
export { LANGS };

export function loadPages(root = dir) {
  return Object.keys(LANGS).flatMap((lang) => {
    const at = path.join(root, lang);
    return (fs.existsSync(at) ? fs.readdirSync(at) : []).filter((f) => f.endsWith('.json')).sort().map((f) => ({ ...JSON.parse(fs.readFileSync(path.join(at, f), 'utf8')), lang, file: `seo/languages/${lang}/${f}` }));
  });
}
export const isLive = (p) => p.review?.status === 'approved';

// english address -> [[hreflang, address]], and the same list for each page of the group. only live pages count
export function alternates(pages) {
  const out = new Map();
  for (const p of pages.filter((x) => isLive(x) && x.en)) out.set(p.en, [...(out.get(p.en) || [['en', p.en], ['x-default', p.en]]), [LANGS[p.lang].tag, p.path]]);
  for (const p of pages.filter((x) => isLive(x) && x.en)) out.set(p.path, out.get(p.en));
  return out;
}

const local = (ref) => { const e = ref.split('.').slice(1).reduce((n, k) => n?.[k], PLANS.local); if (!e || !('value' in e)) throw new Error(`plans.json has no value ${ref}`); return e; };
const valueOf = (ref) => { const e = ref.startsWith('local.') ? local(ref) : entry(ref); if (e.value === null) throw new Error(`${ref} is not published, so no sentence can use it`); return e.value; };
const currencyOf = (ref) => (ref.startsWith('local.') ? local(ref).currency : PLANS.vendors[ref.split('.')[0]].plans[ref.split('.')[1]]?.currency) || 'USD';
const cents = (v) => Math.round(v * 100) / 100;

export function resolve(rec) {
  const { locale } = LANGS[rec.lang];
  const count = (v) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(v);
  const money = (v, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: Number.isInteger(cents(v)) ? 0 : 2, maximumFractionDigits: 2 }).format(cents(v)).replace(/ /g, ' ');
  const isMoney = (ref) => ref.startsWith('local.') ? Boolean(local(ref).currency) : /\.(?:month|year|year_month|api_credit|in|out)$/.test(ref);
  const num = (ref) => { const v = valueOf(ref); if (typeof v !== 'number') throw new Error(`${rec.file}: ${ref} is words in english; say it in ${rec.lang}`); return v; };
  const FN = {
    year12: (p) => money(plan(p).month.value * 12, plan(p).currency || 'USD'),
    peryear: (p) => money(yearly(plan(p)) / 12, plan(p).currency || 'USD'),
    save: (p) => money(plan(p).month.value * 12 - yearly(plan(p)), plan(p).currency || 'USD'),
    months: (p) => String(Math.ceil(yearly(plan(p)) / plan(p).month.value)),
    times: (a, k) => money(num(a) * Number(k), currencyOf(a)),
    sum: (...r) => money(r.reduce((t, x) => t + num(x), 0), currencyOf(r[0])),
    diff: (a, b) => money(num(a) - num(b), currencyOf(a)),
    ratio: (a, b) => count(Math.round(num(a) / num(b) * 10) / 10),
    plus: (a, pct) => money(num(a) * (1 + (Number(pct) || num(pct)) / 100), currencyOf(a)),
  };
  const order = [], own = rec.sources || {};
  const number = (id) => { if (!own[id] && !PLANS.sources[id] && !DUSK_SOURCES[id]) throw new Error(`${rec.file}: no source called ${id}`); if (!order.includes(id)) order.push(id); return order.indexOf(id) + 1; };
  const words = (s) => s.replace(/\{\{([^}]+)\}\}/g, (_, body) => {
    const [head, ...args] = body.trim().split(/\s+/);
    if (Object.hasOwn(FN, head)) return FN[head](...args);
    return isMoney(head) ? money(num(head), currencyOf(head)) : count(num(head));
  }).replace(/\[\^([a-z][a-z0-9-]*)\]/g, (_, id) => `[^${number(id)}]`);
  const deep = (v) => (typeof v === 'string' ? words(v) : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
  const out = { ...rec };
  for (const k of ['title', 'description', 'h1', 'answer', 'sections', 'faq']) out[k] = deep(rec[k]);
  out.sources = order.map((id) => own[id] || (DUSK_SOURCES[id] ? { ...DUSK_SOURCES[id] } : { label: PLANS.sources[id].label, url: PLANS.sources[id].url, checked: sourceRead(id) }));
  // the same promise the english plan pages make: a sentence like "the same price" is true only while its sums are
  out.broken = (rec.holds || []).filter(([a, b]) => { const value = (x) => { const sum = x.replace(/[a-z][\w-]*(?:\.[\w-]+){2,4}/g, (ref) => String(num(ref))); if (!/^[\d.\s+*/()-]+$/.test(sum)) throw new Error(`${rec.file}: cannot work out "${x}"`); return Function(`return (${sum})`)(); }; return Math.abs(value(a) / value(b) - 1) > 0.05; }).map(([a, b]) => `its words say ${a} equals ${b}, and that is no longer so`);
  return out;
}

const BANNED = /\u2014|open[- ]source-app|quelloffene App/i;
// what a page must have before it goes out. a price typed by hand would not follow the vendor, so none may be
export function problems(raw, page, { builtPaths }) {
  const out = [], say = (t) => out.push(`${raw.path}: ${t}`), all = JSON.stringify([raw.title, raw.description, raw.h1, raw.answer, raw.sections, raw.faq]);
  if (!raw.path.startsWith(`/${raw.lang}/`)) say(`its address must start with /${raw.lang}/`);
  if (page.title.length < 30 || page.title.length > 65) say(`title is ${page.title.length} characters (30 to 65)`);
  if (page.description.length < 70 || page.description.length > 165) say(`description is ${page.description.length} characters (70 to 165)`);
  if (BANNED.test(all)) say('an em dash or a banned word');
  const typed = all.replace(/\{\{[^}]+\}\}/g, '').match(/(?:US\$|R\$|[$€]) ?\d[\d.,]*|\d[\d.,]* ?(?:[$€]|US-Dollar|Euro\b|dólares|reais)/);
  if (typed && !(raw.typed || []).some((t) => t.text === typed[0])) say(`"${typed[0]}" is typed; name the value in seo/facts/plans.json`);
  if (/\{\{|\[\^[a-z]/.test(JSON.stringify([page.answer, page.sections, page.faq]))) say('a mark was not filled in');
  if (!page.sources.length) say('no sources');
  if (raw.en && !builtPaths.has(raw.en)) say(`its english page ${raw.en} is not built`);
  for (const [, to] of JSON.stringify([page.answer, page.sections, page.faq]).matchAll(/\]\((\/[^)#"?\\]*)/g)) if (!builtPaths.has(to)) say(`links to ${to}, which is not a page`);
  for (const b of page.broken) say(b);
  return out;
}
