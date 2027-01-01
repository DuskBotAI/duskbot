// the drawings the status pages are made of, written once by the build: every service's bot in its four moods, the skies
// (small pngs the page scales up) and the mark on the badge. nothing here runs on the server
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { DuskPixel, bodyName, colourName } from '../mascot-src/pixel/crowd.js';

// mood: the eyes, a squash and where it looks. awake, at work, asleep, looking about
const MOODS = { up: ['open', 0, 0, 0], degraded: ['focus', 0, 1, 1], down: ['closed', 0.08, 0, 0], unknown: ['wide', 0, -1, 0] };
export function botMood(shape, mood) {
  const [eyes, sq, gx, gy] = MOODS[mood], body = bodyName(shape), b = DuskPixel.create(null, { body });
  b.sq.x = sq; b.gx.x = gx; b.gy.x = gy; b.T = 0.3;
  b.draw(eyes, eyes, 0, b.def.float && mood !== 'down' ? -b.def.N * 0.1 : 0);
  return `<g class="px" transform="translate(10 10) scale(${80 / b.G})"><path class="px-b" fill="currentColor" d="${b.d[0]}"/><path class="px-e" fill="#fff" d="${b.d[1]}"/></g>`;
}
export const botArt = (services) => Object.fromEntries([...services, { id: 'kit', bot: ['kit', 'violet'] }].map((s) => [s.id, { body: bodyName(s.bot[0]), colour: colourName(s.bot[1]), moods: Object.fromEntries(Object.keys(MOODS).map((m) => [m, botMood(s.bot[0], m)])) }]));

const crc = (() => { const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); return (b) => { let c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
function png(w, h, cells) {
  const colours = [...new Set(cells)], at = new Map(colours.map((c, i) => [c, i]));
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = at.get(cells[y * w + x]);
  const chunk = (type, data) => { const head = Buffer.alloc(8), body = Buffer.concat([Buffer.from(type), data]), tail = Buffer.alloc(4); head.writeUInt32BE(data.length); tail.writeUInt32BE(crc(body)); return Buffer.concat([head.subarray(0, 4), body, tail]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', Buffer.from(colours.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))))), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// a sky of 180 by 36 cells that repeats sideways: bands with scattered edges, far hills, near bushes, and what hangs in it
const SKIES = {
  up: { bands: ['#3cd0fd', '#7fdffc', '#b4eafd', '#d3f3ff'], far: '#d0cefb', near: '#3fd17a', dark: '#2fbf69', cloud: ['#ffffff', '#ffd3e4'] },
  degraded: { bands: ['#7845a6', '#b0559f', '#e27a9c', '#ffb08f'], far: '#9a5fb4', near: '#5a3f8f', dark: '#4b3480', cloud: ['#ffd9c2', '#f79fae'] },
  down: { bands: ['#0d1640', '#18275f', '#283b80', '#4a4aa3'], far: '#38408f', near: '#1f2f6b', dark: '#1a285e', stars: true },
  unknown: { bands: ['#c9d3de', '#d6dee7', '#e2e8ee', '#eceff3'], far: '#c3c8dc', near: '#a9b8b6', dark: '#9dadab', cloud: ['#f4f6f8', '#dfe4ea'] },
};
const CLOUD = ['....#####.....', '..#########...', '.############.', '##############', '.oooooooooooo.', '...ooooooo....'];
const MOON = ['..####.', '.###...', '###....', '###....', '###....', '.###...', '..####.'];
export function sky(mood) {
  const W = 180, H = 36, S = SKIES[mood], c = Array(W * H), put = (x, y, v) => { if (y >= 0 && y < H) c[y * W + ((x % W) + W) % W] = v; };
  let h = createHash('sha256').update(`sky:${mood}`).digest(), i = 0;
  const r = () => { if (i > 28) { h = createHash('sha256').update(h).digest(); i = 0; } const v = h.readUInt32BE(i); i += 4; return v / 2 ** 32; };
  const cuts = [0, 7, 15, 22];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c[y * W + x] = S.bands[cuts.findLastIndex((k) => y >= k)];
  cuts.slice(1).forEach((y, n) => [0.42, 0.16, 0.05].forEach((p, k) => { for (let x = 0; x < W; x++) { if (r() < p) put(x, y - 1 - k, S.bands[n + 1]); if (!k && r() < 0.12) put(x, y, S.bands[n]); } }));
  if (S.stars) { for (let n = 0; n < 70; n++) put(Math.floor(r() * W), Math.floor(r() * 23), n % 4 ? '#fff3a0' : '#ffffff'); MOON.forEach((row, y) => [...row].forEach((v, x) => v === '#' && put(118 + x, 6 + y, '#fff3a0'))); }
  if (S.cloud) for (const [cx, cy, cut] of [[14, 5, 0], [58, 11, 1], [101, 4, 0], [146, 10, 1]]) CLOUD.slice(cut).forEach((row, y) => [...row].forEach((v, x) => v !== '.' && put(cx + x, cy + y, v === '#' ? S.cloud[0] : S.cloud[1])));
  for (let x = 0; x < W; x++) {
    const t = (x / W) * Math.PI * 2, far = Math.round(27.5 - 2.4 * Math.sin(t * 3 + 0.6) - 1.6 * Math.sin(t * 5)), near = Math.round(31 - 1.2 * Math.sin(t * 9) - 1.1 * Math.sin(t * 13 + 1) - (r() < 0.2 ? 1 : 0));
    for (let y = far; y < H; y++) put(x, y, S.far);
    for (let y = near; y < H; y++) put(x, y, y === near && r() < 0.3 ? S.dark : S.near);
  }
  return png(W, H, c);
}
export function writeSkies(site) {
  const dir = path.join(site, 'art', 'status');
  fs.mkdirSync(dir, { recursive: true });
  for (const mood of Object.keys(SKIES)) { const file = path.join(dir, `sky-${mood}.png`), b = sky(mood); if (!fs.existsSync(file) || !fs.readFileSync(file).equals(b)) fs.writeFileSync(file, b); }
}
