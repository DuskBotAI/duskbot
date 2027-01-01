// the small tools on a server's page: the copy buttons, and your app is still picked on the next page
(() => {
  for (const b of document.querySelectorAll('[data-copy]')) { let t = 0; b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.parentElement.querySelector('code').textContent); b.textContent = 'copied'; b.classList.add('is-done'); } catch { b.textContent = 'select it'; } clearTimeout(t); t = setTimeout(() => { b.textContent = 'copy'; b.classList.remove('is-done'); }, 1600); }); }
  const set = document.querySelector('.mb-set'); if (!set) return; const KEY = 'dusk-mcp-app', show = (i) => i.closest('.mb-apps')?.scrollTo({ left: i.parentElement.offsetLeft - 60, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  let had = null; try { had = localStorage.getItem(KEY); } catch { /* private window */ }
  const last = had && set.querySelector(`input[name="app"][value="${had.replace(/[^a-z]/g, '')}"]`); if (last) { last.checked = true; show(last); }
  set.addEventListener('change', (e) => { if (e.target.name !== 'app') return; show(e.target); try { localStorage.setItem(KEY, e.target.value); } catch { /* private window */ } });
})();
