// turns each official feed into one shape. nothing in here touches the network or the disk, and nothing it returns is
// safe to print as html: the renderer escapes every word.
//   { parts: [{ id, name, state }] or null, incidents: [incident], from: ms the listing reaches back to }
//   incident: { id, title, url, at, end (null while open), impact: 'info'|'minor'|'major'|'critical', stage, parts: [names] or null,
//               kind: 'incident'|'maintenance', updates: [{ at, stage, text }] newest first, at most 3 }
const MAX = { title: 160, text: 420, part: 80, incidents: 400 };
const DAY = 86_400_000;

export class FeedError extends Error { constructor(why) { super(why); this.name = 'FeedError'; } }

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
// a feed is a few hundred kilobytes and one notice a few thousand letters; more than this is not read
const BIG = 1_000_000, ITEM = 40_000;
const decode = (s) => String(s).replace(/&(#x?[0-9a-f]{1,6}|[a-z]{2,6});/gi, (all, e) => {
  if (e[0] !== '#') return ENT[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
});
// words only: tags, control characters and markdown marks go, spaces close up
export function words(value, max = MAX.text) {
  if (typeof value !== 'string') return '';
  const s = value.slice(0, 20_000).replace(/<(script|style)\b[^<]*(?:<(?!\/\1)[^<]*)*(?:<\/\1\s*>|$)/gi, ' ').replace(/<[^<>]*>/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 3), at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.]+$/, '')}...`;
}
const time = (v) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) && t > 1.4e12 && t < 4e12 ? t : null; };
const link = (v, host) => { try { const u = new URL(v); u.pathname = u.pathname.replace(/\/{2,}/g, '/'); return u.protocol === 'https:' && [].concat(host).includes(u.hostname) ? u.href : null; } catch { return null; } };
const key = (v) => (typeof v === 'string' && v ? v.replace(/[^\w:.-]/g, '').slice(0, 80) : '');

export const STAGES = { investigating: 'investigating', identified: 'cause found', monitoring: 'fix in, watching it', in_progress: 'in progress', scheduled: 'planned', verifying: 'checking the fix', resolved: 'resolved', postmortem: 'resolved', completed: 'finished' };
const OVER = new Set(['resolved', 'postmortem', 'completed']);
const PART_STATE = { operational: 'up', degraded_performance: 'degraded', partial_outage: 'degraded', major_outage: 'down', full_outage: 'down', under_maintenance: 'maintenance' };
const IMPACT = { none: 'info', minor: 'minor', major: 'major', critical: 'critical', maintenance: 'info' };

// most of what a feed lists has to be readable. a feed that changed its shape would otherwise come out as an empty list,
// and an empty list looks exactly like good news
function readable(raw, read, what) {
  if (raw && read * 2 < raw) throw new FeedError(`${what} changed: ${read} of ${raw} could be read`);
  return raw;
}
export function json(text) {
  if (typeof text === 'string' && text.length > BIG) throw new FeedError('answer too big');
  if (typeof text !== 'string' || !/^\s*[[{]/.test(text)) throw new FeedError('not json');
  try { return JSON.parse(text); } catch { throw new FeedError('broken json'); }
}
function finish(incidents) {
  const list = incidents.filter((i) => i && i.id && i.title && i.at).sort((a, b) => b.at - a.at).slice(0, MAX.incidents);
  for (const i of list) if (i.end !== null && i.end < i.at) i.end = i.at;
  return list;
}

// ---- statuspage (atlassian's format, which incident.io and others answer too) ----
function pageIncident(i, host) {
  const stage = String(i?.status || '').toLowerCase(), at = time(i?.created_at);
  if (!i || !at || !stage || !key(i.id) || !words(i.name)) return null;
  // some pages date the start itself; believed only when it comes shortly before the notice
  const began = time(i.started_at), start = began && began < at && at - began < 7 * DAY ? began : at;
  const raw = Array.isArray(i.incident_updates) ? i.incident_updates : [];
  const updates = raw.map((u) => ({ at: time(u?.display_at) || time(u?.created_at), stage: STAGES[u?.status] || '', text: words(u?.body) })).filter((u) => u.at && u.text).sort((a, b) => b.at - a.at).slice(0, 3);
  const named = [...(Array.isArray(i.components) ? i.components : []), ...raw.flatMap((u) => (Array.isArray(u?.affected_components) ? u.affected_components : []))].map((c) => words(c?.name, MAX.part)).filter(Boolean);
  return { id: key(i.id), title: words(i.name, MAX.title), url: link(i.shortlink, [host, 'stspg.io']) || `https://${host}/incidents/${encodeURIComponent(key(i.id))}`, at: start,
    end: OVER.has(stage) ? time(i.resolved_at) || time(i.updated_at) || at : null, impact: IMPACT[i.impact] || 'minor', stage: STAGES[stage] || '', parts: named.length ? [...new Set(named)] : null, kind: 'incident', updates };
}
export function statuspageSummary(text, host) {
  const d = json(text);
  if (!Array.isArray(d.components) || !d.status) throw new FeedError('not a status summary');
  const parts = d.components.filter((c) => c && !c.group && typeof c.name === 'string' && PART_STATE[c.status]).map((c) => ({ id: key(c.id), name: words(c.name, MAX.part), state: PART_STATE[c.status] }));
  if (!parts.length) throw new FeedError('no parts in the summary');
  const raw = Array.isArray(d.incidents) ? d.incidents : [], read = finish(raw.map((i) => pageIncident(i, host)));
  readable(raw.length, read.length, 'the open notices');
  return { parts, open: read.filter((i) => i.end === null), changed: `${d.page?.updated_at || ''}` };
}
export function statuspageIncidents(text, host) {
  const d = json(text);
  if (!Array.isArray(d.incidents)) throw new FeedError('not an incident list');
  const incidents = finish(d.incidents.map((i) => pageIncident(i, host)));
  return { incidents, from: incidents.at(-1)?.at ?? null, raw: readable(d.incidents.length, incidents.length, 'the notices'), unread: d.incidents.length - incidents.length };
}

