// the plan pages' numbers. records never type a price: they name it ({{claude.pro.month}}) and it is filled in from
// seo/facts/plans.json, so words, tables, sums and the csv always agree. sources are named too ([^claude-pricing]) and
// numbered here in the order a page uses them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIST_PRICES, listPriceFor } from '../../../../server/model-prices.ts';
import { entries } from './read.mjs';

// today where the site is built (seo/quality.mjs has the same one, and reads this file's pages)
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'facts', 'plans.json');
export const PLANS = JSON.parse(fs.readFileSync(file, 'utf8'));
const SIGN = { USD: '$', EUR: '€', CNY: '¥' };
const MONEY = new Set(['month', 'year', 'year_month', 'api_credit', 'intro_month', 'renew_month', 'upfront', 'in', 'out', 'cached', 'min_fee', 'code_day', 'code_month_low', 'code_month_high', 'code_day_top', 'pro_dollars', 'max_dollars', 'edu', 'team_rate', 'standalone', 'flash_peak_in', 'flash_peak_out', 'pro_peak_in', 'pro_peak_out']);

export const count = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
// whole amounts without cents, the rest with two; a price under ten cents keeps what it needs
export function money(v, currency = 'USD') {
  const s = Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: Math.abs(v) < 0.1 ? 3 : 2 });
  return `${SIGN[currency]}${s}`;
}
// names a plan used to have, for records that still use them
const WAS = { 'muse.paid': 'muse.power' };
const nowNamed = (ref) => { const [v, p, ...rest] = ref.split('.'), to = WAS[`${v}.${p}`]; return to ? [to, ...rest].join('.') : ref; };
export function plan(named) {
  const ref = nowNamed(named), [v, p] = ref.split('.'), found = PLANS.vendors[v]?.plans[p];
  if (!found) throw new Error(`plans.json has no plan ${ref}`);
  return { ref, id: p, vendorId: v, vendor: PLANS.vendors[v], ...found };
}
export const planName = (p, long = true) => { const n = p.name.toLowerCase(), v = p.vendor.name.toLowerCase(); return long && !n.startsWith('google ai') && p.vendorId !== 'openclaw' ? `${v} ${n}` : n; };
// claude.pro.month, claude.facts.weekly, claude.models.opus.in
export function entry(named) {
  const ref = nowNamed(named), parts = ref.split('.'), v = PLANS.vendors[parts[0]];
  const e = parts[1] === 'facts' ? v?.facts[parts[2]] : parts[1] === 'models' ? v?.models[parts[2]]?.[parts[3]] : v?.plans[parts[1]]?.[parts[2]];
  if (!e || typeof e !== 'object') throw new Error(`plans.json has no value ${ref}`);
  return e;
}
const fieldOf = (ref) => ref.split('.').at(-1);
const currencyOf = (ref) => { const [v, p] = ref.split('.'); return PLANS.vendors[v].plans[p]?.currency || 'USD'; };
const siblings = (ref, text) => text.replace(/\{(\w+)\}/g, (_, f) => show([...ref.split('.').slice(0, -1), f].join('.')));
export function show(ref) {
  const e = entry(ref);
  if (e.value === null) throw new Error(`${ref} is not published, so no sentence can use it`);
  return typeof e.value === 'number' ? (MONEY.has(fieldOf(ref)) ? money(e.value, currencyOf(ref)) : count(e.value)) : siblings(ref, e.value);
}
export const num = (ref) => { const v = entry(ref).value; if (typeof v !== 'number') throw new Error(`${ref} is not a number`); return v; };
// what a year costs when it is paid by the year, or null
export const yearly = (p) => (p.year?.value ?? (p.year_month?.value != null ? p.year_month.value * 12 : null));
// usage next to the vendor's own base plan (1), where the vendor states a multiple
export function relative(p) { const x = p.usage_x?.value ?? 1; return p.usage_of ? x * relative(plan(`${p.vendorId}.${p.usage_of}`)) : x; }

