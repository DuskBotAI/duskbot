// how things are said. every sentence is made from that page's own numbers, and one with nothing to say is left out
import { MIN, DAY, lengthOf, monthStart, clean, freshOpen } from './facts.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[\u2014\u2013]/g, '-');
export const plain = (v) => String(v ?? '').replace(/[\u2014\u2013]/g, '-');
export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const two = (n) => String(n).padStart(2, '0');
export const iso = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
export const hm = (t) => { const d = new Date(t); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
export const dayName = (t, year = true) => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`; };
export const monthName = (m, year = true) => `${MONTHS[Number(m.slice(5, 7)) - 1]}${year ? ` ${m.slice(0, 4)}` : ''}`;
// written in utc; the page's script puts a day and time in the reader's own zone
export const date = (t, year = true) => `<time datetime="${iso(t)}" data-t="day">${dayName(t, year)}</time>`;
export const stamp = (t) => `<time datetime="${iso(t)}" data-t="full">${hm(t)} utc on ${dayName(t)}</time>`;
export const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
export const some = (a, n = 3) => (a.length <= n ? list(a) : `${a.slice(0, n - 1).join(', ')} and ${a.length - n + 1} more`);
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const num = (n) => n.toLocaleString('en-US');
export const count = (n) => (n >= 0 && n < 10 ? SMALL[n] : num(n));
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const its = (name) => `${name}'${/s$/i.test(name) ? '' : 's'}`;
export function span(min) {
  if (min === null || !Number.isFinite(min)) return '';
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) { const h = Math.floor(m / 60), r = m % 60; return r && h < 10 ? `${h} h ${r} min` : `${Math.round(m / 60)} h`; }
  return `${Math.round(m / 1440)} days`;
}
// how often something is asked: "every 5 minutes", "every 3 hours"
export const often = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? `every ${m} minutes` : m === 60 ? 'every hour' : `every ${Math.round(m / 60)} hours`; };
// how old an answer is, once that is worth saying
export const age = (at, now) => (now - at < 2 * MIN ? '' : `, ${span((now - at) / MIN)} ago`);
// a company's title for a notice, as this site writes: small letters, no shouting, no full stop at the end
// some companies put how it ended in front of the title, which the page says anyway
const bare = (t) => plain(t).replace(/^\s*[[(]?(?:resolved|closed|completed)(?:[\])]\s*[:-]?|\s*[:-])\s*(?=\S)/i, '');
export const small = (t) => bare(t).toLowerCase().replace(/\s+/g, ' ').trim().replace(/[\s.!]+$/, '');
export const quote = (t, n = 90) => { const s = small(t); return `"${s.length > n ? `${s.slice(0, n - 3).replace(/\s+\S*$/, '')}...` : s}"`; };

// ---- how it is now ----
export const SHORT = { up: 'up', mostly: 'mostly up', quiet: 'no open notice', watching: 'fix being watched', degraded: 'having trouble', down: 'down', maintenance: 'being worked on', unknown: 'no word' };
const THEN = { up: 'was up', mostly: 'was mostly up', quiet: 'had no open notice', watching: 'had a fix in and was being watched', degraded: 'was having trouble', down: 'was down', maintenance: 'was being worked on' };
export const TROUBLE = new Set(['mostly', 'degraded', 'down']);
const badParts = (v) => (v.parts || []).filter((p) => p.state === 'down' || p.state === 'degraded').sort((a, b) => (a.state === 'down' ? 0 : 1) - (b.state === 'down' ? 0 : 1));
// parts that share a name on one page are told apart by their group
export function partName(p, all) { const same = all && all.some((q) => q !== p && q.name === p.name); return small(same && p.group ? `${p.group}, ${clean(p.name)}` : clean(p.name)); }
// what a part is called when it stands alone, in a title: with the service in front, once, and an article where people use one
export function fullName(s, p, all) {
  const nice = s.names?.[p.name]; if (nice) return nice;
  return calm(saidName(s.name, p.group && all.some((q) => q !== p && q.name === p.name) ? `${p.group} ${clean(p.name)}` : clean(p.name)));
}
// MAIL SENDING US SMTP shouts, ESET PROTECT and IETF IMAP are names. only everyday words are put down, and only where two or more words in capitals stand
// in a row and every one of them is such a word
const EVERYDAY = new Set('account accounts activity africa america asia audiences campaigns chat cloud data deletions destinations east email emails events funding incoming ingestion lakes legacy linked mail marketing messaging middle network north notifications numbers outgoing pacific phone pipeline processing profiles programmable sending services sources south streaming sync video virginia warehouse west'.split(' '));
export const calm = (n) => n.replace(/(?<![\p{L}\d])[A-Z]{4,}(?:\s+[A-Z]{4,})+(?![\p{L}\d])/gu, (x) => (x.toLowerCase().split(/\s+/).every((w) => EVERYDAY.has(w)) ? x.replace(/[A-Z]+/g, (w) => w[0] + w.slice(1).toLowerCase()) : x));

