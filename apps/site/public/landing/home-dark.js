// the home page after sunset (/dark). one drawing runs through it: square cells fall as noise and settle into flat bands,
// the sky the bots live under broken into the cells they are made of. it stands round the headline with the app window on
// its horizon, fills the word free, makes the terraces and closes the page. pressing the cat in the headline turns the
// page to day and back, the same cells sweeping down it; /dark?from=day opens in daylight and lets the sun set by itself
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fromDay = new URLSearchParams(location.search).get('from') === 'day';
  if (fromDay) root.dataset.theme = 'day';
  const INK = ['#271a74', '#5a30c4', '#b04fdc', '#ff5f98', '#ff8a3d', '#ffd04a'];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const $ = (s, r = document) => r.querySelector(s);
  const now = () => performance.now();

  // a field is a canvas over a box. plan(w, h) says how big a cell is, which ink a settled cell has (-1 for none) and how
  // likely a falling one is at a place
  const fields = [];
  function field(host, plan, { arrive = true, first = false } = {}) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), bed = document.createElement('canvas'), bg = bed.getContext('2d');
    cv.className = 'cells'; cv.setAttribute('aria-hidden', 'true');
    host.prepend(cv);
    let w = 0, h = 0, dpr = 1, Q = 20, C = 0, R = 0, p, ink, part, heat, hot = false, t0 = 0, raf = 0, seen = false, done = !arrive || still, last = 0;
    const box = (c, x, y, s) => { const a = Math.round(x * dpr), b = Math.round(y * dpr); c.fillRect(a, b, Math.round((x + s) * dpr) - a, Math.round((y + s) * dpr) - b); };
    const cell = (c, col, r, y, i) => {
      c.fillStyle = INK[ink[i]]; box(c, col * Q, y, Q);
      if (part[i]) { c.fillStyle = INK[(part[i] >> 2) - 1]; box(c, col * Q + (part[i] & 1) * Q / 2, y + (part[i] >> 1 & 1) * Q / 2, Q / 2); }
    };
    function size() {
      const b = host.getBoundingClientRect();
      if (!b.width || !b.height) return;
      p = plan(b.width, b.height);
      w = b.width; h = p.h || b.height; Q = p.Q; dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = bed.width = Math.round(w * dpr); cv.height = bed.height = Math.round(h * dpr); cv.style.height = `${h}px`;
      C = Math.ceil(w / Q - 0.01); R = Math.ceil(h / Q - 0.01);
      ink = new Int8Array(C * R); part = new Uint8Array(C * R); heat = new Float32Array(C * R);
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) ink[r * C + c] = p.ink(c, r, C, R);
      // where two bands meet some cells swap sides, and some only give up a quarter
      const flat = ink.slice();
      for (let r = 1; r < R - 1; r++) for (let c = 0; c < C; c++) {
        const i = r * C + c, me = flat[i]; if (me < 0) continue;
        const o = flat[i - C] !== me ? flat[i - C] : flat[i + C] !== me ? flat[i + C] : me;
        if (o === me || o < 0) continue;
        const k = hash(c + 5, r * 3 + 11);
        if (k < 0.2) ink[i] = o; else if (k < 0.52) part[i] = (o + 1) << 2 | Math.floor(hash(c, r + 77) * 4);
      }
      bg.clearRect(0, 0, bed.width, bed.height);
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (ink[r * C + c] >= 0) cell(bg, c, r, r * Q, r * C + c);
      p.after?.(host, Q, C, R);
      draw(now());
    }
    function rain(t) {
      if (!p.fall || still) return;
      const s = t / 1000;
      for (let c = 0; c < C; c++) {
        const v = 0.7 + hash(c, 3) * 1.1, run = s * v + hash(c, 9) * 50, k0 = Math.floor(run), f = run - k0;
        const lift = smooth(0.35, 1, f);
        for (let r = -1; r < R; r++) {
          const chance = p.fall(c, r + lift, C, R); if (chance <= 0) continue;
          const id = r - k0, k = hash(c * 31 + 7, id); if (k >= chance) continue;
          const z = clamp((chance - k) / 0.1), small = hash(c + 91, id) < 0.38 ? 0.5 : 1, e = Q * z * small, m = hash(c, id + 400);
          g.fillStyle = INK[m < 0.42 ? 0 : m < 0.72 ? 1 : m < 0.88 ? 2 : m < 0.96 ? 3 : 4];
          box(g, c * Q + (Q * small - e) / 2, (r + lift) * Q + (Q * small - e) / 2, e);
        }
      }
    }
    function draw(t) {
      if (!w) return;
      g.clearRect(0, 0, cv.width, cv.height);
      rain(t);
      const el = t - t0;
      if (!done && t0) {
        let busy = false;
        for (let r = R - 1; r >= 0; r--) for (let c = 0; c < C; c++) {
          const i = r * C + c; if (ink[i] < 0) continue;
          const q = (el - (R - 1 - r) * (620 / R) - hash(c, r + 21) * 190 - hash(c >> 1, 5) * 170) / 430;
          if (q < 1) busy = true;
          if (q > 0) cell(g, c, r, q >= 1 ? r * Q : (r - Math.min(R, 15) * (1 - q * q)) * Q, i);
        }
        if (!busy) done = true;
      } else if (done) g.drawImage(bed, 0, 0);
      if (hot) {
        hot = false;
        const fade = 0.9 ** clamp((t - last) / 16.7, 0.3, 4);
        for (let i = 0; i < heat.length; i++) if (heat[i] > 0.02) {
          hot = true; heat[i] *= fade;
          if (ink[i] < 0) continue;
          g.globalAlpha = Math.min(1, heat[i] * 1.4); g.fillStyle = INK[Math.min(5, ink[i] + 1)]; box(g, (i % C) * Q, Math.floor(i / C) * Q, Q);
        }
        g.globalAlpha = 1;
      }
      last = t;
    }
    const on = () => seen && !document.hidden && root.dataset.theme === 'dark';
    const loop = (t) => { raf = 0; draw(t); if (on() && !still && (p.fall || !done || hot)) raf = requestAnimationFrame(loop); };
    const go = () => { if (!raf && w && on()) raf = requestAnimationFrame(loop); };
    const begin = () => { if (!t0) t0 = now() + (first ? 120 : 0); go(); };
    new ResizeObserver(() => { const b = host.getBoundingClientRect(); if (Math.abs(b.width - w) > 0.5 || !w || p.watch?.()) { size(); go(); } }).observe(host);
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) begin(); }, { threshold: first ? 0 : 0.18 }).observe(host);
    document.addEventListener('visibilitychange', go);
    if (!still) addEventListener('pointermove', (e) => {
      if (!seen || !done || !w || e.pointerType === 'touch') return;
      const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / Q, y = (e.clientY - b.top) / Q;
      if (x < -3 || y < -3 || x > C + 3 || y > R + 3) return;
      for (let r = Math.max(0, Math.floor(y - 3)); r <= Math.min(R - 1, y + 3); r++) for (let c = Math.max(0, Math.floor(x - 3)); c <= Math.min(C - 1, x + 3); c++) {
        const d = Math.hypot(c + 0.5 - x, r + 0.5 - y), a = clamp(1.15 - d / 2.7) * (0.55 + hash(c, r) * 0.45), i = r * C + c;
        if (a > heat[i]) { heat[i] = a; hot = true; }
      }
      go();
    }, { passive: true });
    size();
    const api = { size, go, settle: () => { done = true; t0 ||= now(); size(); go(); } };
    fields.push(api);
    return api;
  }
  // the headline: the bands climb both sides of the words, meet above the app window and mirror below it
  function hero(w) {
    const top = document.body.getBoundingClientRect().top, y = (el, edge) => el.getBoundingClientRect()[edge] - top;
    const win = $('.win'), lede = $('.hero .lede').getBoundingClientRect(), wt = y(win, 'top'), wb = y(win, 'bottom');
    const wide = w > 760, Q = wide ? Math.round(clamp(w / 48, 20, 40)) : 16;
    const base = Math.ceil((y($('.hero .hint'), 'bottom') + (wide ? 34 : 22)) / Q), sun = Math.round(wt / Q) + (wide ? 1 : 0), end = Math.ceil(wb / Q);
    const L = lede.left - Q * 1.2, X = lede.right + Q * 1.2, tail = wide ? 7 : 5;
    const lean = (c) => { const x = (c + 0.5) * Q; return wide ? (x < L ? [(L - x) / L, 0.42] : x > X ? [(x - X) / (w - X), 0.86] : [0, 0]) : [0, 0]; };
    const surf = (c) => { const [a, k] = lean(c - c % 2), up = smooth(0, 1, a) * 0.55 + a * 0.45; return Math.round(base - up * k * base + (a ? (hash(c >> 1, 2) - 0.5) * 2.4 : hash(c >> 1, 4) * 1.4)); };
    const S = Array.from({ length: Math.ceil(w / Q) + 2 }, (_, c) => surf(c));
    const wob = (c, k) => (hash((c + k) >> 1, k + 30) - 0.5) * 0.09;
    return {
      Q, h: (end + tail) * Q, watch: () => Math.abs(y(win, 'top') - wt) > 1 || Math.abs(y(win, 'bottom') - wb) > 1,
      ink(c, r) {
        const s = S[c];
        if (r < s) return -1;
        if (r <= sun) { const deep = sun - s > 7, f = (r - s + 0.5) / (sun - s + 1), i = [0.24, 0.47, 0.68, 0.86].findIndex((v, k) => f < v + (deep ? wob(c, k) : 0)); return i < 0 ? 4 : i; }
        const f = (r - sun) / (end + tail - sun), i = [0.1, 0.28, 0.5, 0.72].findIndex((v, k) => f < v + wob(c, k + 9));
        if (i >= 0) return 4 - i;
        // the last band comes apart into the page
        return hash(c * 7, r * 5) < 1 - smooth(0.8, 1, f) * 1.05 ? 0 : -1;
      },
      fall(c, r) {
        const s = S[c]; if (r > s + 1) return 0;
        const [a] = lean(c); if (!wide) return 0;
        return a <= 0 ? 0 : clamp(a * 1.6) * (0.5 * (1 - clamp((s - r) / (base * 0.62))) + 0.05);
      },
    };
  }
  // free: one cell is one pixel of the letters
  const free = (w) => ({ Q: w / 38, ink: (c, r) => { const y = r + Math.sin(c * 0.33) * 1.1 + (hash(c >> 1, 8) - 0.5); return y < 3 ? 1 : y < 5.8 ? 2 : y < 8.6 ? 3 : y < 11 ? 4 : 5; } });
  // the terraces: five steps, each a band, with work falling onto them. the bots stand on the treads
  function terraces(w) {
    const Q = w / 72, at = [[-1, 0.9], [0.035, 0.755], [0.145, 0.605], [0.275, 0.485], [0.43, 0.375], [0.62, 0.265]];
    const row = at.map(([x, y]) => [x * 72, Math.round(y * w / 2.898 / Q)]);
    const top = (c) => { let k = 0; row.forEach(([x], i) => { if (c >= x) k = i; }); const n = row[k + 1]; return n && n[0] - c < 3 ? Math.round(row[k][1] - (row[k][1] - n[1]) * (1 - (n[0] - c) / 3)) : row[k][1]; };
    return {
      Q,
      ink: (c, r) => { if (r < top(c)) return -1; let k = 0; row.forEach(([, y], i) => { if (r < y) k = i; }); return 5 - k; },
      fall: (c, r) => { const t = top(c); return r > t + 1 ? 0 : (c / 72 < 0.36 ? 0.05 : 0.12) * smooth(-0.1, 0.5, r / t); },
      after: (host) => [1, 2, 3, 4].forEach((k) => $(`.t${k}`, host.parentElement)?.style.setProperty('--y', `${row[k][1] * Q / (w / 2.898) * 100}%`)),
    };
  }
  // the end: the same bands come down to the sea, leaving the words the middle
  function close(w, h) {
    const wide = w > 760, Q = wide ? Math.round(clamp(w / 48, 20, 40)) : 16, R = h / Q, text = $('.end-text').getBoundingClientRect(), words = $('.end-text .actions').getBoundingClientRect();
    const base = Math.min(R - 4, (words.bottom - text.top + 40) / Q), half = Math.min(0.5, ($('.end .mega').getBoundingClientRect().width / 2 + Q * 2) / w);
    const lean = (c) => clamp((Math.abs((c + 0.5) * Q / w - 0.5) - half) / (0.5 - half || 1));
    const S = Array.from({ length: Math.ceil(w / Q) + 2 }, (_, c) => { const a = wide ? lean(c - c % 2) : 0; return Math.round(base - a * base * ((c * Q) / w < 0.5 ? 0.78 : 0.5) + (hash(c >> 1, 6) - 0.5) * 1.8); });
    return {
      Q, ink: (c, r) => { if (r < S[c]) return -1; const f = (r - S[c] + 0.5) / (R - S[c]); return f < 0.34 ? 0 : f < 0.62 ? 1 : f < 0.85 ? 2 : 3; },
      fall: (c, r) => { const a = lean(c); return !wide || r > S[c] + 1 || a <= 0 ? 0 : clamp(a * 1.6) * (0.4 * (1 - clamp((S[c] - r) / 9)) + 0.04); },
    };
  }

  const pics = () => [...document.querySelectorAll('img[data-day]')];
  function dress(theme) {
    root.dataset.theme = theme;
    const dark = theme === 'dark';
    $('meta[name="theme-color"]').content = dark ? '#0b0a12' : '#ffffff';
    $('[data-dw-host]')?.setAttribute('data-skin', dark ? 'grok-dark' : 'grok');
    for (const im of pics()) { im.dataset.dusk ||= im.getAttribute('src'); im.src = dark ? im.dataset.dusk : im.dataset.day; }
    if (dark) for (const f of fields) f.settle();
  }

  // day to dusk: the page is held twice and cut along a stepped edge, and the bands ride that edge down it
  let turning = false;
  async function turn(theme) {
    if (turning || root.dataset.theme === theme) return;
    if (still || !document.startViewTransition) return dress(theme);
    turning = true;
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    cv.className = 'sweep'; cv.width = w * dpr; cv.height = h * dpr;
    document.body.append(cv);
    const Q = Math.max(16, Math.round(w / 48)), C = Math.ceil(w / Q), R = Math.ceil(h / Q), over = 13, time = 1900;
    const lag = Array.from({ length: C }, (_, c) => -7 * smooth(0, 1, c / C) + (hash(c >> 1, 12) - 0.5) * 3.4);
    root.style.setProperty('--cut', 'polygon(0 0, 0 0, 0 0)');
    const vt = document.startViewTransition(async () => { dress(theme); await Promise.all(pics().filter((i) => { const b = i.getBoundingClientRect(); return b.bottom > 0 && b.top < h; }).map((i) => i.decode().catch(() => {}))); });
    await vt.ready.catch(() => {});
    const start = now();
    await new Promise((end) => {
      const step = (t) => {
        const q = clamp((t - start) / time), e = q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2, y = -over + e * (R + over * 2 + 7);
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
        let cut = '0 0';
        for (let c = 0; c < C; c++) {
          const f = y + lag[c], edge = Math.round(f);
          cut += `, ${c * Q}px ${Math.max(0, edge) * Q}px, ${(c + 1) * Q}px ${Math.max(0, edge) * Q}px`;
          for (let r = Math.max(0, edge - 9); r < Math.min(R, edge + 10); r++) {
            const d = r - edge, k = hash(c * 3, r * 7);
            // behind the edge the bands lie solid and thin out into the new page, ahead of it loose cells run on
            if (d < -4 ? k > 1 - (-4 - d) / 6 : d > 3 ? k < (d - 3) / 6.5 + 0.15 : false) continue;
            g.fillStyle = INK[clamp(Math.floor((d + 6.4 + hash(c >> 1, 3)) / 2), 0, 5)];
            g.fillRect(c * Q, r * Q, Q, Q);
          }
        }
        root.style.setProperty('--cut', `polygon(${cut}, ${w + Q}px 0)`);
        if (q < 1) requestAnimationFrame(step); else end();
      };
      requestAnimationFrame(step);
    });
    vt.skipTransition(); await vt.finished.catch(() => {});
    cv.remove(); root.style.removeProperty('--cut'); turning = false;
  }

  addEventListener('DOMContentLoaded', () => {
    if (fromDay) dress('day');
    const sky = document.createElement('div'); sky.className = 'sky'; $('.bar').before(sky);
    field(sky, hero, { first: true, arrive: !fromDay });
    field($('.zero'), free);
    const terr = document.createElement('span'); terr.className = 'steps-art'; $('.terr-art > img').after(terr);
    field(terr, terraces);
    field($('.end-sky'), close);
    document.fonts?.ready.then(() => fields[0].size());
    const cat = $('.h-mark');
    cat?.addEventListener('click', () => turn(root.dataset.theme === 'dark' ? 'day' : 'dark'));
    if (fromDay) addEventListener('load', () => setTimeout(() => turn('dark'), 1600));
  });
})();
