// the tables, sums and change lists of the ai plan pages, all drawn from seo/facts/plans.json (plans/data.mjs). a section
// of a record may name one of these under "show"; its own words follow it. templates.mjs hands over its small helpers
import { PLANS, DUSK, JOBS, allPlans, count, entry, isLong, jobCost, jobMoney, model, models, money, plan, planName, planRead, planSource, relative, toolOf, usageOf, yearly } from './data.mjs';
import { entries } from './read.mjs';
import { AGENTS } from './agents.mjs';

const NONE = 'not published';
// the sums behind the small tools. public/landing/plans.js does the same ones in the page; seo/test/plans.test.mjs holds the
// two together
export function fitVerdict(used, days) {
  const week = used / days * 7, lasts = week <= 100;
  return { lasts, week: `${count(Math.round(week))}% of its week`, end: lasts ? 'lasts the week' : `runs out on day ${Math.max(1, Math.ceil(Math.round(70000 / week) / 100))}` };
}
export function nextTo(v, plans) {
  const under = plans.filter(([, p]) => p < v).at(-1), over = plans.find(([, p]) => p >= v);
  return !under ? `less than ${over[0]}` : !over ? `more than ${under[0]}` : `more than ${under[0]}, less than ${over[0]}`;
}
export function teamBill([sm, sy, tm, ty, min, max, ey, emin], a, b, use) {
  const n = a + b, cash = (v) => money(Math.round(v * 100) / 100), no = n < min ? [`needs ${min} ${min === 1 ? 'seat' : 'seats'} or more`, '-'] : max && n > max ? [`over the ${max} seat limit`, '-'] : null;
  const m = a * sm + b * tm, y = a * sy + b * ty, e = Math.max(n, emin) * ey + n * use * 12;
  return [no || [cash(m), cash(m * 12)], no || [cash(y / 12), cash(y)], [`${cash(e / 12)}${n < emin ? ` (pays for ${emin} seats)` : ''}`, cash(e)]];
}
export function worth(price, hour, mins) {
  const gain = hour * mins / 60 * 52 / 12 - price;
  return [hour > 0 ? count(Math.ceil(price * 12 / 52 / hour * 60)) : '-', gain >= 0 ? `${money(Math.round(gain))} a month` : `${money(Math.round(-gain))} short`];
}
export function planBlocks({ esc, table, srcRefs, day }) {
  const short = (iso) => `<time datetime="${iso}">${day(iso).replace(/ ([a-z]{3})[a-z]* /, ' $1 ')}</time>`;
  // the last full read of the prices. a single fact added by hand on a later day must not make every price look old
  const newest = entries({ vendors: Object.fromEntries(Object.entries(PLANS.vendors).map(([k, v]) => [k, v.plans])) }).map(({ entry: e }) => e.checked).sort().at(-1);
  // a value last read before the newest read carries its own day, right beside it
  const dated = (html, ...list) => { const old = list.filter((e) => e?.checked && e.checked < newest).map((e) => e.checked).sort()[0]; return old ? `${html} <small>(read ${short(old)})</small>` : html; };
  const none = (e) => (e?.note ? esc(e.note) : NONE);
  const COLS = {
    month: ['a month', (p) => (p.month?.value != null ? dated(p.month.value === 0 ? 'free' : money(p.month.value, p.currency), p.month) : none(p.month))],
    year: ['paid yearly', (p) => { if (p.month?.value === 0) return '-'; const y = yearly(p), e = p.year?.value != null ? p.year : p.year_month; if (y === null) return p.year?.note || p.year_month?.note ? esc((p.year || p.year_month).note) : NONE; return dated(`${money(y, p.currency)} a year (${money(Math.round(y / 12 * 100) / 100, p.currency)} a month)`, e); }],
    usage: ['usage', (p) => (p.usage ? dated(esc(usageOf(p)), p.usage) : NONE)],
    tool: ['coding tool', (p) => (p.tool ? (p.tool.value ? dated(esc(toolOf(p)), p.tool) : esc(p.tool.note)) : 'none')],
    seats: ['seats', (p) => { const a = p.min_seats?.value, b = p.max_seats?.value; return dated(a && b ? `${a} to ${b}` : a ? `${a} or more` : b ? `up to ${b}` : p.kind === 'seat' || p.kind === 'team' ? NONE : 'one person', p.min_seats, p.max_seats); }],
    credits: ['credits a month', (p) => (p.credits?.value ? dated(count(p.credits.value), p.credits) : none(p.credits))],
    api: ['api credit a month', (p) => (p.api_credit ? dated(money(p.api_credit.value), p.api_credit) : 'none')],
    first: ['first 24 months', (p) => (p.intro_month ? dated(`${money(p.intro_month.value)} a month, ${money(p.upfront.value)} up front`, p.intro_month) : '-')],
    renew: ['after that', (p) => (p.renew_month ? dated(`${money(p.renew_month.value)} a month`, p.renew_month) : '-')],
    dusk: ['runs in dusk bot', (p) => esc(DUSK[p.dusk][1])],
    read: ['last read', (p) => short(planRead(p))],
  };
  // the sources behind a plan, by their number on the page
  const refs = (r, p) => !r.srcIds ? '' : srcRefs([...new Set(Object.values(p).filter((e) => e && typeof e === 'object' && e.source).map((e) => r.srcIds.indexOf(e.source) + 1))].sort((a, b) => a - b));
  const oneRef = (r, id) => !r.srcIds ? '' : srcRefs([r.srcIds.indexOf(id) + 1]);
  const label = (r, h) => esc(h || r.h1);

  const BLOCKS = {
    // plans down the side, facts across
    plans: (r, s, h) => { const list = s.plans.map(plan), mixed = new Set(list.map((p) => p.vendorId)).size > 1; return table(['plan', ...s.cols.map((c) => COLS[c][0])], list.map((p) => [esc(planName(p, mixed)) + refs(r, p), ...s.cols.map((c) => COLS[c][1](p))]), label(r, h)); },
    // two or three plans side by side
    versus: (r, s, h) => { const list = s.plans.map(plan), mixed = new Set(list.map((p) => p.vendorId)).size > 1; return table(['', ...list.map((p) => esc(planName(p, mixed)) + refs(r, p))], s.cols.map((c) => [COLS[c][0], ...list.map((p) => COLS[c][1](p))]), label(r, h)); },
    // the vendor's rules in the vendor's words, each with its page and the day it was read there
    facts: (r, s, h) => table([esc(s.head || 'the rule'), 'in their words', 'last read'], s.facts.map(([ref, name]) => { const e = entry(ref); return [esc(name) + oneRef(r, e.source), typeof e.value === 'number' ? count(e.value) : `"${esc(e.quote ?? e.value)}"`, short(e.checked)]; }), label(r, h)),
    // usage bought per dollar, next to the vendor's base plan
    value: (r, s, h) => { const list = s.plans.map(plan), base = list[0], unit = (p) => relative(p) / p.month.value; return table(['plan', 'a month', `usage, next to ${esc(planName(base, false))}`, 'usage for each dollar'], list.map((p) => { const k = unit(p) / unit(base), x = relative(p) / relative(base); return [esc(planName(p, false)) + refs(r, p), money(p.month.value), `${count(Math.round(x * 100) / 100)}x`, Math.abs(k - 1) < 0.005 ? (p === base ? 'the base' : 'the same') : `${count(Math.round(k * 100) / 100)}x`]; }), label(r, h)); },
    // credits for each dollar
    credits: (r, s, h) => table(['plan', 'a month', 'credits a month', 'credits for each dollar'], s.plans.map(plan).map((p) => [esc(planName(p, false)) + refs(r, p), money(p.month.value, p.currency), count(p.credits.value), count(Math.round(p.credits.value / p.month.value))]), label(r, h)),
    // how many of each job the plan's price would buy at api prices
    breakeven: (r, s, h) => { const p = plan(s.plans[0]); return table(['model', ...Object.values(JOBS).map((j) => `${j.name}, by api`), ...Object.values(JOBS).slice(1).map((j) => `${j.name.replace(/^one /, '')}s for ${money(p.month.value)}`).map((t) => t.replace('hour of a coding agents', 'coding hours').replace('morning briefings', 'briefings'))], s.models.map((id) => { const m = model(id); return [esc(m.name) + (m.source ? oneRef(r, m.source) : ''), ...Object.values(JOBS).map((j) => `${jobMoney(jobCost(m, j))}${isLong(m, j) ? ` ${LONG}` : ''}`), ...Object.values(JOBS).slice(1).map((j) => count(Math.floor(p.month.value / jobCost(m, j))))]; }), label(r, h)) + jobNote(); },
    // api prices for a million tokens
    rates: (r, s, h) => table(['model', 'input', 'cached input', 'output', 'last read'], s.models.map((id) => { const m = model(id); return [esc(m.name) + (m.source ? oneRef(r, m.source) : ''), money(m.in), money(m.cached), money(m.out), short(m.checked)]; }), label(r, h)),
    // a year of seats for a team of each size
    seats: (r, s, h) => table(['people', ...s.plans.map(plan).map((p) => `${esc(planName(p))}, a year`)], s.sizes.map((n) => [String(n), ...s.plans.map(plan).map((p) => { const a = p.min_seats?.value, b = p.max_seats?.value; const pay = Math.max(n, a || 1); return b && n > b ? `over the ${b} seat limit` : `${money(yearly(p) * pay, p.currency)}${pay > n ? ` (pays for ${pay} seats)` : ''}`; })]), label(r, h)),
    // dated changes: what the vendor announced, then every value our own record has seen change
    changes: (r, s, h) => {
      const said = s.vendors.flatMap((v) => PLANS.vendors[v].changes.map((c) => [c.date, esc(PLANS.vendors[v].name.toLowerCase()), `"${esc(c.what.value)}"${oneRef(r, c.what.source)}`]));
      const seen = entries({ vendors: PLANS.vendors }).filter(({ ref, entry: e }) => s.vendors.includes(ref.split('.')[0]) && e.history?.length && e.read).flatMap(({ ref, entry: e }) => e.history.map((x, i) => [x.until, esc(PLANS.vendors[ref.split('.')[0]].name.toLowerCase()), `${esc(nameOf(ref))}: from ${esc(count(x.value))} to ${esc(count((e.history[i + 1] || e).value))}`]));
      const rows = [...said, ...seen].sort((a, b) => b[0].localeCompare(a[0]));
      const when = (d) => (d.length === 7 ? day(`${d}-01`).replace(/^\d+ /, '') : short(d));
      return `${rows.length ? table(['when', 'who', 'what changed'], rows.map(([d, ...x]) => [when(d), ...x]), label(r, h)) : ''}<p class="seo-fact">our own record of these prices starts on 28 december 2026. ${seen.length ? '' : 'nothing here has changed since. '}when one does, the old value stays here with its dates.</p>`;
    },
    calc: (r, s, h) => calculator(r, s, h),
    // the small tools: a full table for the numbers they start with, which plans.js works out again for yours
    fit: (r, s, h) => {
      const list = s.plans.map(plan), now = list[0], used = s.used, days = s.days;
      const verdict = (p) => fitVerdict(used * relative(now) / relative(p), days);
      const best = list.find((p) => verdict(p).lasts);
      return tool('fit', r, h, s.note, `<label>the plan you have now<select name="now">${list.map((p) => `<option value="${relative(p)}">${esc(planName(p, false))}, ${money(p.month.value)} a month</option>`).join('')}</select></label>${field('used', 'weekly usage used so far, in percent', used, 100, 1)}${field('days', 'days since your weekly reset', days, 7, 0.5)}`,
        ['plan', 'a month', 'a week at your pace', 'what happens'], list.map((p) => { const v = verdict(p); return `<tr data-x="${relative(p)}" data-name="${esc(planName(p, false))}" data-price="${money(p.month.value)}"><th scope="row">${esc(planName(p, false))}${refs(r, p)}</th><td>${money(p.month.value)}</td><td data-week>${v.week}</td><td data-end>${v.end}</td></tr>`; }),
        best ? `cheapest plan that lasts the week: ${esc(planName(best, false))}, ${money(best.month.value)} a month.` : 'no plan here lasts the week at this pace.');
    },
    hours: (r, s, h) => {
      const job = JOBS.coding, list = s.models.map(model), plans = s.plans.map(plan).sort((a, b) => a.month.value - b.month.value), n = s.hours;
      return tool('hours', r, h, s.note, `${field('hours', 'hours of coding a month', n, 744, 1)}${field('input', 'million tokens read in an hour', job.input / 1e6, 1000, 0.1)}${field('cached', 'percent of those from cache', job.cached * 100, 100, 1)}${field('output', 'thousand tokens written in an hour', job.output / 1e3, 10000, 1)}`,
        ['model', 'one hour by api', 'your month by api', 'next to a plan'], list.map((m) => { const one = jobCost(m, job); return `<tr data-in="${m.in}" data-cached="${m.cached}" data-out="${m.out}"><th scope="row">${esc(m.name)}${m.source ? oneRef(r, m.source) : ''}</th><td data-one>${jobMoney(one)}</td><td data-all>${jobMoney(one * n)}</td><td data-next>${nextTo(one * n, plans.map((p) => [planName(p, new Set(plans.map((x) => x.vendorId)).size > 1), p.month.value]))}</td></tr>`; }),
        `shown for ${count(n)} hours a month.`, ` data-plans="${esc(JSON.stringify(plans.map((p) => [planName(p, new Set(plans.map((x) => x.vendorId)).size > 1), p.month.value])))}"`);
    },
    team: (r, s, h) => {
      const [std, top, ent] = s.plans.map(plan), a = s.standard, b = s.premium, use = s.use;
      const attrs = ` data-team="${[std.month.value, yearly(std), top.month.value, yearly(top), std.min_seats.value, std.max_seats?.value || 0, ent ? yearly(ent) : 0, ent ? ent.min_seats.value : 0].join(',')}"`;
      const [m, y, e] = teamBill([std.month.value, yearly(std), top.month.value, yearly(top), std.min_seats.value, std.max_seats?.value || 0, ent ? yearly(ent) : 0, ent ? ent.min_seats.value : 0], a, b, use);
      const kind = std.name.toLowerCase().split(',')[0], row = (id, name, x, src) => `<tr data-row="${id}"><th scope="row">${esc(name)}${src}</th><td data-month>${x[0]}</td><td data-year>${x[1]}</td></tr>`;
      return tool('team', r, h, s.note, `${field('standard', 'standard seats', a, 10000, 1)}${field('premium', 'premium seats', b, 10000, 1)}${ent ? field('use', 'usage per person a month on enterprise, in dollars', use, 100000, 10) : ''}`,
        ['how you pay', 'a month', 'a year'], [row('monthly', `${kind}, billed monthly`, m, refs(r, std)), row('yearly', `${kind}, billed yearly`, y, ''), ...(ent ? [row('enterprise', 'enterprise seats and usage', e, refs(r, ent))] : [])],
        `shown for ${a} standard and ${b} premium seats.`, attrs);
    },
    // coding agents side by side, from seo/facts/agents.json, with the maker's pages it was read from under it
    agents: (r, s, h) => {
      const list = s.rows[0].of.map((id) => AGENTS[id]), field = (row) => row.fact.replace(/^agents\./, ''), seen = new Set();
      const from = list.map((a) => { const links = s.rows.map((row) => a.facts[field(row)]).filter((f) => f.source && !seen.has(f.source) && seen.add(f.source)).map((f) => `<a href="${esc(f.source)}" rel="nofollow noopener">${esc(f.label.toLowerCase().replace(/^.*?: /, ''))}</a>`); return links.length ? `<li>${esc(a.name.toLowerCase())}: ${links.join(', ')}</li>` : ''; }).filter(Boolean);
      const oldest = list.flatMap((a) => s.rows.map((row) => a.facts[field(row)].checked)).filter(Boolean).sort()[0];
      return `${table(['', ...list.map((a) => esc(a.name.toLowerCase()))], s.rows.map((row) => [esc(row.label), ...list.map((a) => esc(a.facts[field(row)].value ?? 'the maker does not say'))]), label(r, h))}<details class="plan-how"><summary>where this was read</summary><ul><li>on the makers' own pages, last read ${short(oldest)}</li>${from.join('')}</ul></details>`;
    },
    worth: (r, s, h) => {
      const list = s.plans.map(plan), hour = s.hour, mins = s.mins;
      return tool('worth', r, h, s.note, `${field('hour', 'what an hour of your time is worth, in dollars', hour, 10000, 1)}${field('mins', 'minutes the plan saves you in a week', mins, 2400, 1)}`,
        ['plan', 'a month', 'minutes a week that cover it', 'left over at your numbers'], list.map((p) => { const w = worth(p.month.value, hour, mins); return `<tr data-price="${p.month.value}"><th scope="row">${esc(planName(p))}${refs(r, p)}</th><td>${money(p.month.value)}</td><td data-need>${w[0]}</td><td data-left>${w[1]}</td></tr>`; }),
        `shown for $${count(hour)} an hour and ${count(mins)} minutes saved a week.`);
    },
  };
  const field = (name, text, value, max, step) => `<label>${text}<input type="number" name="${name}" min="0" max="${max}" step="${step}" value="${value}" inputmode="decimal"></label>`;
  // one form over one table. the line under it says what the table shows now, for eyes and screen readers alike
  const tool = (id, r, h, note, fields, heads, rows, line, attrs = '') => `<form class="calc plan-calc" data-calc="${id}" autocomplete="off"${attrs}><p class="calc-note">${esc(note)}</p><div class="calc-grid">${fields}</div></form><noscript><p class="seo-fact">the form for your own numbers needs javascript. the table shows an example.</p></noscript>
<div class="table plan-out" role="region" aria-label="${label(r, h)}" tabindex="0"><table class="stack"><thead><tr>${heads.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => { let i = 0; return row.replace(/<td/g, () => `<td data-label="${heads[++i]}"`); }).join('')}</tbody></table></div>
<p class="seo-fact plan-line" data-calc-note aria-live="polite">${line}</p>`;
  const nameOf = (ref) => { const [v, p, f] = ref.split('.'); return p === 'facts' || p === 'models' ? ref.split('.').slice(2).join(' ').replaceAll('_', ' ') : `${planName(plan(`${v}.${p}`))}, ${(COLS[f]?.[0] || f).replaceAll('_', ' ')}`; };
  const LONG = '<small>(long prompt rate)</small>';
  // models that charge more once a prompt is long, said once under every sum
  const longNote = () => { const by = new Map(); for (const m of models().now) if (m.long) by.set(m.long.over, [...(by.get(m.long.over) || []), m.name]); return [...by].sort((a, b) => a[0] - b[0]).map(([over, names]) => `${names.join(', ')} past ${count(over)} tokens`).join('; '); };
  const jobNote = () => `<details class="plan-how"><summary>what the sums assume</summary><ul>${Object.values(JOBS).map((j) => `<li>${esc(j.name)}: ${count(j.input)} tokens in${j.cached ? `, ${Math.round(j.cached * 100)}% of them read from cache` : ''}, ${count(j.output)} out. longest prompt ${count(j.prompt)}</li>`).join('')}<li>some models charge more for the whole request when one prompt is long: ${esc(longNote())}. the sums use that rate where a job's longest prompt passes the line</li><li>cache writes, web search and other tool fees are left out, so a real bill is a little higher</li><li>these jobs are examples we chose, not measurements. yours will differ</li></ul></details>`;

  // the same work by api and by plan. every number is in the page as a table first; plans.js only lets you change the job
  function calculator(r, s, h) {
    const { now, older } = models(), job = JOBS.briefing, times = 30;
    const row = (m) => { const one = jobCost(m, job), all = one * times; return `<tr data-in="${m.in}" data-cached="${m.cached}" data-out="${m.out}"${m.long ? ` data-long="${m.long.over},${m.long.in},${m.long.cached},${m.long.out}"` : ''}><th scope="row">${esc(m.name)}${m.source && r.srcIds.includes(m.source) ? oneRef(r, m.source) : ''}</th><td><span data-one>${jobMoney(one)}</span>${m.long ? ` <small data-is-long${isLong(m, job) ? '' : ' hidden'}>(long prompt rate)</small>` : ''}</td><td data-all>${jobMoney(all)}</td>${s.plans.map(plan).map((p) => `<td data-plan="${p.month.value}">${count(Math.floor(p.month.value / one))}</td>`).join('')}<td>${short(m.checked)}</td></tr>`; };
    const heads = ['model', 'one run', 'a month of runs', ...s.plans.map(plan).map((p) => `runs for ${money(p.month.value)}`), 'price read'];
    return `<form class="calc plan-calc" data-calc="plans" autocomplete="off"><p class="calc-note">start from a job, then change the numbers to yours. nothing you type leaves your browser.</p>
<div class="plan-jobs" role="group" aria-label="start from a job">${Object.entries(JOBS).map(([id, j]) => `<button type="button" data-job="${id}" data-values="${j.input},${j.cached * 100},${j.output},${j.prompt}" aria-pressed="${j === job}">${esc(j.name.replace(/^one /, ''))}</button>`).join('')}</div>
<div class="calc-grid">${field('input', 'tokens read in one run', job.input, 100000000, 1000)}${field('cached', 'percent of those from cache', job.cached * 100, 100, 1)}${field('output', 'tokens written in one run', job.output, 10000000, 100)}${field('prompt', 'longest single prompt, in tokens', job.prompt, 10000000, 1000)}${field('times', 'runs a month', times, 100000, 1)}</div></form>
<div class="table plan-out" role="region" aria-label="${label(r, h)}" tabindex="0" aria-live="polite"><table><thead><tr>${heads.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${[...now, ...older].map(row).join('')}</tbody></table></div>
<p class="seo-fact" data-calc-note>shown for ${esc(job.name.replace(/^one /, 'a '))}, ${times} times a month: ${count(job.input)} tokens in, ${job.cached * 100}% of them from cache, ${count(job.output)} out, longest prompt ${count(job.prompt)}.</p>${jobNote()}`;
  }

  const dates = () => entries({ vendors: PLANS.vendors }).map(({ entry: e }) => e.checked).sort();
  // when the index was last read, said plainly: the day, and how many values are older than it
  function lastRead() {
    const all = dates(), late = all.filter((d) => d < newest).length;
    return `every value was read on its vendor's own page, as a visitor in the united states sees it. last read: <b>${short(newest)}</b>. ${late ? `${count(late)} of the ${count(all.length)} values could not be read again that day. they keep their older date, the oldest being ${short(all[0])}.` : `all ${count(all.length)} values were read that day.`}`;
  }
  const lowest = (p) => p.month?.value ?? (yearly(p) !== null ? yearly(p) / 12 : p.renew_month?.value ?? null);
  // the whole index, for the hub. plans.js makes the headings sort it; prices in another currency sort last, not converted
  function index(pagesByVendor) {
    const rows = allPlans().map((p) => { const at = pagesByVendor.get(p.vendorId), l = lowest(p), y = yearly(p), src = planSource(p); return `<tr><th scope="row" data-sort="${esc(`${p.vendor.name} ${p.name}`.toLowerCase())}">${at ? `<a href="${at}">${esc(p.vendor.name.toLowerCase())}</a>` : esc(p.vendor.name.toLowerCase())} ${esc(p.name.toLowerCase())}</th><td data-label="a month" data-sort="${l === null || p.currency !== 'USD' ? '' : l}"><span>${COLS.month[1](p)}</span></td><td data-label="paid yearly" data-sort="${p.currency === 'USD' ? y ?? '' : ''}"><span>${p.renew_month ? `${money(p.intro_month.value)} a month for 24 months, then ${money(p.renew_month.value)}` : COLS.year[1](p)}</span></td><td data-label="usage"><span>${COLS.usage[1](p)}</span></td><td data-label="runs in dusk bot" data-sort="${esc(DUSK[p.dusk][0])}"><span>${esc(DUSK[p.dusk][0])}</span></td><td data-label="last read" data-sort="${planRead(p)}"><span>${short(planRead(p))} · <a href="${esc(src.url)}" rel="nofollow noopener">source</a></span></td></tr>`; });
    return `<section class="wrap seo-hub seo plan-index" aria-labelledby="every-plan"><h2 id="every-plan">every plan, side by side</h2><p class="seo-fact">${lastRead()} <a href="/ai-plans.csv" download>download the table (csv)</a>. you may reuse it with a link to this page.</p>
<div class="table" role="region" aria-label="every ai plan" tabindex="0"><table class="stack" data-sortable><thead><tr>${['plan', 'a month', 'paid yearly', 'usage', 'runs in dusk bot', 'last read'].map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p class="seo-fact">list prices, as a visitor in the united states sees them. rows marked china are kimi's prices there, in yuan. n8n's are in euros. tax can come on top. "not published" means the vendor's public pages do not say. a price change goes in only after two separate reads agree, and the old price is kept.</p></section>`;
  }
  const dataset = (site) => ({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'AI plan prices and limits', description: `What ${new Set(allPlans().map((p) => p.vendorId)).size} AI products cost and allow: ${allPlans().length} plans with monthly and yearly prices, seats, usage limits in the vendor's terms, source pages and the day each was last read.`, url: `${site}/ai-plans`, isAccessibleForFree: true, dateModified: newest, temporalCoverage: `2026-12-28/${newest}`, spatialCoverage: 'United States', keywords: ['AI subscription prices', 'Claude pricing', 'ChatGPT pricing', 'AI usage limits'], variableMeasured: ['monthly price', 'yearly price', 'seats', 'usage limit'], creator: { '@type': 'Organization', '@id': `${site}/#organization`, name: 'dusk bot' }, distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${site}/ai-plans.csv` }] });
  // one line on tax for every plan page, so no record has to say it
  const taxLine = (r) => { const china = (r.sections || []).some((s) => (s.show?.plans || []).some((p) => plan(p).currency === 'CNY')); return `<p class="seo-fact seo-boiler">these are list prices, as a visitor in the united states sees them.${china ? ' prices in yuan are for china.' : ''} tax can come on top.</p>`; };
  return { taxLine, index, dataset, show: (r, s, h) => { if (!BLOCKS[s.t]) throw new Error(`${r.path}: no table called ${s.t}`); return BLOCKS[s.t](r, s, h); } };
}
