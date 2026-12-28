// the picture on every model page. price is height: the ground is nearly free, the top is a hundred dollars for a million
// tokens. left to right is how much a model can read at once. a block is a model you can use today, a bot is one the page is
// about. where a block sits inside its column means nothing, it only keeps blocks from covering each other
import { blend } from './build.js';
import { esc, usd } from './format.js';

export const COLS = [[0, 1e5, 'under 100k'], [1e5, 1.8e5, '128k'], [1.8e5, 4e5, '200k to 262k'], [4e5, 9e5, '500k'], [9e5, 1.5e6, '1 million tokens'], [1.5e6, Infinity, '2m +']];
const SHORT = ['<100k', '128k', '200k', '500k', '1 million', '2m+'];
const LO = 0.02, HI = 60, TICKS = [0.1, 1, 10];
const SIZES = { l: { w: 1440, h: 500, block: 11, gap: 3, bot: 52, font: 14, left: 120, right: 60, top: 64, floor: 84 }, m: { w: 900, h: 440, block: 8, gap: 2, bot: 40, font: 13, left: 66, right: 24, top: 56, floor: 74 }, s: { w: 390, h: 430, block: 5, gap: 1, bot: 32, font: 12, left: 40, right: 8, top: 40, floor: 62 } };

export function layout(models, marks, size) {
  const S = SIZES[size], P = S.block + S.gap, ground = S.h - S.floor, plot = ground - S.top - 10;
  const yOf = (b) => ground - 10 - (Math.log(Math.min(HI, Math.max(LO, b)) / LO) / Math.log(HI / LO)) * plot;
  const colOf = (m) => COLS.findIndex(([a, b]) => m.ctx >= a && m.ctx < b);
  const marked = new Map(marks.map((k) => [k.m, k])), cols = COLS.map(() => []);
  for (const m of models) if (!marked.has(m)) cols[colOf(m)].push(m);
  for (const k of marks) cols[colOf(k.m)].push(k.m);
  // a column is as wide as its busiest height needs, with the names of its bots
  const size2 = (k) => Math.max(S.bot, k.label.length * S.font * 0.56 + 14), H = S.bot + S.font + 10, topOf = (m) => yOf(blend(m.price)) - S.bot / 2;
  const need = cols.map((l, i) => {
    const rows = new Map(), mine = marks.filter((k) => colOf(k.m) === i);
    for (const m of l) if (!marked.has(m)) { const r = Math.round(yOf(blend(m.price)) / P); rows.set(r, (rows.get(r) || 0) + 1); }
    const abreast = Math.max(0, ...mine.map((k) => mine.filter((x) => Math.abs(topOf(x.m) - topOf(k.m)) < H).reduce((n, x) => n + size2(x) + P * 2, 0))) / P;
    return Math.max(size === 's' ? 5 : 7, abreast, ...rows.values());
  });
  const room = S.w - S.left - S.right, total = need.reduce((x, y) => x + y, 0), wide = need.map((n) => (n / total) * room), start = wide.map((_, i) => S.left + wide.slice(0, i).reduce((x, y) => x + y, 0));
  const taken = new Set(), key = (c, r) => `${c}:${r}`, blocks = [], bots = [], plain = new Set();
  const free = (x, y, w, h) => { for (let r = Math.floor(y / P); r <= Math.floor((y + h - 1) / P); r++) for (let c = Math.floor(x / P); c <= Math.floor((x + w - 1) / P); c++) if (taken.has(key(c, r))) return false; return true; };
  const fill = (x, y, w, h) => { for (let r = Math.floor(y / P); r <= Math.floor((y + h - 1) / P); r++) for (let c = Math.floor(x / P); c <= Math.floor((x + w - 1) / P); c++) taken.add(key(c, r)); };
  // bots first. a bot stays over its own column, because left and right mean something; one with no room there is a block
  for (const k of [...marks].sort((x, y) => Number(Boolean(y.main)) - Number(Boolean(x.main)))) {
    const i = colOf(k.m), y = topOf(k.m), W = size2(k), side0 = marks.filter((x) => x.main && k.main && colOf(x.m) === i && Math.abs(topOf(x.m) - y) < H), before = side0.slice(0, side0.indexOf(k)).reduce((n, x) => n + size2(x) + P, 0), all = side0.reduce((n, x) => n + size2(x) + P, 0), mid = start[i] + wide[i] / 2 + (side0.length > 1 ? before + W / 2 - (all - P) / 2 : 0), slack = Math.max(0, (wide[i] - S.bot) / 2);
    let best = null;
    for (let step = 0; step * P <= slack && best === null; step++) for (const side of [1, -1]) { const x = Math.min(S.w - 4 - W, Math.max(4, mid + side * step * P - W / 2)); if (free(x, y, W, H)) { best = x; break; } }
    if (best === null && !k.main) { plain.add(k.m); continue; }
    const x = best ?? Math.min(S.w - W - 4, Math.max(4, mid - W / 2)); fill(x, y, W, H);
    bots.push({ ...k, x: Math.round(x + W / 2 - S.bot / 2), y: Math.round(y), lx: Math.round(x), lw: Math.round(W), ly: Math.round(y + S.bot + 3) });
  }
  for (let i = 0; i < cols.length; i++) for (const m of cols[i].filter((x) => !marked.has(x) || plain.has(x)).sort((a, b) => b.sellers - a.sellers)) {
    const y = Math.round(yOf(blend(m.price)) / P) * P, mid = Math.round((start[i] + wide[i] / 2) / P) * P;
    let x = mid, ok = false;
    for (let step = 0; step < 90 && !ok; step++) for (const side of [1, -1]) { x = mid + side * step * P; if (x < 2 || x > S.w - S.block - 2) continue; if (!taken.has(key(x / P, y / P))) { ok = true; break; } }
    if (!ok) continue;
    taken.add(key(x / P, y / P)); blocks.push({ m, x, y });
  }
  return { S, ground, yOf, start, wide, blocks, bots };
}

