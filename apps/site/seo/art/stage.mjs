// what the hand-set scenes (own-scenes.mjs) are built with: the same sky strips, stepped pixel ground, kit objects, bots and
// clouds as every other hero (scene.mjs), plus a few flat pixel pieces (a box, a sign, a laptop, a window, a trail). a scene
// is 1320 by 528 and is shown as narrow as 360, so words on it are 34px or more and few.
import { worldSvg, botSvg, rng } from '../../art-src/og6/world.mjs';

export const W = 1320, H = 528;
export const C = { ink: '#1b1b1f', paper: '#fdfdfd', cream: '#fbf0d9', lime: '#c9f63f', grass: '#a9de33', lemon: '#fff3a0', gold: '#f8dd3f', pink: '#f99cc8', blush: '#ffc4dd', lilac: '#d0cefb', purple: '#c4a3f7', sky: '#a6e1fc', blue: '#5ab8f0', deep: '#286ef9', wood: '#e0b987', bark: '#c4976a', grey: '#dcdbe6', red: '#f75e51', green: '#38cf74', night: '#18275f' };
const GROUND = { meadow: ['#c9f63f', '#b9ea35', '#a9de33'], sand: ['#fbf0cf', '#f5e4b4', '#efd99e'], lilac: ['#d0cefb', '#c2bff6', '#b4b0ef'], lemon: ['#fff3a0', '#ffec7d', '#fbe36a'] };
const DOTS = { meadow: ['#ffc4dd', '#ffffff', '#fff3a0'], sand: ['#c9f63f', '#ffffff'], lilac: ['#ffffff', '#fff3a0', '#ffc4dd'], lemon: ['#ffc4dd', '#ffffff', '#c9f63f'] };
const STRIP_Y = { birches: 0.8, falls: 0.1, islands: 0.7, pond: 0.55, cliffs: 0.1, dunes: 0.9, layers: 1, sky: 0.6, lost: 0.5, terraces: 1 };
const SIZE = { 's-books': [420, 203], 's-button': [420, 630], 's-clock': [420, 405], 's-cloud': [420, 96], 's-coins': [420, 349], 's-computer': [520, 599], 's-key': [420, 288], 's-mailbox': [420, 506], 's-map': [420, 277], 's-mobile': [300, 567], 's-notebook': [520, 378], 's-palette': [420, 359], 's-parcel': [420, 431], 's-phone': [520, 387], 's-plug': [420, 377], 's-server': [420, 188], 's-signpost': [420, 545],
  'p-bag': [375, 419], 'p-binoculars': [420, 406], 'p-briefcase': [420, 370], 'p-bubbles': [420, 316], 'p-cap': [360, 419], 'p-chart': [297, 419], 'p-folder': [420, 360], 'p-house': [420, 401], 'p-laptop': [420, 404], 'p-magnifier': [298, 419], 'p-megaphone': [420, 333], 'p-mug': [313, 419], 'p-newspaper': [420, 316], 'p-receipt': [240, 418], 'p-shield': [368, 418] };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const six = (v) => Math.round(v / 6) * 6;

