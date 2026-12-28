// models.dev's list (mit licence) turned into what the pages need: one entry per real model with every seller's price for it.
// pure apart from the clock it is given. all prices are us dollars for a million tokens
import { MAKERS, KNOWN, ROUTERS, TWIN, CALLED, isPlan } from './makers.js';
import { family, match, norm, cleanName, slugOf, isFirstParty, nameFor, MOVING, soldAs, anywhere } from './identity.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? +v.toFixed(6) : null);
const mid = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const top = (a) => { const c = new Map(); for (const x of a) if (x !== null && x !== undefined && x !== '') c.set(x, (c.get(x) || 0) + 1); return [...c].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null; };
const dayOk = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : /^\d{4}-\d{2}$/.test(d || '') ? `${d}-01` : null);
// three parts read to one part written: the usual shape of a chat or an agent run. every sort by price uses it
export const blend = (o) => (o.in === null || o.out === null ? null : +((o.in * 3 + o.out) / 4).toFixed(6));
const KIND = { image: 'image', embedding: 'embedding', transcription: 'transcription', reranking: 'rerank', video: 'video', speech: 'speech', realtime: 'live' };
const KINDS = ['text', 'image', 'audio', 'video', 'pdf'];

export function build(api, { retired = {}, today, kept = null }) {
  // ---- the canonical ids, and which of them are one model ----
  const canon = new Map(), listings = [];
  for (const [pid, p] of Object.entries(api)) for (const m of Object.values(p.models || {})) {
    if (!m?.id || !m.limit || !m.modalities) continue;
    listings.push({ pid, m });
    if (m.canonical_model_id) { const [maker, ...r] = m.canonical_model_id.split('/'); canon.set(`${maker}/${norm(r.join('/'))}`, m.canonical_model_id); }
  }
  // a maker's own listing that nobody linked is a model too
  const firstOf = new Map(Object.entries(MAKERS).filter(([, v]) => v[1]).map(([k, v]) => [v[1], k]));
  const everyNorm = new Map(); for (const [k, id] of canon) everyNorm.set(k.slice(k.indexOf('/') + 1), id);
  for (const { pid, m } of listings) {
    const maker = firstOf.get(pid);
    if (!maker || m.canonical_model_id || ['amazon', 'nvidia', 'microsoft', 'ibm', 'bytedance-seed', 'tencent', 'huawei'].includes(maker) || match(m, pid, everyNorm)) continue;
    if (/latest|auto|router/.test(m.id)) continue;
    const key = `${maker}/${norm(m.id)}`; canon.set(key, key); everyNorm.set(norm(m.id), key);
  }
  const home = family(canon);
  // the same name twice under one maker is one model ("ministral 3 8b" has three ids)
  const names = new Map();
  for (const { pid, m } of listings) { const id = m.canonical_model_id || match(m, pid, everyNorm)?.id; if (!id) continue; const at = home.get(id); if (!at || at.to !== id) continue; (names.get(id) || names.set(id, { own: null, all: [] }).get(id)); const n = names.get(id), maker = id.split('/')[0]; if (isFirstParty(pid, maker) && norm(m.id) === norm(id)) n.own = cleanName(m.name); n.all.push(cleanName(m.name)); }
  const nameOf = (id) => nameFor(id) || names.get(id)?.own || top(names.get(id)?.all || []) || id.split('/')[1];
  const byName = new Map(), size = (id) => names.get(id)?.all.length || 0;
  for (const id of [...names.keys()].sort((a, b) => size(b) - size(a))) { const k = `${id.split('/')[0]}|${slugOf(nameOf(id)).replace(/-preview(?=-|$)/, '')}`, first = byName.get(k); if (!first) byName.set(k, id); else home.set(id, { ...home.get(id), to: first }); }
  const homeOf = (id) => { let h = home.get(id), n = 0; while (h && h.to !== id && home.get(h.to)?.to !== h.to && n++ < 5) h = { ...h, to: home.get(h.to).to }; return h; };

  // ---- every listing under its model ----
  const models = new Map(), dropped = { plan: 0, loose: 0, odd: [] };
  for (const { pid, m } of listings) {
    const hit = m.canonical_model_id ? { id: m.canonical_model_id, mode: null } : match(m, pid, everyNorm);
    if (!hit) { dropped.loose++; continue; }
    const h = homeOf(hit.id); if (!h) { dropped.loose++; continue; }
    if (!models.has(h.to)) models.set(h.to, []);
    const free = /:free$|-free$/i.test(m.id) || (m.cost && m.cost.input === 0 && m.cost.output === 0 && m.modalities.output?.includes('text'));
    // a seller's uncensored or fine-tuned copy keeps the canonical link but is another thing to buy
    if (/uncensored|abliterat|cybersecurity|novelist|roleplay|distill/i.test(m.id) && !/uncensored|abliterat|distill/i.test(hit.id)) { dropped.loose++; continue; }
    models.get(h.to).push({ pid, m, canon: hit.id, mode: soldAs(m.id, h.to) || hit.mode || h.mode, version: h.version, free });
  }

  const out = [];
  for (const [id, rows] of models) {
    if (MOVING.has(id)) continue;
    const maker = id.split('/')[0], own = rows.filter((r) => isFirstParty(r.pid, maker));
    const pick = (f, list = rows) => top(list.map(f));
    // the maker's newest dated version speaks for the model
    const stated = own.filter((r) => !r.mode && !r.free).sort((a, b) => (b.m.last_updated || '').localeCompare(a.m.last_updated || '') || norm(a.m.id).length - norm(b.m.id).length)[0] || own[0];
    const name = nameOf(id), src = stated ? [stated] : rows;
    const kinds = (side) => { const c = new Map(); for (const r of src) for (const k of r.m.modalities[side] || []) c.set(k, (c.get(k) || 0) + 1); return KINDS.filter((k) => (c.get(k) || 0) * 2 >= src.length); };
    const input = kinds('input'), output = kinds('output'), type = pick((r) => r.m.type), kind = KIND[type] || (/guard|content-safety|moderation/.test(id) ? 'safety' : /-mt\d?(-|$)|translat/.test(id) ? 'translation' : /embed/.test(id) ? 'embedding' : /rerank/.test(id) ? 'rerank' : /realtime|-live/.test(id) ? 'live' : /transcri|whisper/.test(id) ? 'transcription' : /-ocr|ocr-/.test(id) ? 'ocr' : !output.includes('text') && output.length ? output[0] : 'chat'), oneWay = kind === 'embedding' || kind === 'rerank';
    const offers = [];
    for (const r of rows) {
      const c = r.m.cost, price = c ? { in: num(c.input), out: num(c.output) } : { in: null, out: null };
      if (isPlan(r.pid)) { dropped.plan++; continue; }
      const o = { p: TWIN[r.pid] || r.pid, id: r.m.id, ...price, cr: num(c?.cache_read), cw: num(c?.cache_write), ctx: num(r.m.limit.context) || null, max: num(r.m.limit.output) || null, mode: r.free ? 'free' : r.mode, v: r.version, at: dayOk(r.m.last_updated || r.m.release_date), first: isFirstParty(TWIN[r.pid] || r.pid, maker), twin: Boolean(TWIN[r.pid]) };
      const t = c?.tiers?.find((x) => x.tier?.type === 'context') || c?.tiers?.[0] || (c?.context_over_200k ? { ...c.context_over_200k, tier: { size: 200000 } } : null);
      if (t && num(t.input) !== null) o.long = { from: num(t.tier?.size) || 200000, in: num(t.input), out: num(t.output) };
      const f = r.m.experimental?.modes?.fast?.cost; if (f && num(f.input)) o.fast = { in: num(f.input), out: num(f.output) };
      if (r.m.status) o.status = r.m.status;
      if (anywhere(r.m.id)) o.only = 'runs in any region';
      offers.push(o);
    }
    // a price twenty times off what everyone else asks is a slipped decimal, not a bargain
    const paid = offers.filter((o) => o.mode !== 'free' && o.in > 0), usual = mid((paid.some((o) => KNOWN.has(o.p)) ? paid.filter((o) => KNOWN.has(o.p)) : paid).map(blend));
    const kept = offers.filter((o) => { const b = blend(o); if (o.mode === 'free' || o.first || b === null || !usual) return true; const ok = b < usual * 20 && b > usual / 20; if (!ok) dropped.odd.push(`${o.p}:${o.id} ${o.in}/${o.out} (usual ${usual})`); return ok; });
    // one row per seller and way of selling: the newest version, then the lower price
    const seen = new Map();
    for (const o of kept.sort((a, b) => Number(a.twin) - Number(b.twin) || Number(a.status === 'deprecated') - Number(b.status === 'deprecated') || (b.v || '').localeCompare(a.v || '') || Number(norm(b.id) === norm(id)) - Number(norm(a.id) === norm(id)) || (blend(a) ?? 1e9) - (blend(b) ?? 1e9))) { const k = `${o.p}|${o.mode || ''}`; if (!seen.has(k)) seen.set(k, o); }
    const list = [...seen.values()].map(({ twin, ...o }) => o);
    // a seller that only sells it by region or in a sealed machine: that is its plain price
    for (const p of new Set(list.map((o) => o.p))) { const mine = list.filter((o) => o.p === p); if (mine.some((o) => !o.mode)) continue; const o = mine.find((x) => /region|sealed/.test(x.mode)); if (o) { o.only = o.mode; o.mode = null; } }
    const plain = list.filter((o) => !o.mode && o.in > 0 && (o.out > 0 || oneWay || !output.includes('text')));
    const mine = plain.find((o) => o.first), known = plain.filter((o) => KNOWN.has(o.p)).sort((a, b) => blend(a) - blend(b));
    // without a price of the maker's own (open weights), the middle of what known sellers ask
    const ref = mine || known[Math.floor((known.length - 1) / 2)] || null;
    const vRef = stated?.m || null;
    // without the maker's own word: what most well known sellers say. a draw goes to the larger one, because sellers cut a model's size and never add to it
    const vote = (f) => { const all = rows.filter(f), l = all.some((r) => KNOWN.has(r.pid)) ? all.filter((r) => KNOWN.has(r.pid)) : all, n = new Map(); for (const r of l) n.set(f(r), (n.get(f(r)) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? null; };
    const ctx = num(vRef?.limit.context) || vote((r) => num(r.m.limit.context)), max = num(vRef?.limit.output) || vote((r) => num(r.m.limit.output));
    const slug = slugOf(name).replace(/-preview(?=-|$)/, ''), gone = retired[norm(id)] || rows.map((r) => (isFirstParty(r.pid, maker) || r.canon === id ? retired[norm(r.m.id)] : null)).find(Boolean) || null;
    const released = dayOk(pick((r) => r.m.release_date, own.filter((r) => !r.mode && norm(r.m.id) === norm(id)).length ? own.filter((r) => norm(r.m.id) === norm(id)) : rows.filter((r) => r.canon === id).length ? rows.filter((r) => r.canon === id) : rows));
    const efforts = src.map((r) => r.m.reasoning_options?.find((x) => x.type === 'effort')?.values).find(Boolean) || null;
    out.push({
      slug, id, name, maker, released, ctx, max, input, output,
      open: rows.filter((r) => r.m.open_weights).length * 2 > rows.length, tools: src.filter((r) => r.m.tool_call).length * 2 > src.length, think: src.filter((r) => r.m.reasoning).length * 2 > src.length, json: src.filter((r) => r.m.structured_output).length * 2 > src.length,
      efforts, cutoff: pick((r) => r.m.knowledge, own.length ? own : rows)?.slice(0, 7) || null, about: pick((r) => r.m.description, own.length ? own : rows) || null,
      versions: [...new Set(rows.map((r) => r.version).filter(Boolean))].sort(), kind,
      dep: gone ? null : own.length > 0 && own.filter((r) => !r.mode).every((r) => r.m.status === 'deprecated'), beta: own.some((r) => r.m.status === 'beta') && !own.some((r) => !r.m.status), gone,
      price: ref ? { in: ref.in, out: ref.out, cr: ref.cr, cw: ref.cw, p: ref.p, first: ref.first, ...(ref.long && { long: ref.long }), ...(ref.fast && { fast: ref.fast }) } : null,
      sellers: new Set(list.map((o) => o.p)).size, offers: list,
      ids: [...new Set(rows.map((r) => norm(r.m.id)).concat([...canon.values()].filter((c) => homeOf(c)?.to === id).map(norm)))],
    });
  }
  // thin entries are not made: no price or no reading size, or nobody but one small reseller has it
  const good = out.filter((m) => m.price && m.ctx >= 256 && m.slug && (m.offers.some((o) => o.first) || (m.sellers >= 2 && m.offers.some((o) => KNOWN.has(o.p)))));
  // one address each: the busier model keeps the plain one
  // a model that has an address keeps it for good, whatever sellers call it this week
  const taken = new Map(), fixed = new Set(), had = (m) => kept?.get(m.id);
  for (const m of good) { const s = had(m); if (s && !taken.has(s)) { m.slug = s; taken.set(s, m); fixed.add(m); } }
  for (const m of good.sort((a, b) => b.sellers - a.sellers || (b.released || '').localeCompare(a.released || ''))) { if (fixed.has(m)) continue; let s = m.slug; if (taken.has(s)) s = norm(m.id); if (taken.has(s)) s = `${m.maker}-${s}`; m.slug = s; taken.set(s, m); }
  const alias = {}, claims = new Map();
  for (const m of good) for (const a of new Set([...m.ids, norm(m.id)])) if (a !== m.slug && !taken.has(a) && a.length > 2) claims.set(a, claims.has(a) && claims.get(a) !== m.slug ? null : m.slug);
  for (const [a, s] of claims) if (s && !/^(auto|latest|default|chat|free)$/.test(a)) alias[a] = s;
  for (const m of good) delete m.ids;
  const providers = {};
  for (const [pid, p] of Object.entries(api)) { if (TWIN[pid]) continue; const n = good.filter((m) => m.offers.some((o) => o.p === pid)).length; providers[pid] = { name: CALLED[pid] || String(p.name || pid).slice(0, 60), doc: /^https:\/\//.test(p.doc || '') ? p.doc : null, api: p.api || null, compat: /openai/.test(p.npm || ''), n, known: KNOWN.has(pid), router: ROUTERS.has(pid), plan: isPlan(pid), listed: Object.keys(p.models || {}).length }; }
  return { v: 1, day: today, models: good, alias, providers, counts: { listings: listings.length, ids: new Set(listings.map((l) => l.m.id)).size, sellers: Object.keys(api).length, models: good.length, thin: out.length - good.length, ...dropped, odd: dropped.odd.length }, odd: dropped.odd };
}

// ---- what changed since the last time: prices, sizes, sellers, new models. only from the day we began ----
export function changes(was, now, day) {
  const out = [], old = new Map(was.models.map((m) => [m.slug, m])), pr = (o) => [o.in, o.out];
  for (const m of now.models) {
    const o = old.get(m.slug);
    if (!o) { out.push({ day, slug: m.slug, what: 'new' }); continue; }
    if (o.ctx !== m.ctx && o.price.first && m.price.first) out.push({ day, slug: m.slug, what: 'context', from: o.ctx, to: m.ctx });
    if (!o.gone && m.gone) out.push({ day, slug: m.slug, what: 'retiring', to: m.gone.day });
    const before = new Map(o.offers.map((x) => [`${x.p}|${x.mode || ''}`, x]));
    for (const x of m.offers) {
      const b = before.get(`${x.p}|${x.mode || ''}`), worth = x.first || KNOWN.has(x.p);
      if (!worth) continue;
      if (!b) out.push({ day, slug: m.slug, what: 'seller', p: x.p, to: pr(x), ...(x.mode && { mode: x.mode }) });
      else if (b.in !== x.in || b.out !== x.out) out.push({ day, slug: m.slug, what: 'price', p: x.p, from: pr(b), to: pr(x), ...(x.mode && { mode: x.mode }) });
    }
  }
  return out;
}
