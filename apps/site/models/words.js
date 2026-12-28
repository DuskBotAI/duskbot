// the sentences. every one is made from the numbers of the page it is on
import { MAKERS, makerName, KNOWN, ROUTERS } from './makers.js';
import { usd, count, tokens, short, words, date, list, low, plural, apart } from './format.js';

export const seller = (c, id) => (c.store.providers[id]?.name || id).toLowerCase();
const POSS = (s) => (/s$/.test(s) ? `${s}'` : `${s}'s`);
export const maker = (m) => makerName(m.maker).toLowerCase();
const KIND = { text: 'text', image: 'images', audio: 'audio', video: 'video', pdf: 'pdfs' };
export const takes = (m) => list(m.input.map((k) => KIND[k]));
export const KINDNAME = { chat: 'chat model', image: 'image model', embedding: 'embedding model', safety: 'safety filter', translation: 'translation model', rerank: 'reranking model', speech: 'speech model', transcription: 'transcription model', live: 'live voice model', video: 'video model', ocr: 'document reading model', audio: 'audio model' };
export const both = (p) => (p.out === null || p.out === 0 ? `${usd(p.in)} in` : p.in === p.out ? `${usd(p.in)} in and out` : `${usd(p.in)} in, ${usd(p.out)} out`);

// whose price the page leads with
export function priceFrom(c, m) {
  const p = m.price, own = p.first, s = seller(c, p.p);
  if (own) return `for a million tokens on ${POSS(maker(m))} own api`;
  const n = c.known(m).length;
  return `for a million tokens at ${s}, ${n > 2 ? `the middle price of the ${n} well known sellers that have it` : 'a seller that has it'}`;
}
export function limits(m) {
  const a = [`reads ${tokens(m.ctx)} tokens at once, about ${words(m.ctx)} english words`];
  if (m.max && m.max < m.ctx && m.kind === 'chat') a.push(`writes up to ${tokens(m.max)} in one answer`);
  if (m.kind === 'chat') a.push(m.input.length > 1 ? `takes ${takes(m)}` : 'takes text only');
  return `it ${list(a)}.`;
}
export function sellersSay(c, m) {
  const known = c.known(m), small = c.others(m), own = known.find((o) => o.first), rest = known.filter((o) => !o.first), out = [], b = (o) => o.in * 3 + (o.out || 0);
  if (own && rest.length) {
    const same = rest.filter((o) => Math.abs(b(o) / b(own) - 1) < 0.02), less = rest.filter((o) => b(o) < b(own) * 0.98), more = rest.length - same.length - less.length;
    if (same.length === rest.length) out.push(`${rest.length === 1 ? `${seller(c, rest[0].p)} charges` : `the ${rest.length} other well known sellers all charge`} what ${maker(m)} charges, so the choice comes down to which bill you already have.`);
    else if (less.length) { const low1 = less[0]; out.push(`${seller(c, low1.p)} is the cheapest of the well known sellers at ${both(low1)}, ${Math.round((1 - b(low1) / b(own)) * 100)}% under ${POSS(maker(m))} own price.`); if (same.length) out.push(`${plural(same.length, 'other')} ${same.length === 1 ? 'asks' : 'ask'} the same as ${maker(m)}${more ? ` and ${more} ${more === 1 ? 'asks' : 'ask'} more` : ''}.`); }
    else out.push(`nobody among the well known sellers goes under ${POSS(maker(m))} own price.${more ? ` ${plural(more, 'seller')} ${more === 1 ? 'asks' : 'ask'} more.` : ''}`);
  } else if (!own && known.length > 1) { const a = known[0], z = known.at(-1); if (b(z) > b(a) * 1.05) out.push(`${seller(c, a.p)} is the cheapest of the ${known.length} well known sellers at ${both(a)}. the dearest, ${seller(c, z.p)}, asks ${+(b(z) / b(a)).toFixed(1)} times as much.`); else out.push(`the ${known.length} well known sellers ask nearly the same.`); }
  else if (own) out.push(`${maker(m)} is the only well known seller we have for it.`);
  if (own && !m.open) { const under = small.filter((o) => b(o) < b(own) * 0.8); if (under.length > 1) out.push(`${under.length} small resellers list it at least 20% below ${maker(m)}. the data does not say how they can, so they sit in their own list.`); }
  if (m.open && known.length > 3) out.push('sellers of open weights can run a compressed copy to go cheaper, and the data does not say who does. ask before you move real work.');
  return out;
}
// one line for a list or a card, about what sets it apart from the page's model
export function versus(c, m, x) {
  const s = [], r = c.blend(x) / c.blend(m);
  s.push(Math.abs(r - 1) < 0.02 ? 'same price' : r < 1 ? `${Math.round((1 - r) * 100)}% cheaper` : `${Math.round((r - 1) * 100)}% dearer`);
  if (x.ctx > m.ctx * 1.3) s.push(`reads ${short(x.ctx)}`); else if (x.ctx < m.ctx * 0.75) s.push(`reads only ${short(x.ctx)}`);
  const more = x.input.filter((k) => !m.input.includes(k)), less = m.input.filter((k) => !x.input.includes(k));
  if (more.length) s.push(`also takes ${list(more.map((k) => KIND[k]))}`); if (less.length) s.push(`no ${list(less.map((k) => KIND[k]), 'or')}`);
  if (x.open && !m.open) s.push('open weights');
  return s.join(', ');
}
// how to use it in the app. only what the docs say is true (seo/facts/dusk.md)
export function inDusk(c, m) {
  if (m.kind !== 'chat' || c.off(m) || !m.tools || !m.output.includes('text')) return null;
  const has = (p) => m.offers.some((o) => o.p === p && !o.mode), size = /(\d+(?:\.\d+)?)b\b/i.exec(m.name), small = m.open && size && Number(size[1]) <= 40;
  const ways = [];
  if (m.maker === 'anthropic') ways.push('your own claude sign-in, through claude code', 'an anthropic api key');
  else if (m.maker === 'openai' && !m.open) ways.push('your own chatgpt sign-in, through codex', 'an openai api key');
  else if (m.maker === 'google' && !m.open) ways.push('your own google sign-in, through antigravity');
  else if (m.maker === 'xai') ways.push('an xai api key');
  if (has('groq')) ways.push('a groq api key'); if (has('openrouter')) ways.push('an openrouter api key');
  if (!ways.length && c.known(m).some((o) => c.store.providers[o.p]?.compat)) ways.push(`an api key from ${seller(c, c.known(m).find((o) => c.store.providers[o.p]?.compat).p)}, which speaks the openai api`);
  if (small) ways.push('ollama or lm studio on your own computer');
  if (!ways.length) return null;
  return { ways, plan: ['anthropic', 'openai', 'google'].includes(m.maker) && !m.open };
}
export { MAKERS, KNOWN, ROUTERS, POSS };