// ---- api prices ----
// the models vendors sell today come from plans.json, read daily; older ones the app still prices come from the app's own
// list (server/model-prices.ts), with the day that list was read
export function models() {
  const now = Object.values(PLANS.vendors).flatMap((v) => Object.values(v.models).map((m) => ({ id: m.id, name: m.name, vendor: v.name, in: m.in.value, cached: m.cached.value, out: m.out.value, ...(m.long ? { long: { over: m.long.over_k.value * 1000, in: m.long.in.value, cached: m.long.cached.value, out: m.long.out.value } } : {}), source: m.in.source, checked: [m.in, m.cached, m.out].map((e) => e.checked).sort()[0] })));
  const have = new Set(now.map((m) => m.id));
  const older = ['gpt-5.5', 'gpt-5.4-mini', 'claude-haiku-4-5', 'gemini-2.5-pro', 'gemini-3.8-flash', 'grok-4.5', 'minimax-m3'].filter((id) => LIST_PRICES[id] && !have.has(id)).map((id) => {
    const p = listPriceFor(id);
    return { id, name: id.replaceAll('-', ' ').replace('4 5', '4.5'), vendor: null, in: p.inputPerMillion, cached: p.cachedInputPerMillion ?? p.inputPerMillion, out: p.outputPerMillion, url: LIST_PRICES[id].source, checked: LIST_PRICES[id].asOf };
  });
  return { now, older };
}
export const model = (id) => { const { now, older } = models(), m = [...now, ...older].find((x) => x.id === id); if (!m) throw new Error(`no api price for ${id}`); return m; };
// the jobs the sums use. they are examples we chose, not measurements, and every page that uses them says so. prompt is the
// longest single prompt in the job: some models charge a higher rate for the whole request once a prompt is long
export const JOBS = {
  question: { name: 'one chat question', input: 3000, cached: 0, output: 600, prompt: 3000 },
  briefing: { name: 'one morning briefing', input: 150000, cached: 0.8, output: 3000, prompt: 150000 },
  coding: { name: 'one hour of a coding agent', input: 3000000, cached: 0.92, output: 40000, prompt: 90000 },
};
export const isLong = (m, job) => Boolean(m.long && job.prompt > m.long.over);
export const jobCost = (m, job) => { const r = isLong(m, job) ? m.long : m; return (job.input * (1 - job.cached) * r.in + job.input * job.cached * r.cached + job.output * r.out) / 1e6; };