// ---- rss and atom ----
// tags are found with indexOf, one pass from left to right: a pattern that looks ahead for a closing tag reads the rest of
// the feed again for every opening one, and a broken feed then takes minutes
const LETTER = /[\s>/]/;
function between(xml, tag, from = 0) {
  const open = `<${tag}`, close = `</${tag}>`;
  let a = xml.indexOf(open, from);
  while (a >= 0 && !LETTER.test(xml[a + open.length] || '')) a = xml.indexOf(open, a + open.length);
  if (a < 0) return null;
  const start = xml.indexOf('>', a), end = start < 0 ? -1 : xml.indexOf(close, start);
  return end < 0 ? null : { text: xml.slice(start + 1, end), next: end + close.length };
}
const inner = (xml, tag) => { const m = between(xml, tag); if (!m) return ''; const t = m.text.trim(); return t.startsWith('<![CDATA[') && t.endsWith(']]>') ? t.slice(9, -3) : decode(m.text); };
function items(text, tag) {
  if (typeof text !== 'string' || !/<(?:rss|feed)\b/i.test(text.slice(0, 2000)) || /<html\b/i.test(text.slice(0, 2000))) throw new FeedError('not a feed');
  if (text.length > BIG) throw new FeedError('answer too big');
  if (!/<\/(?:rss|feed)>\s*$/i.test(text.slice(-200))) throw new FeedError('the feed is cut short');
  const out = [];
  for (let at = 0; out.length < 600;) { const m = between(text, tag, at); if (!m) break; out.push(m.text.slice(0, ITEM)); at = m.next; }
  // opening tags that never close mean the list is not whole
  let opened = 0;
  for (let at = text.indexOf(`<${tag}>`); at >= 0; at = text.indexOf(`<${tag}>`, at + 1)) opened++;
  if (out.length < 600 && out.length * 2 < opened) throw new FeedError('the feed is broken');
  return out;
}

