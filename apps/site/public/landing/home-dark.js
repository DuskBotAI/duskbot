// the home page on ink (/dark). pressing the cat in the headline turns the page to day and back; /dark?from=day opens in
// daylight and turns by itself once
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const asked = new URLSearchParams(location.search);
  const fromDay = asked.get('from') === 'day';
  if (fromDay) root.dataset.theme = 'day';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const $ = (s) => document.querySelector(s);

  // the logo read from the ground up: grass, the sky from pale to deep, then ink. [how far back the colour lasts, colour]
  const LOOKS = {
    logo: { bands: [[0.13, '#c6f63c'], [0.27, '#7ed8f8'], [0.44, '#3cccfc'], [0.68, '#06bafc'], [0.84, '#2f7bf2'], [2, '#131316']], sparks: ['#f8c623', '#ffffff'] },
    sky: { bands: [[0.72, '#06bafc'], [2, '#131316']], sparks: ['#c6f63c', '#ffffff'] },
  };
  const look = LOOKS[asked.get('look')] || LOOKS.logo;

  function dress(theme) {
    root.dataset.theme = theme;
    $('meta[name="theme-color"]').content = theme === 'dark' ? '#131316' : '#ffffff';
  }

  // a wedge of blocks, one, two or four cells wide, drives in from the right. in front of it is day, behind it is ink
  let turning = false;
  async function turn(theme) {
    if (turning || root.dataset.theme === theme) return;
    if (still || !document.startViewTransition) return dress(theme);
    turning = true;
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    cv.className = 'sweep'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    document.body.append(cv);
    const R = Math.round(h / clamp(h / 40, 15, 26)), Q = h / R, W = w / Q, tip = R * 0.46, len = Math.max(W * 0.6, 18), over = R * 0.55 + 8, time = 1150;
    const lag = Array.from({ length: R }, (_, r) => Math.abs(r - tip) * 0.95 + hash(r, 3) * 5);
    const blocks = [];
    for (let r = 0; r < R; r++) for (let b = 0; b < Math.ceil(W / 4); b++) {
      const k = hash(b + 13, r * 7), n = k < 0.3 ? 4 : k < 0.7 ? 2 : 1;
      for (let x = b * 4; x < b * 4 + 4; x += n) {
        const e = hash(x * 23 + 1, r * 51);
        blocks.push({ x, r, n, at: x + n / 2 + lag[r], j: (hash(x * 5, r * 3) - 0.5) * 0.2, spark: e < 0.035 ? look.sparks[0] : e < 0.075 ? look.sparks[1] : null });
      }
    }
    const rect = (x, r, n) => { const a = Math.round((w - (x + n) * Q) * dpr), z = Math.round((w - x * Q) * dpr), t = Math.round(r * Q * dpr); g.fillRect(a, t, z - a, Math.round((r + 1) * Q * dpr) - t); };
    const night = theme === 'dark';
    root.style.setProperty('--cut', 'polygon(0 0, 0 0, 0 0)');
    const vt = document.startViewTransition(() => dress(theme));
    await vt.ready.catch(() => {});
    const start = performance.now();
    await new Promise((end) => {
      const step = (t) => {
        const q = clamp((t - start) / time), head = (night ? q : 1 - q) * (W + len + over);
        g.clearRect(0, 0, cv.width, cv.height);
        for (const b of blocks) {
          const s = head - b.at; if (s <= 0 || s >= len) continue;
          const k = s / len + b.j; if (k < 0.04 || k > 0.8) continue;
          g.fillStyle = b.spark || look.bands.find(([to]) => k / 0.8 < to)[1];
          rect(b.x, b.r, b.n);
        }
        // the seam between the two pages runs under the thick of the wedge
        let cut = '';
        for (let r = 0; r < R; r++) {
          const x = clamp(w - Math.round(head - lag[r] - len * 0.4) * Q, 0, w);
          cut += `, ${x}px ${r * Q}px, ${x}px ${(r + 1) * Q}px`;
        }
        root.style.setProperty('--cut', night ? `polygon(${w}px 0${cut}, ${w}px ${h}px)` : `polygon(0 0${cut}, 0 ${h}px)`);
        if (q < 1) requestAnimationFrame(step); else end();
      };
      requestAnimationFrame(step);
    });
    vt.skipTransition(); await vt.finished.catch(() => {});
    cv.remove(); root.style.removeProperty('--cut'); turning = false;
  }

  addEventListener('DOMContentLoaded', () => {
    if (fromDay) dress('day');
    // one amber in the app window is written into its markup, so it takes its dark value from here
    const app = $('[data-dw-host]')?.shadowRoot;
    if (app && 'adoptedStyleSheets' in app) { const sheet = new CSSStyleSheet(); sheet.replaceSync('.text-\\[\\#aa6300\\] { color: var(--dw-waiting, #aa6300); }'); app.adoptedStyleSheets = [...app.adoptedStyleSheets, sheet]; }
    $('.h-mark')?.addEventListener('click', () => turn(root.dataset.theme === 'dark' ? 'day' : 'dark'));
    if (fromDay) addEventListener('load', () => setTimeout(() => turn('dark'), 1600));
  });
})();
