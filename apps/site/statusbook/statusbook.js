// the status pages made from data: times in the reader's own zone, the ground read a day at a time, the answer kept fresh
// without a reload, the check from the reader's own side, and finding one service among all of them
{
const root = document.querySelector('.sb');
if (root) {
  const all = root.dataset.status === 'all', live = root.dataset.status && root.dataset.rev !== '', url = live && `/status/${root.dataset.status}.json`, MOOD = { degraded: 'working', down: 'sleeping', unknown: 'searching' };
  const $ = (q, el = root) => el.querySelector(q), $$ = (q, el = root) => [...el.querySelectorAll(q)];
  const time = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), day = (d, year) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}) }).toLowerCase();
  const local = (el) => { for (const t of $$('time[data-t]', el)) { const d = new Date(t.dateTime); if (isNaN(d)) continue; t.title = t.dateTime; if (t.dataset.t === 'time') t.textContent = time(d); else if (t.dataset.t === 'full') t.textContent = `${time(d)}${d.toDateString() === new Date().toDateString() ? ' today' : ` on ${day(d, d.getFullYear() !== new Date().getFullYear())}`}`; else t.textContent = day(d, /\d{4}/.test(t.textContent)); } };
  const AGE = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? '' : m < 60 ? `, ${m} min ago` : m < 600 && m % 60 ? `, ${Math.floor(m / 60)} h ${m % 60} min ago` : m < 2880 ? `, ${Math.round(m / 60)} h ago` : `, ${Math.round(m / 1440)} days ago`; };
  const ages = () => { for (const a of $$('[data-age]')) a.textContent = AGE(Number(a.dataset.age)); };
  const moods = (el) => { for (const b of $$('svg.bot[data-mood]', el)) if (MOOD[b.dataset.mood]) window.duskBots?.state(b, MOOD[b.dataset.mood]); };

  // one day of the ground: point at it, touch it, or use the arrow keys
  const LONG = (m) => (m < 60 ? `${m} min` : m >= 1430 ? 'all day' : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
  const days = () => {
    const svg = $('[data-days]'), read = $('[data-list]'); if (!svg || !read?.dataset.first) return;
    const say = $('[data-say]', read), rest = say.textContent, pick = $('[data-pick]', svg), list = read.dataset.list.split(' '), first = Date.parse(read.dataset.first), cell = Number(svg.dataset.days), last = list.length - 1;
    let at = -1;
    const show = (i) => {
      if (i === at) return; at = i; if (i < 0) { say.textContent = rest; pick.setAttribute('x', -60); return; }
      const t = new Date(first + i * 864e5 + 432e5), d = day(t), [n, m] = list[i].split('.').map(Number);
      say.textContent = t > Date.now() + 432e5 ? `${d}: still to come` : list[i] === '-' ? `${d}: no list for this day` : !n ? `${d}: no notice` : `${d}: ${n} ${n === 1 ? 'notice' : 'notices'}, open ${m >= 1430 ? '' : 'for '}${LONG(m)}`;
      pick.setAttribute('x', i * cell);
    };
    const from = (e) => { const r = svg.getBoundingClientRect(), i = Math.floor(((e.clientX - r.left) / r.width) * svg.viewBox.baseVal.width / cell); return i >= 0 && i <= last && (e.clientY - r.top) / r.height > 0.5 ? i : -1; };
    svg.addEventListener('pointermove', (e) => show(from(e))); svg.addEventListener('pointerdown', (e) => show(from(e)));
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(-1); });
    svg.setAttribute('tabindex', '0'); say.setAttribute('aria-live', 'polite');
    svg.addEventListener('keydown', (e) => { const step = { ArrowLeft: -1, ArrowRight: 1, Home: -999, End: 999 }[e.key]; if (step) { e.preventDefault(); show(Math.min(last, Math.max(0, (at < 0 ? last + 1 : at) + step))); } else if (e.key === 'Escape') show(-1); });
    svg.addEventListener('blur', () => show(-1));
  };

  // ---- kept fresh ----
  let group = '';
  const slot = (n) => $(`[data-slot="${n}"]`), put = (n, text) => { const el = slot(n); if (el) el.textContent = text; };
  const swap = (page) => {
    const next = new DOMParser().parseFromString(page, 'text/html').querySelector('.sb');
    // a page that is not this one, or an older copy kept somewhere on the way, never replaces what is shown
    if (!next || next.dataset.status !== root.dataset.status || Number(next.dataset.at) < Number(root.dataset.at)) throw new Error('no newer page');
    const was = root.dataset.state;
    for (const el of $$('[data-slot]')) { const n = next.querySelector(`[data-slot="${el.dataset.slot}"]`); if (!n) continue; for (const a of n.attributes) el.setAttribute(a.name, a.value); el.replaceChildren(...[...n.childNodes].map((x) => document.importNode(x, true))); }
    root.dataset.rev = next.dataset.rev; root.dataset.at = next.dataset.at; root.classList.remove('is-lost'); if (next.dataset.state) root.dataset.state = next.dataset.state;
    local(root); days(); filter(); ages();
    if (was && was !== root.dataset.state) document.title = `${slot('answer').textContent.trim()} / dusk bot`;
  };
  // nothing here may sound sure of itself once it can no longer be checked
  const lost = (head, line) => { put('answer', head); put('now', line); put('check', ''); root.classList.add('is-lost'); root.dataset.rev = '-'; };
  let busy = false, asked = Date.now(), good = Date.now();
  const ask = async () => {
    if (busy || document.hidden || !live) return; busy = true; asked = Date.now(); let now = null;
    try {
      const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(r.status); now = await r.json();
      if (now.rev !== root.dataset.rev) { const p = await fetch(location.pathname, { cache: 'no-cache', signal: AbortSignal.timeout(10000) }); if (!p.ok) throw new Error(p.status); swap(await p.text()); } else if (now.checked_at && slot('check')) {
        const t = Object.assign(document.createElement('time'), { dateTime: now.checked_at }); t.dataset.t = 'full';
        const a = document.createElement('span'); a.dataset.age = Date.parse(now.checked_at); slot('check').replaceChildren(now.stale ? 'last answer at ' : 'checked at ', t, a, '. '); local(slot('check')); ages(); root.dataset.at = `${Date.parse(now.checked_at)}`;
      }
      good = Date.now();
    } catch { if (Date.now() - good > 4 * 60000 && root.dataset.page !== 'incident') lost("we can't tell right now.", 'this page lost its connection, so what is below may be old. it tries again by itself.'); } finally { busy = false; }
  };

  // ---- is it just me ----
  const me = $('[data-me]');
  if (me) {
    const run = $('[data-run]', me), rows = $$('li', me), verdict = $('[data-verdict]', me), { site } = me.dataset, host = new URL(site).hostname.replace(/^www\./, '');
    const set = (i, how, text) => { rows[i].dataset.is = how; $('[data-out]', rows[i]).textContent = text; };
    const timed = async (what, options) => { const t = performance.now(); const r = await fetch(what, { cache: 'no-store', signal: AbortSignal.timeout(8000), ...options }); return [Math.max(1, Math.round(performance.now() - t)), r]; };
    run.addEventListener('click', async () => {
      run.disabled = true; verdict.textContent = ''; rows.forEach((_, i) => set(i, 'asking', 'asking...'));
      // the site's own rules may not let this page call another one; that is not the visitor's fault and is said as it is
      let blocked = false; const note = (e) => { if (e.blockedURI && e.blockedURI.startsWith(new URL(site).origin)) blocked = true; }; document.addEventListener('securitypolicyviolation', note);
      let mine = null, theirs = null, said = null;
      try { const [ms, r] = await timed(`/status/${root.dataset.status}.json?me=${Date.now()}`); mine = ms; said = r.ok ? await r.json() : null; set(0, ms > 2500 ? 'bad' : 'good', ms > 2500 ? `slow, ${ms} ms` : `works, ${ms} ms`); } catch { set(0, 'bad', 'no answer'); }
      if (mine !== null) try { [theirs] = await timed(`${site}/favicon.ico?${Date.now()}`, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); set(1, theirs > 4000 ? 'bad' : 'good', theirs > 4000 ? `slow, ${theirs} ms` : `open, ${theirs} ms`); } catch {
        await new Promise((r) => { setTimeout(r, 60); });
        if (blocked) { const a = Object.assign(document.createElement('a'), { href: site, target: '_blank', rel: 'noopener', textContent: 'open it yourself' }); rows[1].dataset.is = ''; $('[data-out]', rows[1]).replaceChildren(a); } else set(1, 'bad', 'no answer');
      } else set(1, 'asking', 'could not ask');
      document.removeEventListener('securitypolicyviolation', note);
      const st = said?.state, trouble = ['down', 'degraded', 'mostly_up'].includes(st);
      if (!said) set(2, 'asking', 'could not ask'); else set(2, trouble ? 'bad' : st === 'unknown' ? 'asking' : 'good', { up: 'all works', mostly_up: 'part of it has trouble', degraded: 'trouble', down: 'down', unknown: 'no answer lately', no_open_notice: 'no open notice', maintenance: 'planned work', fix_being_watched: 'fix just went in' }[st] || st);
      verdict.textContent = mine === null ? 'it looks like your connection. this page cannot reach its own server either, so start with your wifi or your vpn.'
        : trouble ? `it is not just you. ${said.answer.replace(/^(yes|partly)\. /, '')}${st === 'mostly_up' ? ' if you use another part, look for the cause on your side.' : ' there is nothing to fix on your side.'}`
        : theirs === null && !blocked ? `your browser gets no answer from ${host}, and the company reports nothing. try it without your vpn or blocker, then on mobile data. if it fails there too, the outage may be too new to be posted.`
        : blocked ? `your connection works and the company reports nothing. open ${host} in a private window: if it loads there, an extension or an old cookie is in the way.`
        : `nothing looks wrong from here: ${host} answers you and the company reports nothing. if one thing still fails, sign out and in again, or try a private window.`;
      run.disabled = false; run.textContent = 'check again';
    });
  }

  // ---- finding one, and showing one group ----
  const find = $('[data-find]'), BACK = { mostly_up: 'mostly', no_open_notice: 'quiet', fix_being_watched: 'watching' };
  // the whole list is fetched when somebody is about to search, and the names on the page do until it is there
  let links = $$('[data-dir] li > a').map((a) => { const name = a.textContent.trim(); return { href: a.href, k: ` ${name} ${a.dataset.k || ''}`, name, state: /s-(\w+)/.exec(a.querySelector('svg').getAttribute('class'))[1] }; }), whole_ = null;
  const all_ = () => (whole_ ||= fetch('/status/all.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((j) => { links = j.services.map((s) => { const name = s.name.toLowerCase(); return { href: s.page.replace(/^https:\/\/[^/]+/, ''), k: ` ${name} ${String(s.also || '').replace(/www\./g, '')}`, name, state: BACK[s.state] || s.state }; }); }).catch(() => { whole_ = null; }));
  let whole = false;
  const filter = () => {
    const list = slot('broken'), less = slot('minor'), more = $('[data-more]'); if (!list) return; let n = 0;
    for (const li of $$(':is([data-slot="broken"], [data-slot="minor"]) > li[data-c]')) { li.hidden = Boolean(group) && li.dataset.c !== group; if (!li.hidden && li.parentNode === list) n++; }
    less?.classList.toggle('is-all', whole || Boolean(group)); if (more) more.hidden = whole || Boolean(group);
    const none = $('[data-none]'); if (none) none.hidden = n > 0 || !$('li[data-c]', list);
  };
  $('[data-more]')?.addEventListener('click', () => { whole = true; filter(); });
  if (find) {
    const input = $('input', find), out = $('[data-found]', find), hits = $('[data-hits]', find); let at = 0, got = [];
    const mark = () => [...out.children].forEach((li, i) => li.firstChild.classList.toggle('is-at', i === at));
    const look = () => {
      const q = input.value.toLowerCase().replace(/^is\s+|\s+down\??$/g, '').trim();
      if (!q) { out.replaceChildren(); hits.textContent = ''; got = []; return; }
      got = links.map((l) => { const i = l.k.indexOf(` ${q}`), j = i < 0 ? l.k.indexOf(q) : i; return { l, s: j < 0 ? -1 : l.name === q ? 4 : l.name.startsWith(q) ? 3 : i >= 0 ? 2 : 1 }; }).filter((x, _, l) => x.s > (l.some((y) => y.s > 1) ? 1 : 0)).sort((a, b) => b.s - a.s || a.l.name.length - b.l.name.length); at = 0;
      hits.textContent = got.length ? `${got.length === 1 ? 'one' : got.length} found${got.length > 6 ? ', the closest six' : ''}` : `"${input.value.trim().slice(0, 40)}" is not on the list. not every company has a status page a program can read.`;
      out.replaceChildren(...got.slice(0, 6).map(({ l }) => { const li = document.createElement('li'), a = document.createElement('a'), S = 'http://www.w3.org/2000/svg', m = document.createElementNS(S, 'svg'), b = document.createElement('span'); a.href = l.href; m.setAttribute('class', `sb-mark s-${l.state}`); m.setAttribute('width', 20); m.setAttribute('height', 20); m.append(Object.assign(document.createElementNS(S, 'use'))); m.firstChild.setAttribute('href', `#m-${l.state}`); b.textContent = l.name; const em = document.createElement('em'); em.textContent = { up: 'up', mostly: 'mostly up', quiet: 'no open notice', watching: 'fix being watched', degraded: 'having trouble', down: 'down', maintenance: 'being worked on', unknown: 'no word' }[l.state] || ''; a.append(m, b, em); li.append(a); return li; }));
      mark();
    };
    const ready = () => all_().then(look);
    input.addEventListener('focus', ready, { once: true }); input.addEventListener('input', () => { look(); if (!whole_) ready(); });
    input.addEventListener('keydown', (e) => { const n = out.children.length; if (e.key === 'ArrowDown' && n) { e.preventDefault(); at = (at + 1) % n; mark(); } else if (e.key === 'ArrowUp' && n) { e.preventDefault(); at = (at + n - 1) % n; mark(); } else if (e.key === 'Escape') { input.value = ''; look(); } });
    find.addEventListener('submit', (e) => { e.preventDefault(); const a = out.children[at]?.firstChild; if (a) location.href = a.href; });
    document.addEventListener('keydown', (e) => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); input.focus(); } });
    if (input.value) look();
    const chips = $('[data-chips]');
    if (chips) { chips.hidden = false; const have = new Set($$('.sb-broken li[data-c]').map((li) => li.dataset.c)); for (const b of $$('button', chips)) { if (b.dataset.cat && !have.has(b.dataset.cat)) b.hidden = true; b.addEventListener('click', () => { group = b.dataset.cat; for (const x of $$('button', chips)) x.setAttribute('aria-pressed', `${x === b}`); filter(); }); } }
  }

  local(root); days(); filter(); moods(root); ages();
  // the server is asking the company again because this page was opened: look for the new answer soon
  if ('asked' in root.dataset) for (const s of [6, 15]) setTimeout(ask, s * 1000);
  if (live) {
    setInterval(() => { ages(); ask(); }, all ? 120000 : 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 45000) ask(); });
    addEventListener('online', ask);
  }
}
}