export function answer(name, v) {
  if (v.state === 'unknown') return v.checkedAt ? ["we can't tell", 'right now.'] : ["we can't tell", 'yet.'];
  if (v.state === 'down') return ['yes.', `${name} is down.`];
  if (v.state === 'degraded') return ['partly.', `${name} is having trouble.`];
  if (v.state === 'maintenance') return ['partly.', `${name} is being worked on.`];
  if (v.state === 'watching') return ['a fix is in.', `${name} is being watched.`];
  if (v.state === 'quiet') return ['no open notice', `for ${name}.`];
  if (v.state === 'mostly') { const bad = [...new Set(badParts(v).map((p) => partName(p, v.parts)))]; return ['mostly up.', bad.length === 1 && bad[0].length < 26 ? `${bad[0]} has trouble.` : bad.length ? `${count(bad.length)} of ${num(v.parts.length)} parts have trouble.` : 'one notice is open.']; }
  return ['no.', `${name} is up.`];
}
export function sentence(s, v) {
  const name = s.low, from = s.from, n = v.parts?.length || 0;
  if (!v.checkedAt) return `${from} has not answered us yet. open it yourself with the link below.`;
  if (v.state === 'unknown') return `we last got an answer from ${from} at ${stamp(v.checkedAt)}. ${v.last === 'unknown' ? 'it did not say how things were.' : `at that time ${esc(name)} ${THEN[v.last]}.`} open the official page to be sure.`;
  const bad = [...new Set(badParts(v).map((p) => esc(partName(p, v.parts))))], rest = n - badParts(v).length, first = v.open[0];
  if (v.state === 'quiet') return `${from} has no open notice about ${esc(name)}. it lists problems only, so that is the most it can tell us.`;
  if (!n) return `${from} has ${v.open.length === 1 ? 'an open notice' : `${count(v.open.length)} open notices`} about ${esc(name)}: ${esc(quote(first.title))}, posted ${stamp(first.at)}.`;
  if (v.state === 'watching') return `${from} shows ${n === 1 ? 'it' : 'every part'} working again after ${esc(quote(first.title))}. the company is still watching the fix.`;
  if (v.state === 'maintenance') return `${from} marks ${n === 1 ? 'it' : `${plural(v.parts.filter((p) => p.state === 'maintenance').length, 'part')} of ${num(n)}`} as under planned maintenance.`;
  if (bad.length) return `${from} shows trouble with ${some(bad, 4)}.${rest > 1 && n > 2 ? ` the other ${num(rest)} parts work.` : ''}`;
  if (v.state !== 'up') return `${from} marks ${n === 1 ? 'it' : 'every part'} as working, but has an open notice: ${esc(quote(first.title))}, posted ${stamp(first.at)}.`;
  const good = v.parts.map((p) => esc(partName(p, v.parts))), brief = good.filter((n) => n.length < 29).slice(0, 2);
  return n === 1 ? `${from} says it works.` : n <= 4 ? `${from} shows ${list(good)} working.` : `${from} lists ${num(n)} parts${brief.length === 2 ? `, ${brief[0]} and ${brief[1]} among them,` : ''} and marks ${v.parts.some((p) => p.state === 'maintenance') ? 'none of them as broken' : 'all of them as working'}.`;
}

