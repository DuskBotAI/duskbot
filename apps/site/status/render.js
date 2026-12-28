// the words and pictures of the status pages. pure: what it is given in, html, json, xml or svg out. every word that comes
// from a feed goes through esc() here, and links from a feed were already held to their own host in parse.js
import { SERVICES, SOURCES, byId } from './catalog.js';
import { days, numbers, span, DAYS, DAY } from './compute.js';

export const SITE = 'https://dusk.bot';
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[\u2014\u2013]/g, '-');
// our own copy only: bold, code and links
export const inline = (md) => esc(md).replace(/&#39;/g, "'").replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+|\/[^)\s]*)\)/g, (_, t, href) => `<a href="${href}"${href[0] === '/' ? '' : ' rel="noopener"'}>${t}</a>`);
const paras = (md) => md.split('\n\n').map((p) => `<p>${inline(p)}</p>`).join('');
const plain = (md) => md.replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const two = (n) => String(n).padStart(2, '0');
const iso = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
const hm = (t) => { const d = new Date(t); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())} utc`; };
const dayOf = (t, year = true) => { const d = new Date(t); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`; };
// written in utc; status.js puts it in the reader's own time
const date = (t, year) => `<time datetime="${iso(t)}" data-t="day">${dayOf(t, year)}</time>`;
const stamp = (t) => `<time datetime="${iso(t)}" data-t="full">${hm(t)} on ${dayOf(t)}</time>`;
const list = (a, last = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${last} ${a.at(-1)}`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const its = (name) => `${name}'${name.endsWith('s') ? '' : 's'}`;

export const STATE = { up: 'up', quiet: 'no open notice', watching: 'fix in, being watched', degraded: 'having trouble', down: 'down', maintenance: 'being worked on', unknown: 'no word' };
// the same in the data, spelled for a program
const CODE = { quiet: 'no_open_notice', watching: 'fix_being_watched' };
const code = (state) => CODE[state] || state;
const THEN = { up: 'was up', quiet: 'had no open notice', watching: 'had a fix in and was being watched', degraded: 'was having trouble', down: 'was down', maintenance: 'was being worked on' };
// a service in one or two words, for lists and the badge
const brief = (v) => (!v.others.length ? STATE[v.state] : v.state === 'up' ? 'mostly up' : v.state === 'quiet' ? 'side notice only' : STATE[v.state]);
const officialName = (s) => s.officialName || `${its(s.vendor)} status page`;
const partName = (s, id) => s.parts.find((p) => p.id === id)?.name || id;
// a part's name inside a sentence
const saidName = (p) => p.said || p.name;
const word = (s) => (s.id === 'openai' ? 'the openai api' : s.name);

// the answer, as a yes or no and the rest of the sentence
export function answer(s, v) {
  const name = word(s);
  if (v.state === 'unknown') return v.checkedAt ? ["we can't tell", 'right now.'] : ["we can't tell", 'yet.'];
  if (v.state === 'down') return ['yes.', `${name} is down.`];
  if (v.state === 'degraded') return ['partly.', `${name} is having trouble.`];
  if (v.state === 'maintenance') return ['partly.', `${name} is being worked on.`];
  if (v.state === 'watching') return ['a fix is in.', `${name} is being watched.`];
  // a feed of notices can only say that none is open, and with a side part in trouble only for the main thing
  if (v.state === 'quiet') return ['no open notice', `for ${v.others.length || v.open.length ? s.main : name}.`];
  // trouble in a side part is told in the next line, so the answer stays short
  return ['no.', `${name} is up.`];
}
export function sentence(s, v, html = true) {
  const at = html ? stamp : (t) => `${hm(t)} on ${dayOf(t)}`, seen = html ? '' : ` at ${at(v.checkedAt || 0)}`, from = officialName(s), core = s.parts.filter((p) => p.core), named = (state) => v.parts.filter((p) => state.includes(p.state)).map((p) => saidName(s.parts.find((x) => x.id === p.id)));
  if (!v.checkedAt) return `${from} has not answered us yet. open it yourself with the link below.`;
  if (v.state === 'unknown') return `we last got an answer from ${from} at ${at(v.checkedAt)}. ${v.last === 'unknown' ? 'it did not say how things were.' : `at that time ${word(s)} ${THEN[v.last]}.`} open the official page to be sure.`;
  const bad = named(['degraded', 'down', 'maintenance']), watching = named(['watching']), fix = watching.length ? `a fix is in for ${list(watching)} and is being watched` : '';
  if (v.state === 'watching') return `${from} says ${fix}${seen}.${bad.length ? ` it also shows trouble with ${list(bad)}.` : ''}`;
  if (v.state !== 'up' && v.state !== 'quiet') return bad.length ? `${from} shows trouble with ${list(bad)}${seen}.${fix ? ` ${fix}.` : ''}` : `${from} has an open notice about ${word(s)}${seen}.`;
  const also = [bad.length ? `trouble with ${list(bad)}` : '', fix].filter(Boolean).join(', and '), minor = !also && v.open.length ? ' it has an open notice too, shown below.' : '';
  if (v.state === 'quiet') return also || v.open.length ? `${from} lists nothing for ${list(core.map(saidName), 'or')}${seen}${also ? `, but ${also}` : ''}.${minor}` : `${from} has no open notice for ${list(core.map(saidName), 'or')}${seen}. it lists problems only, so it cannot tell us more than that.`;
  return also ? `${from} shows ${list(core.map(saidName))} working, and ${also}${seen}.` : `${from} shows ${list(s.parts.filter((p) => v.parts.find((x) => x.id === p.id).state === 'up').map(saidName).filter((n) => !/ and /.test(n)).slice(0, 4))} working${seen}.${minor}`;
}

// ---- drawings ----
const GLYPH = { up: 'M1 3h1v1h1v1h1v-1h1v-1h1v-1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1z', degraded: 'M3.5 1h1v4h-1zM3.5 6h1v1h-1z', down: 'M2 2h1v1h2v-1h1v1h-1v2h1v1h-1v-1h-2v1h-1v-1h1v-2h-1z', maintenance: 'M2 2h4v1h-4zM2 5h4v1h-4z', quiet: 'M3 3h2v2h-2z', watching: 'M2 2h4v1h1v2h-1v1h-4v-1h-1v-2h1zM3 3v2h2v-2z', unknown: 'M2 1h4v1h-4zM5 2h1v2h-1zM3 4h2v1h-2zM3 6h2v1h-2z' };
// the shape says it as well as the colour: a square, a tag cut at the corners, an eight-sided stop, an open frame
const SHAPE = { up: 'M0 0h8v8h-8z', degraded: 'M3 0h2v1h1v2h1v2h1v3h-8v-3h1v-2h1v-2h1z', down: 'M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z', maintenance: 'M0 0h8v8h-8z', quiet: 'M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z', watching: 'M0 0h8v8h-8z', unknown: 'M1 0h6v1h1v6h-1v1h-6v-1h-1v-6h1z' };
export const mark = (state) => `<svg class="st-mark s-${state}" viewBox="0 0 8 8" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${SHAPE[state]}"/><path fill="#fff" d="${GLYPH[state]}"/></svg>`;
const mood = (state) => ({ maintenance: 'degraded', watching: 'degraded', quiet: 'up' })[state] || state;
export function bot(art, id, state, attrs = '', cls = '') {
  const b = art.bots[id];
  return `<svg class="bot c-${b.colour}${cls ? ` ${cls}` : ''}" ${attrs || 'viewBox="0 0 100 100"'} shape-rendering="crispEdges" aria-hidden="true" data-px="${b.body}" data-mood="${mood(state)}">${b.moods[mood(state)]}</svg>`;
}
const pixels = (rows, x, y, s, ink) => {
  const by = {};
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = row[i]; if (c === '.') continue; let w = 1; while (row[i + w] === c) w++; (by[c] ||= []).push(`M${x + i * s} ${y + j * s}h${w * s}v${s}h${-w * s}z`); i += w - 1; } });
  return Object.entries(by).map(([c, d]) => `<path fill="${ink[c]}" d="${d.join('')}"/>`).join('');
};
const FENCE = ['yyyyyyyyyyyy', 'yykkyykkyykk', 'kkyykkyykkyy', 'yyyyyyyyyyyy', '.pp......pp.', '.pp......pp.', '.pp......pp.'];
const WRENCH = ['b.b..', 'bbb..', '.bb..', '..bb.', '...bb', '....b'];
const ZED = ['zzz', '.z.', 'zzz'];
const FLOWER = ['.p.', 'pyp', '.p.'];
const GLASSES = ['.vv...vv.', 'vvvv.vvvv', 'vwwvvvwwv', 'vwwv.vwwv', '.vv...vv.'];
const CELL = 8, TOP = 112, FLOOR = 176, LEDGE = 128, W = DAYS * CELL + LEDGE;
// how deep a day's hole is: one step for trouble beside the main thing, two to five for the main thing by how long it lasted
export const depth = (d) => (!d.known ? -1 : d.main ? (d.main <= 30 ? 2 : d.main <= 120 ? 3 : d.main <= 480 ? 4 : 5) : d.rest ? 1 : 0);
function ground(cols) {
  const paths = { t0: '', t1: '', u: '', s0: '', s1: '', d: '', e: '', b: '', n: '' }, runs = [];
  const rect = (k, x, y, w, h) => { const last = runs.findLast((r) => r.k === k && r.y === y && r.h === h && r.x + r.w === x); if (last && x - last.x < 900) last.w += w; else runs.push({ k, x, y, w, h }); };
  cols.forEach((d, i) => {
    const x = i * CELL, odd = i % 2;
    if (d < 0) { rect('b', x, TOP + 48, CELL, 16); runs.push({ k: 'n', x: x + 3, y: TOP + 4, w: 2, h: 2 }, { k: 'n', x: x + 3, y: TOP + 24, w: 2, h: 2 }); return; }
    const y = TOP + d * CELL;
    if (!d) { rect(`t${odd}`, x, TOP, CELL, 6); rect('u', x, TOP + 6, CELL, 4); rect(`s${odd}`, x, TOP + 10, CELL, 26); } else { rect('e', x, y, CELL, 3); if (d < 5) rect(`s${odd}`, x, y + 3, CELL, TOP + 36 - y - 3); }
    rect('d', x, d === 5 ? y + 3 : TOP + 36, CELL, d === 5 ? 5 : 12); rect('b', x, TOP + 48, CELL, 16);
    // a few stones, always in the same place, so the earth is not a flat fill
    if ((i * 7) % 11 === 0 && d < 4) runs.push({ k: 'e', x: x + 2, y: TOP + 26, w: 4, h: 3 });
  });
  for (const r of runs) paths[r.k] += `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z`;
  return Object.entries(paths).map(([k, d]) => (d ? `<path class="g-${k}" d="${d}"/>` : '')).join('');
}
const daysWords = (s, v, n) => {
  if (!n.days) return `no record of ${its(word(s))} past days yet`;
  return `the ground is the last ${n.days} days, one block a day. ${n.all.days ? `${plural(n.all.days, 'day')} had a notice from ${s.vendor}` : `no day had a notice from ${s.vendor}`}`;
};
function scene(art, s, v, list90, n) {
  const m = mood(v.state), X = DAYS * CELL, cells = Array(LEDGE / CELL).fill(0);
  if (m === 'degraded') [5, 6, 7, 8].forEach((i, k) => { cells[i] = [2, 3, 3, 2][k]; });
  if (m === 'down') { cells[8] = 1; cells[9] = 3; cells[10] = 4; cells[11] = 2; }
  if (m === 'unknown') cells.fill(-1, 9);
  const at = (x, w) => `x="${x}" y="${TOP - w * 0.9}" width="${w}" height="${w}" viewBox="0 0 100 100"`;
  const extra = {
    up: () => bot(art, s.id, 'up', at(X + (v.others.length ? 2 : 28), 72)) + (v.others.length ? pixels(FENCE, X + 76, TOP - 28, 4, { y: '#ffd21f', k: '#2b2b33', p: '#fdfdfd' }) : pixels(FLOWER, X + 8, TOP - 9, 3, { p: '#ffffff', y: '#ffb300' }) + pixels(FLOWER, X + 104, TOP - 9, 3, { p: '#ff9cc4', y: '#fff3a0' })),
    degraded: () => bot(art, s.id, 'degraded', at(X - 24, 68)) + pixels(WRENCH, X + 34, TOP - 34, 4, { b: '#e9edf5' }) + pixels(FENCE, X + 76, TOP - 28, 4, { y: '#ffd21f', k: '#2b2b33', p: '#fdfdfd' }),
    down: () => bot(art, s.id, 'down', at(X - 6, 72)) + [[X + 60, 72, 3], [X + 76, 56, 4], [X + 97, 36, 5]].map(([x, y, k]) => pixels(ZED, x, y, k, { z: '#fff3a0' })).join(''),
    unknown: () => bot(art, s.id, 'unknown', at(X + 2, 72)) + pixels(GLASSES, X + 21, TOP - 34, 4, { v: '#894ef0', w: '#e2f3ff' }),
  }[m]();
  const months = !n.days ? '' : list90.map((d, i) => (d.day.endsWith('-01') && i > 3 && i < DAYS - 6 ? `<text x="${i * CELL}" y="${FLOOR - 4}">${MONTHS[Number(d.day.slice(5, 7)) - 1]}</text><path class="g-m" d="M${i * CELL - 4} ${FLOOR - 13}h2v11h-2z"/>` : '')).join('');
  return `<div class="st-scene is-${m}"><i class="st-cloud" aria-hidden="true"></i><svg class="st-ground" viewBox="0 0 ${W} ${FLOOR}" shape-rendering="crispEdges" role="img" aria-label="${esc(daysWords(s, v, n))}" data-days>
<g class="st-blocks">${ground([...list90.map(depth), ...cells])}</g><rect class="g-pick" x="-20" y="${TOP - 4}" width="${CELL}" height="${FLOOR - TOP + 4}" data-pick/>${months}${extra}</svg></div>`;
}
const DEPTHS = ['no notice', 'a smaller part had trouble', 'up to 30 minutes', 'up to 2 hours', 'up to 8 hours', 'over 8 hours'];
const dayData = (l) => l.map((d) => (d.known ? `${d.n}.${d.main}.${d.rest}` : '-')).join(' ');

