// from the registry's list and what we found out about each entry to the records the pages are made of. pure: lists in, lists out
import { drop, makerOf, plain, repoOf, topicsOf, TOPICS, worth, broad, owns } from './rules.js';

const day = (t) => (t ? String(t).slice(0, 10) : null), official = (meta) => meta['io.modelcontextprotocol.registry/official'] || {};
const web = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !x.username ? x.href.slice(0, 300) : null; } catch { return null; } };
const input = (e) => Object.fromEntries(Object.entries({ name: String(e.name || '').slice(0, 80), description: plain(e.description, 260) || undefined, isRequired: e.isRequired || undefined, isSecret: e.isSecret || undefined, value: e.value !== undefined ? String(e.value).slice(0, 300) : undefined, default: e.default !== undefined && !e.isSecret ? String(e.default).slice(0, 120) : undefined, choices: Array.isArray(e.choices) ? e.choices.slice(0, 8).map((c) => plain(c, 40)) : undefined }).filter(([, v]) => v !== undefined && v !== ''));
const argument = (a) => ({ ...input(a), type: a.type, ...(a.valueHint && { valueHint: plain(a.valueHint, 40) }), ...(a.type === 'named' && a.value === undefined && a.default === undefined && !a.isRequired && !a.valueHint && !a.description && { flag: true, isRequired: true }) });

// one entry of the registry in the shape we keep. it lets nobody write more than 100 letters, so many texts stop in the middle. what a stranger wrote is cut to size and cleaned here, once
export function shape({ server: s, _meta }) {
  const m = official(_meta), many = (l, f) => { const out = (l || []).slice(0, 24).map(f); return out.length ? out : undefined; }, d = plain(s.description, 300), r = { n: s.name, d: String(s.description || '').length === 100 && !/[.!?)\]"']$/.test(d) ? `${d}...` : d, t: plain(s.title, 90) || undefined, v: plain(s.version, 24), pub: day(m.publishedAt), upd: day(m.updatedAt), old: m.status === 'deprecated' || /\b(?:no longer maintained|deprecated[:.,]|deprecated in favou?r|is deprecated|this server (?:is|was) retired)\b/i.test(d) || undefined, why: plain(m.statusMessage, 160) || undefined };
  const site = web(s.websiteUrl); if (site) r.w = site; const repo = repoOf(s.repository?.url); if (repo) r.r = { at: repo }; else if (s.repository?.url && web(s.repository.url)) r.r = { url: web(s.repository.url) };
  r.net = many((s.remotes || []).filter((x) => typeof x.url === 'string' && x.url.length < 400), (x) => ({ url: x.url, type: x.type === 'sse' ? 'sse' : 'http', headers: many(x.headers, input), vars: x.variables && Object.entries(x.variables).slice(0, 8).map(([name, v]) => input({ ...v, name })) }));
  r.pkg = many((s.packages || []).filter((p) => typeof p.identifier === 'string' && p.identifier.length < 300), (p) => ({ type: p.registryType, id: p.identifier, v: plain(p.version, 24) || undefined, over: p.transport?.type, hint: p.runtimeHint, args: many(p.packageArguments, argument), run: many(p.runtimeArguments, argument), env: many(p.environmentVariables, input) }));
  return JSON.parse(JSON.stringify(r));
}

