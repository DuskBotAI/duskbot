// the picture: a town at dusk. a house is a server. a light in its windows means it answered us (or its package is there to
// install), a lock on the door means it wants a key or a sign-in, a taller house has more stars, a mast means it lives on the
// internet and a chimney that it runs on your own computer. on the front page a house is a topic and a window some servers
import { esc } from './format.js';

const WALL = [['#5b3f92', '#4a3179'], ['#474089', '#393270'], ['#7a4590', '#643676'], ['#3d4a8f', '#2f3a75'], ['#8a4a86', '#713a6e'], ['#544a9c', '#433a82']];
const SIZES = { l: { w: 1440, h: 420, u: 4, floor: 92, font: 14 }, m: { w: 900, h: 372, u: 4, floor: 80, font: 13 }, s: { w: 390, h: 324, u: 3, floor: 70, font: 12 } };
const r = (x, y, w, h) => `M${x} ${y}h${w}v${h}h-${w}z`, path = (c, d) => (d ? `<path class="${c}" d="${d}"/>` : '');
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
export const floors = (stars) => (stars >= 10_000 ? 5 : stars >= 1000 ? 4 : stars >= 100 ? 3 : stars >= 10 ? 2 : 1);

const grass = (S) => { const g = S.h - S.floor, u = S.u * 4; let a = '', b = ''; for (let x = 0, i = 0; x < S.w; x += u, i++) if ((i * 5) % 7 < 3) a += r(x, g, u, u); for (let x = 0, i = 0; x < S.w; x += u * 2, i++) if ((i * 7) % 5 < 2) b += r(x + u, g + u * 1.5, u / 2, u / 2); return `<path class="t-g0" d="M0 ${g}h${S.w}v${S.h - g}H0z"/>${path('t-g1', a)}${path('t-g2', b)}`; };
export const bot = (art, x, y, s) => `<g transform="translate(${x} ${y}) scale(${+(s / art.g).toFixed(4)})" fill="${art.c}"><path d="${art.b}"/><path fill="#fff" d="${art.e}"/></g>`;