// ---- the last 90 days ----
const window_ = (r) => (r.known >= 90 ? 'the last 90 days' : `the ${num(r.known)} days we have a list for`);
export function recordHead(name, r) {
  if (!r.known) return 'no list of past notices yet';
  return r.count ? `${name} had a notice on ${r.touched} of ${window_(r)}` : `no notice about ${name} in ${window_(r)}`;
}
const rated = (r, who) => (r.count > 2 && r.rated === r.count && r.grave ? `${who} rated ${r.grave === r.count ? 'all' : count(r.grave)} of them major or critical.` : '');
function lengths(r, link) {
  if (r.typical === null) return '';
  const l = r.longest, long = `the longest, ${link(l)}, was open for ${span(lengthOf(l))}`;
  if (r.sized === 1) return `${r.count === 1 ? 'it' : 'the one with a known length'} was open for ${span(lengthOf(l))}: ${link(l)}, on ${date(l.at, false)}.`;
  return r.sized === 2 ? `${long}, from ${date(l.at, false)}.` : `half of ${r.sized === r.count ? `the ${num(r.count)}` : `the ${num(r.sized)} with a known length`} were over within ${span(r.typical)}. ${long}, from ${date(l.at, false)}.`;
}
export function recordText(s, r, { parts, run, months, link, now }) {
  if (!r.known) return [`we have read ${s.from}, but it does not hand out a list of older notices. what happens from now on is kept here.`];
  const out = [];
  if (r.count) {
    out.push([lengths(r, link), rated(r, esc(s.vendor))].filter(Boolean).join(' '));
    const [top, ...others] = parts.filter((x) => small(x.name) !== s.low), next = others.find((x) => small(x.name) !== small(top.name));
    if (top && top.list.length > 2) out.push(next && next.list.length === top.list.length ? `${esc(small(top.name))} and ${esc(small(next.name))} came up most, in ${count(top.list.length)} each.` : `${esc(small(top.name))} came up most, in ${count(top.list.length)} of them${next && next.list.length > 1 ? `, then ${esc(small(next.name))} with ${count(next.list.length)}` : ''}.`);
    const a = months.at(-1), b = months.at(-2);
    if (r.count > 2 && a && b && b.whole && (a.count || b.count) && a.month === iso(now).slice(0, 7) && new Date(now).getUTCDate() > 4) out.push(`${monthName(a.month, false)} has ${a.count ? count(a.count) : 'none'} so far; ${monthName(b.month, false)} had ${b.count ? count(b.count) : 'none'}.`);
    if (run && run.days >= 7 && r.touched > 4) out.push(now - run.to < DAY ? `there has been none for the last ${plural(run.days, 'day')}, its longest quiet stretch here.` : `its longest quiet stretch was ${plural(run.days, 'day')}, up to ${date(run.to, false)}.`);
  } else out.push(`that is what ${s.from} says. short trouble may never be posted there.`);
  return out.filter(Boolean);
}
// ---- the days and hours it breaks. said only when the numbers are large enough to mean something ----
export function whenText(name, w, total) {
  const order = w.week.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]), [top, ti] = order[0], [low, li] = order.at(-1), avg = total / 7, end = w.week[5] + w.week[6], out = [];
  if (top >= avg * 1.35 && top - order[1][0] >= 2) out.push(`${WEEK[ti]} is the worst day: ${num(top)} of ${num(total)} notices began on one. ${WEEK[li]} is the calmest, with ${low ? num(low) : 'none'}.`);
  else out.push(`no single day stands out: ${WEEK[ti]} leads with ${num(top)} of ${num(total)}, ${WEEK[li]} has ${low ? num(low) : 'none'}.`);
  if (end * 3.5 < total * 0.6) out.push(end ? `weekends are quiet, with ${num(end)} in all.` : 'not one began on a weekend.');
  let best = 0, at = 0; for (let h = 0; h < 24; h++) { let n = 0; for (let k = 0; k < 6; k++) n += w.hours[(h + k) % 24]; if (n > best) { best = n; at = h; } }
  if (best >= total * 0.42) out.push(`${num(best)} of them began between ${two(at)}:00 and ${two((at + 6) % 24)}:00 utc.`);
  return out.join(' ');
}

