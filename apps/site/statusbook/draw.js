// the pictures: the ground of days, the bots on it, small strips and bars. svg only, no styles inside (the site forbids them)
import { depth } from './facts.js';
import { esc, dayName, monthName, MONTHS } from './words.js';

const CHECK = 'M1 3h1v1h1v1h1v-1h1v-1h1v-1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1z', BANG = 'M3.5 1h1v4h-1zM3.5 6h1v1h-1z';
const GLYPH = { up: CHECK, mostly: BANG, degraded: BANG, down: 'M2 2h1v1h2v-1h1v1h-1v2h1v1h-1v-1h-2v1h-1v-1h1v-2h-1z', maintenance: 'M2 2h4v1h-4zM2 5h4v1h-4z', quiet: 'M3 3h2v2h-2z', watching: 'M2 2h4v1h1v2h-1v1h-4v-1h-1v-2h1zM3 3v2h2v-2z', unknown: 'M2 1h4v1h-4zM5 2h1v2h-1zM3 4h2v1h-2zM3 6h2v1h-2z' };
const ROUND = 'M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z', BOX = 'M0 0h8v8h-8z';
// the shape says it as well as the colour
const SHAPE = { up: BOX, mostly: 'M1 0h6v1h1v6h-1v1h-6v-1h-1v-6h1z', degraded: 'M3 0h2v1h1v2h1v2h1v3h-8v-3h1v-2h1v-2h1z', down: ROUND, maintenance: BOX, quiet: ROUND, watching: BOX, unknown: 'M1 0h6v1h1v6h-1v1h-6v-1h-1v-6h1z' };
export const mark = (state, size = 20) => `<svg class="sb-mark s-${state}" viewBox="0 0 8 8" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${SHAPE[state]}"/><path fill="#fff" d="${GLYPH[state]}"/></svg>`;
// the same marks for a list of thousands: drawn once, then named
export const marks = `<svg class="vh" aria-hidden="true">${Object.keys(SHAPE).map((k) => `<symbol id="m-${k}" viewBox="0 0 8 8"><path fill="currentColor" d="${SHAPE[k]}"/><path fill="#fff" d="${GLYPH[k]}"/></symbol>`).join('')}</svg>`;
export const tiny = (state) => `<svg class="sb-mark s-${state}" width="12" height="12"><use href="#m-${state}"/></svg>`;
export { GLYPH };
export const moodOf = (state) => ({ up: 'up', quiet: 'up', mostly: 'up', watching: 'degraded', maintenance: 'degraded', degraded: 'degraded', down: 'down', unknown: 'unknown' })[state];

const COLOURS = ['blue', 'violet', 'sky', 'emerald', 'indigo', 'pink', 'tangerine', 'sun', 'lime', 'mint', 'cyan', 'coral'];
// the ones that float would hang over the ground
const spread = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function createBots(kit) {
  const bodies = Object.keys(kit).filter((b) => b !== 'kit');
  return (s, state, attrs = '', cls = '') => { const h = spread(s.id), body = s.bot?.[0] && kit[s.bot[0]] ? s.bot[0] : bodies[h % bodies.length], colour = s.bot?.[1] || COLOURS[(h >>> 8) % COLOURS.length], m = moodOf(state); return `<svg class="bot c-${colour}${cls ? ` ${cls}` : ''}" ${attrs || 'viewBox="0 0 100 100"'} shape-rendering="crispEdges" aria-hidden="true" data-px="${body}" data-mood="${m}">${kit[body][m]}</svg>`; };
}
const pixels = (rows, x, y, s, ink) => { const by = {}; rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = row[i]; if (c === '.') continue; let w = 1; while (row[i + w] === c) w++; (by[c] ||= []).push(`M${x + i * s} ${y + j * s}h${w * s}v${s}h${-w * s}z`); i += w - 1; } }); return Object.entries(by).map(([c, d]) => `<path fill="${ink[c]}" d="${d.join('')}"/>`).join(''); };
const FENCE = ['yyyyyyyyyyyy', 'yykkyykkyykk', 'kkyykkyykkyy', 'yyyyyyyyyyyy', '.pp......pp.', '.pp......pp.', '.pp......pp.'], WRENCH = ['b.b..', 'bbb..', '.bb..', '..bb.', '...bb', '....b'], ZED = ['zzz', '.z.', 'zzz'], FLOWER = ['.p.', 'pyp', '.p.'], GLASSES = ['.vv...vv.', 'vvvv.vvvv', 'vwwvvvwwv', 'vwwv.vwwv', '.vv...vv.'], FLAG = ['krrrr.', 'krrrrr', 'krrrr.', 'k.....', 'k.....', 'k.....', 'k.....'];
const INK = { y: '#ffd21f', k: '#2b2b33', p: '#fdfdfd', b: '#e9edf5', z: '#fff3a0', v: '#894ef0', w: '#e2f3ff', r: '#ff5c9d' };
export const TOP = 112, FLOOR = 176, W = 848, LEDGE = 128;

