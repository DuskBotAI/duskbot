// optional extra eyes, only with ANYAPI_API_KEY set (getanyapi.com): what perplexity, google's ai mode and copilot answer,
// and how many people make a search each month and how hard it is to win. POST /v1/run/<sku>, a bearer key, the answer in
// "output" and the price in "costUsd" (api.getanyapi.com/openapi.json, read 2026-12-28).
// the month's money is counted before each call at the most it can cost, then corrected to what it did cost
import { hostOf, onSite, names } from './nimble.mjs';

const API = 'https://api.getanyapi.com';
// the most one call may cost, in dollars. only what is listed here can be called at all
const MOST = { 'perplexity.search': 0.011, 'google.ai_mode': 0.003, 'bing.copilot': 0.007, 'chatgpt.search': 0.005, 'seo.keyword_overview': 0.03, 'seo.keyword_suggestions': 0.03, 'seo.ranked_keywords': 0.035, 'seo.top_pages': 0.025 };
export const ENGINES = { perplexity: 'perplexity.search', 'google ai mode': 'google.ai_mode', copilot: 'bing.copilot', chatgpt: 'chatgpt.search' };

export function anyapiClient({ key, state, monthlyUsd, site = 'dusk.bot', brand = 'dusk bot', rivals = [], fetchImpl = fetch }) {
  if (!key) return null;
  const ledger = `spend/anyapi-${state.today.slice(0, 7)}.json`;
  const total = () => state.read(ledger, { usd: 0 }).usd;
  const count = (usd) => state.write(ledger, { usd: +Math.max(0, total() + usd).toFixed(6) });
  async function run(sku, input) {
    const most = MOST[sku];
    if (!most) throw new Error(`the loop may not call ${sku}`);
    if (total() + most > monthlyUsd) return null;
    count(most);
    try {
      const res = await fetchImpl(`${API}/v1/run/${sku}?max_cost_usd=${most}`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(150_000) });
      const data = await res.json().catch(() => ({}));
      // a refused call is free; one that broke midway may still have been charged, so its money stays counted
      if (res.ok && typeof data.costUsd === 'number') count(data.costUsd - most); else if (res.status >= 400 && res.status < 500) count(-most);
      return res.ok && data.output?.found ? data.output.data : null;
    } catch { return null; }
  }
  const measured = (rows) => Object.fromEntries((rows || []).filter((k) => Number.isFinite(k.searchVolume)).map((k) => [k.keyword.toLowerCase(), { volume: k.searchVolume, kd: k.keywordDifficulty ?? null, day: state.today }]));
  return {
    spent: total,
    async answer(engine, question) {
      const d = await run(ENGINES[engine], { prompt: question });
      if (!d?.answer) return null;
      const sources = [...new Set((d.citations || []).map((c) => hostOf(c.url)).filter(Boolean))];
      return { named: names(d.answer, brand) || names(d.answer, site), cited: sources.some((h) => onSite(h, site)), rivals: rivals.filter((r) => names(d.answer, r)), sources: sources.slice(0, 15) };
    },
    async demand(keywords) { return measured((await run('seo.keyword_overview', { keywords: keywords.filter((k) => k.length <= 80).slice(0, 80) }))?.keywords); },
    async rankedKeywords(site) { return ((await run('seo.ranked_keywords', { target: site, limit: 100, orderBy: 'etv_desc' }))?.rankedKeywords || []).filter((k) => k.keyword && Number.isFinite(k.searchVolume)).map((k) => ({ q: k.keyword.toLowerCase(), volume: k.searchVolume, kd: k.keywordDifficulty ?? null })); },
    async topPages(site) { return ((await run('seo.top_pages', { target: site, limit: 50 }))?.pages || []).filter((p) => p.url).map((p) => ({ url: p.url, visits: p.organicTraffic || 0 })); },
    async suggest(keyword, limit = 60) { return measured((await run('seo.keyword_suggestions', { keyword, limit, orderBy: 'volume_desc' }))?.suggestions); },
  };
}
