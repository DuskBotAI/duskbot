// bigger pieces for the drawn heroes, put together from stage.mjs's blocks: buildings, coins, gauges, gates, things on wheels.
// each takes the stage first, then where its middle stands; foot is the ground under it unless said otherwise
import { C } from './stage.mjs';

const ground = (s, x, foot) => foot ?? s.at(x) + 6;
export const house = (s, x, w, h, c, roof, foot) => { const f = foot ?? s.at(x) + 6; s.box(x, w, h, c, { foot: f }); for (let i = 0; i < 4; i++) s.r(x - w / 2 - 18 + i * 24, f - h - i * 18 - 12, w + 36 - i * 48, 18, roof); return f - h; };
export const pane = (s, x, y, lit = true, k = 42) => { s.r(x - k / 2, y, k, k, lit ? C.lemon : '#3f5088'); s.r(x - 3, y, 6, k, C.purple); s.r(x - k / 2, y + k / 2 - 3, k, 6, C.purple); };
export const jar = (s, x, w, h, fill, c) => { const f = s.at(x) + 6; s.box(x, w, h, '#e8f8ff', { foot: f }); s.r(x - w / 2 + 12, f - 12 - (h - 36) * fill, w - 24, (h - 36) * fill, c); s.r(x - w / 2 - 6, f - h - 6, w + 12, 18, C.purple); return f; };
// a neat pile of coins; the height is how much, never a sum
export const coins = (s, x, n, { w = 90, foot, c = C.gold, lip = C.lemon } = {}) => { const f = ground(s, x, foot); for (let k = 0; k < n; k++) s.box(x + (k % 2 ? 6 : 0), w, 30, c, { foot: f - k * 30, lip }); return f - n * 30; };
// a little shop: striped awning, a sign over it, a counter
export const shop = (s, x, w, h, name, { c = C.pink, foot, shut = false, size = 40 } = {}) => {
  const f = ground(s, x, foot), n = Math.round(w / 48), k = w / n;
  s.box(x, w - 24, h, shut ? '#e6e5ee' : C.cream, { foot: f }).r(x - w / 2 + 36, f - h + 60, w - 72, h - 126, shut ? '#a7a6b8' : C.sky);
  for (let i = 0; i < n; i++) s.r(x - w / 2 + i * k, f - h, k + 6, i % 2 ? 42 : 54, i % 2 ? C.paper : shut ? '#b9b8c6' : c);
  s.r(x - w / 2, f - 66, w, 18, C.wood);
  if (name) s.box(x, Math.min(w, name.length * size * 0.56 + 50), 60, C.paper, { foot: f - h - 6, label: name, size });
  return { top: f - h, counter: f - 66 };
};
export const chair = (s, x, c, { foot, h = 150 } = {}) => { const f = ground(s, x, foot); return s.r(x - 42, f - h, 18, h, c).r(x - 42, f - h, 48, 18, c).r(x - 42, f - h / 2, 90, 18, c).r(x + 30, f - h / 2, 18, h / 2, c); };
// an hourglass: full is how much sand is still on top, 0 to 1
export const glass = (s, x, full, c, { foot, cell = 12 } = {}) => {
  const f = ground(s, x, foot), rows = ['##########', '.x......x.', '.x......x.', '.x......x.', '..x....x..', '...x..x...', '...x..x...', '..x....x..', '.x......x.', '.x......x.', '.x......x.', '##########'];
  s.grid(rows, cell, x - 5 * cell, f - 12 * cell, { '#': C.purple, x: C.paper });
  const top = Math.round(full * 4), low = 4 - top, wide = [6, 6, 6, 4], under = [6, 6, 6, 4];
  for (let i = 4 - top; i < 4; i++) s.r(x - wide[i] * cell / 2, f - (11 - i) * cell, wide[i] * cell, cell, c);
  for (let i = 0; i < low; i++) s.r(x - under[i] * cell / 2, f - (2 + i) * cell, under[i] * cell, cell, c);
  if (full > 0 && full < 1) s.r(x - 3, f - 7 * cell, 6, cell * 3, c);
  return s;
};
// a gate across a path: two posts and a bar, down or lifted
export const gate = (s, x, { open = false, foot, w = 150, c = C.red, label } = {}) => { const f = ground(s, x, foot); s.r(x - w / 2 - 12, f - 150, 24, 150, C.cream).r(x - w / 2 - 12, f - 162, 24, 12, c); if (open) for (let i = 0; i < 5; i++) s.r(x - w / 2 + 12 + i * 12, f - 138 - i * 30, 18, 30, i % 2 ? C.paper : c); else { for (let i = 0; i < 5; i++) s.r(x - w / 2 + 12 + i * (w / 5), f - 120, w / 5, 24, i % 2 ? C.paper : c); s.r(x + w / 2 + 6, f - 130, 18, 130, C.cream); } if (label) s.box(x - w / 2, 170, 54, C.paper, { foot: f - 168, label, size: 36 }); return s; };
export const door = (s, x, w, h, c, name, { open = false, foot, size = 40 } = {}) => { const f = ground(s, x, foot); s.box(x, w, h, C.cream, { foot: f }).r(x - w / 2 + 24, f - h + 24, w - 48, h - 24, open ? C.night : c); if (open) s.r(x - w / 2 + 24, f - h + 24, 42, h - 24, c); else s.r(x + w / 2 - 54, f - h / 2, 12, 24, C.ink); return s.box(x, Math.max(w - 10, name.length * size * 0.56 + 40), 60, C.paper, { foot: f - h - 6, label: name, size }); };
// a train wagon, or its engine
export const wagon = (s, x, c, { foot, w = 140, h = 96, engine = false, label } = {}) => { const f = ground(s, x, foot) - 18; s.box(x, w, h, c, { foot: f, label, size: 38 }); if (engine) s.box(x + 24, 72, 72, c, { foot: f - h + 6, lip: C.paper }).r(x + 6, f - h - 42, 36, 30, C.sky).r(x - 54, f - h - 36, 30, 42, C.ink); for (const d of [-w / 2 + 30, w / 2 - 30]) s.box(x + d, 42, 42, C.ink, { foot: f + 20 }); return s; };
export const belt = (s, x, w, { foot } = {}) => { const f = ground(s, x, foot); s.box(x, w, 36, '#8b8aa0', { foot: f - 60, lip: C.grey }); for (let i = 0; i < Math.floor(w / 60); i++) s.r(x - w / 2 + 24 + i * 60, f - 84, 18, 12, C.ink); s.r(x - w / 2 + 30, f - 60, 24, 60, C.bark).r(x + w / 2 - 54, f - 60, 24, 60, C.bark); return f - 96; };
export const well = (s, x, c, { foot, w = 200 } = {}) => { const f = ground(s, x, foot); s.r(x - w / 2 + 6, f - 230, 18, 160, C.bark).r(x + w / 2 - 24, f - 230, 18, 160, C.bark).box(x, w + 48, 42, c, { foot: f - 222 }).box(x, w, 96, C.grey, { foot: f, lip: C.paper }); for (let i = 0; i < 4; i++) s.r(x - w / 2 + 12 + i * 48 + (i % 2) * 6, f - 66 + (i % 2) * 30, 36, 18, '#c3c2d0'); return s.r(x - 3, f - 222, 6, 90, C.ink); };
export const bucket = (s, x, w, h, fill, c, { foot, label } = {}) => { const f = ground(s, x, foot); s.box(x, w, h, C.paper, { foot: f }).r(x - w / 2 + 6, f - 6 - (h - 24) * fill, w - 12, (h - 24) * fill, c).r(x - w / 2 - 6, f - h, w + 12, 12, C.purple); if (label) s.words(label, x, f - h / 2 - 16, 36); return s; };
export const umbrella = (s, x, w, { foot, h = 330, c = [C.pink, C.paper] } = {}) => { const f = ground(s, x, foot); s.r(x - 6, f - h + 60, 12, h - 60, C.bark); for (let i = 0; i < 4; i++) { const ww = w - i * w / 5; for (let k = 0; k < 6; k++) s.r(x - ww / 2 + k * ww / 6, f - h + 72 - i * 24, ww / 6 + 6, 30, c[k % 2]); } return s; };
// a big sheet on two legs, ruled in rows
export const board = (s, x, w, h, { foot, c = C.paper, head = C.pink } = {}) => { const f = ground(s, x, foot); s.r(x - w / 2 + 36, f - 48, 18, 48, C.bark).r(x + w / 2 - 54, f - 48, 18, 48, C.bark).box(x, w, h, c, { foot: f - 36, lip: head }).r(x - w / 2 + 6, f - 36 - h, w - 12, 36, head); return { top: f - 36 - h + 36, left: x - w / 2, foot: f - 36 }; };
export const tag = (s, x, y, c, { w = 150, h = 78, label = '', rot = 0, size = 38 } = {}) => { s.box(x, w, h, c, { foot: y + h, label, size, rot }); return s.raw(`<i style="left:${x - w / 2 + 12}px;top:${y + h / 2 - 6}px;width:12px;height:12px;background:${C.paper};${rot ? `transform-origin:${w / 2 - 12}px 6px;rotate:${rot}deg` : ''}"></i>`); };
export const van = (s, x, c, { foot, w = 250, label = '', roof } = {}) => { const f = ground(s, x, foot) - 20; s.box(x, w, 120, c, { foot: f, label, size: 38 }); if (roof) s.box(x, 100, 48, C.lemon, { foot: f - 114, label: roof, size: 32 }); s.r(x + w / 2 - 66, f - 102, 54, 48, C.sky); for (const d of [-w / 2 + 48, w / 2 - 54]) s.box(x + d, 54, 54, C.ink, { foot: f + 24 }).r(x + d - 9, f - 12, 18, 18, C.grey); return s; };
