// the search on the front page: every key press asks for the best forty, the address keeps what you asked, so a link shows the same
(() => {
  const box = document.querySelector('[data-find]'); if (!box) return;
  const form = box.querySelector('form'), out = box.querySelector('[data-rows]'), says = box.querySelector('[data-count]'), clear = box.querySelector('[data-clear]'), more = box.querySelector('[data-more]'), kept = new Map(); let ask = null, wait = 0, at = 0, all = 0;
  const state = () => { const p = new URLSearchParams(); for (const [k, v] of new FormData(form)) if (v.trim()) p.set(k, v.trim()); return p; };
  const code = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const paint = () => { for (const s of form.querySelectorAll('select')) s.classList.toggle('is-set', s.value !== ''); clear.hidden = !state().size; };
  async function get(p) { const key = p.toString(); if (kept.has(key)) return kept.get(key); ask?.abort(); ask = new AbortController(); const slow = setTimeout(() => box.classList.add('is-busy'), 180); try { const r = await fetch(`${box.dataset.src}${code(key)}.json`, { signal: ask.signal }); if (!r.ok) throw new Error(r.status); const d = await r.json(); kept.set(key, d); if (kept.size > 60) kept.delete(kept.keys().next().value); return d; } finally { clearTimeout(slow); box.classList.remove('is-busy'); } }
  async function run(next = false) {
    const p = state(); if (!next) { const t = p.toString(); history.replaceState(null, '', location.pathname + (t ? `?${t}` : '')); at = 0; } else p.set('from', String(at)); paint();
    try {
      const d = await get(p); all = d.n; says.textContent = `${all.toLocaleString('en-US')} ${all === 1 ? 'server' : 'servers'}`; const tmp = document.createElement('ul'); tmp.className = 'mb-list'; tmp.innerHTML = d.html; const n = tmp.children.length;
      if (next) { const first = tmp.firstElementChild; out.querySelector('ul')?.append(...tmp.children); first?.querySelector('a')?.focus({ preventScroll: true }); } else if (n) out.replaceChildren(tmp); else { const none = document.createElement('p'); none.className = 'mb-none'; none.textContent = 'nothing fits all of that. take one word or filter away.'; out.replaceChildren(none); }
      at += n; more.hidden = at >= all;
    } catch (e) { if (e.name !== 'AbortError') says.textContent = 'the search did not answer. try again in a moment.'; }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  form.addEventListener('input', (e) => { clearTimeout(wait); wait = setTimeout(run, e.target.type === 'search' ? 90 : 0); });
  clear.addEventListener('click', () => { for (const i of form.elements) if (i.name) i.value = ''; run(); form.elements.q.focus(); });
  more.addEventListener('click', async () => { if (!at) { at = out.querySelectorAll('li').length; } await run(true); });
  paint();
})();