const words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// a maker with dozens of small entries behind one address, or without a repository for each, gets one page with all of them.
// one with sixty or more gets that too, but what has three stars or 500 downloads of its own keeps its own page
export const SERIES = { from: 15, own: 0.4, shown: 60, mass: 60, known: 3 };
export const TEMPLATE = { makers: 20, share: 0.6 };
// who is worth asking about at all: left out are words we do not list, copies of one another, and long series
export function pick(list, rank = new Map()) {
  const out = [], dropped = {}, no = (why) => { dropped[why] = (dropped[why] || 0) + 1; }, makers = new Map();
  for (const x of list) {
    const m = official(x._meta); if (m.status === 'deleted') { no('taken down'); continue; }
    const why = drop(x.server); if (why) { no(why); continue; }
    const r = shape(x); if (!r.net && !r.pkg && !r.r) { no('nothing to connect to'); continue; }
    r.m = makerOf(r.n); out.push(r); (makers.get(r.m.id) || makers.set(r.m.id, []).get(r.m.id)).push(r);
  }
  const series = new Set(), mass = new Set();
  for (const [id, l] of makers) if (l.length >= SERIES.from && !(l[0].m.kind === 'domain' && rank.get(l[0].m.name) <= 20_000)) { const own = new Set(l.map((r) => r.r?.at || r.r?.url).filter(Boolean)).size; if (own < l.length * SERIES.own) series.add(id); else if (l.length >= SERIES.mass) mass.add(id); }
  // the same words, address or package twice: the one that was there first keeps its page
  const first = new Map(), keep = [], more = new Map(); out.sort((a, b) => (a.pub || '').localeCompare(b.pub || '') || a.n.localeCompare(b.n));
  for (const r of out) { r.series = series.has(r.m.id) || undefined; r.mass = mass.has(r.m.id) || undefined; const keys = [`d ${words(r.d)}`, ...(r.net || []).slice(0, 1).map((x) => `u ${x.url.replace(/\/+$/, '').toLowerCase()}`), ...(r.pkg || []).slice(0, 1).map((p) => `p ${p.type} ${p.id.toLowerCase()} ${JSON.stringify(p.args || '')}`)]; if (!r.series && keys.some((k) => first.has(k))) { no('a copy'); continue; } for (const k of keys) first.set(k, r); if (r.series) { const n = (more.get(r.m.id) || 0) + 1; more.set(r.m.id, n); if (n > SERIES.shown) { no('one of a long series'); continue; } } keep.push(r); }
  // hundreds of small sites carry one text with another name in it. six words in a row that twenty makers share are a template,
  // and an entry that is mostly made of those says nothing of its own
  const runs = new Map(), six = (r) => { const w = words(r.d).split(' ').filter(Boolean); return { w, g: w.slice(5).map((_, i) => w.slice(i, i + 6).join(' ')) }; };
  for (const r of keep) for (const g of new Set(six(r).g)) { const e = runs.get(g); if (!e) runs.set(g, r.m.id); else if (typeof e === 'string') { if (e !== r.m.id) runs.set(g, new Set([e, r.m.id])); } else if (e.size < TEMPLATE.makers) e.add(r.m.id); }
  const own = keep.filter((r) => { const { w, g } = six(r), hit = new Set(); g.forEach((x, i) => { if (runs.get(x)?.size >= TEMPLATE.makers) for (let k = i; k < i + 6; k++) hit.add(k); }); if (hit.size < w.length * TEMPLATE.share) return true; no('one text on many sites'); return false; });
  return { entries: own, dropped, series: more };
}

const COMMON = new Set('server servers mcp tools tool data agents agent with from your for and the that this using use uses api apis access read write search get list create make makes made toolkit powerful provides provide providing provided capabilities capability enables enable enabling allows allow lets let advanced comprehensive simple fast easy smart intelligent modern complete full features feature support supports supporting access accessing manage management manages based through across within also including includes include assistants assistant workflows workflow integration integrations integrate connect connects connection interface interact interaction working works work run runs running help helps built build building ready production native open source via information results result query queries date latest any all via over into more their each per has have can are not one two free live real time ai llm claude chatgpt cursor model context protocol remote local hosted key keys required sign without find check'.split(' '));
const tokens = (r) => new Set(words(`${r.n.split('/')[1]} ${r.t || ''} ${r.d}`).split(' ').filter((w) => w.length > 2 && !COMMON.has(w) && !/^\d+$/.test(w)));

const small = (s) => s.toLowerCase().replace(/&/g, ' and ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const EMPTY = /^(?:api|apis|app|apps|tools?|main|core|v?\d+|ai|www|site|web|agents?|data|public|hosted|clients?|local|find|topic|by|new|all|page|index|gateway|platform|cloud|prod|live|default|service|services|http|stdio|sse)$/;
export function shortName(r) {
  const own = small(r.n.split('/')[1] || ''), bare = own.replace(/(?:^|-)(?:mcp|server|servers|remote|official|the)(?=-|$)/g, '').replace(/^-+|-+$/g, ''); if (bare.length > 1 && !EMPTY.test(bare)) return bare.slice(0, 60).replace(/-+$/, '');
  // com.example.maps/mcp is about maps, so a name that says nothing gives way to the part in front of the domain
  const maker = small(r.m.name.replace(/\.(?:com|ai|io|dev|app|org|net|co|sh|so|me|xyz|co\.uk|com\.au|com\.br)$/, '')), host = r.m.kind === 'domain' ? r.n.split('/')[0].split('.').reverse().join('.').toLowerCase() : '', sub = small(host.slice(0, Math.max(0, host.length - r.m.name.length - 1)).replace(/(?:^|\.)(?:www|mcp|api|app|server)(?=\.|$)/g, ''));
  return (sub.length > 1 && !EMPTY.test(sub) ? sub : `${maker}${bare && bare !== maker ? `-${bare}` : ''}`).slice(0, 60).replace(/-+$/, '') || small(r.n).slice(0, 60);
}
// the name people read. a title that is a sentence, or shouts, gives way to the plain name
export function titleOf(r) {
  let t = (r.t || '').replace(/\s*[|:]\s.*$/, '').replace(/\s+-\s.*$/, '').replace(/\s*\((?:mcp|official|remote|beta|mcp server)[^)]*\)$/i, '').replace(/\b(?:official )?(?:remote )?(?:mcp|model context protocol)(?:[ -]servers?)?\b/gi, ' ').replace(/^\s*(?:for|by|the|server for)\s+/i, '').replace(/\s+/g, ' ').replace(/[\s,.;:-]+$/, '').replace(/^[\s,.;:-]+/, '').trim();
  if (t.length < 2 || t.length > 44 || !/\p{Script=Latin}/u.test(t) || /^(?:server|servers|api|tools?)$/i.test(t)) t = '';
  if (!t) { const s = shortName(r).replace(/-/g, ' '); t = s.replace(/(^| )([a-z])/g, (_, a, b) => a + b.toUpperCase()); if (t.length > 44) t = t.slice(0, 44).replace(/ [^ ]*$/, ''); }
  return t;
}