// sky: a strip's name, or 'night', 'dusk', 'teal' (the share cards' drawn skies, which bring their own grass).
// hills: [[centre, half width, rise]]; water: [[from, to]] cuts the ground open to a pond or a sea
export function stage({ sky = 'sky', ground = 'meadow', G = 420, hills = [], water = [], flip = false, seed = '', clouds = [] }) {
  const out = [], drawn = !STRIP_Y[sky] && STRIP_Y[sky] !== 0;
  const at = (x) => { let y = G; for (const [cx, half, rise] of hills) { const d = Math.abs(x - cx) / half; if (d < 1) y = Math.min(y, G - rise * (1 - d * d) ** 0.7); } return Math.round(y / 12) * 12; };
  const wet = (x) => water.some(([a, b]) => x >= a && x < b);
  const s = {
    W, H, G, at,
    raw: (html) => { out.push(html); return s; },
    r: (x, y, w, h, c) => s.raw(`<i style="left:${six(x)}px;top:${six(y)}px;width:${six(w)}px;height:${six(h)}px;background:${c}"></i>`),
    // a block with its corners stepped in by one pixel, a lighter lip on top and words on it when it has any
    box: (x, w, h, c, { foot, label, size = 38, lip, ink = C.ink, rot = 0 } = {}) => {
      const y = (foot ?? at(x) + 6) - h;
      return s.raw(`<b class="box" style="left:${six(x - w / 2)}px;top:${six(y)}px;width:${six(w)}px;height:${six(h)}px;background:${lip ? `linear-gradient(${lip} 0 12px, ${c} 12px)` : c};color:${ink};font-size:${size}px;${rot ? `rotate:${rot}deg` : ''}">${label ? esc(label) : ''}</b>`);
    },
    sign: (label, x, { w = 220, h = 84, pole = 90, size = 40, bg = C.paper, foot, ink } = {}) => { const f = foot ?? at(x) + 6; if (pole) s.r(x - 6, f - pole - 12, 12, pole + 12, C.wood); return s.box(x, w, h, bg, { foot: f - pole, label, size, ink }); },
    words: (t, x, y, size = 38, c = C.ink) => s.raw(`<span class="words" style="left:${x - 400}px;top:${y}px;font-size:${size}px;color:${c}">${esc(t)}</span>`),
    bot: (shape, colour, pose, size, x, { foot, flip: f = false, rot = 0 } = {}) => {
      const b = botSvg(shape, colour, pose, { grid: size > 190 ? 26 : 22, flip: f }), y = foot ?? at(x) + 6;
      const t = [f ? 'scaleX(-1)' : '', rot ? `rotate(${rot}deg)` : ''].join(' ').trim();
      return s.raw(`<div class="bot" style="left:${Math.round(x - size / 2 - size * b.px / b.G)}px;top:${Math.round(y - size * (b.pt + b.G) / b.G)}px;${t ? `transform:${t};transform-origin:50% 100%` : ''}">${b.svg(size)}</div>`);
    },
    prop: (name, h, x, { foot, flip: f = false, rot = 0 } = {}) => { const [w0, h0] = SIZE[name], w = Math.round(w0 * h / h0), y = foot ?? at(x) + 8; return s.raw(`<img class="px" src="${name.startsWith('p-') ? 'kit/' : ''}${name}.webp" style="left:${Math.round(x - w / 2)}px;top:${Math.round(y - h)}px;width:${w}px;height:${h}px;${f ? 'transform:scaleX(-1);' : ''}${rot ? `rotate:${rot}deg` : ''}" alt="">`); },
    // a name on a plain white tile: the only way another company's product appears
    tile: (label, size, x, { foot, rot = 0 } = {}) => { const y = (foot ?? at(x) + 6) - size, long = Math.max(...label.split(' ').map((w) => w.length)); return s.raw(`<div class="tile" style="left:${Math.round(x - size / 2)}px;top:${Math.round(y)}px;width:${size}px;height:${size}px;font-size:${Math.min(Math.round(size * 0.26), Math.floor(size * 1.5 / long))}px;${rot ? `rotate:${rot}deg` : ''}"><span>${esc(label)}</span></div>`); },
    // what a bot says: x is where its tail points, y the bubble's bottom edge
    say: (t, x, y, { right = false, size = 40 } = {}) => { if (!t) return s; const wide = t.length * size * 0.5 + 60; x = right ? Math.max(x, wide + 12) : Math.min(x, W - 12 - wide); return s.raw(`<div class="bubble${right ? ' right' : ''}" style="${right ? `right:${W - x}px` : `left:${x}px`};bottom:${H - y}px;font-size:${size}px">${esc(t)}</div>`); },
    cloud: (x, y, w, kind = 'pink') => { s.raw(`<img class="px" src="cloud-${kind}.png" style="left:${Math.round(x - w / 2)}px;top:${y}px;width:${w}px;height:${Math.round(w / 3)}px" alt="">`); return y + Math.round(w / 3 * 0.3); },
    laptop: (x, { w = 210, foot, screen = C.blue, on = true } = {}) => {
      const f = foot ?? at(x) + 6, h = Math.round(w * 0.62);
      s.box(x, w * 0.86, h, C.purple, { foot: f - 12 });
      s.r(x - w * 0.43 + 12, f - h, w * 0.86 - 24, h - 24, on ? screen : C.night);
      if (on) for (const [i, k] of [0.5, 0.7, 0.36].entries()) s.r(x - w * 0.43 + 30, f - h + 18 + i * 24, w * 0.6 * k, 12, i === 1 ? C.lime : C.paper);
      return s.r(x - w / 2, f - 18, w, 18, C.cream);
    },
    window: (x, y, w, h, { bar = C.purple, page = C.paper } = {}) => { s.box(x, w, h, page, { foot: y + h, lip: bar }); s.r(x - w / 2 + 6, y + 6, w - 12, 30, bar); for (const i of [0, 1, 2]) s.r(x - w / 2 + 24 + i * 24, y + 12, 12, 12, [C.paper, C.gold, C.lime][i]); return s; },
    paper: (x, y, w, h, { rows = 4, hi = 1, rot = 0 } = {}) => { let l = ''; for (let i = 0; i < rows; i++) l += `<u style="top:${24 + i * 24}px;width:${[74, 58, 68, 44, 62][i % 5]}%;background:${i === hi ? C.lime : C.grey}"></u>`; return s.raw(`<b class="box sheet" style="left:${six(x - w / 2)}px;top:${six(y)}px;width:${six(w)}px;height:${six(h)}px;background:${C.paper};${rot ? `rotate:${rot}deg` : ''}">${l}</b>`); },
    // a dotted trail through points
    trail: (pts, c = C.paper, gap = 30) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [d, e] = pts[i], n = Math.max(1, Math.round(Math.hypot(d - a, e - b) / gap)); for (let k = 0; k < n; k++) s.r(a + (d - a) * k / n, b + (e - b) * k / n, 12, 12, c); } return s; },
    // a pixel picture from rows of characters
    grid: (rows, cell, x, y, pal) => s.raw(`<svg class="px" style="left:${x}px;top:${y}px" width="${rows[0].length * cell}" height="${rows.length * cell}" shape-rendering="crispEdges">${rows.map((row, j) => [...row].map((c, i) => (pal[c] ? `<rect x="${i * cell}" y="${j * cell}" width="${cell}" height="${cell}" fill="${pal[c]}"/>` : '')).join('')).join('')}</svg>`),
    arrow: (x, y, c = C.paper, cell = 12, left = false) => s.grid(['....#...', '....##..', '#######.', '########', '#######.', '....##..', '....#...'].map((r) => (left ? [...r].reverse().join('') : r)), cell, x, y, { '#': c }),
    moon: (x, y, cell = 12) => s.grid(['..###.', '.##...', '##....', '##....', '##....', '.##...', '..###.'], cell, x, y, { '#': C.lemon }),
    sun: (x, y, cell = 12) => s.grid(['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'], cell, x, y, { '#': C.gold }),
    coin: (x, y, cell = 6) => s.grid(['.######.', '########', '##.##.##'.replace(/\./g, 'o'), '########', '.######.'], cell, x, y, { '#': C.gold, o: '#e5b81f' }),
    lock: (x, y, open = false, cell = 6, c = C.gold) => s.grid([open ? '...###...' : '..#####..', open ? '..#...#..' : '.##...##.', open ? '......#..' : '.##...##.', '#########', '#########', '####o####', '####o####', '#########'], cell, x, y, { '#': c, o: C.ink }),
    zzz: (x, y, c = C.lemon) => { for (const [i, k] of [6, 6, 9].entries()) s.grid(['####', '..#.', '.#..', '####'], k, x + i * 34, y - i * 34, { '#': c }); return s; },
    html: ({ base, font }) => {
      const r = rng(`stage:${seed}`);
      let world;
      if (drawn) world = worldSvg(sky, W, H, G, hills, `stage:${seed}`);
      else {
        const h = Math.round(W / 2.4), cols = GROUND[ground], cell = 12; let g = '';
        for (let x = 0; x < W; x += cell) {
          if (wet(x)) { g += `<rect x="${x}" y="${G + 24}" width="${cell}" height="${H}" fill="#69c9f5"/>`; if (r() < 0.16) g += `<rect x="${x}" y="${G + 36 + Math.floor(r() * 6) * cell}" width="24" height="6" fill="#d8f4ff"/>`; continue; }
          const y = at(x), w = Math.round(Math.sin((x) / 90) + 0.6);
          g += `<rect x="${x}" y="${y}" width="${cell}" height="${H - y}" fill="${cols[0]}"/><rect x="${x}" y="${y + (3 + w) * cell}" width="${cell}" height="${H}" fill="${cols[1]}"/><rect x="${x}" y="${y + (6 + w) * cell}" width="${cell}" height="${H}" fill="${cols[2]}"/>`;
        }
        for (let i = 0; i < 16; i++) { const x = Math.floor(r() * W / cell) * cell; if (!wet(x)) g += `<rect x="${x}" y="${at(x) + (3 + Math.floor(r() * 5)) * cell}" width="${cell}" height="${cell}" fill="${DOTS[ground][i % DOTS[ground].length]}"/>`; }
        world = `<img class="px" src="strip-${sky}.webp" style="left:0;top:${Math.round((G + 20 - h) * STRIP_Y[sky])}px;width:100%;height:${h}px;object-fit:cover;${flip ? 'transform:scaleX(-1)' : ''}" alt=""><svg class="px" style="left:0;top:0" width="${W}" height="${H}" shape-rendering="crispEdges">${g}</svg>`;
      }
      const sky2 = clouds.map(([x, y, k = 'lemon']) => `<img class="px" src="cloud-${k}.png" style="left:${x}px;top:${y}px;width:180px;height:60px" alt="">`).join('');
      return `<!doctype html><meta charset="utf-8"><base href="${base}"><style>
@font-face { font-family: "General Sans"; src: url("${font}"); font-weight: 200 700; }
* { box-sizing: border-box; margin: 0; }
body { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #a6e1fc; font-family: "General Sans"; color: ${C.ink}; -webkit-font-smoothing: antialiased; }
body > * { position: absolute; }
.world { left: 0; top: 0; }
.px { image-rendering: pixelated; }
.bot svg { display: block; overflow: visible; }
.box { display: grid; place-items: center; font-weight: 600; letter-spacing: -0.03em; line-height: 1; text-align: center; white-space: nowrap;
  clip-path: polygon(6px 0, calc(100% - 6px) 0, calc(100% - 6px) 6px, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 6px calc(100% - 6px), 0 calc(100% - 6px), 0 6px, 6px 6px); }
.sheet u { position: absolute; left: 13%; height: 12px; }
.words { width: 800px; text-align: center; font-weight: 600; letter-spacing: -0.03em; line-height: 1; }
.tile { display: grid; place-items: center; border-radius: 24%; background: #fff; box-shadow: 0 10px 0 rgba(27,27,31,0.08); font-weight: 600; letter-spacing: -0.03em; line-height: 1.04; text-align: center; }
.tile span { padding: 6px; }
.bubble { padding: 16px 26px 18px; border-radius: 30px 30px 30px 6px; background: #fff; font-weight: 500; letter-spacing: -0.02em; line-height: 1.1; white-space: nowrap; box-shadow: 0 8px 0 rgba(27,27,31,0.07); }
.bubble.right { border-radius: 30px 30px 6px 30px; }
</style>${world}${sky2}${out.join('')}`;
    },
  };
  return s;
}
