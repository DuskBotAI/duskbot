// one page per real model. models.dev links most listings to a canonical id; this file does the rest: the listings it left
// loose, dated snapshots, "latest" names, and the same weights under a seller's own spelling. pure
import { MAKERS } from './makers.js';

export const slugify = (s) => String(s).toLowerCase().replace(/\+/g, ' plus ').replace(/[()[\]]/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const bare = (id) => String(id).toLowerCase().replace(/^~/, '').split('/').at(-1).replace(/[:@].*$/, '');
export const norm = (id) => slugify(bare(id));

// endings that name how a seller runs the weights, not another model
const PACK = /-(fp4|fp8|fp16|bf16|int4|int8|nvfp4|awq|gptq|gguf|tee|maas|hf|eu|us|global|free|instruct-fp8|fast-cn|original|standard|\d{1,2}k|128k|v\d+-\d)$/;
// the same model, served or sold another way. it stays a row on the model's own page
const MODE = [[/-(highspeed|ultraspeed|fast|turbo-fast|ultrafast|fastest|priority)$/, 'fast'], [/-healthcare$/, 'healthcare'], [/-customtools$/, 'custom tools'], [/-mopd$/, 'mopd'], [/-legal$/, 'legal']];
// twins the rules cannot see, read by hand in the makers' own lists: canonical id to canonical id
export const SAME = {
  'amazon/nova-pro-v1': 'amazon/nova-pro', 'amazon/nova-lite-v1': 'amazon/nova-lite', 'amazon/nova-micro-v1': 'amazon/nova-micro', 'amazon/nova-2-lite-v1': 'amazon/nova-2-lite',
  'mistral/mistral-small-2506': 'mistral/mistral-small-3.2-24b-instruct', 'mistral/ministral-14b': 'mistral/ministral-3-14b-instruct-2512', 'mistral/ministral-14b-2512': 'mistral/ministral-3-14b-instruct-2512', 'mistral/ministral-8b-2512': 'mistral/ministral-3-8b-instruct-2512', 'mistral/ministral-3b-2512': 'mistral/ministral-3-3b-instruct-2512',
  'mistral/voxtral-small-latest': 'mistral/voxtral-small-24b-2507', 'mistral/mistral-medium-latest': 'mistral/mistral-medium-3-5', 'mistral/mistral-medium-2604': 'mistral/mistral-medium-3-5', 'mistral/mistral-large-latest': 'mistral/mistral-large-4', 'mistral/mistral-small-latest': 'mistral/mistral-small-2603', 'mistral/codestral-latest': 'mistral/codestral-2508', 'mistral/mistral-medium-2505': 'mistral/mistral-medium-3',
  'deepseek/deepseek-chat-v3-0324': 'deepseek/deepseek-v3', 'deepseek/deepseek-chat-v3.1': 'deepseek/deepseek-v3.1', 'google/gemini-flash-latest': 'google/gemini-3.8-flash', 'google/gemini-flash-lite-latest': 'google/gemini-3.5-flash-lite',
  'xai/grok-4-fast-non-reasoning': 'xai/grok-4-fast-reasoning', 'openai/gpt-5-chat-latest': 'openai/gpt-5', 'openai/gpt-5.1-chat-latest': 'openai/gpt-5.1',
};
// names that say nothing without their maker's id
const NAMES = { 'anthropic/claude-opus-4-20250514': 'Claude Opus 4', 'anthropic/claude-opus-4-0': 'Claude Opus 4', 'anthropic/claude-sonnet-4-0': 'Claude Sonnet 4', 'openai/gpt-5.6-cyber': 'GPT-5.6 Cyber', 'xai/grok-4-fast-reasoning': 'Grok 4 Fast', 'google/gemini-2.5-flash-image': 'Nano Banana (Gemini 2.5 Flash Image)', 'google/gemini-3-pro-image': 'Nano Banana Pro (Gemini 3 Pro Image)', 'google/gemini-3.1-flash-image': 'Nano Banana 2 (Gemini 3.1 Flash Image)', 'google/gemini-3.1-flash-lite-image': 'Nano Banana 2 Lite', 'cognitivecomputations/dolphin-mistral-24b-venice-edition': 'Venice Uncensored' };
export const nameFor = (id) => NAMES[id] || null;
// ids that point somewhere else every few months and never name one model
export const MOVING = new Set(['deepseek/deepseek-chat', 'deepseek/deepseek-reasoner', 'mistral/magistral-medium-latest', 'mistral/devstral-medium-latest', 'abacusai/route-llm']);
const DATE = /-(20\d{2}-?\d{2}-?\d{2}|\d{2}-20\d{2}|\d{4}|\d{2}-\d{2})$/;
const SOFT = /-(latest|preview|instruct|it|chat|hf|exp)$/;

export function family(maps) {
  // maps: { canon: Set of canonical ids }. answers which canonical id another one belongs to
  const has = maps, home = new Map();
  const find = (maker, n) => { const id = has.get(`${maker}/${n}`); return id || null; };
  for (const [key, id] of has) {
    const [maker, n] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)];
    let at = n, mode = null, version = null, to = null;
    for (let k = 0; k < 4 && !to; k++) {
      const was = at;
      for (const [re, name] of MODE) if (!mode && re.test(at)) { const base = at.replace(re, ''); if (find(maker, base) || find(maker, base.replace(DATE, ''))) { at = base; mode = name; } }
      if (at === was) { const m = DATE.exec(at); if (m) { version = m[1]; at = at.replace(DATE, ''); } else if (SOFT.test(at)) at = at.replace(SOFT, ''); }
      if (at === was) break;
      to = find(maker, at);
    }
    home.set(id, to && to !== id ? { to, mode, version } : { to: id, mode: null, version: null });
  }
  const keyed = new Map([...home.keys()].map((k) => [`${k.split('/')[0]}/${norm(k)}`, k]));
  for (const [a, b] of Object.entries(SAME)) { const at = (k) => keyed.get(`${k.split('/')[0]}/${norm(k)}`), x = at(a), y = at(b); if (x && y && x !== y) home.set(x, { ...home.get(x), to: home.get(y).to }); }
  // chains end at the last home
  for (const [id, h] of home) { let t = h.to, n = 0; while (home.get(t)?.to !== t && n++ < 5) t = home.get(t).to; h.to = t; if (!h.version) h.version = null; home.set(id, h); }
  return home;
}