// ---- records ----
const FN = {
  // the month a vendor's prices were last read in full, for titles: {{asof claude}} is "December 2026"
  asof: (v) => new Date(`${oldest(Object.keys(PLANS.vendors[v].plans).map((id) => planRead(plan(`${v}.${id}`))))}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  // five coding hours, forty coding hours: {{hours claude-opus-5-6 40}}
  hours: (id, n) => jobMoney(jobCost(model(id), JOBS.coding) * Number(n)),
  year12: (p) => money(plan(p).month.value * 12, plan(p).currency),
  peryear: (p) => { const x = plan(p); return money(Math.round(yearly(x) / 12 * 100) / 100, x.currency); },
  yearly: (p) => money(yearly(plan(p)), plan(p).currency),
  save: (p) => { const x = plan(p); return money(Math.round((x.month.value * 12 - yearly(x)) * 100) / 100, x.currency); },
  savepct: (p) => { const x = plan(p); return `${Math.round((1 - yearly(x) / (x.month.value * 12)) * 100)}%`; },
  months: (p) => String(Math.ceil(yearly(plan(p)) / plan(p).month.value)),
  diff: (a, b) => money(Math.round((num(a) - num(b)) * 100) / 100, currencyOf(a)),
  // what the step from one monthly plan to the next costs over twelve months: {{diff12 chatgpt.plus.month chatgpt.go.month}}
  diff12: (a, b) => money(Math.round((num(a) - num(b)) * 1200) / 100, currencyOf(a)),
  sum: (...r) => money(Math.round(r.reduce((t, x) => t + num(x), 0) * 100) / 100, currencyOf(r[0])),
  times: (a, k) => money(num(a) * Number(k), currencyOf(a)),
  ratio: (a, b) => count(Math.round(num(a) / num(b) * 10) / 10),
  per: (a, b) => count(Math.round(num(a) / num(b))),
  gap: (p) => count(plan(p).credits.value - plan(p).base_credits.value),
  share: (a, b) => `${Math.round(num(a) / num(b) * 100)}%`,
  part: (price, a, b) => money(Math.round(num(price) * num(a) / num(b) * 100) / 100, currencyOf(price)),
  down: (a, b) => count(Math.floor(num(a) / num(b))),
  // one zapier task, a thousand n8n runs: the yearly rate spread over what a month includes
  cents: (p) => { const x = plan(p); return `${count(Math.round(x.year_month.value / x.tasks.value * 1000) / 10)} cents`; },
  thousand: (p) => count(plan(p).runs_k.value * 1000),
  perk: (p) => { const x = plan(p); return money(Math.round(x.year_month.value / x.runs_k.value * 100) / 100, x.currency); },
  runs: (id, times) => jobMoney(jobCost(model(id), JOBS.briefing) * Number(times)),
  topups: () => [5, 15, 20, 100].map((v) => { const fee = Math.max(v * num('openrouter.standard.fee_pct') / 100, num('openrouter.facts.min_fee')); return `| ${money(v)} | ${money(Math.round(fee * 100) / 100)} | ${count(Math.round(fee / v * 1000) / 10)}% |`; }).join('\n'),
  up: (a, b) => count(Math.ceil(num(a) / num(b))),
  up1: (id, job, p) => count(Math.floor(num(p) / jobCost(model(id), JOBS[job])) + 1),
  ultra20: () => count(relative(plan('gemini.ultra_20x'))),
  // minutes a month, and a week, that a price must save someone whose hour is worth so much
  mins: (price, hour) => count(Math.round(num(price) / hour * 60)),
  minsweek: (price, hour) => count(Math.round(num(price) / hour * 60 / 4.33)),
  left: (day, days, price) => money(num(day) * Number(days) - num(price)),
  // the extra coding hours that the step from claude pro to max would buy at api prices
  extra: (id) => count(Math.floor((num('claude.max.month') - num('claude.pro.month')) / jobCost(model(id), JOBS.coding))),
  withhours: (price, id, hours) => money(Math.round((num(price) + Number(hours) * jobCost(model(id), JOBS.coding)) * 100) / 100),
  // a github ai credit is one cent of model use
  credithours: (p, id) => count(Math.floor(plan(p).credits.value / 100 / jobCost(model(id), JOBS.coding))),
  // how much more a long prompt costs, and where long starts: {{longrate claude haiku}}, {{longfrom claude haiku}}
  longrate: (v, m) => { const x = PLANS.vendors[v].models[m]; return count(Math.round(x.long.in.value / x.in.value * 10) / 10); },
  longfrom: (v, m) => count(PLANS.vendors[v].models[m].long.over_k.value * 1000),
  perday: (a) => money(Math.round(num(a) / 30 * 100) / 100, currencyOf(a)),
  job: (id, job) => jobMoney(jobCost(model(id), JOBS[job])),
  jobs: (id, job, p) => count(Math.floor(num(p) / jobCost(model(id), JOBS[job]))),
};
export const jobMoney = (v) => (v < 0.01 ? 'under a cent' : money(Math.round(v * 100) / 100));
// {{until 2027-01-03 a sentence that is true only until then}} leaves the page by itself on that day
const fill = (s, today = localDay()) => s.replace(/ ?\{\{until (\d{4}-\d{2}-\d{2}) ([^}]+)\}\}/g, (all, day, words) => (today < day ? `${all[0] === ' ' ? ' ' : ''}${words}` : '')).replace(/\{\{([^}]+)\}\}/g, (_, body) => {
  const [head, ...args] = body.trim().split(/\s+/);
  if (head === 'quote') return `"${entry(args[0]).quote ?? entry(args[0]).value}"[^${entry(args[0]).source}]`;
  if (Object.hasOwn(FN, head)) return FN[head](...args);
  return show(head);
});
const deep = (v, f) => (typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map((x) => deep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : v);

export const DUSK_SOURCES = {
  'dusk-billing': { label: 'dusk bot docs: account and billing', url: '/docs/account-and-billing' },
  'dusk-start': { label: 'dusk bot docs: getting started', url: '/docs/getting-started' },
  'dusk-cloud': { label: 'dusk bot docs: dusk cloud', url: '/docs/dusk-cloud' },
  'dusk-faq': { label: 'dusk bot docs: faq', url: '/docs/faq' },
};
const oldest = (days) => days.filter(Boolean).sort()[0] || null;
// the day a source page was last read in full: the oldest day among its values
export const sourceRead = (id) => oldest(entries(PLANS).filter(({ entry: e }) => e.source === id).map(({ entry: e }) => e.checked));

// every entry a page's tables use, so its sources, dates and last change follow from the data
export function shownEntries(r) {
  const out = [], plans = (list) => list.forEach((ref) => Object.values(plan(ref)).forEach((e) => { if (e && typeof e === 'object' && e.source) out.push(e); }));
  const vendor = (v) => { if (!PLANS.vendors[v]) throw new Error(`${r.file || r.path}: no vendor ${v}`); return PLANS.vendors[v]; };
  for (const { show: s } of r.sections || []) if (s) {
    if (s.plans) plans(s.plans);
    if (s.facts) out.push(...s.facts.map(([ref]) => entry(ref)));
    if (s.models) out.push(...s.models.map((id) => Object.values(PLANS.vendors).flatMap((v) => Object.values(v.models)).find((m) => m.id === id)?.in).filter(Boolean));
    if (s.vendors) for (const v of s.vendors) out.push(...vendor(v).changes.map((c) => c.what));
  }
  return out;
}

// a sentence like "max gives the same use per dollar" is true only while its numbers are. a record lists such claims under
// "holds" as two sums that must stay equal (within 5%); one that no longer does stops the page until its words are rewritten
export function brokenClaims(rec, vendors = PLANS.vendors) {
  const value = (expr) => {
    const sum = expr.replace(/[a-z]\w*(?:\.\w+){2,3}/g, (ref) => { const [v, a, b, c] = ref.split('.'), x = vendors[v], e = a === 'facts' ? x?.facts[b] : a === 'models' ? x?.models[b]?.[c] : x?.plans[a]?.[b]; if (typeof e?.value !== 'number') throw new Error(`${rec.path}: holds names ${ref}, which is not a number`); return String(e.value); });
    if (!/^[\d.\s+*/()-]+$/.test(sum)) throw new Error(`${rec.path}: cannot work out "${expr}"`);
    return Function(`return (${sum})`)();
  };
  return (rec.holds || []).filter(([a, b]) => Math.abs(value(a) / value(b) - 1) > 0.05).map(([a, b]) => `its words say ${a} equals ${b}, and that is no longer so`);
}

// a record as written becomes a record as shown: numbers filled in, sources numbered, dates taken from the data
export function resolvePlanRecord(rec) {
  const r = deep(rec, (s) => fill(s)), order = [];
  const number = (id) => { if (!DUSK_SOURCES[id] && !PLANS.sources[id]) throw new Error(`${rec.path}: no source called ${id}`); if (!order.includes(id)) order.push(id); return order.indexOf(id) + 1; };
  const cite = (s) => s.replace(/\[\^([a-z][a-z0-9-]*)\]/g, (_, id) => `[^${number(id)}]`);
  for (const k of ['answer', 'sections', 'faq', 'verdict', 'mistakes', 'decide']) if (r[k]) r[k] = deep(r[k], cite);
  const used = shownEntries(r);
  for (const e of used) number(e.source);
  r.srcIds = order;
  r.sources = order.map((id) => (DUSK_SOURCES[id] ? { ...DUSK_SOURCES[id] } : { label: PLANS.sources[id].label, url: PLANS.sources[id].url, checked: sourceRead(id) }));
  // the page changed when someone edited its words or when a value on it changed, not when a value was only read again
  const changed = used.flatMap((e) => (e.history || []).map((h) => h.until)).sort().at(-1);
  r.updated = [rec.updated, changed].filter(Boolean).sort().at(-1);
  r.broken = brokenClaims(rec);
  r.dataKey = used.map((e) => [e.value, e.quote]);
  return r;
}

// ---- the csv ----
const cell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export function allPlans() { return Object.entries(PLANS.vendors).flatMap(([v, x]) => Object.keys(x.plans).map((id) => plan(`${v}.${id}`))); }
export const planRead = (p) => oldest(Object.values(p).map((e) => (e && typeof e === 'object' && e.source ? e.checked : null)));
export const planSource = (p) => PLANS.sources[[p.month, p.year_month, p.intro_month, p.usage].find((e) => e?.source).source];
export const usageOf = (p) => (p.usage?.value ? siblings(`${p.ref}.usage`, p.usage.value) : null);
export const toolOf = (p) => (p.tool?.value ? siblings(`${p.ref}.tool`, p.tool.value) : null);
export function plansCsv() {
  const head = ['vendor', 'plan', 'for', 'currency', 'price_month', 'price_year', 'price_month_paid_yearly', 'min_seats', 'max_seats', 'usage', 'coding_tool', 'runs_in_dusk_bot', 'source', 'last_read'];
  const rows = allPlans().map((p) => { const y = yearly(p); return [p.vendor.name, p.name, p.kind, p.currency, p.month?.value ?? p.renew_month?.value, y, y === null ? null : Math.round(y / 12 * 100) / 100, p.min_seats?.value, p.max_seats?.value, usageOf(p), toolOf(p), DUSK[p.dusk][0], planSource(p).url, planRead(p)]; });
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n';
}
// whether a bot in dusk bot can think with the plan (seo/facts/dusk.md; nothing else may be claimed here)
export const DUSK = {
  'claude-code': ['yes', 'yes, signed in to claude code'], codex: ['yes', 'yes, signed in to codex'], copilot: ['yes', 'yes, signed in to copilot cli'], opencode: ['yes', 'yes, through opencode'],
  grok: ['yes', 'yes, with your own sign-in'], google: ['yes, on google\'s terms', 'yes, with your own sign-in; google\'s terms decide'], 'api-key': ['yes', 'yes, with an api key'], unconfirmed: ['not confirmed', 'not confirmed'], no: ['no', 'no'],
};
