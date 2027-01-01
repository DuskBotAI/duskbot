// the small tools on every model page: the sums, the copy buttons and the longer seller list
(() => {
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const usd = (v) => (v >= 1000 ? `$${Math.round(v).toLocaleString('en-US')}` : v >= 100 ? `$${v.toFixed(0)}` : v === 0 ? '$0' : v < 0.01 ? 'under $0.01' : `$${v.toFixed(2)}`);
  for (const box of $$('[data-calc]')) {
    const f = Object.fromEntries($$('[data-f]', box).map((i) => [i.dataset.f, i])), rows = $$('.md-bars li', box).map((li) => ({ li, p: li.dataset.p.split(',').map(Number), out: $('strong', li), bar: $('.v', li) })), jobs = $$('[data-job]', box);
    const read = (i) => Math.max(0, Number(String(i.value).replace(/[^\d.]/g, '')) || 0);
    const run = () => {
      const n = Math.min(1e12, read(f.n)), i = Math.min(1e9, read(f.i)), o = Math.min(1e9, read(f.o)), k = Math.min(100, read(f.k)) / 100;
      const v = rows.map(({ p }) => (n * (i * (1 - k) * p[0] + i * k * p[2] + o * p[1])) / 1e6), max = Math.max(...v, 1e-9);
      rows.forEach((r, x) => { r.out.textContent = usd(v[x]); r.bar.style.width = `${Math.max(0.6, (v[x] / max) * 100)}px`; });
      const now = [n, i, o, k * 100].join(','); for (const b of jobs) b.setAttribute('aria-pressed', String(b.dataset.job === now));
    };
    for (const i of Object.values(f)) { i.addEventListener('input', run); i.addEventListener('blur', () => { i.value = Math.min(i.dataset.f === 'k' ? 100 : 1e12, read(i)).toLocaleString('en-US'); run(); }); }
    for (const b of jobs) b.addEventListener('click', () => { const j = b.dataset.job.split(','); ['n', 'i', 'o', 'k'].forEach((id, x) => { f[id].value = Number(j[x]).toLocaleString('en-US'); }); run(); });
    run();
  }
  for (const b of $$('[data-copy]')) b.addEventListener('click', async () => { try { await navigator.clipboard.writeText($('code', b.parentElement).textContent); b.textContent = 'copied'; } catch { b.textContent = 'select it'; } setTimeout(() => { b.textContent = 'copy'; }, 1600); });
  for (const b of $$('[data-more]')) b.addEventListener('click', () => { $('.md-rest', b.parentElement).hidden = false; b.remove(); });
})();