// openai's atom feed reaches back three months and names the parts; its ids are ulids, which carry the minute the notice was made
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const ulidTime = (id) => (/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(id) ? id.slice(0, 10).split('').reduce((n, c) => n * 32 + B32.indexOf(c), 0) : null);
export function incidentIoAtom(text, host) {
  const raw = items(text, 'entry'), incidents = finish(raw.map((e) => {
    const id = /\/incidents\/([0-9A-Z]{26})/.exec(inner(e, 'id'))?.[1], at = id && ulidTime(id), body = inner(e, 'content') || inner(e, 'summary');
    if (!at) return null;
    const stage = (/Status:\s*([a-z ]+)/i.exec(body)?.[1] || '').trim().toLowerCase().replace(/ /g, '_');
    if (!stage) return null;
    const parts = [...body.matchAll(/<li>([^<]{1,80}?)\s*\((?:[^()]*)\)\s*<\/li>/g)].map((m) => words(decode(m[1]), MAX.part));
    const said = words(body.replace(/^[\s\S]*?Status:[^<]*<\/b>/i, '').replace(/<b>Affected components[\s\S]*$/i, ''));
    const upd = time(inner(e, 'updated'));
    return { id, title: words(inner(e, 'title'), MAX.title), url: `https://${host}/incidents/${id}`, at, end: OVER.has(stage) ? upd || at : null, rough: true, impact: null, stage: STAGES[stage] || '', parts: parts.length ? [...new Set(parts)] : null, kind: 'incident',
      updates: said && upd ? [{ at: upd, stage: STAGES[stage] || '', text: said }] : [] };
  }));
  return { incidents, from: incidents.at(-1)?.at ?? null, raw: readable(raw.length, incidents.length, 'the feed'), unread: raw.length - incidents.length };
}

// xai's feed, which also carries cursor and grok bot: one item for each part a notice touches, all with the same guid
const XAI_IMPACT = { info: 'minor', disruption: 'major', outage: 'critical' };
// a part whose name is new here still belongs to one of the three products; its label in the title says which
const XAI_FAMILY = [[/^Grok API\b/i, '?grok-api'], [/^Grok Bot\b/i, '?grok-bot'], [/^Grok\s*:/i, '?grok'], [/./, '?cursor']];
export const XAI_SLUGS = new Set(['grok-com', 'ios-app', 'android-app', 'imagine', 'voice', 'api-chat', 'api-global', 'api-us', 'api-imagine', 'api-voice', 'cursor-desktop', 'cursor-cli', 'cloud-agents', 'agent-sdk', 'automations', 'review-agents', 'review-agents-bugbot', 'cursor-com', 'enterprise-dashboard', 'cursor-ios', 'origin', 'third-party-models', 'grok-bot', 'grok-bot-computer', 'grok-bot-imagine']);
export function xaiRss(text, host) {
  const byId = new Map(), raw = items(text, 'item'), strange = new Set();
  let read = 0;
  for (const it of raw) {
    const id = key(inner(it, 'guid')), at = time(inner(it, 'pubDate')), body = inner(it, 'description');
    const link_ = /^https:\/\/[^/]+\/([a-z0-9-]{1,40})\//.exec(inner(it, 'link'))?.[1];
    if (!id || !at || !link_) continue;
    const stage = (/Status:\s*([A-Z_ ]+)/i.exec(body)?.[1] || '').trim().toLowerCase().replace(/ /g, '_'), sev = (/Severity:\s*(\w+)/i.exec(body)?.[1] || '').toLowerCase();
    // a notice that does not say how it stands is neither open nor over
    if (!stage) continue;
    read++;
    const label = /^\s*\[([^\]]{1,80})\]/.exec(inner(it, 'title'))?.[1] || '', slug = XAI_SLUGS.has(link_) ? link_ : XAI_FAMILY.find(([re]) => re.test(label || 'x'))[1];
    if (slug !== link_) strange.add(`${link_} (${words(label, 40)})`);
    const have = byId.get(id);
    if (have) { if (!have.parts.includes(slug)) have.parts.push(slug); have.at = Math.min(have.at, at); continue; }
    const updates = [...body.matchAll(/<strong>([^<]+)<\/strong>\s*<\/p>\s*<h3>([^<]*)<\/h3>\s*([\s\S]*?)<\/div>/g)].map((m) => ({ at: time(m[1]), stage: STAGES[m[2].trim().toLowerCase().replace(/ /g, '_')] || '', text: words(decode(m[3])) })).filter((u) => u.at && u.text).sort((a, b) => b.at - a.at);
    byId.set(id, { id, title: words(inner(it, 'title').replace(/^\s*\[[^\]]*\]\s*/, ''), MAX.title), url: link(inner(it, 'link'), [host]) || `https://${host}`, at,
      end: OVER.has(stage) ? time(/Resolved:\s*([^<]+)/.exec(body)?.[1]) || updates[0]?.at || at : null, impact: XAI_IMPACT[sev] || 'minor', stage: STAGES[stage] || '', parts: [slug], kind: /maintenance/i.test(sev) ? 'maintenance' : 'incident', updates: updates.slice(0, 3) });
  }
  const incidents = finish([...byId.values()]);
  return { incidents, from: incidents.at(-1)?.at ?? null, raw: readable(raw.length, read, 'the feed'), unread: raw.length - read, strange: [...strange] };
}