const grass = (S, ground) => { const u = S.w > 800 ? 16 : 10; let a = '', b = ''; for (let x = 0, i = 0; x < S.w; x += u, i++) if (i % 2) a += `M${x} ${ground}h${u}v${u}h-${u}z`; for (let x = 0, i = 0; x < S.w; x += u * 2, i++) if ((i * 7) % 5 < 2) b += `M${x + u} ${ground + u}h${u / 2}v${u / 2}h-${u / 2}z`; return `<path class="k-g0" d="M0 ${ground}h${S.w}v${u}H0z"/><path class="k-g1" d="${a}"/><path class="k-g2" d="M0 ${ground + u}h${S.w}v${S.h - ground - u}H0z"/><path class="k-g0" d="${b}"/>`; };
export const bot = (art, x, y, size, cls = '') => `<g class="k-bot ${cls}" transform="translate(${x} ${y}) scale(${+(size / art.g).toFixed(4)})" fill="${art.c}"><path d="${art.b}"/><path fill="#fff" d="${art.e}"/></g>`;

// marks: [{ m, label, art, href, main }]. live: every block is its own element so the explorer can filter it
export function sky({ models, marks, arts, say, live = false, only = null }) {
  const one = (size) => {
    const L = layout(models, marks.slice(0, size === 's' ? 5 : 8), size), { S, ground } = L;
    const box = (b) => `M${b.x} ${b.y}h${S.block}v${S.block}h-${S.block}z`;
    const group = (open) => { const l = L.blocks.filter((b) => b.m.open === open); if (live) return `<g class="k-b ${open ? 'is-open' : ''}">${l.map((b) => `<path data-s="${b.m.slug}" d="${box(b)}"/>`).join('')}</g>`; const on = only ? l.filter((b) => only.has(b.m)) : l, off = only ? l.filter((b) => !only.has(b.m)) : []; return `${off.length ? `<path class="k-b k-off ${open ? 'is-open' : ''}" d="${off.map(box).join('')}"/>` : ''}${on.length ? `<path class="k-b ${open ? 'is-open' : ''}" d="${on.map(box).join('')}"/>` : ''}`; };
    const ticks = TICKS.map((v) => { const y = Math.round(L.yOf(v)); return `<path class="k-line" d="M${size === 's' ? 38 : S.left - 56} ${y}H${S.w}"/><text class="k-tick" x="${size === 's' ? 6 : S.w > 1000 ? 24 : 12}" y="${y + 4}">${usd(v)}</text>`; }).join('');
    const kept = []; for (const i of [4, 2, 1, 5, 0, 3]) { const x = L.start[i] + L.wide[i] / 2; if (kept.every((k) => Math.abs(L.start[k] + L.wide[k] / 2 - x) > (size === 's' ? 46 : 84))) kept.push(i); }
    const base = COLS.map((c, i) => `<text class="k-col" x="${Math.round(L.start[i] + L.wide[i] / 2)}" y="${ground + S.floor - (size === 's' ? 16 : 24)}" text-anchor="middle">${size === 'l' ? c[2] : SHORT[i]}</text>`).filter((_, i) => kept.includes(i)).join('');
    const bots = [...L.bots].sort((a, b) => Number(a.main) - Number(b.main)).map((b) => `<a class="k-one${b.main ? ' is-main' : ''}" href="${esc(b.href)}">${bot(b.art, b.x, b.y, S.bot)}<rect class="k-tag" x="${b.lx}" y="${b.ly}" width="${b.lw}" height="${S.font + 8}"/><text class="k-name" x="${b.lx + b.lw / 2}" y="${b.ly + S.font + 1}" text-anchor="middle">${esc(b.label)}</text></a>`).join('');
    return `<svg class="k-sky k-${size}" viewBox="0 0 ${S.w} ${S.h}" role="img" aria-label="${esc(say)}">${ticks}<g class="k-rise">${group(false)}${group(true)}${bots}</g>${grass(S, ground)}${base}</svg>`;
  };
  return `<div class="k-scene"><span class="k-cloud" aria-hidden="true"></span>${['l', 'm', 's'].map(one).join('')}</div>
<div class="wrap k-read"><span>higher costs more, further right reads more</span><p data-sky-read></p><span class="k-key"><i class="k-dot"></i>closed <i class="k-dot is-open"></i>open weights</span></div>`;
}
