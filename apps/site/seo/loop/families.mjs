// what kind of page a search asks for, and how much each kind is worth. the starting weights are what rivals earn
// (december 2026: price pages, x vs y, best lists and alternatives bring visits; 2,943 integration pages brought one of
// them 21 a month). our own clicks then move them
import { daysBetween } from './config.mjs';

export const START = { prices: 1.3, versus: 1.3, best: 1.2, alternatives: 1.2, guide: 1, glossary: 0.7, work: 0.6, integration: 0.3, action: 0.1 };
export function familyOf(q) {
  if (/\b(?:vs|versus)\b/i.test(q)) return 'versus';
  if (/\balternatives?\b|\bcompetitors?\b/i.test(q)) return 'alternatives';
  if (/\b(?:pricing|prices?|costs?|subscriptions?|limits?|worth it|cheapest|plans?|how much)\b/i.test(q)) return 'prices';
  if (/\b(?:best|top \d+)\b/i.test(q)) return 'best';
  return 'guide';
}
export const isMoneyFamily = (f) => ['prices', 'versus', 'best', 'alternatives'].includes(f);
export function familyOfPage(r) {
  if (r.type === 'action' || r.type === 'integration' || r.type === 'glossary') return r.type;
  if (r.type === 'comparison') return 'versus';
  if (r.type === 'alternative') return 'alternatives';
  if (['use-case', 'role', 'routine', 'tool'].includes(r.type)) return 'work';
  const f = familyOf(`${r.keyword || ''} ${r.path.replace(/[/-]/g, ' ')}`);
  return f;
}

// each kind's weight: where it starts, times what its pages of 28 days and older earn against the site's average page. a
// few pages of a young site say little, so fifteen average ones are mixed in. a kind with 20 or more such pages and not
// one click gets no new pages until that changes
export function weigh({ records, pages, today }) {
  const by = {};
  for (const r of records) {
    if (!r.indexable || !r.state.live_at || daysBetween(r.state.live_at, today) < 28) continue;
    const f = (by[familyOfPage(r)] ??= { pages: 0, clicks: 0 }); f.pages++; f.clicks += pages[r.path]?.clicks || 0;
  }
  const all = Object.values(by).reduce((n, f) => ({ pages: n.pages + f.pages, clicks: n.clicks + f.clicks }), { pages: 0, clicks: 0 }), mean = all.pages ? all.clicks / all.pages : 0;
  return Object.fromEntries(Object.keys(START).map((f) => {
    const { pages: n, clicks } = by[f] || { pages: 0, clicks: 0 };
    const earned = mean ? Math.min(2, Math.max(0.25, (clicks + 15 * mean) / ((n + 15) * mean))) : 1;
    return [f, { pages: n, clicks, weight: +(START[f] * earned).toFixed(2), stopped: mean > 0 && n >= 20 && clicks === 0 }];
  }));
}