// a loose listing's own name against the names we know. returns { id, mode } or null
export function match(listing, provider, index) {
  let n = norm(listing.id), mode = null;
  const free = /:free$|-free$/i.test(listing.id);
  for (let k = 0; k < 6; k++) {
    const hit = index.get(n);
    if (hit) return { id: hit, mode: mode || (free ? 'free' : null) };
    const packed = n.replace(PACK, ''); if (packed !== n) { n = packed; continue; }
    const m = MODE.find(([re]) => re.test(n)); if (m) { n = n.replace(m[0], ''); mode = m[1]; continue; }
    const dated = n.replace(DATE, ''); if (dated !== n && index.has(dated)) { n = dated; continue; }
    const soft = n.replace(SOFT, ''); if (soft !== n) { n = soft; continue; }
    break;
  }
  return null;
}

// how a listing is sold, read from the end of its id. anything but null is a row of its own and never the plain price
const SOLD = [[/[-:]flex-spot$/, 'spare capacity, slow, can stop'], [/[-:]spot$/, 'spare capacity, can stop'], [/[-:]flex$/, 'slower, when there is room'], [/[-:]batch$/, 'in batches, answers later'], [/[-:](us|eu|global|apac|asia)$/, 'in one region'], [/^(us|eu|apac|jp|au|global)\./, 'in one region'], [/[-:](tee|private|confidential)$/, 'in a sealed machine'], [/[-:](ultrafast|fast|fastest|highspeed|ultraspeed|turbo-fast|priority|nitro|express|lightning-fast)$/, 'fast'], [/[-:](floor|low-cost|cheap|economy|eco|discount)$/, 'cheapest route'], [/[-:](extended|long|1m|thinking|online|web|search)$/, 'other settings']];
export function soldAs(id, canon) {
  const at = String(id).toLowerCase(), own = norm(canon);
  for (const [re, name] of SOLD) { const m = re.exec(at); if (m && !own.endsWith(m[0].replace(/^[-:]/, '').replace(/\.$/, ''))) return !/region/.test(name) ? name : m[1] === 'global' ? null : `in one region (${m[1]})`; }
  return null;
}

// a listing that may run anywhere is normal service, but the row says so
export const anywhere = (id) => /^global\.|[-:]global$/.test(String(id).toLowerCase());

// what to call it: the maker's own name for it, without the date and the word latest
export const cleanName = (name) => String(name).replace(/^[^:]{2,24}:\s+/, '').replace(/^[\w-]+\//, '').replace(/^qwen (?=\d)/i, 'Qwen').replace(/^doubao[- ](?=seed)/i, '').replace(/^NVIDIA (?=Nemotron)/i, '').replace(/^(Meta-)?Llama-(?=[\d.]+-)/i, 'Llama ').replace(/^(Llama [\d.]+)-(\d+[BM])(-Vision)?-Instruct.*$/i, (_, a, b, v) => `${a} ${b}${v ? ' Vision' : ''}`).replace(/\s*\((?:latest|free|beta|preview|reasoning|non-reasoning|\d{4}-\d{2}-\d{2}|\d{4}|[a-z]{3}[- ][\d-]+)\)\s*/gi, ' ').replace(/[\s-]+(?:latest|instruct|it)\s*$/i, '').replace(/\s+/g, ' ').trim();
export const slugOf = (name) => slugify(cleanName(name).replace(/\s*\(gem[^)]*\)/i, '')).replace(/-(instruct|it|latest)$/, '');
export const isFirstParty = (provider, maker) => MAKERS[maker]?.[1] === provider;
