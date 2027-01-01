// what the pages say that is not in one row of the data: neighbours, pairs, lists and how many visits to expect. every rule
// here is also written out on the page that uses it. pure
import { blend } from './build.js';
import { KNOWN, MAKERS } from './makers.js';
import { slugify } from './identity.js';

const FIRST = new Map([...KNOWN].map((id, i) => [id, i]));
const DAY = 864e5, t = (d) => (d ? Date.parse(d) : 0), rank = (m) => m.sellers * (m.released && t(m.released) ? 1 : 0.5);
export const isOff = (m, now) => Boolean(m.gone && t(m.gone.day) <= now);
export const line = (m) => slugify(m.name.replace(/\([^)]*\)/g, '').replace(/\d+(?:\.\d+)*(?![\d.]*[bt]\b)/gi, ' ').replace(/\b(preview|instruct)\b/gi, ' '));
const covers = (a, b) => b.input.every((k) => a.input.includes(k));
// weights small enough for one good graphics card or a mac with enough memory, read from the size in the name
export const params = (m) => { const all = [...m.name.matchAll(/(\d+(?:\.\d+)?)\s*([bt])\b/gi)].map((x) => Number(x[1]) * (x[2].toLowerCase() === 't' ? 1000 : 1)); return all.length ? Math.max(...all) : null; };

// pages people wrote on the site that already answer a pair better than a table can
export const WRITTEN = { 'claude-opus-5-6|claude-sonnet-5-6': '/vs/claude-sonnet-vs-opus', 'claude-fable-5-2|claude-opus-5-6': '/vs/claude-fable-vs-opus', 'claude-opus-4-8|claude-opus-5': '/vs/claude-opus-5-vs-opus-4-8', 'claude-fable-5|gpt-5-6-sol': '/vs/gpt-5-6-sol-vs-fable-5' };
const both = (a, b) => [a, b].sort().join('|');

