// the home page on ink (/dark), and the ways it turns to day and back. every way is the same idea: blocks arrive over one
// page, and the other page is there once they have gone. the sun and moon button in the header and the cat in the headline
// turn it; the bar at the bottom picks how, and is only on this demo page. /dark?from=day opens in daylight and turns by
// itself once, /dark?look=kit starts on one way, /dark?bare hides the bar
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const asked = new URLSearchParams(location.search);
  const fromDay = asked.get('from') === 'day';
  if (fromDay) root.dataset.theme = 'day';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const $ = (s) => document.querySelector(s);

  const INK = '#131316', LIME = '#c6f63c', PALE = '#7ed8f8', LIGHT = '#3cccfc', SKY = '#06bafc', BLUE = '#2f7bf2', SUN = '#f8c623', WHITE = '#ffffff', VIOLET = '#894ef0';
  // the bots at rest, a colour and their pixels: 1 is body, 2 is eye
  const BOTS = [
    ['#286ef9', '000111111000/001111111100/011111111110/112211112211/112211112211/112211112211/112211112211/111111111111/111111111111/011111111110/001111111100/000111111000'],
    ['#f12b93', '001110011100/111111111111/111111111111/111121121111/111121121111/111121121111/111111111111/001111111100/001111111100/000111111000/000011110000/000001100000'],
    ['#04a2ed', '00111000011100/00111000011100/00111000011100/00111000011100/00111000011100/00111000011100/00111000011100/00011100111000/00011111111000/00111111111100/01111111111110/11122111122111/11122111122111/11122111122111/11122111122111/11111111111111/01111111111110/00111111111100/00001111110000'],
    ['#fb7c01', '001111111100/011111111110/111111111111/112211112211/112211112211/112211112211/111111111111/111111111111/011111111110/001111111100'],
    ['#894ef0', '01100000000110/01110000001110/01110000001110/01111000011110/01111111111110/01111111111110/11111111111111/11122111122111/11122111122111/11122111122111/11111111111111/01111111111110/01111111111110/00111111111100'],
    ['#7ac70f', '00111000011100/01111100111110/11111111111111/11122111122111/11122111122111/01122111122110/11111111111111/11111111111111/11111111111111/11111111111111/01111111111110/00011111111000'],
    ['#1cb7d8', '0000011110000/0001111111000/0001111111100/0011111111100/0111111111100/1112211122110/1112211122111/1112211122111/1111111111111/1111111111111/1111111111110'],
    ['#f75e51', '0000010000/0000010000/0000111000/0001111000/0001111100/0011111100/0011111110/0111111110/1112112111/1112112111/1112112111/1111111111/0111111110/0011111100/0001111000'],
    ['#10a760', '01100000000110/11110000001111/11111111111111/11111111111111/11111111111111/01111111111110/01111111111110/01122111122110/01122111122110/01122111122110/01111111111110/00111111111100/00011111111000/00001111110000'],
    ['#e5a915', '000110001000/000010010000/000001110000/000011110000/001111111100/011111111110/011111111110/111221122111/111221122111/111221122111/111111111111/011111111110/011111111110/001111111100/000011110000'],
    ['#4744e2', '000111111000/001111111100/011111111110/111221122111/111221122111/111221122111/111221122111/111111111111/111111111111/111111111111/111111111111/111111111111/110010010011'],
    ['#26cb96', '00000011000000/00001111110000/00011111111000/00011111111000/00111111111100/00112211221100/00112211221100/11112211221111/11111111111111/11111111111111/11111111111111/00111111111100'],
    ['#f12b93', '00111111111100/01111111111110/11221111112211/11221111112211/11221111112211/11111111111111/11111111111111/01111111111110'],
    ['#e5a915', '00000011000000/00000011000000/00000011000000/00000111100000/00000111100000/11111111111111/11111111111111/11111211211111/01111211211110/00111211211100/00011111111000/00011111111000/00111111111100/00111111111100/00111000011100/01100000000110/01000000000010'],
  ].map(([colour, rows]) => ({ colour, rows: rows.split('/') }));
  const bandOf = (bands) => (v) => bands.find(([to]) => v < to)[1];

  // a way says how big a block is and gives every block: where it is, how many cells wide, the moment it arrives (at),
  // how long it stays (len) and its colour at any point of that stay (0 to 1). `extra` draws on top
  const grid = (w, h, size) => { const R = Math.max(8, Math.round(h / size)), Q = h / R; return { R, Q, C: Math.ceil(w / Q) }; };
  const usual = (h) => clamp(h / 40, 15, 26);
  // one, two or four cells wide, mixed along a row
  function runs(C, R, each) {
    const out = [];
    for (let y = 0; y < R; y++) for (let b = 0; b * 4 < C; b++) {
      const k = hash(b + 13, y * 7), n = k < 0.3 ? 4 : k < 0.7 ? 2 : 1;
      for (let x = b * 4; x < b * 4 + 4; x += n) out.push({ x, y, n, ...each(x, y, n) });
    }
    return out;
  }
  const wedge = (bands, sparks) => (w, h) => {
    const { R, Q, C } = grid(w, h, usual(h)), len = Math.max(C * 0.6, 18), tip = R * 0.46, tone = bandOf(bands);
    return { Q, R, C, time: 1150, seam: 0.4, blocks: runs(C, R, (x, y, n) => {
      const e = hash(x * 23 + 1, y * 51), spark = e < 0.035 ? sparks[0] : e < 0.075 ? sparks[1] : null, j = (hash(x * 5, y * 3) - 0.5) * 0.2;
      return { at: C - x - n / 2 + Math.abs(y - tip) * 0.95 + hash(y, 3) * 5, len, colour: (k) => { const v = k + j; return v < 0.04 || v > 0.8 ? null : spark || tone(v / 0.8); } };
    }) };
  };
  const WAYS = {
    cascade: wedge([[0.13, LIME], [0.27, PALE], [0.44, LIGHT], [0.68, SKY], [0.84, BLUE], [2, INK]], [SUN, WHITE]),
    sky: wedge([[0.72, SKY], [2, INK]], [LIME, WHITE]),
    // a lane each: the bot runs in front, its colour streams out behind it and breaks up into ink
    stampede(w, h) {
      const lanes = Math.max(7, Math.round(h / 78)), { Q, C, R } = grid(w, h, h / (lanes * 4)), len = Math.max(C * 0.5, 30), wait = C * 0.42;
      const order = Array.from({ length: lanes }, (_, i) => i).sort((a, b) => hash(a, 71) - hash(b, 71));
      const lag = order.reduce((all, lane, i) => { all[lane] = (i / (lanes - 1)) * wait; return all; }, []), who = (lane) => BOTS[(lane * 5 + 4) % BOTS.length];
      return { Q, R, C, time: 1300, seam: 0.5, blocks: runs(C, R, (x, y, n) => {
        const lane = Math.floor(y / 4), { colour } = who(lane), e = hash(x * 23 + 1, y * 51), j = (hash(x * 5, y * 3) - 0.5) * 0.5;
        return { at: C - x + lag[lane] + 2.5, len, colour: (k) => (k < 0.42 ? colour : k + j < 0.62 ? colour : k + j < 0.8 ? INK : null) && (k > 0.3 && e < 0.05 ? WHITE : k + j < 0.62 ? colour : INK) };
      }), extra(g, head, dpr) {
        const px = Math.max(1, Math.round(Q * 4 / 17 * dpr));
        for (let lane = 0; lane < lanes; lane++) {
          const gone = head - lag[lane]; if (gone <= -4 || gone > C + 14) continue;
          const { colour, rows } = who(lane), step = gone * 0.42 + lane, up = Math.round(Math.abs(Math.sin(step)) * 3);
          const left = Math.round((w - gone * Q) * dpr), foot = Math.round((lane + 1) * 4 * Q * dpr) - up * px;
          rows.forEach((row, r) => [...row].forEach((c, i) => { if (c === '0') return; g.fillStyle = c === '2' ? WHITE : colour; g.fillRect(left + i * px, foot - (rows.length - r) * px, px, px); }));
        }
      } };
    },
    // the cat in the headline grows by steps, and a second one in ink grows inside it
    kit(w, h) {
      const { Q, C, R } = grid(w, h, usual(h) * 0.8), rows = BOTS[4].rows, N = rows.length, box = $('.h-mark')?.getBoundingClientRect();
      const on = box && box.bottom > 0 && box.top < h, cx = on ? box.left + box.width / 2 : w / 2, cy = on ? box.top + box.height * 0.56 : h / 2, small = (on ? box.width : 60) * 0.8 / N;
      const grow = 0.055, size = (s) => small * Math.exp(s * grow), bit = (dx, dy, s) => { const u = size(s); return rows[Math.floor(dy / u + N * 0.56)]?.[Math.floor(dx / u + N / 2)] || '0'; };
      const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)), top = Math.ceil(Math.log(far / (N * 0.28) / small) / grow) + 4, len = 26, blocks = [];
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const dx = (x + 0.5) * Q - cx, dy = (y + 0.5) * Q - cy; let s = 0;
        while (s < top && bit(dx, dy, s) === '0') s++;
        blocks.push({ x, y, n: 1, at: s, len, dx, dy, colour: (k, head) => (k > 0.98 ? null : bit(dx, dy, head) === '2' ? WHITE : VIOLET) });
      }
      return { Q, R, C, time: 1100, seam: 0.98, blocks };
    },
    // grass first, then the sky from pale to deep, and night above the ground it came from
    meadow(w, h) {
      const { Q, C, R } = grid(w, h, usual(h)), len = Math.max(R * 0.95, 26), tone = bandOf([[0.1, '#a5e635'], [0.24, LIME], [0.36, PALE], [0.52, LIGHT], [0.76, SKY], [0.9, BLUE], [2, INK]]);
      const hill = (x) => Math.round((Math.sin(x / C * 7.2 + 0.8) + Math.sin(x / C * 15 + 2) * 0.4) * R * 0.075);
      return { Q, R, C, time: 1200, seam: 0.5, blocks: runs(C, R, (x, y, n) => {
        const e = hash(x * 23 + 1, y * 51), j = (hash(x * 5, y * 3) - 0.5) * 0.11, spark = e < 0.02 ? SUN : e < 0.045 ? WHITE : null;
        return { at: R - y + hill(x) + R * 0.12 + (hash(x, y * 9) - 0.5) * 3.4, len, colour: (k) => { const v = k + j; return v < 0.02 || v > 0.86 ? null : v > 0.2 && spark || tone(v / 0.86); } };
      }) };
    },
    rain(w, h) {
      const { Q, C, R } = grid(w, h, usual(h) * 1.15), len = R * 0.8, blocks = [], hues = [SKY, SKY, LIGHT, SKY, BLUE, PALE];
      for (let x = 0; x < C; x += 2) {
        const late = hash(x, 5) * R * 0.95, hue = hues[Math.floor(hash(x, 8) * hues.length)];
        for (let y = 0; y < R; y++) for (let i = 0; i < 2; i++) {
          const j = (hash(x + i, y * 3) - 0.5) * 0.3, e = hash(x * 7 + i, y * 13);
          blocks.push({ x: x + i, y, n: 1, at: y + late, len, colour: (k) => (k < 0.09 ? LIME : k + j < 0.6 ? (e < 0.03 ? SUN : e < 0.07 ? WHITE : hue) : k + j < 0.8 ? INK : null) });
        }
      }
      return { Q, R, C, time: 1150, seam: 0.45, blocks };
    },
  };
  const names = Object.keys(WAYS);
  let way = names.includes(asked.get('look')) ? asked.get('look') : 'cascade';

  function dress(theme) {
    root.dataset.theme = theme;
    $('meta[name="theme-color"]').content = theme === 'dark' ? INK : '#ffffff';
    const lamp = $('.lamp'); if (lamp) { lamp.setAttribute('aria-label', theme === 'dark' ? 'switch to day' : 'switch to dark'); }
  }

  let turning = false;
  async function turn(theme) {
    if (turning || root.dataset.theme === theme) return;
    if (still || !document.startViewTransition) return dress(theme);
    turning = true;
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    cv.className = 'sweep'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    document.body.append(cv);
    const { Q, R, C, time, seam, blocks, extra } = WAYS[way](w, h), night = theme === 'dark';
    const X = (c) => Math.round(c * Q * dpr), end = blocks.reduce((m, b) => Math.max(m, b.at + b.len), 0) + 1, done = new Uint8Array(R * C);
    root.style.setProperty('--cut', 'path("M0 0")');
    const vt = document.startViewTransition(() => dress(theme));
    await vt.ready.catch(() => {});
    const start = performance.now();
    await new Promise((over) => {
      const step = (t) => {
        const q = clamp((t - start) / time), head = (night ? q : 1 - q) * end;
        g.clearRect(0, 0, cv.width, cv.height);
        for (const b of blocks) {
          const s = head - b.at, past = s > b.len * seam;
          for (let i = 0; i < b.n && b.x + i < C; i++) done[b.y * C + b.x + i] = past ? 1 : 0;
          if (s <= 0 || s >= b.len) continue;
          const ink = b.colour(s / b.len, head); if (!ink) continue;
          g.fillStyle = ink; g.fillRect(X(b.x), X(b.y), X(b.x + b.n) - X(b.x), X(b.y + 1) - X(b.y));
        }
        extra?.(g, head, dpr);
        // the seam between the two pages runs cell by cell under the blocks
        let cut = '';
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          if (!!done[y * C + x] !== night) continue;
          let to = x; while (to < C && !!done[y * C + to] === night) to++;
          cut += `M${X(x) / dpr} ${X(y) / dpr}H${X(to) / dpr}V${X(y + 1) / dpr}H${X(x) / dpr}Z`;
          x = to;
        }
        root.style.setProperty('--cut', `path("${cut || 'M0 0'}")`);
        if (q < 1) requestAnimationFrame(step); else over();
      };
      requestAnimationFrame(step);
    });
    vt.skipTransition(); await vt.finished.catch(() => {});
    cv.remove(); root.style.removeProperty('--cut'); turning = false;
  }
  const flip = () => turn(root.dataset.theme === 'dark' ? 'day' : 'dark');

  // the bar that picks a way: a click picks it and plays it, keys 1 to 6 do the same
  function bar() {
    const el = document.createElement('div'); el.className = 'turnbar'; el.setAttribute('role', 'radiogroup'); el.setAttribute('aria-label', 'how the page turns');
    el.innerHTML = `<i aria-hidden="true"></i>${names.map((n) => `<button type="button" role="radio" data-way="${n}">${n}</button>`).join('')}`;
    document.body.append(el);
    const thumb = el.firstChild, show = () => {
      for (const b of el.querySelectorAll('button')) { const on = b.dataset.way === way; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on) { thumb.style.width = `${b.offsetWidth}px`; thumb.style.translate = `${b.offsetLeft}px 0`; b.scrollIntoView?.({ block: 'nearest', inline: 'center' }); } }
    };
    const pick = (n) => { if (turning) return; way = n; show(); if (el.contains(document.activeElement)) el.querySelector('[aria-checked="true"]').focus(); flip(); };
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(b.dataset.way); });
    el.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); pick(names[(names.indexOf(way) + d + names.length) % names.length]); });
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, [contenteditable]') || e.composedPath()[0]?.matches?.('input, textarea')) return; const n = names[e.key - 1]; if (n) pick(n); });
    show(); document.fonts?.ready.then(show); addEventListener('resize', show);
  }

  addEventListener('DOMContentLoaded', () => {
    dress(fromDay ? 'day' : 'dark');
    // one amber in the app window is written into its markup, so it takes its dark value from here
    const app = $('[data-dw-host]')?.shadowRoot;
    if (app && 'adoptedStyleSheets' in app) { const sheet = new CSSStyleSheet(); sheet.replaceSync('.text-\\[\\#aa6300\\] { color: var(--dw-waiting, #aa6300); }'); app.adoptedStyleSheets = [...app.adoptedStyleSheets, sheet]; }
    $('.h-mark')?.addEventListener('click', flip);
    $('.lamp')?.addEventListener('click', flip);
    if (!asked.has('bare')) bar();
    if (fromDay) addEventListener('load', () => setTimeout(() => turn('dark'), 1600));
  });
})();