// ---- one part ----
export function partText(s, p, r, all, { link, others, place, total }) {
  const out = [], who = esc(p.low);
  out.push(`${num(all.length)} of the ${num(total)} ${esc(s.low)} notices that say which part they touch name ${who}.${place === 1 ? ' no other part comes up more often.' : place === 2 ? ' only one part comes up more often.' : ''}`);
  if (r.count) { const t = lengths(r, link); const all_ = r.count === all.length; if (t) out.push(`${all_ ? '' : r.count === 1 ? 'one of them falls in the last 90 days. ' : `${num(r.count)} fall in the last 90 days. `}${t}`); }
  else out.push(`none of them falls in the last 90 days. the last one, ${link(all[0])}, began on ${date(all[0].at)}.`);
  const pal = others[0];
  if (pal && all.length > 3) out.push(pal.n === all.length ? `it never fails alone: every one of them also names ${esc(small(pal.name))}.` : pal.n >= all.length * 0.4 ? `${num(pal.n)} of the ${num(all.length)} also name ${esc(small(pal.name))}, so the two often fail together.` : `it mostly fails by itself: no other part shares more than ${num(pal.n)} of its notices.`);
  return out;
}

// ---- one month ----
export function monthText(s, m, r, before, { parts, link, busiest, over }) {
  const out = [], name = monthName(m, false);
  const diff = before ? r.count - before.count : null;
  out.push(`${esc(s.vendor)} posted ${plural(r.count, 'notice')}${s.only ? ` about ${esc(s.low)}` : ''} ${over ? 'in' : 'so far in'} ${monthName(m)}${diff === null || !over ? '' : !before.count ? `, after none in ${monthName(before.month, false)}` : diff === 0 ? `, as many as in ${monthName(before.month, false)}` : `, ${num(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'} than in ${monthName(before.month, false)}`}.`);
  const l = lengths(r, link); if (l) out.push(l);
  const g = rated(r, esc(s.vendor)); if (g) out.push(g);
  const top = parts[0]; if (top && top.list.length > 1) out.push(`${esc(small(top.name))} came up most, in ${count(top.list.length)} of them.`);
  if (busiest && busiest.n > 2) out.push(`the busiest day was ${dayName(busiest.day, false)}, with ${num(busiest.n)} notices open.`);
  else if (over && r.touched <= 10 && r.touched > 0) out.push(`the other ${num(r.known - r.touched)} days of ${name} had none.`);
  return out;
}

// ---- one notice ----
const STEP_WORDS = { 'cause found': 'the cause was found', 'watching the fix': 'a fix was in', resolved: 'it was closed' };
export function incidentText(s, i, { names, longer, sized, sameDay, now }) {
  const out = [], l = lengthOf(i), up = [...i.up].reverse(), parts = [...new Set((i.p || []).map((p) => names.get(p)).filter(Boolean).map((n) => esc(small(n))))];
  const same = i.end !== null && Math.floor(i.at / DAY) === Math.floor(i.end / DAY);
  if (i.end === null && !freshOpen([i], now).length) out.push(`${esc(s.vendor)} posted this at ${stamp(i.at)} and never closed it. its last word came on ${date(i.up[0]?.[0] || i.at)}, so it says nothing about today.`);
  else if (i.end === null) out.push(`this notice has been open since ${stamp(i.at)}, ${span((now - i.at) / MIN)} so far.`);
  else if (l === null) out.push(`${esc(s.vendor)} posted this at ${stamp(i.at)}, without saying how long it lasted.`);
  else out.push(`this notice was open for ${span(l)}, from ${hm(i.at)}${same ? '' : ` on ${dayName(i.at, false)}`} to ${hm(i.end)} utc on ${dayName(i.end)}.${i.guess ? ' the end is when it left the list, give or take a few minutes.' : ''}`);
  if (parts.length || (i.impact && i.impact !== 'info')) out.push(`${esc(s.vendor)} ${i.impact && i.impact !== 'info' ? `rated it ${i.impact}` : 'gave it no rating'}${parts.length ? ` and named ${parts.length === 1 ? parts[0] : `${count(parts.length)} parts: ${some(parts, 6)}`}` : ''}.`);
  const seen = new Set(), steps = []; for (const [at, stage] of up) if (STEP_WORDS[stage] && !seen.has(stage) && !seen.has('resolved')) { seen.add(stage); if (at - i.at >= MIN) steps.push(`${STEP_WORDS[stage]} after ${span((at - i.at) / MIN)}`); }
  if (steps.length > 1) out.push(`${steps.join(', ')}.`.replace(/, ([^,]*)$/, ' and $1'));
  // longer: how many of the others it outlasted
  if (l !== null && sized >= 10) { const rest = sized - 1, above = rest - longer, of = `the ${num(rest)} other ${esc(s.low)} notices we have a length for`; out.push(!above ? `no other ${esc(s.low)} notice on record was open for longer.` : above <= rest * 0.1 ? `only ${count(above)} of ${of} ran longer.` : longer <= rest * 0.15 ? `that is short: ${num(above)} of ${of} ran longer.` : `it ran longer than ${num(longer)} of ${of}.`); }
  if (sameDay > 1) out.push(`it was one of ${num(sameDay)} notices that began that day.`);
  return out;
}
// lower case copy as a sentence for a search result, whole sentences only
export function describe(sentences, most = 160) { let out = ''; for (const s of sentences) { const t = plain(s).trim(); if (!t) continue; const next = `${out}${out ? ' ' : ''}${cap(t)}`; if (next.length > most) { if (!out) return cutTitle(cap(t), most); break; } out = next; } return out; }
// november in a title is a name
// a title may be read hours later, in a list of results: with the time in it, it stays true
export function loudTitle(ask, i) {
  const d = `${new Date(i.at).getUTCDate()} ${MONTHS[new Date(i.at).getUTCMonth()].slice(0, 3).replace(/^./, (c) => c.toUpperCase())}`;
  return [` ${i.impact === 'critical' ? 'Critical' : 'Major'} incident open since ${d}, ${hm(i.at)} UTC`, ` Incident open since ${d}, ${hm(i.at)} UTC`, ` Incident open since ${d}`, ' Incident open'].map((x) => ask + x).find((x) => x.length <= 65) || null;
}
export const titleDay = (t) => dayName(t).replace(/[a-z]+/, cap);
export const cutTitle = (t, n) => { const s = plain(t).replace(/\s+/g, ' ').trim(); return s.length <= n ? s : `${s.slice(0, n - 3).replace(/\s+\S*$/, '').replace(/[\s,;:.-]+$/, '')}...`; };
// a notice in a search result: whose, what, when
export const noticeTitle = (s, i) => `${s.name}: ${cutTitle(bare(i.title), Math.max(24, 65 - s.name.length - titleDay(i.at).length - 4))}, ${titleDay(i.at)}`;
export { DAY, monthStart };

// ---- names a person would type ----
// "Claude API (api.anthropic.com)" is the Claude API: no address or bare initials in brackets, no picture signs, no word twice in a row
export function saidName(service, part) {
  const bare = plain(part).replace(/[\p{Extended_Pictographic}\uFE0F\u2122\u00AE]/gu, '').replace(/\s*\((?:[\w-]+\.)+[a-z]{2,}\)|\s*\([A-Z]{2,5}\)/g, '').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim();
  let n = ` ${bare.toLowerCase()} `.includes(` ${service.toLowerCase()} `) || bare.toLowerCase().startsWith(service.toLowerCase()) ? bare : `${service} ${bare}`;
  n = n.replace(/\b([\w.]+(?: [\w.]+)?) \1\b/gi, '$1');
  return /\b(?:API|Console|App|Website|Network|Dashboard|Web Portal|Marketplace|Item Shop|Developer Portal|Mobile Apps?)$/i.test(n) && !/^the /i.test(n) ? `the ${n}` : n;
}
// would somebody type this part's name after the service's? four words at most, no codes, no places in front of a longer name
export function typed(service, part) {
  const n = saidName(service, part).replace(/^the /, ''), own = (n.toLowerCase().startsWith(service.toLowerCase()) ? n.slice(service.length) : n).trim(), w = own.split(/[\s,]+/).filter(Boolean);
  if (w.length > 4 || /[/\\()&]|polic(?:y|ies)|\b\d{3}|\b[A-Z]{3,}\d{2}\b|\b[a-z]{2}-[a-z]+-\d\b|usability|solutions|components|provisioning|ingestion/i.test(own)) return false;
  return !(w.length > 2 && /^(?:us|usa|uk|eu|emea|apac|latam|aws|azure|gcp|canada|europe|carrier)\b/i.test(own));
}