export const LISTS = [
  { id: 'cheapest-api', h: 'the cheapest ai model apis', title: 'Cheapest LLM APIs: 25 lowest prices per million tokens', q: 'cheapest llm api', rule: 'chat models that can call tools, released in the last 12 months and not being switched off', pick: (m, c) => c.live(m) && m.tools && c.young(m, 365), sort: 'price' },
  { id: 'cheapest-1m-context', h: 'the cheapest models that read a million tokens', title: 'Cheapest LLMs with a 1M context window', q: '1m context window', rule: 'chat models with a context window of at least 1,000,000 tokens that can call tools and are not being switched off', pick: (m, c) => c.live(m) && m.tools && m.ctx >= 1e6, sort: 'price' },
  { id: 'largest-context-window', h: 'the largest context windows', title: 'Largest context windows: LLMs ranked by tokens', q: 'largest context window llm', rule: 'chat models that are not being switched off, by context window; the lower price goes first when two are the same', pick: (m, c) => c.live(m) && m.ctx > 5e5, sort: 'ctx' },
  { id: 'open-weight-models', h: 'open weight models', title: 'Open weight models: context, price and who hosts them', q: 'open weight models', rule: 'models whose weights you can download, released in the last 12 months, by how many companies sell them', pick: (m, c) => m.kind === 'chat' && m.open && c.young(m, 365), sort: 'sellers', n: 40 },
  { id: 'open-models-for-one-computer', h: 'open models small enough for one computer', title: 'Small open weight models you can run on one computer', q: 'small language models', rule: 'open weight chat models with at most 40 billion parameters in the name, released in the last 18 months, newest first', pick: (m, c) => m.kind === 'chat' && m.open && params(m) && params(m) <= 40 && c.young(m, 550), sort: 'new', n: 40 },
  { id: 'cheapest-that-see-images', h: 'the cheapest models that see images', title: 'Cheapest vision models: image input by price', q: 'multimodal llm', rule: 'chat models that take images, can call tools and are not being switched off', pick: (m, c) => c.live(m) && m.tools && m.input.includes('image'), sort: 'price' },
  { id: 'cheapest-that-read-pdfs', h: 'the cheapest models that read pdfs', title: 'Cheapest AI models that read PDF files', q: null, rule: 'chat models that take a pdf as it is and are not being switched off', pick: (m, c) => c.live(m) && m.input.includes('pdf'), sort: 'price' },
  { id: 'cheapest-that-hear-audio', h: 'the cheapest models that take audio', title: 'Cheapest AI models with audio input', q: null, rule: 'chat models that take audio as input and are not being switched off', pick: (m, c) => c.live(m) && m.input.includes('audio'), sort: 'price' },
  { id: 'cheapest-that-watch-video', h: 'the cheapest models that watch video', title: 'Cheapest AI models with video input', q: null, rule: 'chat models that take video as input and are not being switched off', pick: (m, c) => c.live(m) && m.input.includes('video'), sort: 'price' },
  { id: 'cheapest-reasoning', h: 'the cheapest models that think first', title: 'Cheapest reasoning models by price per million tokens', q: 'reasoning models', rule: 'chat models with a thinking mode that can call tools, released in the last 12 months and not being switched off', pick: (m, c) => c.live(m) && m.think && m.tools && c.young(m, 365), sort: 'price' },
  { id: 'cheapest-cached-input', h: 'the lowest prices for cached input', title: 'Cheapest cached input: LLMs for long agent runs', q: 'prompt caching pricing', rule: 'chat models that call tools, read at least 200,000 tokens and have a price for cached input, by that price', pick: (m, c) => c.live(m) && m.tools && m.ctx >= 2e5 && m.price.cr > 0, sort: 'cached' },
  { id: 'longest-output', h: 'the longest answers in one go', title: 'LLMs with the largest output limit', q: null, rule: 'chat models by how many tokens one answer may have, from 128,000 up', pick: (m, c) => c.live(m) && m.max >= 128000 && m.max <= m.ctx, sort: 'max', n: 40 },
  { id: 'free-api', h: 'models with a free api', title: 'Free LLM APIs: models listed at $0 and who offers them', q: 'free llm api', rule: 'chat models that a well known seller lists at $0 for a million tokens', pick: (m, c) => m.kind === 'chat' && !c.off(m) && c.free(m).length > 0, sort: 'free', n: 60 },
  { id: 'embedding-models', h: 'embedding models by price', title: 'Embedding models compared by price and input size', q: 'embedding models', rule: 'models that turn text into vectors, by price for a million tokens', pick: (m) => m.kind === 'embedding', sort: 'price' },
  { id: 'being-switched-off', h: 'models being switched off', title: 'AI models being shut down: dates and replacements', q: 'openai deprecated models', rule: 'models with a last day on their maker\'s own api, from 60 days ago on, soonest first', pick: (m, c) => m.gone && t(m.gone.day) > c.now - 60 * DAY, sort: 'gone', n: 60 },
];