// deepseek writes each notice in chinese and english; the english half is kept
const english = (s) => { const m = /（([^）]*[a-z][^）]*)）/i.exec(s) || /\(([^)]*[a-z]{3}[^)]*)\)\s*$/i.exec(s); return /[\u3400-\u9fff]/.test(s) ? (m ? m[1] : s.replace(/[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]+/g, ' ')) : s; };
function deepseekItem(body) {
  const stage = (/Status:\s*(?:<\/strong>)?\s*([a-z ]+)/i.exec(body)?.[1] || '').trim().toLowerCase().replace(/ /g, '_');
  const parts = words(/Affected components:\s*(?:<\/strong>)?\s*([^<]*)/i.exec(body)?.[1] || '', 600).split(',').map((p) => (/chat/i.test(p) ? 'chat' : /search/i.test(p) ? 'search' : /api/i.test(p) ? 'api' : words(english(p), MAX.part))).filter(Boolean);
  const said = words(body.replace(/<p><strong>(?:Status|Affected components):[\s\S]*?<\/p>/gi, ' ').split(/\n/).filter((l) => !/[\u3400-\u9fff]/.test(l.replace(/<[^>]*>/g, ''))).join(' '));
  return { stage, parts: parts.length ? [...new Set(parts)] : null, said };
}
export function deepseekFeeds(rss, atom, host) {
  const ended = new Map();
  if (atom) for (const e of items(atom, 'entry')) ended.set(key(inner(e, 'id')), time(inner(e, 'updated')));
  const raw = items(rss, 'item'), incidents = finish(raw.map((it) => {
    const id = key(inner(it, 'guid')), at = time(inner(it, 'pubDate')), { stage, parts, said } = deepseekItem(inner(it, 'description')), title = words(english(inner(it, 'title')), MAX.title), last = ended.get(id) || null;
    if (!stage) return null;
    const over = OVER.has(stage);
    return { id, title, url: link(inner(it, 'link'), [host]) || `https://${host}`, at, end: over ? last || at : null, unsure: (over && !last) || undefined, rough: (over && !last) || undefined, stage: STAGES[stage] || '', parts, kind: /maintenance/i.test(title) ? 'maintenance' : 'incident',
      impact: /partial|degraded|slow|latency/i.test(title) ? 'major' : /unavailable|outage|down/i.test(title) ? 'critical' : 'minor', updates: said ? [{ at: last || at, stage: STAGES[stage] || '', text: said }] : [] };
  }));
  return { incidents, from: incidents.at(-1)?.at ?? null, raw: readable(raw.length, incidents.length, 'the feed'), unread: raw.length - incidents.length, strange: [...new Set(incidents.flatMap((i) => i.parts || []))].filter((p) => !['chat', 'api', 'search'].includes(p)) };
}