// one column a day (or a slice of time). d: -1 no record, 0 whole ground, 1 to 5 how deep the hole is
export function ground(cols, cell) {
  const paths = { t0: '', t1: '', u: '', s0: '', s1: '', d: '', e: '', b: '', n: '' }, runs = [];
  const rect = (k, x, y, w, h) => { const last = runs.findLast((r) => r.k === k && r.y === y && r.h === h && r.x + r.w === x); if (last) last.w += w; else runs.push({ k, x, y, w, h }); };
  cols.forEach((d, i) => {
    const x = i * cell, odd = i % 2;
    if (d < 0) { rect('b', x, TOP + 48, cell, 16); for (let k = 0; k < cell / 8; k++) runs.push({ k: 'n', x: x + 3 + k * 8, y: TOP + 4, w: 2, h: 2 }, { k: 'n', x: x + 3 + k * 8, y: TOP + 24, w: 2, h: 2 }); return; }
    const y = TOP + d * 8;
    if (!d) { rect(`t${odd}`, x, TOP, cell, 6); rect('u', x, TOP + 6, cell, 4); rect(`s${odd}`, x, TOP + 10, cell, 26); } else { rect('e', x, y, cell, 3); if (d < 5) rect(`s${odd}`, x, y + 3, cell, TOP + 36 - y - 3); }
    rect('d', x, d === 5 ? y + 3 : TOP + 36, cell, d === 5 ? 5 : 12); rect('b', x, TOP + 48, cell, 16);
    if ((i * 7) % 11 === 0 && d < 4) runs.push({ k: 'e', x: x + 2, y: TOP + 26, w: 4, h: 3 });
  });
  for (const r of runs) paths[r.k] += `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z`;
  return Object.entries(paths).map(([k, d]) => (d ? `<path class="g-${k}" d="${d}"/>` : '')).join('');
}
const at = (x, w, y = TOP) => `x="${x}" y="${Math.round((y - w * 0.9) * 10) / 10}" width="${w}" height="${w}" viewBox="0 0 100 100"`;
const wrap = (mood, inner, { label, extra = '', cls = '' }) => `<div class="sb-scene is-${mood}${cls}"><i class="sb-cloud" aria-hidden="true"></i><svg class="sb-ground" viewBox="0 0 ${W} ${FLOOR}" shape-rendering="crispEdges"${label ? ` role="img" aria-label="${esc(label)}"` : ''}${extra}>${inner}</svg></div>`;
// the service's bot at the end of the ground, with what fits its mood
function resident(bot, s, state, X) {
  const m = moodOf(state);
  if (state === 'mostly') return bot(s, state, at(X + 2, 72)) + pixels(FENCE, X + 76, TOP - 28, 4, INK);
  if (m === 'up') return bot(s, state, at(X + 28, 72)) + pixels(FLOWER, X + 8, TOP - 9, 3, { p: '#ffffff', y: '#ffb300' }) + pixels(FLOWER, X + 104, TOP - 9, 3, { p: '#ff9cc4', y: '#fff3a0' });
  if (m === 'degraded') return bot(s, state, at(X - 24, 68)) + pixels(WRENCH, X + 34, TOP - 34, 4, INK) + pixels(FENCE, X + 76, TOP - 28, 4, INK);
  if (m === 'down') return bot(s, state, at(X - 6, 72)) + [[X + 60, 72, 3], [X + 76, 56, 4], [X + 97, 36, 5]].map(([x, y, k]) => pixels(ZED, x, y, k, INK)).join('');
  return bot(s, state, at(X + 2, 72)) + pixels(GLASSES, X + 21, TOP - 34, 4, INK);
}
function ledge(state) {
  const cells = Array(LEDGE / 8).fill(0), m = moodOf(state);
  if (m === 'degraded') [5, 6, 7, 8].forEach((i, k) => { cells[i] = [2, 3, 3, 2][k]; });
  if (m === 'down') { cells[8] = 1; cells[9] = 3; cells[10] = 4; cells[11] = 2; }
  if (m === 'unknown') cells.fill(-1, 9);
  return cells;
}
// ninety days, today at the right with the bot
export function ninety(bot, s, state, days, label) {
  const X = days.length * 8, months = days.map((d, i) => { const t = new Date(d.day); return t.getUTCDate() === 1 && i > 3 && i < days.length - 6 ? `<text x="${i * 8}" y="${FLOOR - 4}">${MONTHS[t.getUTCMonth()]}</text><path class="g-m" d="M${i * 8 - 4} ${FLOOR - 13}h2v11h-2z"/>` : ''; }).join('');
  return wrap(moodOf(state), `<g class="sb-blocks">${ground([...days.map(depth), ...ledge(state)], 8)}</g><rect class="g-pick" x="-20" y="${TOP - 4}" width="8" height="${FLOOR - TOP + 4}" data-pick/>${months}${resident(bot, s, state, X)}`, { label, extra: ' data-days="8"' });
}
// one month, wide blocks with their dates; the bot stands at its end
export function month(bot, s, days, label, now) {
  const cell = 24, n = days.length, X = n * cell, pad = Math.floor((W - X) / 8), hurt = days.some((d) => d.n), text = days.map((d, i) => (i % 5 === 0 || i === n - 1 && i % 5 > 2 ? `<text x="${i * cell + 7}" y="${FLOOR - 4}">${new Date(d.day).getUTCDate()}</text>` : '')).join('');
  // the days of this month that have not come yet are ground nobody has walked on
  const inner = `<g class="sb-blocks">${ground(days.map((d) => (d.day > now ? 0 : depth(d))), cell)}<g transform="translate(${X} 0)">${ground(Array(pad).fill(0), 8)}</g></g><rect class="g-pick" x="-60" y="${TOP - 4}" width="${cell}" height="${FLOOR - TOP + 4}" data-pick/>${text}${bot(s, 'up', at(X + (W - X) / 2 - 34, 68))}`;
  return wrap(hurt ? 'up' : 'up', inner, { label, extra: ` data-days="${cell}"` });
}
// one notice as a hole and the way out of it: down when it opens, a step up for the cause, another for the fix, out when it closes
export function climb(bot, s, steps, { open, label }) {
  const LEVEL = { start: 5, investigating: 5, 'cause found': 4, 'watching the fix': 2, resolved: 0 }, lead = 12, tail = 22, room = W / 8 - lead - tail;
  const total = Math.max(1, steps.at(-1).at - steps[0].at), least = Math.min(10, Math.floor(room / steps.length)), free = room - least * Math.max(1, steps.length - 1);
  const xs = [lead]; for (let i = 1; i < steps.length; i++) xs.push(xs[i - 1] + least + Math.round((free * (steps[i].at - steps[i - 1].at)) / total));
  if (steps.length === 1 || open) xs.push(W / 8 - tail);
  const cols = Array(W / 8).fill(0); let level = 5;
  for (let i = 0; i < xs.length - 1; i++) { const st = steps[Math.min(i, steps.length - 1)]; level = Math.min(level, LEVEL[st.stage] || level); for (let x = xs[i]; x < xs[i + 1]; x++) cols[x] = Math.max(1, level); }
  if (open) for (let x = xs.at(-1); x < W / 8; x++) cols[x] = Math.max(1, level);
  const signs = steps.map((st, i) => { const x = xs[i] * 8, last = i === steps.length - 1 && i > 0, edge = x > W - 150; return `<path class="g-m" d="M${x} ${FLOOR - 13}h2v11h-2z"/><text x="${edge ? x - 5 : x + 6}" y="${FLOOR - 4}"${edge ? ' text-anchor="end"' : ''}>${esc(st.word)}</text>${last && !open ? '' : ''}`; }).join('');
  const end = open ? xs.at(-1) * 8 : (xs.at(-1)) * 8 + 34, foot = open ? TOP + Math.max(1, level) * 8 : TOP;
  return wrap(open ? 'degraded' : 'up', `<g class="sb-blocks">${ground(cols, 8)}</g>${pixels(FLAG, lead * 8 - 30, TOP - 28, 4, INK)}${bot(s, open ? 'degraded' : 'up', at(end, 68, foot))}${signs}`, { label });
}
// the crowd on the page with all of them: those in trouble stand in a hole
export function crowd(bot, rows) {
  const step = W / rows.length, cols = Array(W / 8).fill(0), size = Math.min(44, step - 6);
  const bots = rows.map(({ s, state, href, label }, i) => {
    const m = moodOf(state), x = Math.round((i * step + step / 2 - size / 2) / 4) * 4, c = Math.floor((i * step + step / 2) / 8), dip = m === 'down' ? 2 : m === 'degraded' ? 1 : 0, half = Math.min(3, Math.floor(step / 16));
    if (dip) for (let k = -half; k < half; k++) cols[c + k] = dip;
    return `<a href="${href}" aria-label="${esc(label)}">${bot(s, state, at(x, size, TOP + dip * 8))}${m === 'down' ? pixels(ZED, x + size - 6, 76, 3, INK) : m === 'degraded' ? pixels(WRENCH, x + size - 4, 82, 3, INK) : ''}</a>`;
  }).join('');
  return wrap('up', `<g class="sb-blocks">${ground(cols, 8)}</g>${bots}`, { cls: ' sb-crowd' });
}
// two of them on one page
export function strip(days) { const p = { a: '', b: '', c: '' }; days.forEach((d, i) => { const k = typeof d === 'number' ? d : depth(d), h = k < 0 ? 2 : 14 - Math.max(0, k) * 2.4; p[k < 0 ? 'c' : k ? 'b' : 'a'] += `M${i * 3} ${16 - h}h2.4v${h}h-2.4z`; }); return `<svg class="sb-strip" viewBox="0 0 ${days.length * 3} 16" preserveAspectRatio="none" aria-hidden="true">${Object.entries(p).map(([k, d]) => (d ? `<path class="m-${k}" d="${d}"/>` : '')).join('')}</svg>`; }
// columns of blocks: how many notices each month, weekday or hour had
export function bars(rows, { most = Math.max(1, ...rows.map((r) => r.n)), high = 12 } = {}) {
  return `<ol class="sb-bars">${rows.map((r) => { const k = r.n ? Math.max(1, Math.round((r.n / most) * high)) : 0, tag = r.href ? `a href="${r.href}"` : 'div'; return `<li><${tag}${r.on ? ' class="is-on"' : ''}><b>${r.n}</b><svg viewBox="0 0 8 ${high * 2}" preserveAspectRatio="none" aria-hidden="true">${k ? `<path d="${Array.from({ length: k }, (_, i) => `M0 ${high * 2 - (i + 1) * 2 + 0.3}h8v1.7h-8z`).join('')}"/>` : `<path class="is-none" d="M0 ${high * 2 - 0.5}h8v.5h-8z"/>`}</svg><span>${esc(r.name)}<i class="vh">${r.full ? ` ${esc(r.full)}` : ''}: ${r.n} ${r.n === 1 ? 'notice' : 'notices'}</i></span></${r.href ? 'a' : 'div'}></li>`; }).join('')}</ol>`;
}
// a badge in the site's own look; widths are worked out from rough letter widths, since a picture cannot measure text
const wide = (t) => [...t].reduce((w, c) => w + (/[ilj.,'! ]/.test(c) ? 3.4 : /[mw]/.test(c) ? 10 : /[ftr]/.test(c) ? 4.8 : 6.9), 0);
const BADGE = { up: '#0b7d47', mostly: '#8a5a00', quiet: '#2c6e63', watching: '#8a5a00', degraded: '#b14e00', down: '#c2242c', maintenance: '#5b45b8', unknown: '#55555f' };
export function badge(name, state, say) {
  const a = Math.ceil(wide(name)) + 18, b = Math.ceil(wide(say)) + 34, w = a + b;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="24" viewBox="0 0 ${w} 24" role="img" aria-label="${esc(name)}: ${say}"><title>${esc(name)}: ${say}</title><path fill="#131316" d="M4 0h${a - 4}v24h-${a - 4}v-2h-2v-2h-2v-16h2v-2h2z"/><path fill="${BADGE[state]}" d="M${a} 0h${b - 4}v2h2v2h2v16h-2v2h-2v2h-${b - 4}z"/><svg x="${a + 8}" y="6" width="12" height="12" viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="#fff" d="${GLYPH[state]}"/></svg><g fill="#fff" font-family="ui-sans-serif,system-ui,-apple-system,Segoe UI,Helvetica,Arial,sans-serif" font-size="13" font-weight="500"><text x="10" y="16.5" textLength="${a - 18}" lengthAdjust="spacingAndGlyphs">${esc(name)}</text><text x="${a + 25}" y="16.5" textLength="${b - 34}" lengthAdjust="spacingAndGlyphs">${say}</text></g></svg>`;
}
export { dayName, monthName };
