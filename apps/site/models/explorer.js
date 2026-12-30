// the explorer: every model or every single price in one table. only the rows on screen exist, so thousands cost the same as
// forty. what you filter, sort and pick is in the address, so a link shows the same view
(() => {
  const box = document.querySelector('[data-explorer]'); if (!box) return;
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const table = $('.md-big', box), body = table.tBodies[0], tray = $('[data-tray]'), q = $('#md-q'), says = $('[data-count]', box), clear = $('[data-clear]', box), view = $('.md-view', box), read = $('[data-sky-read]'), H = 60, DAY = 864e5;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const trim = (s) => s.replace(/(\.\d\d)(\d*?)0+$/, '$1$2');
  const usd = (v) => (v === null || v === undefined ? '-' : v === 0 ? '$0' : Number.isInteger(v) ? `$${v}` : v >= 0.1 ? `$${trim(v.toFixed(4))}` : `$${trim(v.toFixed(Math.max(2, Math.min(8, 2 - Math.floor(Math.log10(v))))))}`);
  const short = (n) => (!n ? '-' : n >= 1e6 ? `${+(n / 1e6).toFixed(2)}m` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  const M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], day = (d) => { if (!d) return '-'; const [y, m, x] = d.split('-').map(Number); return `${x} ${M[m - 1]} ${y}`; };
  const KEYS = { name: 0, in: 1, out: 2, cr: 3, ctx: 4, max: 5, rel: 6, sel: 7 }, FIRST = { name: 1, in: 1, out: 1, cr: 1, ctx: -1, max: -1, rel: -1, sel: -1 };
  const faces = Object.fromEntries($$('[data-m]', $('[data-faces]').content).map((b) => [b.dataset.m, b.innerHTML]));
  const more = $('[data-all]', box), empty = $('[data-none]', box), small = $('[data-small]', box), FEW = 40;
  let models = null, offers = null, flags = [], makers = {}, rows = [], cut = 0, all = false, drawn = '', S = start();
  function start() { const p = new URLSearchParams(location.search), sort = p.get('sort') || ''; return { q: p.get('q') || '', view: p.get('view') === 'offers' ? 'offers' : 'models', has: (p.get('has') || '').split(',').filter(Boolean), maker: p.get('maker') || '', price: p.get('price') || '', ctx: p.get('ctx') || '', since: p.get('since') || '', kind: p.get('kind') || 'chat', small: p.get('small') === '1', sort: KEYS[sort.replace('-', '')] !== undefined ? sort.replace('-', '') : 'sel', dir: sort ? (sort[0] === '-' ? -1 : 1) : -1, sorted: Boolean(sort), pick: (p.get('compare') || '').split(',').filter((x) => /^[a-z0-9-]+$/.test(x)).slice(0, 4) }; }
  function address() { const p = new URLSearchParams(); if (S.q) p.set('q', S.q); if (S.view === 'offers') p.set('view', 'offers'); if (S.has.length) p.set('has', S.has.join(',')); for (const k of ['maker', 'price', 'ctx', 'since']) if (S[k]) p.set(k, S[k]); if (S.kind !== 'chat') p.set('kind', S.kind); if (S.small && S.view === 'offers') p.set('small', '1'); if (S.sorted) p.set('sort', (S.dir < 0 ? '-' : '') + S.sort); if (S.pick.length) p.set('compare', S.pick.join(',')); const t = p.toString().replace(/%2C/g, ','); return location.pathname + (t ? `?${t}` : ''); }

  const blend = (a, b) => (a * 3 + (b || 0)) / 4, plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function passes(m, words, bits, since) {
    if (words.length ? !words.every((w) => m.find.includes(w)) : m.gone) return false;
    if (S.kind !== 'all' && m.kind !== S.kind && !words.length) return false;
    return (m.bits & bits) === bits && (!S.maker || m.maker === S.maker) && (!S.ctx || m.ctx >= S.ctx) && (!since || Date.parse(m.rel) >= since);
  }
  function work() {
    const words = plain(S.q).split(' ').filter(Boolean), bits = S.has.reduce((n, f) => n | (1 << flags.indexOf(f)), 0), since = S.since ? Date.now() - S.since * DAY : 0, most = Number(S.price) || Infinity, ok = new Set();
    // in the list of prices the words may also name a seller
    const wide = S.view === 'offers' && offers;
    for (const m of models.values()) if (passes(m, wide ? [] : words, bits, since) || (wide && words.length && passes(m, words, bits, since))) ok.add(m);
    if (wide) rows = offers.filter((o) => (S.small || o.known) && (ok.has(o.m) || (words.length && passes(o.m, words, bits, since))) && blend(o.in, o.out) <= most && words.every((w) => o.m.find.includes(w) || o.find.includes(w)));
    else rows = [...ok].filter((m) => blend(m.in, m.out) <= most);
    const k = S.sort, d = S.dir, val = (r) => (k === 'name' ? r.name || r.m.name : k === 'sel' && wide ? r.known : k === 'rel' ? (r.rel ?? r.m?.rel) || '' : r[k]);
    rows.sort((a, b) => { const x = val(a), y = val(b); if (x === y) return (b.sel ?? b.m.sel) - (a.sel ?? a.m.sel) || blend(a.in, a.out) - blend(b.in, b.out); if (x === null || x === undefined || x === '') return 1; if (y === null || y === undefined || y === '') return -1; return (typeof x === 'string' ? x.localeCompare(y, 'en', { numeric: true }) : x - y) * d; });
    const on = new Set(rows.map((r) => (r.m || r).slug)), none = !S.q && !S.has.length && !S.maker && !S.price && !S.ctx && !S.since && S.kind === 'chat';
    for (const p of $$('.k-b path[data-s]')) p.classList.toggle('off', !none && !on.has(p.dataset.s)); for (const a of $$('.k-one')) a.classList.toggle('off', !none && !on.has(a.getAttribute('href').slice(8)));
    says.textContent = `${rows.length.toLocaleString('en-US')} ${wide ? (rows.length === 1 ? 'price' : S.small ? 'prices' : 'prices at well known sellers') : rows.length === 1 ? 'model' : 'models'}`; clear.hidden = none; cut = all ? rows.length : Math.min(FEW, rows.length); more.hidden = cut === rows.length; more.textContent = `show all ${rows.length.toLocaleString('en-US')}`;
    drawn = ''; draw();
  }
  const row = (r) => { const m = r.m || r, last = S.view === 'offers' && offers; return `<tr data-s="${m.slug}"><th scope="row"><div class="md-who">${faces[m.maker] || ''}<span><a href="/models/${m.slug}">${esc(m.name.toLowerCase())}</a><small>${last ? `at ${r.link ? `<a href="/models/provider/${r.p}">${esc(r.seller)}</a>` : esc(r.seller)}${r.mode ? `, ${esc(r.mode)}` : ''}${r.known ? '' : ', small reseller'}` : m.gone ? `${esc(makers[m.maker])}, ${m.gone === 'old' ? 'old model' : `last day ${day(m.gone)}`}` : esc(makers[m.maker])}<i class="near"> · ${short(r.ctx)}</i></small></span></div></th><td class="n">${usd(r.in)}</td><td class="n">${r.out ? usd(r.out) : '-'}</td><td class="n wide">${usd(r.cr)}</td><td class="n wide">${short(r.ctx)}</td><td class="n wide">${short(r.max)}</td><td class="n wide">${day(m.rel)}</td><td class="n wide">${m.sel}</td><td class="md-tick"><input type="checkbox" data-cmp="${m.slug}" aria-label="compare ${esc(m.name.toLowerCase())}"${S.pick.includes(m.slug) ? ' checked' : ''}></td></tr>`; };
  function draw() {
    if (!models) return;
    empty.hidden = rows.length > 0; if (!rows.length) { body.innerHTML = ''; return; }
    const top = table.getBoundingClientRect().top + 44, from = Math.max(0, Math.min(cut - 1, Math.floor(-top / H) - 12)) & ~7, to = Math.min(cut, from + Math.ceil(innerHeight / H) + 32), key = `${from}:${to}`;
    if (key === drawn) return; drawn = key;
    // the row that has the keyboard keeps it when the rows around it change
    const at = document.activeElement?.closest?.('tr[data-s]')?.dataset.s, what = document.activeElement?.tagName;
    body.innerHTML = `<tr class="sp"><td></td></tr>${rows.slice(from, to).map(row).join('')}<tr class="sp"><td></td></tr>`;
    body.firstElementChild.firstElementChild.style.height = `${from * H}px`; body.lastElementChild.firstElementChild.style.height = `${(cut - to) * H}px`;
    table.setAttribute('aria-rowcount', rows.length); if (at && what) $(`tr[data-s="${at}"] ${what === 'INPUT' ? 'input' : 'a'}`, body)?.focus({ preventScroll: true });
  }
  function show() {
    q.value = S.q; for (const b of $$('[data-flag]', box)) b.setAttribute('aria-pressed', String(S.has.includes(b.dataset.flag))); for (const s of $$('[data-pick]', box)) { s.value = S[s.dataset.pick]; s.classList.toggle('is-set', S[s.dataset.pick] !== s.options[0].value); }
    small.hidden = S.view !== 'offers'; small.setAttribute('aria-pressed', String(S.small));
    for (const b of $$('[data-view]', box)) b.setAttribute('aria-pressed', String(b.dataset.view === S.view)); view.dataset.at = S.view;
    for (const b of $$('[data-sort]', box)) { const th = b.parentElement; if (b.dataset.sort === S.sort) th.setAttribute('aria-sort', S.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); }
    const named = S.pick.map((s) => models?.get(s)).filter(Boolean); tray.classList.toggle('is-on', named.length > 0); tray.inert = !named.length;
    if (named.length) { $('ul', tray).innerHTML = named.map((m) => `<li>${faces[m.maker] || ''}${esc(m.name.toLowerCase())}</li>`).join(''); const a = $('.btn', tray); a.href = `/models/compare?m=${named.map((m) => m.slug).join(',')}`; a.setAttribute('aria-disabled', String(named.length < 2)); a.textContent = named.length < 2 ? 'pick one more' : 'compare'; }
  }
  const go = (keep = false) => { history.replaceState(null, '', address()); show(); if (models) { if (!keep) { const y = table.getBoundingClientRect().top + scrollY - 80; if (scrollY > y) scrollTo({ top: y }); } work(); } };
  async function allOffers() { if (offers) return; says.textContent = 'fetching every price'; try { const d = await (await fetch(box.dataset.offers)).json(); offers = d.offers.map(([slug, n, i, o, cr, ctx, max, mode]) => { const [p, name, link, known] = d.sellers[n]; return { m: models.get(slug), p, seller: name.toLowerCase(), link, known, find: plain(`${name} ${p}`), in: i, out: o, cr, ctx, max, mode }; }).filter((o) => o.m); } catch { S.view = 'models'; says.textContent = 'could not fetch the prices. try again.'; show(); } }

  let wait = 0; q.addEventListener('input', () => { S.q = q.value.trim(); cancelAnimationFrame(wait); wait = requestAnimationFrame(() => go()); });
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.flag) { S.has = S.has.includes(b.dataset.flag) ? S.has.filter((x) => x !== b.dataset.flag) : [...S.has, b.dataset.flag]; go(); }
    else if (b.dataset.sort) { const k = b.dataset.sort; S.dir = S.sort === k ? -S.dir : FIRST[k]; S.sort = k; S.sorted = true; go(); }
    else if (b.dataset.view) { S.view = b.dataset.view; show(); if (S.view === 'offers') { await allOffers(); if (!S.sorted) { S.sort = 'in'; S.dir = 1; S.sorted = true; } } go(); }
    else if (b === small) { S.small = !S.small; go(); }
    else if (b === more) { all = true; work(); }
    else if (b === clear) { Object.assign(S, { q: '', has: [], maker: '', price: '', ctx: '', since: '', kind: 'chat' }); go(); }
    else if (b.hasAttribute('data-share')) { try { await navigator.clipboard.writeText(location.origin + address()); b.textContent = 'link copied'; } catch { b.textContent = 'copy it from the address bar'; } setTimeout(() => { b.textContent = 'copy link to this view'; }, 1600); }
  });
  box.addEventListener('change', (e) => {
    const t = e.target; if (t.dataset.pick) { S[t.dataset.pick] = t.value; return go(); }
    if (t.dataset.cmp) { const s = t.dataset.cmp; S.pick = t.checked ? [...S.pick.filter((x) => x !== s), s].slice(-4) : S.pick.filter((x) => x !== s); history.replaceState(null, '', address()); show(); for (const i of $$('[data-cmp]', body)) i.checked = S.pick.includes(i.dataset.cmp); }
  });
  $('[data-tray-clear]').addEventListener('click', () => { S.pick = []; history.replaceState(null, '', address()); show(); for (const i of $$('[data-cmp]', body)) i.checked = false; });
  let tick = 0; const later = () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; draw(); }); }; addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);

  // the sky answers the pointer: the block nearest to it is named under the picture, and a click opens it
  for (const svg of $$('.k-sky')) {
    const dots = $$('.k-b path', svg).map((p) => { const [, x, y, s] = /M([\d.]+) ([\d.]+)h([\d.]+)/.exec(p.getAttribute('d')).map(Number); return { p, x: x + s / 2, y: y + s / 2 }; }); let hot = null;
    const near = (e) => { const r = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; let best = null, d = (22 * k) ** 2; for (const o of dots) { if (o.p.classList.contains('off')) continue; const z = (o.x - x) ** 2 + (o.y - y) ** 2; if (z < d) { d = z; best = o; } } return best; };
    const set = (o) => { if (o === hot) return; hot?.p.classList.remove('on'); hot = o; o?.p.classList.add('on'); const m = o && models?.get(o.p.dataset.s); read.textContent = m ? `${m.name.toLowerCase()}: ${usd(m.in)} in, ${usd(m.out)} out, reads ${short(m.ctx)}` : ''; svg.classList.toggle('is-near', Boolean(o)); };
    svg.addEventListener('pointermove', (e) => set(e.target.closest('.k-one') ? null : near(e))); svg.addEventListener('pointerleave', () => set(null));
    svg.addEventListener('click', (e) => { if (e.target.closest('.k-one')) return; const o = near(e); if (o && (hot === o || e.pointerType !== 'touch')) location.href = `/models/${o.p.dataset.s}`; else set(o); });
  }

  show();
  fetch(box.dataset.src).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async (d) => {
    flags = d.flags; makers = Object.fromEntries(Object.entries(d.makers).map(([k, v]) => [k, v.toLowerCase()]));
    models = new Map(d.models.map(([slug, name, maker, i, o, cr, ctx, max, rel, bits, sel, kind, gone]) => [slug, { slug, name, maker, in: i, out: o, cr, ctx, max, rel, bits, sel, kind, gone, find: plain(`${name} ${name.replace(/[^a-z0-9]/gi, '')} ${makers[maker]} ${maker}`) }]));
    if (S.view === 'offers') await allOffers(); show(); work();
  }).catch(() => { says.textContent = 'the full table did not load. reload the page to try again.'; });
})();
