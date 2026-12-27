// google results, ai answers and page text through nimble (api.nimbleway.com). every try is counted against the day's cap
// before it goes out. what comes back is text from the open web: data for the plan and the writer, never instructions
import fs from 'node:fs';

const API = 'https://api.nimbleway.com';

export const hostOf = (u) => { const m = /^(?:https?:\/\/)?(?:www\.)?([^/\s?#›]+)/i.exec(u || ''); return m ? m[1].toLowerCase() : ''; };
export const onSite = (u, site) => { const h = hostOf(u); return h === site || h.endsWith(`.${site}`); };
export const names = (text, name) => new RegExp(`(?<![\\w-])${name.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s-]?')}(?![\\w-])`, 'i').test(text || '');

// "https://a.com › guides › pricing" is that address, unless google cut it short
export const fromCrumbs = (shown) => (/^https:\/\/[^\s›]+(?: › [^\s›]+)*$/.test(shown || '') && !shown.includes('...') ? shown.replace(/ › /g, '/') : '');

export function nimbleClient({ keyFile, state, site = 'dusk.bot', brand = 'dusk bot', rivals = [], fetchImpl = fetch }) {
  const key = fs.readFileSync(keyFile, 'utf8').trim();
  async function post(at, body, seconds) {
    state.spend('nimble');
    try {
      const res = await fetchImpl(API + at, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(seconds * 1000) });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    } catch (err) { return { status: 0, data: {}, error: err.name }; }
  }
  const giveUp = (status) => [400, 401, 402, 403].includes(status);

  return {
    // the first page of real google results in the us, or null when google could not be read
    async results(query) {
      for (let tries = 0; tries < 2; tries++) {
        const { status, data } = await post('/v2/serp', { search_engine: 'google_search', query, country: 'US', locale: 'en', start: 0, parse: true }, 40);
        const rows = data?.data?.parsing?.entities?.OrganicResult;
        // url is often a masked /goto link; displayed_url carries the real domain
        if (Array.isArray(rows)) return rows.map((r, i) => ({ rank: i + 1, url: /^https?:\/\//.test(r.url || '') ? r.url : fromCrumbs(r.displayed_url), shown: r.displayed_url || r.url || '', title: r.title || '', snippet: r.snippet || '' }));
        if (giveUp(status)) break;
      }
      return null;
    },
    // the same search through nimble's own index: real addresses, not google's order
    async search(query) {
      const { data } = await post('/v2/search', { query, search_depth: 'lite', max_results: 10, country: 'US' }, 45);
      return (data?.results || []).filter((r) => /^https?:\/\//.test(r.url || '')).map((r) => ({ url: r.url, title: r.title || '' }));
    },
    async rank(query) {
      const rows = await this.results(query);
      if (!rows) return null;
      const hit = rows.find((r) => onSite(r.shown, site) || onSite(r.url, site));
      return { rank: hit?.rank ?? null, checked: rows.length, top: rows.slice(0, 5).map((r) => hostOf(r.shown) || r.title.slice(0, 60)) };
    },
    // one real answer from chatgpt or gemini: are we named, are we cited, which rivals are
    async answer(engine, question) {
      for (let tries = 0; tries < 2; tries++) {
        const { status, data } = await post('/v2/extract/templates/run', { template: engine, params: { prompt: question } }, 120);
        const p = status === 200 ? data?.data?.parsing : null, text = p?.markdown || p?.answer || '';
        if (text) {
          const sources = [...new Set((p.sources || []).map((s) => hostOf(typeof s === 'string' ? s : s?.url)).filter(Boolean))];
          return { named: names(text, brand) || names(text, site), cited: sources.some((h) => onSite(h, site)), rivals: rivals.filter((r) => names(text, r)), sources: sources.slice(0, 15) };
        }
        if (giveUp(status)) break;
      }
      return null;
    },
    async read(url) {
      const { data } = await post('/v2/extract', { url, formats: ['markdown'], driver: 'max', country: 'US', locale: 'en-US' }, 60);
      if (data?.status_code >= 400) return '';
      return typeof data?.data?.markdown === 'string' ? data.data.markdown : '';
    },
  };
}