// ---- the pieces of a service's page ----
const parts = (s, v) => `<ul class="st-parts">${s.parts.map((p) => { const state = v.stale ? 'unknown' : v.parts.find((x) => x.id === p.id)?.state || 'unknown'; return `<li class="s-${state}">${mark(state)}<div><b>${esc(p.name)}</b><i class="vh">: </i><span>${esc(p.what)}</span></div><em><i class="vh">. now: </i>${STATE[state]}</em></li>`; }).join('')}</ul>`;
const openNotice = (s, v) => v.open.slice(0, 3).map((i) => {
  const u = i.updates?.[0];
  return `<article class="st-open"><h2>${esc(i.title.toLowerCase())}</h2><p class="st-meta">${v.stale ? 'open when we last looked' : i.kind === 'maintenance' ? 'planned work' : 'open notice'} · started ${stamp(i.at)}${i.stage && i.stage !== 'open' ? ` · ${esc(i.stage)}` : ''}</p>${u ? `<blockquote><p>${esc(u.text)}</p><footer>${esc(s.vendor)}, ${stamp(u.at)}</footer></blockquote>` : ''}<p><a href="${esc(i.url)}" rel="nofollow noopener">read it on ${its(esc(s.vendor))} page</a></p></article>`;
}).join('');

function record(s, n) {
  const window = n.days >= DAYS ? `the last ${DAYS} days` : `the ${n.days} days we have on record`;
  if (!n.days) return { h: 'no record yet', body: `<p>we have not read ${officialName(s)} yet, so there is nothing to count. come back in a minute.</p>` };
  const h = n.main.days ? `${s.main} had a notice on ${n.main.days} of ${window}` : `no notice for ${s.main} in ${window}`;
  const say = [], last = n.recent.find((i) => i.core && i.end !== null), rated = n.recent.filter((i) => i.core && i.impact), bad = rated.filter((i) => i.impact === 'major' || i.impact === 'critical').length;
  if (n.main.count) {
    if (n.main.typical !== null) say.push(n.main.count > 2 ? `half of the ${n.main.count} notices were over within ${span(n.main.typical)}. the longest stayed open for ${span(n.main.longest)}.` : `${n.main.count === 1 ? 'it' : 'the longer one'} stayed open for ${span(n.main.longest)}.`);
    if (rated.length === n.main.count && n.main.count > 2 && s.source[0] !== 'openrouter') say.push(bad ? `${s.vendor} rated ${bad} of them major or critical.` : `${s.vendor} rated none of them major.`);
    if (last) say.push(`the most recent one ended on ${date(last.end)}.`);
  }
  if (n.rest.count) say.push(`${plural(n.rest.count, n.main.count ? 'more notice' : 'notice')} touched only the other parts.`);
  if (!n.all.count) say.push(`that is what ${officialName(s)} says. short trouble may never be posted.`);
  const rows = s.parts.map((p) => { const x = n.parts.find((q) => q.id === p.id); return `<tr><th scope="row">${esc(p.name)}</th><td data-label="notices">${x.count}</td><td data-label="days touched">${x.days}</td><td data-label="typical length">${x.typical === null ? '-' : span(x.typical)}</td><td data-label="longest">${x.longest === null ? '-' : span(x.longest)}</td></tr>`; }).join('');
  const note = n.main.count ? '<p class="st-fine">a notice is not always a full outage. it can be one model, one country or one button. a notice that touches several parts is counted for each of them.</p>' : '';
  return { h, body: `<p>${say.join(' ')}</p>${n.all.count ? `<table><thead><tr><th scope="col">part</th><th scope="col">notices</th><th scope="col">days touched</th><th scope="col">typical length</th><th scope="col">longest</th></tr></thead><tbody>${rows}</tbody></table>${note}` : ''}` };
}
const RATED = { minor: 'minor', major: 'major', critical: 'critical' };
const history = (s, n) => n.recent.slice(0, 8).map((i) => `<li><time datetime="${iso(i.at)}" data-t="day">${dayOf(i.at, false)}</time><div><a href="${esc(i.url)}" rel="nofollow noopener">${esc(i.title.toLowerCase())}</a><i class="vh">. </i><span>${esc(list(i.touches.slice(0, 4).map((id) => partName(s, id))))}${i.touches.length > 4 ? ' and more' : ''}</span></div><em><i class="vh">, </i>${i.end === null ? 'still open' : i.unsure ? 'closed' : span((i.end - i.at) / 60000)}${RATED[i.impact] && !['openrouter', 'deepseek'].includes(s.source[0]) ? `<i class="vh">, rated </i><span>${RATED[i.impact]}</span>` : ''}</em></li>`).join('');