// one house, its left foot at x. returns what to draw and how wide it is, in pixels
function house({ id, on, lock, net, pkg, stars }, x, ground, u, i) {
  const f = floors(stars), k = hash(id), W = 24 + (k % 3) * 2, H = f * 10 + 10, [wall, side] = WALL[k % WALL.length], top = ground - H * u, at = (cx, cy, w, h) => r(x + cx * u, ground - cy * u, w * u, h * u);
  let body = at(0, H, W, H), shade = at(W - 3, H, 3, H), roof = '', lit = '', dark = '', frame = '';
  const flat = (k >> 3) % 3 === 0; if (flat) roof = at(-1, H + 2, W + 2, 2); else for (let s = 0; s < 4; s++) roof += at(-1 + s * 3, H + 2 + s * 2, W + 2 - s * 6, 2);
  const up = flat ? 2 : 8, extra = [];
  if (net) extra.push(path('t-mast', at(W - 6, H + up + 9, 1, 9 + (flat ? 0 : 3)) + at(W - 8, H + up + 7, 5, 1)), path(`t-tip${on ? ' is-on' : ''}`, at(W - 6, H + up + 11, 1, 2)));
  if (pkg) extra.push(path('t-chim', at(3, H + up + 1, 4, up + 1)));
  const n = W >= 26 ? 4 : 3, gap = Math.floor((W - n * 4) / (n + 1)); let w = 0;
  for (let y = 0; y < f; y++) for (let c = 0; c < n; c++, w++) { const px = gap + c * (4 + gap), d = at(px, H - 3 - y * 10, 4, 5); if (on && !((k >> (w % 12)) & 1 && w % 3 === 1)) lit += d; else dark += d; }
  const dx = Math.floor(W / 2) - 3, open = on && !lock; frame = at(dx - 1, 9, 8, 9); const door = at(dx, 8, 6, 8), knob = lock ? path('t-lock', at(dx + 1, 5, 4, 3) + at(dx + 2, 7, 1, 2) + at(dx + 3, 7, 1, 2) + at(dx + 2, 7, 2, 1)) : '';
  return { W: W * u, dx: x + dx * u, top: ground - (H + up + (net ? 11 : 1)) * u, svg: `${extra.join('')}<path fill="${side}" d="${roof}"/><path fill="${wall}" d="${body}"/><path fill="${side}" d="${shade}"/>${path('t-dark', dark)}${path(`t-lit t-d${i % 6}`, lit)}${path('t-frame', frame)}${path(open ? 't-open' : 't-door', door)}${open ? path('t-spill', at(dx - 1, 0, 8, 2) + at(dx - 3, -2, 12, 2)) : ''}${knob}` };
}
const wide = (label, font) => Math.ceil(label.length * font * 0.55 + 16);
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}.` : s);

// spots: [{ id, label, href, on, lock, net, pkg, stars, main }]. the first is the one the page is about, the others stand left and
// right of it in turn
export function street({ spots, art, say }) {
  const one = (size) => {
    const S = SIZES[size], ground = S.h - S.floor, max = size === 's' ? 14 : 22, set = spots.slice(0, size === 's' ? 3 : size === 'm' ? 5 : 9).map((s, i) => { const label = clip(s.label, s.main ? max + 6 : max), u = S.u + (s.main && size !== 's' && floors(s.stars) < 4 ? 1 : 0), h = house(s, 0, ground, u, i); return { ...s, label, u, w: h.W, slot: Math.max(h.W, wide(label, S.font)) + S.u * 5 }; });
    // the page's own house in the middle, the closest ones beside it
    const row = []; set.forEach((s, i) => (i % 2 ? row.push(s) : row.unshift(s))); if (set[0]?.main) { row.splice(row.indexOf(set[0]), 1); row.splice(Math.ceil(row.length / 2), 0, set[0]); }
    while (row.length > 1 && row.reduce((n, s) => n + s.slot, 0) > S.w - 12) row.splice(row.at(-1).main ? 0 : row.length - 1, 1);
    const total = row.reduce((n, s) => n + s.slot, 0), air = Math.min(S.u * 14, (S.w - total) / (row.length + 1)); let x = (S.w - total - air * (row.length - 1)) / 2, out = '';
    row.forEach((s, i) => {
      const left = Math.round(x + (s.slot - s.w) / 2), h = house(s, left, ground, s.u, i), tw = wide(s.label, S.font), tx = Math.round(x + (s.slot - tw) / 2), ty = ground + S.u * 6, b = s.main && art ? bot(art, h.dx + s.u * 8, ground - s.u * 9, s.u * 10) : '';
      const inner = `${h.svg}${b}<rect class="t-tag" x="${tx}" y="${ty}" width="${tw}" height="${S.font + 10}"/><text class="t-name" x="${tx + tw / 2}" y="${ty + S.font + 2}" text-anchor="middle">${esc(s.label)}</text>`;
      out += s.href ? `<a class="t-one" href="${esc(s.href)}">${inner}</a>` : `<g class="t-one${s.main ? ' is-main' : ''}">${inner}</g>`; x += s.slot + air;
    });
    return `<svg class="t-town t-${size}" viewBox="0 0 ${S.w} ${S.h}" role="img" aria-label="${esc(say)}">${grass(S)}${out}</svg>`;
  };
  return `<div class="t-scene">${['l', 'm', 's'].map(one).join('')}</div>`;
}

// the whole town. houses: [{ id, label, href, n, open, key, own }], biggest first. one window stands for `per` servers
export function town({ houses, say, per, arts = [] }) {
  const one = (size) => {
    const S = SIZES[size], ground = S.h - S.floor, u = size === 's' ? 2 : 4, room = Math.floor((ground - 40) / u), set = houses.slice(0, size === 'l' ? 14 : size === 'm' ? 9 : 5), out = [];
    const built = set.map((h) => { const w = Math.max(6, Math.round(h.n / per)), most = Math.floor((room - 16) / 5); let cols = Math.max(4, Math.ceil(w / most)); while (w / cols > most * 0.8 && cols < 12) cols++; const rows = Math.ceil(w / cols), W = cols * 4 + 3; return { h, w, cols, rows, W, slot: Math.max(W * u, wide(h.label, S.font)) + u * 3 }; });
    // tallest near the middle, so it reads as a town and not as a chart
    const row = []; [...built].sort((a, b) => b.rows - a.rows).forEach((b, i) => (i % 2 ? row.push(b) : row.unshift(b))); while (row.length > 1 && row.reduce((n, b) => n + b.slot, 0) > S.w - 16) row.splice(row[0].h.n < row.at(-1).h.n ? 0 : row.length - 1, 1);
    const total = row.reduce((n, b) => n + b.slot, 0), air = Math.min(u * 8, (S.w - total) / (row.length + 1)); let x = (S.w - total - air * (row.length - 1)) / 2;
    row.forEach((b, i) => {
      const { h } = b, k = hash(h.id), [wall, side] = WALL[k % WALL.length], H = b.rows * 5 + 12, l = Math.round(x + (b.slot - b.W * u) / 2), at = (cx, cy, w, hh) => r(l + cx * u, ground - cy * u, w * u, hh * u), of = [h.open, h.key, h.own], sum = of.reduce((a, c) => a + c, 0) || 1, marks = ['', '', ''], step = [h.open / sum, h.key / sum], roof = k % 2 ? at(-1, H + 2, b.W + 2, 2) : at(-1, H + 2, b.W + 2, 2) + at(2, H + 4, b.W - 4, 2) + at(5, H + 6, Math.max(2, b.W - 10), 2);
      for (let j = 0; j < b.w; j++) { const q = ((j * 0.618034 + (k % 97) / 97) % 1), t = q < step[0] ? 0 : q < step[0] + step[1] ? 1 : 2; marks[t] += at(2 + (j % b.cols) * 4, H - 2 - Math.floor(j / b.cols) * 5, 3, 3); }
      const dx = Math.floor(b.W / 2) - 2, tw = wide(h.label, S.font), tx = Math.round(x + (b.slot - tw) / 2), ty = ground + u * 6;
      out.push(`<a class="t-one" href="${esc(h.href)}"><path fill="${side}" d="${roof}${at(b.W - 5, H + (k % 2 ? 8 : 12), 1, 6)}"/><path fill="${wall}" d="${at(0, H, b.W, H)}"/><path fill="${side}" d="${at(b.W - 2, H, 2, H)}"/>${path(`t-lit t-d${i % 6}`, marks[0])}${path(`t-key t-d${(i + 2) % 6}`, marks[1])}${path(`t-own t-d${(i + 4) % 6}`, marks[2])}${path('t-frame', at(dx - 1, 7, 6, 7))}${path('t-open', at(dx, 6, 4, 6))}<rect class="t-tag" x="${tx}" y="${ty}" width="${tw}" height="${S.font + 10}"/><text class="t-name" x="${tx + tw / 2}" y="${ty + S.font + 2}" text-anchor="middle">${esc(h.label)}</text></a>`); x += b.slot + air;
      if (arts.length && i % 4 === 1 && size !== 's') out.push(bot(arts[(i >> 2) % arts.length], Math.round(x - air / 2 - u * 7), ground - u * 8, u * 9));
    });
    return `<svg class="t-town t-${size}" viewBox="0 0 ${S.w} ${S.h}" role="img" aria-label="${esc(say)}">${grass(S)}${out.join('')}</svg>`;
  };
  return `<div class="t-scene">${['l', 'm', 's'].map(one).join('')}</div>`;
}