// openrouter: every update sits in the description as "Dec 23, 18:20 UTC", with no year; the item's own date settles it
export function openrouterRss(text, host) {
  const raw = items(text, 'item'), incidents = finish(raw.map((it) => {
    const last = time(inner(it, 'pubDate')), url = link(inner(it, 'link'), [host]);
    if (!last || !url) return null;
    const year = new Date(last).getUTCFullYear();
    const updates = [...inner(it, 'description').matchAll(/<small>([A-Z][a-z]{2} {1,2}\d{1,2}), (\d{2}:\d{2}) UTC<\/small>\s*(?:<br\s*\/?>)?\s*<strong>([^<]*)<\/strong>\s*-?\s*([\s\S]*?)<\/p>/g)].map((m) => {
      let at = time(`${m[1]} ${year} ${m[2]} UTC`);
      if (at && at > last + DAY) at = time(`${m[1]} ${year - 1} ${m[2]} UTC`);
      return { at, raw: m[3].trim().toLowerCase().replace(/ /g, '_'), stage: STAGES[m[3].trim().toLowerCase().replace(/ /g, '_')] || '', text: words(decode(m[4])) };
    }).filter((u) => u.at).sort((a, b) => b.at - a.at);
    if (!updates.length) return null;
    const kind = /<category>\s*maintenance/i.test(it) ? 'maintenance' : 'incident', now = updates[0]?.raw || '', first = kind === 'maintenance' ? updates.find((u) => u.raw === 'in_progress')?.at ?? updates[0]?.at : updates.at(-1)?.at;
    return { id: key(url.split('/').pop()), title: words(inner(it, 'title'), MAX.title), url, at: first || last, end: OVER.has(now) ? last : null, impact: kind === 'maintenance' ? 'info' : 'minor', stage: STAGES[now] || '', parts: null, kind,
      planned: now === 'scheduled' || undefined, updates: updates.filter((u) => u.text).slice(0, 3).map(({ at, stage, text: t }) => ({ at, stage, text: t })) };
  }));
  return { incidents, from: incidents.at(-1)?.at ?? null, raw: readable(raw.length, incidents.length, 'the feed'), unread: raw.length - incidents.length };
}

// google's two dashboards (cloud and workspace) share one format; only the products asked for are kept
const GOOGLE_IMPACT = { SERVICE_INFORMATION: 'minor', SERVICE_DISRUPTION: 'major', SERVICE_OUTAGE: 'critical' };
const googleTitle = (s) => { const lines = String(s || '').split('\n').map((l) => words(l.replace(/\*\*|^#+\s*/g, ''), 400).replace(/^(?:summary|title|description)\s*:?\s*/i, '').trim()).filter(Boolean); return words((lines[0] || '').split(/(?<=[.!?])\s+(?=[A-Z])/)[0], MAX.title).replace(/\.$/, ''); };
// products is the names asked for; like finds one of theirs under a new name, which counts as the first
export function googleIncidents(text, host, base, products, like = null) {
  const d = json(text);
  if (!Array.isArray(d) || d.some((i) => !i || typeof i !== 'object') || (d.length && !d.some((i) => i.begin && i.id))) throw new FeedError('not an incident list');
  const all = d.map((i) => time(i.begin)).filter(Boolean), strange = new Set();
  readable(d.length, d.filter((i) => i.id && time(i.begin) && Array.isArray(i.affected_products) && i.affected_products.every((p) => typeof p?.title === 'string')).length, 'the list');
  const incidents = finish(d.map((i) => {
    const parts = (Array.isArray(i.affected_products) ? i.affected_products : []).map((p) => words(p?.title, MAX.part)).map((p) => { if (products.includes(p) || !like?.test(p)) return p; strange.add(p); return products[0]; }).filter((p) => products.includes(p));
    if (!parts.length) return null;
    const end = i.end ? time(i.end) : null, up = (Array.isArray(i.updates) ? i.updates : []).map((u) => ({ at: time(u?.when) || time(u?.created), stage: '', text: words(String(u?.text || '').replace(/\*\*|^#+ .*$/gm, ' ')) })).filter((u) => u.at && u.text).sort((a, b) => b.at - a.at);
    return { id: key(i.id), title: googleTitle(i.external_desc) || 'a notice with no title', url: `${base}incidents/${encodeURIComponent(key(i.id))}`, at: time(i.begin), end, impact: GOOGLE_IMPACT[i.status_impact] || 'minor', stage: end ? 'resolved' : 'open', parts, kind: 'incident', updates: up.slice(0, 3) };
  }));
  return { incidents, from: all.length ? Math.min(...all) : null, raw: d.length, strange: [...strange] };
}