export function serviceBody(art, s, v, src, { now, since, all }) {
  const l = days(s, src.incidents, src.from, now), n = numbers(s, src.incidents, src.from, now), [yes, rest] = answer(s, v), rec = record(s, n);
  const trouble = ['degraded', 'down', 'maintenance', 'watching'].includes(v.state), name = word(s), hist = history(s, n);
  const feeds = s.source.map((id) => SOURCES[id].host);
  const model = `<section class="wrap st-dusk" aria-labelledby="dusk">${bot(art, 'kit', 'up')}<div><h2 id="dusk">${trouble ? `need to keep working while ${name} is out?` : 'work that is not tied to one ai'}</h2><p>in dusk bot, every bot has its own model, and you can change it at any time. when ${name} stops, switch that bot to another ai you are signed in to. it keeps its chats, files and memory. you make the switch yourself: it does not happen on its own.</p><p><a href="/docs/bots">how a bot changes its model</a></p></div></section>`;
  return `<div class="st" data-status="${s.id}" data-state="${v.state}" data-rev="${revOf(v)}" data-at="${v.checkedAt || 0}">
<header class="st-top wrap">
<p class="crumb"><a href="/">dusk bot</a><span aria-hidden="true">/</span><a href="/status">ai status</a><span aria-hidden="true">/</span>${esc(s.name)}</p>
<h1>is ${esc(name)} down?</h1>
<p class="st-answer" data-slot="answer" aria-live="polite"><b>${yes}</b> ${esc(rest)}</p>
<p class="st-now" data-slot="now">${sentence(s, v)}</p>
<p class="st-check"><span data-slot="check">${v.checkedAt ? `${v.stale ? 'last answer' : 'checked'} at ${stamp(v.checkedAt)}. ` : ''}</span><a href="${s.official}" rel="noopener">see ${esc(officialName(s))}</a></p>
${s.note ? `<p class="st-note">${inline(s.note)}</p>` : ''}
</header>
<div data-slot="scene">${scene(art, s, v, l, n)}</div>
<div class="wrap st-read" data-slot="read" data-list="${dayData(l)}" data-first="${n.days ? l[0].day : ''}" data-depths="${DEPTHS.join('|')}"><span><i class="far">${n.days ? dayOf(Date.parse(l[0].day), false) : '90 days ago'}</i><i class="near">${n.days ? dayOf(Date.parse(l[45].day), false) : '45 days ago'}</i></span><p data-say>${n.days ? 'one block is one day. a hole is a day with a notice, and a deeper hole lasted longer.' : 'one block is one day. dotted days are days we have no record of.'}${n.days && n.days < DAYS ? ' dotted days are before our record starts.' : ''}</p><span>today</span></div>
<div class="wrap st-main">
<div data-slot="open">${openNotice(s, v)}</div>
<section aria-labelledby="parts"><h2 id="parts">part by part</h2><div data-slot="parts">${parts(s, v)}</div></section>
<section class="st-do" aria-labelledby="do" data-slot="do"><h2 id="do">${trouble ? 'what to do now' : "if it still doesn't work for you"}</h2><ol>${(trouble ? s.trouble : s.fine).map((x) => `<li>${inline(x)}</li>`).join('')}</ol></section>
</div>
${model}
<section class="wrap st-record" aria-labelledby="record" data-slot="record"><h2 id="record">${esc(rec.h)}</h2>${rec.body}</section>
${hist ? `<section class="wrap st-history" aria-labelledby="history"><h2 id="history">latest notices</h2><ul data-slot="history">${hist}</ul></section>` : ''}
<div class="wrap st-about">${s.about.map((a) => `<section><h2>${esc(a.h).replace(/&#39;/g, "'")}</h2>${paras(a.md)}</section>`).join('')}</div>
<section class="wrap st-faq" aria-labelledby="questions"><h2 id="questions">questions</h2><div>${s.faq.map((q) => `<div><h3>${inline(q.q)}</h3><p>${inline(q.a)}</p></div>`).join('')}</div></section>
<section class="wrap st-others" aria-labelledby="others"><h2 id="others">the others right now</h2><ul data-slot="others">${others(art, all, s.id)}</ul></section>
<section class="wrap st-from" aria-labelledby="from"><h2 id="from">where this comes from</h2>
<p>every line about ${esc(name)} is read from ${list(feeds.map((f) => `<code>${f}</code>`))}, about once a minute. the data is ${its(esc(s.vendor))}. dusk bot is not affiliated with ${esc(s.vendor)}. a status page is written by the company itself and can be late in the first minutes of trouble. we take no reports from visitors.</p>
<p>${since ? `we have been watching since ${date(since)}. ` : ''}${src.from ? `days before that come from the vendor's own list, which goes back to ${date(src.from)}.` : ''}</p>
<p>use it yourself: <a href="/status/${s.id}.json">json</a>, <a href="/status/${s.id}.xml">rss</a> or <a href="/status#badge">a badge for your page</a>.</p></section>
</div>`;
}
const others = (art, all, not) => SERVICES.filter((s) => s.id !== not).map((s) => { const v = all[s.id]; return `<li><a href="${s.path}">${mark(v.state)}<span>${esc(s.short || s.name)}</span><em>${brief(v)}</em></a></li>`; }).join('');

// ---- the page that lists them all ----
export function hubAnswer(all) {
  const is = (...states) => SERVICES.filter((s) => states.includes(all[s.id].state)), bad = is('down', 'degraded', 'maintenance'), up = is('up').length, none = is('quiet').length, fix = is('watching').length, said = up + none + fix, name = (s) => s.short || s.name;
  if (!said && !bad.length) return ["we can't tell", 'right now.'];
  if (!bad.length) return ['none we know of.', [up ? `${up} ${up === 1 ? 'is' : 'are'} up` : '', none ? `${none} ${none === 1 ? 'has' : 'have'} no open notice` : '', fix ? `${fix} ${fix === 1 ? 'has' : 'have'} a fix being watched` : ''].filter(Boolean).join(', ') + '.'];
  return bad.length <= 3 ? [`${list(bad.map(name))}.`, `the other ${said} report no outage.`] : [`${bad.length} of ${said + bad.length}.`, 'the list is below.'];
}
function crowd(art, all) {
  const step = W / SERVICES.length, cols = Array(W / CELL).fill(0), any = Object.values(all), bad = any.some((v) => ['down', 'degraded'].includes(v.state));
  const bots = SERVICES.map((s, i) => {
    const st = mood(all[s.id].state), x = Math.round((i * step + step / 2 - 22) / 4) * 4, c = Math.floor((i * step + step / 2) / CELL), dip = st === 'down' ? 2 : st === 'degraded' ? 1 : 0;
    if (dip) for (let k = -3; k <= 2; k++) cols[c + k] = dip;
    return `<a href="${s.path}" aria-label="${esc(s.name)}: ${STATE[all[s.id].state]}">${bot(art, s.id, st, `x="${x}" y="${TOP + dip * CELL - 39.6}" width="44" height="44" viewBox="0 0 100 100"`)}${st === 'down' ? pixels(ZED, x + 38, 76, 3, { z: '#fff3a0' }) : st === 'degraded' ? pixels(WRENCH, x + 40, 82, 3, { b: '#e9edf5' }) : ''}</a>`;
  }).join('');
  const allLost = any.every((v) => v.state === 'unknown');
  return `<div class="st-scene st-crowd is-${allLost ? 'unknown' : bad ? 'degraded' : 'up'}"><i class="st-cloud" aria-hidden="true"></i><svg class="st-ground" viewBox="0 0 ${W} ${FLOOR}" shape-rendering="crispEdges"><g class="st-blocks">${ground(cols)}</g>${bots}</svg></div>`;
}
const mini = (l) => { const p = { a: '', b: '', c: '' }; l.forEach((d, i) => { const k = depth(d), h = k < 0 ? 2 : 14 - Math.max(0, k) * 2.4; p[k < 0 ? 'c' : k ? 'b' : 'a'] += `M${i * 3} ${16 - h}h2.4v${h}h-2.4z`; }); return `<svg class="st-mini" viewBox="0 0 270 16" preserveAspectRatio="none" aria-hidden="true">${Object.entries(p).map(([k, d]) => (d ? `<path class="m-${k}" d="${d}"/>` : '')).join('')}</svg>`; };

export function hubBody(art, all, { now, since, sourceFor, checkedAt, more = false }) {
  const [yes, rest] = hubAnswer(all);
  const rows = SERVICES.map((s) => {
    const v = all[s.id], src = sourceFor(s), n = numbers(s, src.incidents, src.from, now), last = n.recent[0];
    return `<li><a href="${s.path}"><span class="st-who">${bot(art, s.id, v.state)}<b>${esc(s.name)}</b></span><span class="st-say">${mark(v.state)}${brief(v)}</span>${mini(days(s, src.incidents, src.from, now))}<span class="st-last">${v.open.length ? (v.stale ? 'notice open when last seen' : 'notice open now') : last ? `last notice ${date(last.at, false)}` : n.days ? 'no notice in 90 days' : 'no record yet'}</span></a></li>`;
  }).join('');
  const code = (t) => `<div class="code"><pre><code>${esc(t)}</code></pre><button class="copy" type="button" data-copy>copy</button></div>`;
  return `<div class="st st-hub" data-status="all" data-rev="${SERVICES.map((s) => revOf(all[s.id])).join('')}" data-at="${checkedAt || 0}">
<header class="st-top wrap">
<p class="crumb"><a href="/">dusk bot</a><span aria-hidden="true">/</span>ai status</p>
<h1>which ai is down right now?</h1>
<p class="st-answer" data-slot="answer" aria-live="polite"><b>${esc(yes)}</b> ${esc(rest)}</p>
<p class="st-now">${SERVICES.length} ai tools on one page, each read from the company's own status feed. pick one for its parts, its notices and what to do.${more ? ' for everything else, from github to zoom, see <a href="/status/all">every service we read</a>.' : ''}</p>
<p class="st-check"><span data-slot="check">${checkedAt ? `${SERVICES.some((s) => all[s.id].stale) ? 'oldest answer' : 'checked'} at ${stamp(checkedAt)}. ` : ''}</span></p>
</header>
<div data-slot="scene">${crowd(art, all)}</div>
<section class="wrap st-list" aria-labelledby="all"><h2 id="all">every one we watch</h2><p>the strip is the last 90 days. a gap in it is a day with a notice.</p><ul data-slot="rows">${rows}</ul></section>
<div class="wrap st-about">
<section><h2>down, partly down, or up</h2><p><strong>yes means the main thing does not work.</strong> for claude that is claude.ai, for chatgpt it is chats and sign-in. partly means the company reports errors or slow answers there.</p><p>${list(SERVICES.filter((s) => !['claude', 'openai', 'github', 'perplexity', 'mistral', 'replit'].includes(s.source[0])).map((s) => s.short || s.name))} publish only their problems. for those the most we can say is that no notice is open.</p><p>trouble in a side part never turns the answer to yes. it is written next to it instead, because a broken image tool is no reason to stop a chat.</p></section>
<section><h2>when a company says nothing</h2><p><strong>we only repeat what a company publishes.</strong> if its feed stops answering us for five minutes, its page says so and stops saying up. microsoft copilot and google ai studio have no public feed we can read, so they are not in the list.</p></section>
</div>
<section class="wrap st-use" aria-labelledby="badge"><h2 id="badge">put it on your own page</h2>
<div><h3>a badge</h3><p>a small picture that is always current. swap <code>claude</code> for any name from the list below. this is the markdown for a readme. in html, use the same picture address in an image tag.</p><p class="st-badge"><img src="/status/claude.svg" alt="claude status badge" width="126" height="24"> <img src="/status/chatgpt.svg" alt="chatgpt status badge" width="138" height="24"></p>${code(`[![claude status](${SITE}/status/claude.svg)](${SITE}/is-claude-down)`)}</div>
<div><h3>json</h3><p>one address for everything, one for each service. no key, open to any website. up to 120 requests a minute from one network, and the answer changes once a minute at most.</p>${code(`${SITE}/status.json\n${SITE}/status/claude.json`)}</div>
<div><h3>rss</h3><p>every notice as it opens and closes, for all of them or for one.</p>${code(`${SITE}/status.xml\n${SITE}/status/claude.xml`)}</div>
<p class="st-fine">names: ${SERVICES.map((s) => `<code>${s.id}</code>`).join(' ')}. please link to the page you take it from.</p></section>
<section class="wrap st-tools" aria-labelledby="tools"><h2 id="tools">it might be your limit, not an outage</h2><ul><li><a href="/tools/usage-reset"><b>when does my limit reset?</b><span>claude, codex and chatgpt windows, counted from when you started.</span></a></li><li><a href="/tools/token-counter"><b>how many tokens is this?</b><span>an estimate for each model family, worked out in your browser.</span></a></li></ul></section>
<section class="wrap st-from" aria-labelledby="from"><h2 id="from">where this comes from</h2><p>${list([...new Set(SERVICES.flatMap((s) => s.source.map((id) => SOURCES[id].host)))].map((h) => `<code>${h}</code>`))}. each is asked about once a minute. the data belongs to those companies. dusk bot is not affiliated with any of them, and takes no reports from visitors.</p>${since ? `<p>we have been watching since ${date(since)}. older days come from the companies' own lists.</p>` : ''}</section>
</div>`;
}

// changes when anything but the time of the check does
export const revOf = (v) => { let h = 5381; for (const c of JSON.stringify([v.state, v.stale, v.parts, v.open.map((i) => [i.id, i.stage, i.updates?.[0]?.at])])) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

// ---- data for others ----
export function serviceJson(s, v, src, { now, since }) {
  const n = numbers(s, src.incidents, src.from, now), out = (i) => ({ title: i.title, url: i.url, started_at: iso(i.at), ended_at: i.end === null || i.unsure ? null : iso(i.end), open: i.end === null, rated: i.impact || null, parts: i.touches.map((id) => partName(s, id)) });
  return { id: s.id, name: s.name, state: code(v.state), answer: answer(s, v).join(' '), checked_at: v.checkedAt ? iso(v.checkedAt) : null, stale: v.stale, last_known_state: code(v.last), feed_lists: v.reads ? 'parts and notices' : 'notices only', rev: revOf(v), page: SITE + s.path, official_page: s.official, source: s.source.map((id) => SOURCES[id].host), parts: v.parts.map((p) => ({ name: partName(s, p.id), main: Boolean(s.parts.find((x) => x.id === p.id).core), state: v.stale ? 'unknown' : code(p.state) })),
    open: v.open.map(out), last_90_days: { days_on_record: n.days, notices: n.all.count, days_with_a_notice: n.all.days, main_notices: n.main.count, main_days: n.main.days, typical_minutes: n.main.typical === null ? null : Math.round(n.main.typical), longest_minutes: n.main.longest === null ? null : Math.round(n.main.longest) },
    recent: n.recent.slice(0, 10).map(out), watching_since: since ? iso(since) : null, note: 'read from the official status feed of each company. dusk bot is not affiliated with them.' };
}
export const hubJson = (all, { checkedAt }) => ({ checked_at: checkedAt ? iso(checkedAt) : null, answer: hubAnswer(all).join(' '), services: SERVICES.map((s) => { const v = all[s.id]; return { id: s.id, name: s.name, state: code(v.state), answer: answer(s, v).join(' '), checked_at: v.checkedAt ? iso(v.checkedAt) : null, rev: revOf(v), page: SITE + s.path, json: `${SITE}/status/${s.id}.json` }; }), note: 'read from the official status feed of each company. dusk bot is not affiliated with them.' });

export function rss(entries, { title, path: at, page }) {
  const x = (v) => esc(v).replace(/&#39;/g, '&apos;'), when = (t) => new Date(t).toUTCString();
  const list_ = entries.flatMap(({ s, i }) => [{ s, i, at: i.at, end: false }, ...(i.end !== null && !i.unsure ? [{ s, i, at: i.end, end: true }] : [])]).sort((a, b) => b.at - a.at).slice(0, 60);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${x(title)}</title><link>${SITE}${page}</link><atom:link href="${SITE}${at}" rel="self" type="application/rss+xml"/><description>notices read from the companies' own status feeds by dusk bot, which is not affiliated with them</description><language>en</language>${list_.length ? `<lastBuildDate>${when(list_[0].at)}</lastBuildDate>` : ''}\n${list_.map(({ s, i, at: t, end }) => `<item><title>${x(`${s.name}: ${i.title}${end ? ` (over after ${span((i.end - i.at) / 60000)})` : ''}`)}</title><link>${x(i.url)}</link><guid isPermaLink="false">${x(`${s.id}:${i.id}:${end ? 'end' : 'start'}`)}</guid><pubDate>${when(t)}</pubDate><category>${x(s.name)}</category><description>${x(i.updates?.[0]?.text || i.title)}</description></item>`).join('\n')}\n</channel></rss>\n`;
}

// a badge in the site's own look. widths are worked out from rough letter widths, since a picture cannot measure text
const wide = (t) => [...t].reduce((w, c) => w + (/[ilj.,'! ]/.test(c) ? 3.4 : /[mw]/.test(c) ? 10 : /[ft r]/.test(c) ? 4.8 : 6.9), 0);
const BADGE = { up: '#0b7d47', quiet: '#2c6e63', watching: '#8a5a00', degraded: '#b14e00', down: '#c2242c', maintenance: '#5b45b8', unknown: '#55555f' };
export function badge(s, v) {
  const name = s.short || s.name, say = brief(v), a = Math.ceil(wide(name)) + 18, b = Math.ceil(wide(say)) + 34, w = a + b;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24" viewBox="0 0 ${w} 24" role="img" aria-label="${esc(name)}: ${say}"><title>${esc(name)}: ${say}</title><path fill="#131316" d="M4 0h${a - 4}v24h-${a - 4}v-2h-2v-2h-2v-16h2v-2h2z"/><path fill="${BADGE[v.state]}" d="M${a} 0h${b - 4}v2h2v2h2v16h-2v2h-2v2h-${b - 4}z"/><svg x="${a + 8}" y="6" width="12" height="12" viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="#fff" d="${GLYPH[v.state]}"/></svg><g fill="#fff" font-family="ui-sans-serif,system-ui,-apple-system,Segoe UI,Helvetica,Arial,sans-serif" font-size="13" font-weight="500"><text x="10" y="16.5" textLength="${a - 18}" lengthAdjust="spacingAndGlyphs">${esc(name)}</text><text x="${a + 25}" y="16.5" textLength="${b - 34}" lengthAdjust="spacingAndGlyphs">${say}</text></g></svg>`;
}
export const faqOf = (s) => s.faq.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: plain(q.a) } }));
export { byId, DAY };
