// the status pages: times in the reader's own zone, the ground read a day at a time, and the answer kept fresh without a
// reload. a page asks for a two-kilobyte answer once a minute while it is on screen, and for itself again only when that
// says something changed
{
const root = document.querySelector('[data-status]');
if (root) {
  const MOOD = { up: 'idle', degraded: 'working', down: 'sleeping', unknown: 'searching' }, all = root.dataset.status === 'all', url = all ? '/status.json' : `/status/${root.dataset.status}.json`;
  const time = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), day = (d, year) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) }).toLowerCase();
  const local = (el) => { for (const t of el.querySelectorAll('time[data-t]')) { const d = new Date(t.dateTime); if (isNaN(d)) continue; t.title = t.dateTime; if (t.dataset.t === 'full') t.textContent = `${time(d)}${d.toDateString() === new Date().toDateString() ? ' today' : ` on ${day(d, d.getFullYear() !== new Date().getFullYear())}`}`; else t.textContent = day(d, /\d{4}/.test(t.textContent)); } };
  // the build and the server draw each bot in its mood; this keeps it there once mascot.js has taken over
  const moods = (el) => { for (const b of el.querySelectorAll('svg.bot[data-mood]')) if (b.dataset.mood !== 'up') window.duskBots?.state(b, MOOD[b.dataset.mood]); };

  // one day of the ground: point at it, touch it, or use the arrow keys
  const LONG = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
  const days = () => {
    const svg = root.querySelector('[data-days]'), read = root.querySelector('[data-list]');
    if (!svg || !read?.dataset.first) return;
    const say = read.querySelector('[data-say]'), rest = say.textContent, pick = svg.querySelector('[data-pick]'), list = read.dataset.list.split(' '), first = Date.parse(read.dataset.first);
    let at = -1;
    const show = (i) => {
      if (i === at) return; at = i;
      if (i < 0) { say.textContent = rest; pick.setAttribute('x', -20); return; }
      const d = day(new Date(first + i * 864e5 + 432e5)), [n, main, side] = list[i].split('.').map(Number);
      say.textContent = list[i] === '-' ? `${d}: no record of this day` : !n ? `${d}: no notice` : `${d}: ${n} ${n === 1 ? 'notice' : 'notices'}, open for ${LONG(Math.max(main, side))}${main ? '' : ', a smaller part only'}`;
      pick.setAttribute('x', i * 8);
    };
    const from = (e) => { const r = svg.getBoundingClientRect(), i = Math.floor(((e.clientX - r.left) / r.width) * svg.viewBox.baseVal.width / 8); return i >= 0 && i < 90 && (e.clientY - r.top) / r.height > 0.5 ? i : -1; };
    svg.addEventListener('pointermove', (e) => show(from(e))); svg.addEventListener('pointerdown', (e) => show(from(e)));
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(-1); });
    svg.setAttribute('tabindex', '0'); say.setAttribute('aria-live', 'polite');
    svg.addEventListener('keydown', (e) => { const step = { ArrowLeft: -1, ArrowRight: 1, Home: -90, End: 90 }[e.key]; if (step) { e.preventDefault(); show(Math.min(89, Math.max(0, (at < 0 ? 90 : at) + step))); } else if (e.key === 'Escape') show(-1); });
    svg.addEventListener('blur', () => show(-1));
  };

  const swap = (page) => {
    const next = new DOMParser().parseFromString(page, 'text/html').querySelector('[data-status]');
    // a page that is not one of ours, or an older copy kept somewhere on the way, never replaces what is shown
    if (!next || next.dataset.status !== root.dataset.status || Number(next.dataset.at) < Number(root.dataset.at)) throw new Error('no newer page');
    const was = root.dataset.state;
    for (const el of root.querySelectorAll('[data-slot]')) { const n = next.querySelector(`[data-slot="${el.dataset.slot}"]`); if (!n) continue; for (const a of n.attributes) el.setAttribute(a.name, a.value); el.replaceChildren(...[...n.childNodes].map((x) => document.importNode(x, true))); }
    root.dataset.rev = next.dataset.rev; root.dataset.at = next.dataset.at; root.classList.remove('is-lost'); if (next.dataset.state) root.dataset.state = next.dataset.state;
    local(root); days();
    // new drawings are still pictures until the page is loaded again; that is fine for a tab left open
    if (was && was !== root.dataset.state) document.title = `${root.querySelector('[data-slot="answer"]').textContent.trim()} / dusk bot`;
  };
  const slot = (name) => root.querySelector(`[data-slot="${name}"]`), put = (name, text) => { const el = slot(name); if (el) el.textContent = text; };
  // nothing on the page may sound sure of itself once it can no longer be checked. an empty rev makes the next good
  // answer fetch the whole page again
  const lost = (headline, line) => { put('answer', headline); put('now', line); put('check', ''); root.classList.add('is-lost'); root.dataset.rev = ''; };
  let busy = false, lastAsk = Date.now(), good = Date.now();
  const ask = async () => {
    if (busy || document.hidden) return;
    busy = true; lastAsk = Date.now();
    let now = null;
    try {
      const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(r.status);
      now = await r.json();
      const rev = all ? now.services.map((s) => s.rev).join('') : now.rev;
      if (rev !== root.dataset.rev) {
        const p = await fetch(location.pathname, { cache: 'no-cache', signal: AbortSignal.timeout(10000) });
        if (!p.ok) throw new Error(p.status);
        // the new page brings its own time
        swap(await p.text());
      } else if (now.checked_at && slot('check')) {
        const t = Object.assign(document.createElement('time'), { dateTime: now.checked_at }); t.dataset.t = 'full';
        slot('check').replaceChildren(now.stale ? 'last answer at ' : 'checked at ', t, '. '); local(slot('check')); root.dataset.at = `${Date.parse(now.checked_at)}`;
      }
      good = Date.now();
    } catch {
      // the short answer came and says something else than the page does: show that, and say the rest is missing
      if (now?.answer) lost(now.answer, 'something changed, and the rest of this page did not load. reload it for the details.');
      else if (Date.now() - good > 3 * 60000) lost("we can't tell right now.", 'this page lost its connection, so what is below may be old. it tries again by itself.');
    } finally { busy = false; }
  };
  local(root); days(); moods(root);
  setInterval(ask, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastAsk > 45000) ask(); });
  addEventListener('online', ask); addEventListener('offline', () => setTimeout(ask, 3 * 60000 + 1000));
}
}