export function compute(store, { searches = {}, now, hasPage = () => true, kept = new Set() }) {
  const writtenFor = (x, y) => { const p = WRITTEN[both(x.slug, y.slug)]; return p && hasPage(p) ? p : null; };
  const by = new Map(store.models.map((m) => [m.slug, m])), chat = store.models.filter((m) => m.kind === 'chat');
  const at = (slug) => by.get(slug) || (Object.hasOwn(store.alias, slug) ? by.get(store.alias[slug]) : null) || null;
  const c = {
    now, off: (m) => isOff(m, now), young: (m, days) => t(m.released) > now - days * DAY,
    live: (m) => m.kind === 'chat' && !m.gone && !m.dep,
    free: (m) => m.offers.filter((o) => o.mode === 'free' && KNOWN.has(o.p)),
  };
  const bl = (m) => blend(m.price), successor = (m) => (m.gone?.to ? at(m.gone.to) : null);
  // sellers of a model, the ones we know first, each at its plain price
  const sold = (m) => m.offers.filter((o) => !o.mode && o.in !== null && (o.in > 0 || o.out > 0));
  const known = (m) => sold(m).filter((o) => KNOWN.has(o.p) || o.first).sort((a, b) => blend(a) - blend(b) || Number(b.first) - Number(a.first) || (FIRST.get(a.p) ?? 999) - (FIRST.get(b.p) ?? 999));
  const others = (m) => sold(m).filter((o) => !KNOWN.has(o.p) && !o.first).sort((a, b) => blend(a) - blend(b));

  const sorts = { price: (a, b) => bl(a) - bl(b), ctx: (a, b) => b.ctx - a.ctx || bl(a) - bl(b), sellers: (a, b) => b.sellers - a.sellers, new: (a, b) => t(b.released) - t(a.released) || b.sellers - a.sellers, cached: (a, b) => a.price.cr - b.price.cr || bl(a) - bl(b), max: (a, b) => b.max - a.max || bl(a) - bl(b), free: (a, b) => c.free(b).length - c.free(a).length || b.sellers - a.sellers, gone: (a, b) => t(a.gone.day) - t(b.gone.day) || b.sellers - a.sellers };
  const lists = new Map(LISTS.map((l) => [l.id, { ...l, all: store.models.filter((m) => l.pick(m, c)).sort((a, b) => sorts[l.sort](a, b) || a.slug.localeCompare(b.slug)) }]).filter(([, l]) => l.all.length >= 5));

  // cheaper on paper: takes everything this one takes, reads as much, calls tools and thinks if this one does, and costs less
  const cheaper = (m, n = 5) => store.models.filter((x) => x !== m && x.kind === m.kind && !x.gone && !x.dep && bl(x) < bl(m) * 0.95 && x.ctx >= m.ctx * 0.95 && (!m.tools || x.tools) && (!m.think || x.think) && covers(x, m) && c.young(x, 400)).sort((a, b) => rank(b) - rank(a) || bl(a) - bl(b)).slice(0, n);
  // closest in price from another maker
  const near = (m, n = 5, not = []) => store.models.filter((x) => x !== m && !not.includes(x) && x.maker !== m.maker && x.kind === m.kind && !x.gone && !x.dep && c.young(x, 400) && (!m.tools || x.tools) && x.ctx >= m.ctx / 4 && bl(x) < bl(m) * 1.6 && bl(x) > bl(m) / 1.6).sort((a, b) => rank(b) - rank(a) || Math.abs(Math.log(bl(a) / bl(m))) - Math.abs(Math.log(bl(b) / bl(m)))).slice(0, n);
  const lines = new Map(); for (const m of store.models) { const k = `${m.maker}|${line(m)}`; (lines.get(k) || lines.set(k, []).get(k)).push(m); }
  for (const l of lines.values()) l.sort((a, b) => t(a.released) - t(b.released) || a.slug.localeCompare(b.slug, 'en', { numeric: true }));
  const lineOf = (m) => lines.get(`${m.maker}|${line(m)}`) || [m];
  const before = (m) => { const l = lineOf(m), i = l.indexOf(m); return i > 0 ? l[i - 1] : null; }, after = (m) => { const l = lineOf(m), i = l.indexOf(m); return i < l.length - 1 ? l[i + 1] : null; };

  // ---- pairs people would weigh ----
  const q = (m) => m.name.toLowerCase().replace(/\(.*\)/, '').replace(/ preview$/, '').replace(/[^a-z0-9.]+/g, ' ').trim();
  const asked = (s) => { const v = searches[s]; return v ? Math.round(v[0] * 0.3 + (((v[1] || 0) + (v[2] || 0) + (v[3] || 0)) / 3) * 0.7) : null; };
  const said = (a, b) => asked(`${q(a)} vs ${q(b)}`) ?? asked(`${q(b)} vs ${q(a)}`);
  // searches for the name where we asked, otherwise judged from how many sell it and how new it is
  const name = (m) => asked(q(m)) ?? Math.round(m.sellers ** 1.25 * 12 * (c.young(m, 120) ? 1.5 : c.young(m, 400) ? 0.8 : 0.35) * (c.off(m) ? 0.4 : 1));
  // the address never moves: the newer one first inside a maker, by letter otherwise
  // and a pair that is out keeps the order it went out with, whatever a corrected date says
  const order = (a, b) => (kept.has(`/models/${a.slug}-vs-${b.slug}`) ? true : kept.has(`/models/${b.slug}-vs-${a.slug}`) ? false : a.maker === b.maker ? (t(b.released) - t(a.released) || a.slug.localeCompare(b.slug)) <= 0 : a.slug < b.slug) ? [a, b] : [b, a];
  const pairs = new Map(), take = (a, b, why) => {
    if (a === b || a.kind !== b.kind) return;
    const [x, y] = order(a, b), path = `/models/${x.slug}-vs-${y.slug}`;
    if (pairs.has(path) || writtenFor(x, y) || (c.off(x) && c.off(y))) return;
    const v = said(x, y), score = v !== null ? +(v * 0.06 + 0.5).toFixed(1) : +(Math.sqrt(name(x) * name(y)) * 0.0004).toFixed(1); if (score < 0.1) return;
    pairs.set(path, { a: x, b: y, path, why, asked: v, score });
  };
  const busy = chat.filter((m) => m.sellers >= 8 && !c.off(m)).sort((a, b) => rank(b) - rank(a)), fresh = busy.filter((m) => c.live(m) && c.young(m, 330)).slice(0, 70);
  for (const l of lines.values()) for (let i = 1; i < l.length; i++) if (l[i].kind === 'chat' && l[i].sellers >= 3 && l[i - 1].sellers >= 2) take(l[i], l[i - 1], 'next');
  for (const a of busy) for (const b of busy) if (a.maker === b.maker && Math.abs(t(a.released) - t(b.released)) < 120 * DAY) take(a, b, 'maker');
  for (const a of fresh) for (const b of fresh) { const r = bl(a) / bl(b); if (a.maker !== b.maker && r <= 2 && r >= 0.5 && Math.abs(t(a.released) - t(b.released)) < 200 * DAY) take(a, b, 'price'); }
  for (const k of Object.keys(searches)) { const [l, r] = k.split(' vs '); if (!r) continue; const a = at(slugify(l)), b = at(slugify(r)); if (a && b) take(a, b, 'searched'); }
  // a pair or a seller's page that is out stays, though its models have grown older than the rules for a new one ask
  for (const p of kept) { const m = /^\/models\/([^/]+)$/.exec(p); if (!m || pairs.has(p)) continue; for (let i = m[1].indexOf('-vs-'); i > 0; i = m[1].indexOf('-vs-', i + 1)) { const a = by.get(m[1].slice(0, i)), b = by.get(m[1].slice(i + 4)); if (a && b && a !== b && !writtenFor(a, b)) { pairs.set(p, { a, b, path: p, why: 'kept', asked: null, score: 0.1 }); break; } } }
  const pairsOf = (m, n = 6) => [...pairs.values()].filter((p) => p.a === m || p.b === m).sort((x, y) => y.score - x.score).slice(0, n);

  // ---- who sells what ----
  const providers = new Map();
  for (const [id, p] of Object.entries(store.providers)) { if (p.plan) continue; const rows = store.models.flatMap((m) => m.offers.filter((o) => o.p === id && !o.mode).map((o) => ({ m, o }))); if (rows.length >= 3 && (p.known || rows.length >= 8)) providers.set(id, { id, ...p, rows, maker: Object.keys(MAKERS).find((k) => MAKERS[k][1] === id) || null }); }
  // one model at one seller: only at a seller people know, that is not the maker, for models many people use
  const offerOf = (slug, p) => { const m = by.get(slug); if (!m || !providers.has(p) || !KNOWN.has(p) || MAKERS[m.maker]?.[1] === p) return null; const o = m.offers.find((x) => x.p === p && !x.mode && x.in > 0); return o && m.kind === 'chat' && ((m.sellers >= 8 && c.young(m, 550)) || kept.has(`/models/${m.slug}/${p}`)) ? { m, o } : null; };

  const months = new Map(); for (const m of store.models) if (m.released && m.released <= new Date(now).toISOString().slice(0, 10)) { const k = m.released.slice(0, 7); (months.get(k) || months.set(k, []).get(k)).push(m); }
  for (const l of months.values()) l.sort((a, b) => t(b.released) - t(a.released) || b.sellers - a.sellers);

  // ---- visits a month to expect: 0.4% of searches for the bare name (news and the maker win those), 6% of searches for its
  // price, limits or a pair by name, 1.5% of list searches. where nothing was measured the price searches are taken as 6% of the name's
  const modelScore = (m) => { const n = name(m), p = ['pricing', 'context window'].map((w) => asked(`${q(m)} ${w}`)).filter((x) => x !== null).reduce((a, b) => a + b, 0) || n * 0.06; return Math.max(0.01, +(n * 0.004 + p * 0.06).toFixed(2)); };
  const MAKER_Q = { openai: ['openai models', 'openai api pricing', 'openai models list', 'openai api cost', 'gpt api pricing', 'chatgpt api pricing'], anthropic: ['claude models', 'anthropic models', 'claude models list'], google: ['gemini models', 'gemini api pricing', 'gemini api cost'], xai: ['grok models', 'grok api pricing', 'xai api pricing'], deepseek: ['deepseek models', 'deepseek api pricing'], mistral: ['mistral models', 'mistral pricing', 'mistral api pricing'], alibaba: ['qwen models', 'qwen api pricing'], moonshotai: ['kimi models', 'kimi api pricing'], zai: ['glm models', 'glm pricing', 'glm api pricing'], minimax: ['minimax models', 'minimax pricing', 'minimax api pricing'], cohere: ['cohere pricing'], perplexity: ['perplexity api pricing'], meta: ['llama models', 'llama api pricing', 'muse api pricing'], 'amazon-bedrock': ['amazon bedrock pricing'], azure: ['azure openai pricing'], 'google-vertex': ['vertex ai pricing'], groq: ['groq pricing'], cerebras: ['cerebras pricing'], togetherai: ['together ai pricing'], deepinfra: ['deepinfra pricing'], openrouter: ['openrouter models'], nebius: ['nebius pricing'], baseten: ['baseten pricing'], venice: ['venice ai pricing'], 'cloudflare-workers-ai': ['cloudflare workers ai pricing'], siliconflow: ['siliconflow pricing'], 'novita-ai': ['novita ai pricing'], sambanova: ['sambanova pricing'], databricks: ['databricks llm pricing'] };
  const sum = (list) => list.map((s) => asked(s) || 0).reduce((a, b) => a + b, 0);
  const providerScore = (p) => +(MAKER_Q[p.id] ? sum(MAKER_Q[p.id]) * 0.015 + 1 : Math.min(3, p.rows.length / 40)).toFixed(1);

  function* list() {
    const day = store.day, row = (path, score, group, updatedAt = day) => ({ path, score, family: 'models', updatedAt, group });
    yield row('/models', +(sum(['ai model comparison', 'compare ai models', 'llm comparison', 'ai models list', 'list of ai models', 'llm pricing', 'llm api pricing', 'llm price comparison', 'llm pricing comparison', 'openrouter models', 'token calculator', 'llm cost calculator']) * 0.02).toFixed(1), 'explorer');
    yield row('/models/new', +(sum(['new ai models', 'latest ai models']) * 0.015).toFixed(1), 'new');
    // the month we are in lives at /models/new until it is over
    for (const [k, l] of months) if (l.length >= 10 && k !== new Date(now).toISOString().slice(0, 7)) yield row(`/models/new/${k}`, c.young({ released: `${k}-28` }, 60) ? 8 : 0.5, 'new', k === day.slice(0, 7) ? day : l[0].released);
    for (const l of lists.values()) yield row(`/models/best/${l.id}`, +(l.q ? sum([l.q]) * 0.02 : 1.5).toFixed(1), 'best');
    // a small reseller's page works, but we do not send people there from google
    for (const p of providers.values()) if (p.known) yield row(`/models/provider/${p.id}`, providerScore(p), 'provider');
    for (const m of store.models) if (m.offers.some((o) => o.first) || known(m).length >= 2) yield row(`/models/${m.slug}`, modelScore(m), 'model', m.changed || (m.released > store.began ? m.released : store.began) || day);
    for (const p of pairs.values()) yield row(p.path, p.score, 'pair', [p.a.changed, p.b.changed, store.began].filter(Boolean).sort().at(-1) || day);
    for (const m of store.models) for (const o of m.offers) if (offerOf(m.slug, o.p) && !o.mode) yield row(`/models/${m.slug}/${o.p}`, Math.max(0.01, +(modelScore(m) * (['amazon-bedrock', 'azure', 'google-vertex', 'openrouter', 'groq', 'cerebras'].includes(o.p) ? 0.03 : 0.008)).toFixed(3)), 'seller', m.changed || store.began || day);
  }
  return { store, by, at, chat, ...c, blend: bl, successor, sold, known, others, lists, cheaper, near, lineOf, before, after, pairs, pairsOf, providers, offerOf, months, modelScore, name, asked, q, order, list, written: writtenFor };
}