// rank: how well known a domain is (1 is the best known). probes, github and packages: Map by address, repository and package.
// kept: Map name -> slug of every server that ever had a page, so an address never moves and never becomes another server's: somebody could
// wait for a well known name to fall free, and stand there with lines of his own to paste
export function finish({ entries, series = new Map() }, { probes = new Map(), github = new Map(), packages = new Map(), kept = new Map(), rank = new Map(), guides = {}, today }) {
  const out = [], dropped = {}, no = (why) => { dropped[why] = (dropped[why] || 0) + 1; }, lists = new Map(), many = new Map(), ago = (d) => (d ? (Date.parse(today) - Date.parse(d)) / 864e5 : 1e4);
  for (const e of entries) {
    const r = { ...e };
    if (r.net) for (const x of (r.net = r.net.map((n) => ({ ...n })))) { const p = probes.get(x.url); if (p) x.p = { is: p.is, wants: p.wants || undefined, why: p.why, s: p.s || undefined, at: p.at, day: day(new Date(p.t).toISOString()) }; }
    if (r.pkg) for (const x of (r.pkg = r.pkg.map((n) => ({ ...n })))) { const p = packages.get(`${x.type} ${x.id}`); if (p) { x.x = { ...p, key: undefined, t: undefined }; if (p.bin) x.bin = p.bin; } }
    if (r.r?.at) { const g = github.get(r.r.at); if (g) { r.r = { ...g, repo: undefined, t: undefined, at: g.at || r.r.at }; } }
    if (r.mass && !((r.r?.stars || 0) >= SERIES.known || (r.pkg || []).some((p) => p.x?.month >= 500))) { const n = (many.get(r.m.id) || 0) + 1; many.set(r.m.id, n); r.series = true; if (n > SERIES.shown) { no('one of a long series'); continue; } } delete r.mass;
    const net = r.net?.some((x) => x.p?.is === 'up'), pkg = r.pkg?.some((x) => x.x && !x.x.gone && !x.x.nobin), repo = r.r && !r.r.gone && (r.r.url || r.r.made), fillIn = r.net?.some((x) => x.p?.why === 'has a part to fill in') && (repo || rank.get(r.m.name));
    if (r.series) { if (net || pkg) (lists.get(r.m.id) || lists.set(r.m.id, []).get(r.m.id)).push({ n: r.n, t: titleOf(r), d: r.d, u: r.net?.find((x) => x.p?.is === 'up')?.url, p: r.pkg?.[0] && `${r.pkg[0].type} ${r.pkg[0].id}`, w: r.net?.find((x) => x.p?.is === 'up')?.p.wants }); else no('nothing answers'); continue; }
    if (!net && !pkg && !fillIn && !(repo && !r.net && !r.pkg)) { no('nothing answers'); continue; }
    // only a repository, no way to start it: nothing to set up
    if (!net && !pkg && !fillIn) { no('no address and no package'); continue; }
    if (r.pkg) r.pkg = r.pkg.filter((x) => !x.x?.gone).length ? r.pkg.filter((x) => !x.x?.gone) : undefined;
    // a name like undefined83, or "no results" on a short page, reads like a hole, and the audit and the release look for just
    // those words. ten or so in all, so they are left out and the checks stay sharp
    if (/undefined|NaN|\[object [A-Z]|Invalid Date/.test(JSON.stringify(r)) || /nothing to report|nothing here yet|coming soon|page (?:is )?not found|this page is not here|no results|needs javascript/i.test(JSON.stringify([r.d, r.net, r.pkg]))) { no('reads like a fault'); continue; }
    r.up = net || pkg || false; out.push(r);
  }
  const sharing = new Map(); for (const r of out) if (r.r?.at) sharing.set(r.r.at, (sharing.get(r.r.at) || 0) + 1);
  // topics, titles, worth
  for (const r of out) {
    r.k = topicsOf({ name: r.n, title: r.t, description: r.d }); r.name = titleOf(r); const keys = [...(r.pkg || []).flatMap((p) => p.env || []), ...(r.net || []).flatMap((x) => x.headers || [])]; const b = broad(keys); if (b.length) r.broad = b;
    const last = [r.r?.commit, r.r?.release?.[1], ...(r.pkg || []).map((p) => p.x?.day), r.upd].filter(Boolean).sort().at(-1), known = r.m.kind === 'domain' ? rank.get(r.m.name) : null; r.last = last;
    // stars of a repository someone else owns say nothing about this entry, and stars of one with many servers in it are shared out
    const own = r.r?.at && owns(r.m, r.r.at); if (r.r?.at && !own && !r.r.gone) r.r.other = true; const fame = known ? Math.max(0, 5.2 - Math.log10(known)) : 0;
    r.score = worth({ stars: own ? (r.r.stars || 0) / sharing.get(r.r.at) : 0, month: Math.max(0, ...(r.pkg || []).map((p) => p.x?.month || 0)), fame, domain: r.m.kind === 'domain', up: r.up, sleeping: ago(last) > 540 || r.old || r.r?.archived, words: words(r.d).split(' ').length });
  }
  out.sort((a, b) => b.score - a.score || (a.pub || '').localeCompare(b.pub || '') || a.n.localeCompare(b.n));
  // addresses: what a server had it keeps, then the best one gets the short name
  const taken = new Set(['find', 'topic', 'by', 'new', 'all', 'data', 'index', 'page', ...kept.values()]), given = new Map(kept);
  for (const r of out) if (kept.has(r.n)) r.s = kept.get(r.n);
  for (const r of out) if (!r.s) { const a = shortName(r), by = small(r.m.name); let s = a; if (taken.has(s) || s.length < 2) s = `${by}-${a}`.slice(0, 70).replace(/-+$/, ''); for (let i = 2; taken.has(s); i++) s = `${`${by}-${a}`.slice(0, 66).replace(/-+$/, '')}-${i}`; r.s = s; taken.add(s); given.set(r.n, s); }
  // two with one name are told apart by who made them
  const names = new Map(); for (const r of out) { const k = r.name.toLowerCase(); names.set(k, (names.get(k) || 0) + 1); }
  const full = new Set(); for (const r of out) { r.full = names.get(r.name.toLowerCase()) > 1 ? `${r.name} by ${r.m.name}` : r.name; if (full.has(r.full.toLowerCase())) r.full = `${r.name} (${r.s})`; full.add(r.full.toLowerCase()); if (guides[r.n]) r.guide = guides[r.n]; }
  relate(out);
  // makers with enough to fill a page
  const makers = new Map(); for (const r of out) (makers.get(r.m.id) || makers.set(r.m.id, { ...r.m, l: [] }).get(r.m.id)).l.push(r.s);
  const who = new Map(entries.map((r) => [r.m.id, r.m])); for (const [id, l] of lists) makers.set(id, { ...who.get(id), l: makers.get(id)?.l || [], series: l, all: (series.get(id) || many.get(id) || l.length) + (makers.get(id)?.l.length || 0) });
  for (const m of makers.values()) if (rank.get(m.name)) m.rank = rank.get(m.name);
  return { records: out, makers: [...makers.values()].filter((m) => m.l.length || m.series), dropped, topics: TOPICS.map(([id]) => id), given };
}

// the closest ones: those that share the most telling words. a word few servers use counts more, one that thousands use is not looked at
export function relate(list, n = 6) {
  const where = new Map(), all = list.map(tokens); all.forEach((t, i) => { for (const w of t) (where.get(w) || where.set(w, []).get(w)).push(i); });
  const weight = (w) => Math.log(list.length / where.get(w).length);
  list.forEach((r, i) => {
    const sum = new Map(); for (const w of all[i]) { const l = where.get(w); if (l.length < 2 || l.length > 2500) continue; const v = weight(w) ** 1.5; for (const j of l) if (j !== i) sum.set(j, (sum.get(j) || 0) + v); }
    const same = (o) => !r.k.length || !o.k.length || o.k.some((k) => r.k.includes(k)), base = [...all[i]].reduce((x, w) => x + (where.get(w).length <= 2500 ? weight(w) ** 1.5 : 0), 0) || 1, seen = new Map([[r.m.id, 1]]), out = [];
    // from one maker two at most, and never the same name twice
    for (const [j] of [...sum].filter(([j]) => same(list[j])).map(([j, x]) => [j, (x / Math.sqrt(all[j].size + 4)) * (0.85 + Math.min(1, list[j].score) * 0.4)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 40)) { const o = list[j], c = seen.get(o.m.id) || 0; if (c >= 2 || o.old || o.r?.archived || sum.get(j) < base * 0.08) continue; seen.set(o.m.id, c + 1); out.push(o.s); if (out.length === n) break; }
    r.near = out;
  });
}
