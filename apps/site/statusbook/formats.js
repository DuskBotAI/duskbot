// turns every kind of official feed into one shape. no network, no disk, and nothing it returns is safe to print as html:
// the pages escape every word. each kind says which addresses it reads (now: small, asked for often; list: long, asked for
// when something moved) and how
//   now  → { parts: [{ id, name, group?, state }] or null, open: [incident], planned: [incident], mark }
//   list → { incidents: [incident], full: true when the list is everything the company ever posted there }
//   incident: { id, title, url, at, end (null while open), impact: 'info'|'minor'|'major'|'critical'|null, stage, p: [part ids] or null,
//               up: [[at, stage, text]] newest first, m: 1 for planned work, until?: when planned work ends }
import { words, json, FeedError } from '../status/parse.js';

const MAX = { title: 160, text: 700, part: 80, ups: 14, incidents: 200, parts: 500 }, BIG = 6_000_000, DAY = 86_400_000;
const time = (v) => { const t = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) && t > 1.2e12 && t < 4e12 ? t : null; };
const key = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[^\w.-]/g, '').slice(0, 60) : '');
const cut = (v, n) => words(String(v ?? ''), n);
const obj = (text) => { if (typeof text !== 'string' || text.length > BIG) throw new FeedError('answer too big'); return text.length > 900_000 ? JSON.parse(text) : json(text); };
export const STAGE = { investigating: 'investigating', identified: 'cause found', monitoring: 'watching the fix', in_progress: 'in progress', inprogress: 'in progress', scheduled: 'planned', verifying: 'checking', resolved: 'resolved', postmortem: 'report', completed: 'finished', update: 'update' };
const OVER = new Set(['resolved', 'postmortem', 'completed']), WORK = new Set(['scheduled', 'in_progress', 'verifying', 'completed']);
const stageOf = (s) => STAGE[String(s || '').toLowerCase().trim().replace(/[ -]+/g, '_')] || '';
const IMPACT = { none: 'info', minor: 'minor', major: 'major', critical: 'critical', maintenance: 'info' };
const link = (v, hosts) => { try { const u = new URL(v); u.pathname = u.pathname.replace(/\/{2,}/g, '/'); return u.protocol === 'https:' && hosts.includes(u.hostname) ? u.href : null; } catch { return null; } };
const tidy = (list) => list.filter((i) => i && i.id && i.title && i.at).map((i) => ({ ...i, end: i.end !== null && i.end < i.at ? i.at : i.end, ...(i.end !== null && i.end - i.at < 60_000 ? { unsure: true } : {}), up: i.up.filter((u) => u[0] && u[2]).sort((a, b) => b[0] - a[0]).slice(0, MAX.ups) })).sort((a, b) => b.at - a.at).slice(0, MAX.incidents);
// most of a list has to be readable: one that changed its shape would come out empty, and empty looks like good news
const readable = (raw, read, what) => { if (raw && read * 2 < raw) throw new FeedError(`${what} changed: ${read} of ${raw} could be read`); };

// ---- atlassian statuspage; incident.io answers the same two addresses ----
const SP_STATE = { operational: 'up', degraded_performance: 'degraded', partial_outage: 'degraded', major_outage: 'down', full_outage: 'down', under_maintenance: 'maintenance' };
function spIncident(i, host, planned = false) {
  const stage = String(i?.status || '').toLowerCase(), made = time(i?.created_at);
  if (!i || !made || !stage || !key(i.id) || !cut(i.name, MAX.title)) return null;
  const raw = Array.isArray(i.incident_updates) ? i.incident_updates : [], early = (u) => time(u?.created_at) - time(u?.display_at) > 60 * DAY, slips = raw.filter((u) => time(u?.display_at) && time(u?.created_at) && early(u)).length * 2 < raw.length,
    // a word dated months before it was typed in is a slip of the pen when most others are not
    when = (u) => { const t = time(u?.display_at), typed = time(u?.created_at); return t && typed && slips && early(u) ? typed : t || typed; }, first = (l) => { const t = l.map(when).filter(Boolean); return t.length ? Math.min(...t) : null; };
  // planned work is announced long before: it begins with the work, or else at the hour that was announced. a notice that was written down
  // later, or brought over from another page, begins when the first word on its page says, not on the day it was typed in
  const began = time(i.started_at), said = first(raw), work = planned || (stage !== 'scheduled' && (time(i.scheduled_for) || WORK.has(stage)));
  // the day it was typed in, or the start it gives when that is a little earlier or the first word stands beside it (started_at also moves
  // when a company edits its notice). a draft that lay for over a day begins with its first word, and nothing begins after that
  const typed = began && began < made && (made - began < 7 * DAY || (said && Math.abs(said - began) < DAY)) ? began : made, start = !said ? typed : said - made > DAY ? said : Math.min(typed, said);
  const at = planned ? time(i.scheduled_for) || made : work ? first(raw.filter((u) => u?.status === 'in_progress')) || time(i.scheduled_for) || made : start;
  const p = [...(Array.isArray(i.components) ? i.components.map((c) => c?.id) : []), ...raw.flatMap((u) => (Array.isArray(u?.affected_components) ? u.affected_components.map((c) => c?.code || c?.id) : []))].map(key).filter(Boolean);
  // a last word that calls itself resolved is when it ended; a report written days later is not
  const last = raw.filter((u) => OVER.has(u?.status) && u.status !== 'postmortem').map(when).filter(Boolean);
  // the company's own hour counts, also when somebody added a line months later
  const end = OVER.has(stage) ? time(i.resolved_at) || (last.length ? Math.max(...last) : null) || time(i.updated_at) || at : null;
  // work that was called off before its day, or a page that says it was over before it began
  return { id: key(i.id), title: cut(i.name, MAX.title), url: `https://${host}/incidents/${encodeURIComponent(key(i.id))}`, at: !planned && end !== null ? Math.min(at, end) : at, end,
    impact: IMPACT[i.impact] || 'minor', stage: stageOf(stage), p: p.length ? [...new Set(p)] : null, up: raw.map((u) => [when(u), stageOf(u?.status), cut(u?.body, MAX.text)]), ...(planned ? { m: 1, until: time(i.scheduled_until) || undefined } : {}) };
}
const statuspage = {
  urls: (s) => ({ now: `https://${s.h}/api/v2/summary.json`, list: `https://${s.h}/api/v2/incidents.json` }),
  now(text, s) {
    const d = obj(text);
    if (!Array.isArray(d.components) || !d.status) throw new FeedError('not a status summary');
    const groups = new Map(d.components.filter((c) => c?.group).map((c) => [c.id, cut(c.name, MAX.part)]));
    const parts = d.components.filter((c) => c && !c.group && typeof c.name === 'string' && SP_STATE[c.status]).slice(0, MAX.parts).map((c) => ({ id: key(c.id), name: cut(c.name, MAX.part), ...(groups.get(c.group_id) ? { group: groups.get(c.group_id) } : {}), state: SP_STATE[c.status] }));
    const raw = Array.isArray(d.incidents) ? d.incidents : [], open = tidy(raw.map((i) => spIncident(i, s.h)));
    readable(raw.length, open.length, 'the open notices');
    return { parts: parts.length ? parts : null, open: open.filter((i) => i.end === null), planned: tidy((Array.isArray(d.scheduled_maintenances) ? d.scheduled_maintenances : []).map((i) => spIncident(i, s.h, true))).filter((i) => i.end === null), all: d.status?.indicator || '' };
  },
  list(text, s) {
    const d = obj(text);
    if (!Array.isArray(d.incidents)) throw new FeedError('not an incident list');
    const incidents = tidy(d.incidents.map((i) => spIncident(i, s.h)));
    readable(d.incidents.length, incidents.length, 'the notices');
    // statuspage lists the last 50, incident.io the last 25. sorted by the last
    // word on a notice, a report written later aside (statuspage: by the closing, which is the same word), and not by when it began. since: what began from that day on is on it. never before the first one was typed in, so old
    // ones a company brings over do not count for the years between
    const most = (l, pick) => { const t = l.map(pick).filter(Boolean); return t.length ? Math.min(...t) : 0; }, words = (i) => Math.max(0, ...(Array.isArray(i?.incident_updates) ? i.incident_updates : []).filter((u) => u?.status !== 'postmortem').map((u) => time(u?.display_at) || time(u?.created_at) || 0));
    const since = Math.max(most(d.incidents, (i) => time(i?.created_at)), most(d.incidents, (i) => time(i?.resolved_at) || words(i)), most(d.incidents, (i) => words(i) || time(i?.resolved_at))) || undefined;
    return { incidents, since, full: d.incidents.length < (/^[0-9A-Z]{26}$/.test(d.page?.id || '') ? 25 : 50) };
  },
};
// the same for a notice that was read by an older version of this: what its own words say about when it began
export function begun(i) {
  const t = (i.up || []).map((u) => u[0]).filter(Boolean); if (!t.length || i.m) return i;
  if (i.stage === 'finished' || i.up.some((u) => u[1] === 'planned')) { const go = i.up.filter((u) => u[1] === 'in progress').map((u) => u[0]); return go.length && Math.min(...go) > i.at ? { ...i, at: i.end === null ? Math.min(...go) : Math.min(...go, i.end) } : i; }
  const at = Math.min(...t); if (at >= i.at) return i; if (i.end === null) return { ...i, at };
  // its end had been pushed to the day it was typed in as well. the first word that closed it, with none after it that says it goes on, knows better
  const over = (u) => ['resolved', 'finished', 'report'].includes(u[1]), on = Math.max(0, ...i.up.filter((u) => u[0] && !over(u)).map((u) => u[0])), shut = i.up.filter((u) => u[0] >= on && over(u) && u[1] !== 'report').map((u) => u[0]), end = shut.length ? Math.min(...shut) : i.end - i.at < 60_000 ? Math.max(...t) : i.end, out = { ...i, at, end }; if (end - at < 60_000) out.unsure = true; else delete out.unsure; return out;
}
// one notice in full, from the page's own address for it (/incidents/<id>.json)
export function oneNotice(text, host) { const [i] = tidy([spIncident(obj(text), host)]); if (!i) throw new FeedError('not a notice'); return i; }
// the page's own history, three months at a time: titles, times and the last word, but not the parts. read once, when the
// data is first made, and only where robots.txt lets us
const ZONE = { UTC: 0, GMT: 0, WET: 0, WEST: 1, BST: 1, IST: 5.5, CET: 1, CEST: 2, EET: 2, EEST: 3, MSK: 3, EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7, AKST: -9, AKDT: -8, HST: -10, JST: 9, KST: 9, SGT: 8, HKT: 8, AWST: 8, AEST: 10, AEDT: 11, ACST: 9.5, ACDT: 10.5, NZST: 12, NZDT: 13 };
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function historyPage(text, host) {
  const d = obj(text), out = [];
  if (!Array.isArray(d.months)) throw new FeedError('not a history page');
  for (const m of d.months) for (const i of m.incidents || []) {
    const t = String(i.timestamp || '').replace(/<[^>]*>/g, ''), z = /([A-Z]{3,4}|[+-]\d{2}(?::?\d{2})?)\s*$/.exec(t)?.[1], off = z === undefined ? null : ZONE[z] ?? (/^[+-]\d/.test(z) ? Number(z.slice(0, 3)) : null);
    const a = /^([A-Z][a-z]{2})\w*\s+(\d{1,2}),\s*(\d{1,2}):(\d{2})/.exec(t), b = /-\s*(?:([A-Z][a-z]{2})\w*\s+(\d{1,2}),\s*)?(\d{1,2}):(\d{2})/.exec(t);
    if (!a || off === null || !key(i.code) || !cut(i.name, MAX.title)) continue;
    const mo = MON.indexOf(a[1].toLowerCase()), mb = b?.[1] ? MON.indexOf(b[1].toLowerCase()) : mo, here = MON.indexOf(String(m.name).slice(0, 3).toLowerCase()), on = (year, x, month, day) => Date.UTC(year, month, day, x[3], x[4]) - off * 3.6e6;
    // no year is given with the days, only with the month a notice is filed under, which is the one it ended in. around new year the
    // day shown and that month can lie on two sides of it, as they go by different clocks
    const over = m.year + (mo === here && mb < mo ? 1 : mb === 11 && here === 0 ? -1 : mb === 0 && here === 11 ? 1 : 0), began = over - (mo > mb ? 1 : 0); let at = on(began, a, mo, a[2]), end = b ? on(over, b, mb, b[2] || a[2]) : null;
    if (end !== null && end < at && b[1]) at = on(began - 1, a, mo, a[2]);
    if (i.impact === 'maintenance') continue;
    out.push({ id: key(i.code), title: cut(i.name, MAX.title), url: `https://${host}/incidents/${key(i.code)}`, at, end: end ?? at, unsure: end === null || undefined, impact: IMPACT[i.impact] || 'minor', stage: 'resolved', p: null, up: cut(i.message, 20) ? [[end ?? at, 'resolved', cut(i.message, MAX.text)]] : [] });
  }
  const months = d.months.map((m) => `${m.year}-${String((new Date(`${m.name} 1, 2020 UTC`)).getUTCMonth() + 1).padStart(2, '0')}`);
  return { incidents: out, months, made: time(d.page_status?.page?.created_at), site: typeof d.page_status?.page?.url === 'string' ? d.page_status.page.url : '' };
}

// ---- rss and atom, by position and not by pattern: a broken feed must not hold the reader ----
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => String(s).replace(/&(#x?[0-9a-f]{1,6}|[a-z]{2,6});/gi, (all, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] ?? all; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ''; });
function between(xml, tag, from = 0) {
  let a = xml.indexOf(`<${tag}`, from);
  while (a >= 0 && !/[\s>/]/.test(xml[a + tag.length + 1] || '')) a = xml.indexOf(`<${tag}`, a + 1);
  if (a < 0) return null;
  const start = xml.indexOf('>', a), end = start < 0 ? -1 : xml.indexOf(`</${tag}>`, start);
  return end < 0 ? null : { text: xml.slice(start + 1, end), next: end + tag.length + 3 };
}
const inner = (xml, tag) => { const m = between(xml, tag); if (!m) return ''; const t = m.text.trim(); return t.startsWith('<![CDATA[') && t.endsWith(']]>') ? t.slice(9, -3) : decode(m.text); };
function entries(text) {
  if (typeof text !== 'string' || text.length > BIG || !/<(?:rss|feed|rdf:RDF)\b/i.test(text.slice(0, 3000))) throw new FeedError('not a feed');
  const atom = /<feed\b/i.test(text.slice(0, 3000)), out = [];
  for (let at = 0; out.length < 400;) { const m = between(text, atom ? 'entry' : 'item', at); if (!m) break; at = m.next; const e = m.text.slice(0, 60_000); out.push({ title: inner(e, 'title'), at: time(inner(e, atom ? 'published' : 'pubDate')) || time(inner(e, 'updated')) || time(inner(e, 'dc:date')), changed: time(inner(e, 'updated')), id: inner(e, atom ? 'id' : 'guid'), url: atom ? decode(/<link\b[^>]*href="([^"]+)"/.exec(e)?.[1] || '') : inner(e, 'link'), body: inner(e, 'content:encoded') || inner(e, 'content') || inner(e, 'description') || inner(e, 'summary'), kinds: inner(e, 'category') }); }
  return out;
}
// "Dec 23, 18:20:11 GMT+0" or "December 17, 2026 17:54 UTC", then a bold stage, then what they said
const STEP = /<small>([\s\S]{8,160}?)<\/small>\s*(?:<br\s*\/?>)?\s*<(?:strong|b)>([^<]{3,30})<\/(?:strong|b)>\s*-?\s*([\s\S]*?)(?=<small>|$)/g;
function steps(body, near) {
  return [...body.matchAll(STEP)].map((m) => {
    const when = m[1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(), x = /^([A-Z][a-z]{2})[a-z]*\s+(\d{1,2}),\s*(\d{4})?,?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:GMT([+-]\d+)?|UTC|([A-Z]{3,4}))?/.exec(when);
    if (!x) return null;
    const y = new Date(near).getUTCFullYear(), off = x[7] ? Number(x[7]) : ZONE[x[8]] ?? 0, make = (year) => Date.UTC(year, MON.indexOf(x[1].toLowerCase()), x[2], x[4], x[5], x[6] || 0) - off * 3.6e6;
    let at = make(Number(x[3]) || y);
    if (!x[3]) for (const other of [y - 1, y + 1]) if (Math.abs(make(other) - near) < Math.abs(at - near)) at = make(other);
    return [at, stageOf(m[2]), cut(decode(m[3]).replace(/\.\.\s*(?:<\/p>\s*)?$/, '.'), MAX.text)];
  }).filter((u) => u && u[2]).sort((a, b) => b[0] - a[0]);
}
const PLANNED = /maintenance|scheduled|planned (?:work|outage|upgrade)/i;
function feedList(text, s, { parts = null, hosts = [s.h], all = false } = {}) {
  const raw = entries(text), names = new Map((parts || []).map((p) => [p.name.toLowerCase(), p.id]));
  const incidents = tidy(raw.map((e) => {
    if (!e.at || !cut(e.title, 20)) return null;
    const url = link(e.url, hosts) || `https://${s.h}`, id = key((url.split('/').filter(Boolean).pop() || '').length > 5 && url !== `https://${s.h}` ? url.split('/').filter(Boolean).pop() : e.id.split(/[/#:]/).filter(Boolean).pop()), up = steps(e.body, e.at);
    if (!id) return null;
    const last = up[0]?.[1], type = words(/<strong>Type:<\/strong>\s*([^<]*)/i.exec(e.body)?.[1] || e.kinds || '', 40), planned = PLANNED.test(type) || last === 'planned' || last === 'in progress' || last === 'finished' || (!type && PLANNED.test(e.title));
    if (planned && !all) return null;
    const named = decode(/<strong>Affected Components:<\/strong>\s*([^<]*)/i.exec(e.body)?.[1] || '').split(/[,\n]/).map((n) => n.replace(/→/g, '').trim().toLowerCase()).filter(Boolean), p = named.map((n) => names.get(n)).filter(Boolean);
    const long = /Duration:<\/strong>\s*([^<]*)/i.exec(e.body)?.[1], over = ['resolved', 'report', 'finished'].includes(last);
    const text_ = up.length ? up : [[e.changed || e.at, '', cut(e.body, MAX.text)]], first = up.length ? up.at(-1)[0] : e.at;
    // a feed that never says how a notice stands gives neither an open one nor a length
    return { id, title: cut(e.title, MAX.title), url, at: Math.min(first, e.at), end: up.length ? (over ? up[0][0] : long ? up[0][0] : null) : e.changed && e.changed > e.at ? e.changed : e.at, unsure: up.length ? undefined : true, impact: null, stage: last || '', p: p.length ? [...new Set(p)] : null, up: text_ };
  }));
  readable(raw.filter((e) => !PLANNED.test(`${e.title} ${e.kinds} ${/Type:<\/strong>\s*([^<]*)/i.exec(e.body)?.[1] || ''}`)).length, incidents.length, 'the feed');
  return { incidents, full: raw.length < 25, count: raw.length };
}

// ---- instatus ----
const IN_STATE = { OPERATIONAL: 'up', UNDERMAINTENANCE: 'maintenance', DEGRADEDPERFORMANCE: 'degraded', PARTIALOUTAGE: 'degraded', MINOROUTAGE: 'degraded', MAJOROUTAGE: 'down' };
const instatus = {
  // open notices are only in the long list
  openInList: true,
  urls: (s) => ({ now: `https://${s.h}/v2/components.json`, list: `https://${s.h}/history.atom` }),
  now(text) {
    const d = obj(text);
    if (!Array.isArray(d.components)) throw new FeedError('not a part list');
    const flat = (list, group) => list.flatMap((c) => (Array.isArray(c?.children) && c.children.length ? flat(c.children, cut(c.name, MAX.part)) : [{ id: key(c?.id), name: cut(c?.name, MAX.part), ...(group || c?.group?.name ? { group: group || cut(c.group.name, MAX.part) } : {}), state: IN_STATE[c?.status] }]));
    const parts = flat(d.components).filter((c) => c.id && c.name && c.state).slice(0, MAX.parts);
    if (!parts.length) throw new FeedError('no parts');
    return { parts, open: null, planned: [] };
  },
  list: (text, s, parts) => feedList(text, s, { parts }),
};

// ---- sorry: parts at one address, the last notices with their latest word at another ----
const SORRY = { operational: 'up', under_maintenance: 'maintenance', maintenance: 'maintenance', outage: 'down', major_outage: 'down', unavailable: 'down' };
const sorry = {
  openInList: true,
  urls: (s) => ({ now: `https://${s.h}/api/v1/components`, list: `https://${s.h}/api/v1/notices` }),
  now(text) {
    const d = obj(text); if (!Array.isArray(d.components)) throw new FeedError('not a part list');
    const names = new Map(d.components.map((c) => [c?.id, cut(c?.name, MAX.part)]));
    const parts = d.components.filter((c) => c?.id && c.name && !(c.links?.children?.count > 0)).slice(0, MAX.parts).map((c) => ({ id: key(c.id), name: cut(c.name, MAX.part), ...(names.get(c.parent_id) ? { group: names.get(c.parent_id) } : {}), state: SORRY[c.state] || 'degraded' }));
    if (!parts.length) throw new FeedError('no parts');
    return { parts, open: null, planned: [] };
  },
  list(text, s) {
    const d = obj(text); if (!Array.isArray(d.notices)) throw new FeedError('not a notice list');
    const all = d.notices.filter((n) => n?.type !== 'planned' && n?.type !== 'maintenance'), incidents = tidy(all.map((n) => ({ id: key(n.id), title: cut(n.subject, MAX.title), url: link(n.url, [s.h]) || `https://${s.h}`, at: time(n.began_at) || time(n.created_at), end: n.state === 'resolved' || n.ended_at ? time(n.ended_at) || time(n.updated_at) : null, impact: null, stage: n.state === 'resolved' ? 'resolved' : stageOf(n.state), p: null, up: n.latest_update ? [[time(n.latest_update.created_at), stageOf(n.latest_update.state), cut(n.latest_update.content, MAX.text)]] : [] })));
    readable(all.length, incidents.length, 'the notices'); return { incidents, full: false };
  },
};

// ---- better stack: one address with everything, and a feed that reaches back further ----
const BS_STATE = { operational: 'up', degraded: 'degraded', downtime: 'down', maintenance: 'maintenance', not_monitored: 'up' };
const betterstack = {
  urls: (s) => ({ now: `https://${s.h}/index.json`, list: `https://${s.h}/feed` }),
  now(text, s) {
    const d = obj(text), inc = Array.isArray(d.included) ? d.included : null;
    if (!d.data?.attributes || !inc) throw new FeedError('not a status page');
    const sections = new Map(inc.filter((x) => x.type === 'status_page_section').map((x) => [String(x.id), cut(x.attributes?.name, MAX.part)]));
    const parts = inc.filter((x) => x.type === 'status_page_resource' && BS_STATE[x.attributes?.status]).slice(0, MAX.parts).map((x) => ({ id: key(x.id), name: cut(x.attributes.public_name, MAX.part), ...(sections.size > 1 && sections.get(String(x.attributes.status_page_section_id)) ? { group: sections.get(String(x.attributes.status_page_section_id)) } : {}), state: BS_STATE[x.attributes.status] })).filter((p) => p.name);
    if (!parts.length) throw new FeedError('no parts');
    const updates = new Map(inc.filter((x) => x.type === 'status_update').map((x) => [String(x.id), x.attributes]));
    const all = tidy(inc.filter((x) => x.type === 'status_report').map((x) => {
      const a = x.attributes || {}, ups = (x.relationships?.status_updates?.data || []).map((u) => updates.get(String(u.id))).filter(Boolean), last = ups.map((u) => time(u.published_at)).filter(Boolean), hurt = (a.affected_resources || []), over = a.aggregate_state === 'resolved' || Boolean(a.ends_at && Date.parse(a.ends_at) < Date.now());
      return { id: key(x.id), title: cut(a.title, MAX.title), url: `https://${s.h}/incident/${key(x.id)}`, at: time(a.starts_at), end: over ? time(a.ends_at) || (last.length > 1 ? Math.max(...last) : time(a.starts_at)) : null, unsure: over && !a.ends_at && last.length < 2 ? true : undefined, impact: hurt.some((r) => r.status === 'downtime') ? 'major' : 'minor', stage: over ? 'resolved' : '', p: hurt.length ? [...new Set(hurt.map((r) => key(r.status_page_resource_id)))] : null, up: ups.map((u) => [time(u.published_at), '', cut(u.message, MAX.text)]), ...(a.report_type === 'maintenance' ? { m: 1 } : {}) };
    }));
    return { parts, open: all.filter((i) => i.end === null && !i.m), planned: all.filter((i) => i.m && i.end === null), more: all.filter((i) => i.end !== null && !i.m) };
  },
  // the feed has one item for each update of a report, all with the report's address
  list(text, s) {
    const byId = new Map();
    for (const e of entries(text)) { const id = /\/incident\/(\d+)/.exec(e.url)?.[1]; if (!id || !e.at || /maintenance/i.test(e.kinds)) continue; const have = byId.get(id); if (have) { have.up.push([e.at, '', cut(e.body, MAX.text)]); have.at = Math.min(have.at, e.at); have.end = Math.max(have.end, e.at); have.unsure = undefined; } else byId.set(id, { id, title: cut(e.title, MAX.title), url: `https://${s.h}/incident/${id}`, at: e.at, end: e.at, unsure: true, impact: null, stage: 'resolved', p: null, up: [[e.at, '', cut(e.body, MAX.text)]] }); }
    return { incidents: tidy([...byId.values()]), full: byId.size < 20 };
  },
};

// ---- status.io ----
const IO_STATE = (n) => (n === 100 ? 'up' : n === 200 ? 'maintenance' : n === 300 || n === 400 ? 'degraded' : n >= 500 ? 'down' : null);
const statusio = {
  urls: (s) => ({ now: `https://api.status.io/1.0/status/${s.x}`, list: `https://status.io/pages/${s.x}/rss` }),
  now(text, s) {
    const d = obj(text).result;
    if (!Array.isArray(d?.status)) throw new FeedError('not a status answer');
    const parts = d.status.map((c) => ({ id: key(c?.id), name: cut(c?.name, MAX.part), state: IO_STATE(c?.status_code) })).filter((p) => p.id && p.name && p.state).slice(0, MAX.parts);
    const read = (i) => { const ups = (i.messages || []).map((m) => [time(m.datetime), IO_WORD[m.state] || '', cut(m.details, MAX.text)]); return { id: key(i._id), title: cut(i.name, MAX.title), url: `https://${s.h}`, at: time(i.datetime_open) || Math.min(...ups.map((u) => u[0]).filter(Boolean)), end: null, impact: Math.max(0, ...(i.messages || []).map((m) => Number(m.status) || 0)) >= 500 ? 'critical' : 'minor', stage: ups[0]?.[1] || '', p: (i.components_affected || []).length ? i.components_affected.map((c) => key(c._id || c.id)) : null, up: ups }; };
    return { parts: parts.length ? parts : null, open: tidy((d.incidents || []).map(read)), planned: tidy([...(d.maintenance?.active || []), ...(d.maintenance?.upcoming || [])].map((i) => ({ ...read(i), at: time(i.datetime_planned_start) || time(i.datetime_open), until: time(i.datetime_planned_end) || undefined, m: 1 }))) };
  },
  list: (text, s) => { const r = feedList(text, s, { hosts: ['status.io', s.h] }); return { ...r, full: r.count < 10 }; },
};
const IO_WORD = { 100: 'investigating', 200: 'cause found', 300: 'watching the fix' };

// ---- a plain rss or atom feed: it lists notices and says nothing about how the parts are ----
const rss = {
  urls: (s) => ({ now: s.x }),
  now(text, s) {
    const r = feedList(text, s, { hosts: [s.h, new URL(s.x).hostname] }), said = /^\W*resolved\b\W*/i, marks = r.incidents.some((i) => said.test(i.title));
    // some feeds only say it in the title: "resolved: ...". there, a recent one without that word is still open
    if (marks) for (const i of r.incidents) if (i.unsure) { const over = said.test(i.title); i.title = cut(i.title.replace(said, ''), MAX.title); if (over) i.stage = 'resolved'; else if (Date.now() - i.at < 3 * DAY) { i.end = null; i.unsure = undefined; } }
    return { parts: null, open: r.incidents.filter((i) => i.end === null), more: r.incidents.filter((i) => i.end !== null), planned: [], full: r.count < 10 };
  },
};
// riot's games: one region each, open notices only
const riot = {
  urls: (s) => ({ now: `https://${s.h}/channels/public/x/status/${s.x}.json` }),
  now(text) {
    const d = obj(text), en = (l) => (l || []).find((t) => t.locale === 'en_US')?.content || '', IMP = { info: 'info', warning: 'minor', critical: 'critical' }; if (!Array.isArray(d.incidents)) throw new FeedError('not a status answer');
    const one = (i) => ({ id: key(i.id), title: cut(en(i.titles), MAX.title), url: 'https://status.riotgames.com', at: time(i.created_at), end: null, impact: IMP[i.incident_severity] || 'minor', stage: '', p: null, up: (i.updates || []).filter((u) => u.publish !== false).map((u) => [time(u.created_at), '', cut(en(u.translations), MAX.text)]) });
    return { parts: null, open: tidy(d.incidents.map(one)), planned: tidy((d.maintenances || []).map((i) => ({ ...one(i), m: 1 }))) };
  },
};
// meta lists its business products only: ads manager, business suite, the whatsapp business platform. not the apps people chat in
const meta = {
  urls: () => ({ now: 'https://metastatus.com/data/orgs.json' }),
  now(text) {
    const d = obj(text); if (!Array.isArray(d) || !d[0]?.services) throw new FeedError('not a product list');
    const state = (v) => (/^no known issues$/i.test(v || '') ? 'up' : /major|outage/i.test(v || '') ? 'down' : /resolved/i.test(v || '') ? 'up' : 'degraded');
    return { parts: d.flatMap((o) => o.services.map((s) => ({ id: slug(`${o.id}-${s.name}`), name: cut(s.name, MAX.part), group: cut(o.name, MAX.part), state: state(s.status) }))), open: [], planned: [] };
  },
};

// ---- the large ones with a page of their own making ----
const slack = {
  urls: () => ({ now: 'https://slack-status.com/api/v2.0.0/current', list: 'https://slack-status.com/api/v2.0.0/history' }),
  one: (i) => ({ id: key(i.id), title: cut(i.title, MAX.title), url: link(i.url, ['slack-status.com']) || 'https://slack-status.com', at: time(i.date_created), end: i.status === 'resolved' || i.status === 'completed' ? time(i.date_updated) : null, impact: { incident: 'major', outage: 'critical', notice: 'minor' }[i.type] || 'minor', stage: i.status === 'resolved' ? 'resolved' : '', p: Array.isArray(i.services) && i.services.length ? i.services.map((n) => key(String(n).replace(/\W+/g, '-').toLowerCase())) : null, up: (i.notes || []).map((n) => [time(n.date_created), '', cut(n.body, MAX.text)]), ...(i.type === 'maintenance' ? { m: 1 } : {}) }),
  PARTS: ['Login/SSO', 'Messaging', 'Files', 'Notifications', 'Search', 'Connections', 'Huddles', 'Workflows', 'Canvases', 'Apps/Integrations/APIs', 'Workspace/Org Administration'],
  now(text) { const d = obj(text), open = tidy((d.active_incidents || []).map(slack.one)); if (!d.status) throw new FeedError('not a slack answer'); const hurt = new Map(open.filter((i) => !i.m).flatMap((i) => (i.p || []).map((p) => [p, i.impact === 'critical' ? 'down' : 'degraded']))); return { parts: slack.PARTS.map((n) => { const id = key(n.replace(/\W+/g, '-').toLowerCase()); return { id, name: n, state: hurt.get(id) || 'up' }; }), open: open.filter((i) => !i.m), planned: open.filter((i) => i.m) }; },
  list(text) { const d = obj(text); if (!Array.isArray(d)) throw new FeedError('not a list'); return { incidents: tidy(d.map(slack.one)).filter((i) => !i.m), full: false }; },
};
const slug = (n) => String(n).toLowerCase().replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const GOOGLE = { SERVICE_INFORMATION: 'minor', SERVICE_DISRUPTION: 'major', SERVICE_OUTAGE: 'critical' };
const plainTitle = (s) => { const l = String(s || '').split('\n').map((x) => cut(x.replace(/\*\*|^#+\s*/g, ''), 400).replace(/^(?:summary|title|description)\s*:?\s*/i, '').trim()).filter(Boolean); return cut((l[0] || '').split(/(?<=[.!?])\s+(?=[A-Z])/)[0], MAX.title).replace(/\.$/, ''); };
const google = {
  urls: (s) => ({ now: `https://${s.h}${s.x}incidents.json` }),
  now(text, s) {
    const d = obj(text);
    if (!Array.isArray(d) || (d.length && !d.some((i) => i?.begin && i.id))) throw new FeedError('not an incident list');
    const list = tidy(d.map((i) => ({ id: key(i.id), title: plainTitle(i.external_desc) || 'a notice with no title', url: `https://${s.h}${s.x}incidents/${key(i.id)}`, at: time(i.begin), end: i.end ? time(i.end) : null, impact: GOOGLE[i.status_impact] || 'minor', stage: i.end ? 'resolved' : '', p: (i.affected_products || []).map((p) => slug(p?.title)).filter(Boolean), up: (i.updates || []).map((u) => [time(u?.when) || time(u?.created), '', cut(String(u?.text || '').replace(/\*\*|^#+ .*$/gm, ' '), MAX.text)]) })));
    readable(d.length > MAX.incidents ? MAX.incidents : d.length, list.length, 'the list');
    const names = new Map(d.flatMap((i) => (i.affected_products || []).map((p) => [slug(p?.title), cut(p?.title, MAX.part)])));
    return { parts: null, names: [...names], open: list.filter((i) => i.end === null), more: list.filter((i) => i.end !== null), planned: [], from: list.at(-1)?.at };
  },
};
const apple = {
  urls: () => ({ now: 'https://www.apple.com/support/systemstatus/data/system_status_en_US.js' }),
  now(text) {
    const d = obj(text.replace(/^\s*jsonCallback\(|\);?\s*$/g, ''));
    if (!Array.isArray(d.services) || !d.services.length) throw new FeedError('not a service list');
    const all = d.services.flatMap((s) => (s.events || []).map((e) => ({ id: key(e.messageId), title: `${cut(s.serviceName, 60)}: ${cut(e.usersAffected, 60).toLowerCase() || 'trouble'}`, url: 'https://www.apple.com/support/systemstatus/', at: time(e.epochStartDate), end: e.epochEndDate ? time(e.epochEndDate) : e.eventStatus === 'resolved' ? time(e.datePosted) : null, impact: /outage/i.test(e.statusType || '') ? 'major' : 'minor', stage: e.eventStatus === 'resolved' ? 'resolved' : '', p: [slug(s.serviceName)], up: [[time(e.epochStartDate), '', cut(e.message, MAX.text)]], ...(/maintenance/i.test(e.statusType || '') ? { m: 1 } : {}) })));
    const hurt = new Map(all.filter((i) => i.end === null).map((i) => [i.p[0], i.m ? 'maintenance' : i.impact === 'major' ? 'down' : 'degraded']));
    return { parts: d.services.map((s) => ({ id: slug(s.serviceName), name: cut(s.serviceName, MAX.part), state: hurt.get(slug(s.serviceName)) || 'up' })), open: tidy(all.filter((i) => i.end === null && !i.m)), more: tidy(all.filter((i) => i.end !== null && !i.m)), planned: tidy(all.filter((i) => i.m && i.end === null)) };
  },
};
const AWS = { 1: 'minor', 2: 'major', 3: 'critical' };
const aws = {
  urls: () => ({ now: 'https://health.aws.amazon.com/public/currentevents' }),
  now(text) {
    const d = obj(text.replace(/^\ufeff/, '')); if (!Array.isArray(d)) throw new FeedError('not an event list');
    const list = tidy(d.map((e) => { const log = (e.event_log || []).map((u) => [Number(u.timestamp) * 1000, '', cut(u.message, MAX.text)]), over = /^\[resolved\]/i.test(e.summary || '') || String(e.status) === '0', name = cut(e.service_name, MAX.part); return { id: key(String(e.arn || '').split('/').pop()), title: `${cut(String(e.summary || '').replace(/^\[resolved\]\s*/i, ''), 130)}${e.region_name ? ` (${cut(e.region_name, 40)})` : ''}`, url: 'https://health.aws.amazon.com/health/status', at: Number(e.date) * 1000, end: over ? Math.max(Number(e.date) * 1000, ...log.map((u) => u[0]).filter(Boolean)) : null, impact: AWS[e.status] || AWS[Math.max(0, ...(e.event_log || []).map((u) => Number(u.status) || 0))] || 'minor', stage: over ? 'resolved' : '', p: name ? [slug(name)] : null, up: log }; }));
    return { parts: null, names: [...new Map(d.map((e) => [slug(e.service_name), cut(e.service_name, MAX.part)]))], open: list.filter((i) => i.end === null), more: list.filter((i) => i.end !== null), planned: [] };
  },
};
const HK = { green: 'up', yellow: 'degraded', red: 'down', blue: 'maintenance' };
const heroku = {
  urls: () => ({ now: 'https://status.heroku.com/api/v4/current-status', list: 'https://status.heroku.com/api/v4/incidents' }),
  one: (i) => { const ups = (i.updates || []).map((u) => [time(u.created_at), stageOf(u.update_type || ''), cut(u.contents, MAX.text)]), hurt = (i.systems || []).filter((s) => s.status && s.status !== 'green'), over = i.state === 'resolved' || i.resolved; return { id: key(i.id), title: cut(i.title, MAX.title), url: `https://status.heroku.com/incidents/${key(i.id)}`, at: time(i.created_at), end: over ? time(i.resolved_at) || Math.max(...ups.map((u) => u[0]).filter(Boolean), time(i.created_at)) : null, impact: hurt.some((s) => s.status === 'red') ? 'major' : 'minor', stage: over ? 'resolved' : '', p: (i.systems || []).length ? i.systems.map((s) => slug(s.name)) : null, up: ups, ...(/maintenance/i.test(i.title) ? { m: 1 } : {}) }; },
  now(text) { const d = obj(text); if (!Array.isArray(d.status)) throw new FeedError('not a status answer'); return { parts: d.status.map((s) => ({ id: slug(s.system), name: cut(s.system, 40), state: HK[s.status] || 'degraded' })), open: tidy((d.incidents || []).map(heroku.one)).filter((i) => !i.m), planned: tidy((d.scheduled || []).map(heroku.one)) }; },
  list(text) { const d = obj(text); if (!Array.isArray(d)) throw new FeedError('not a list'); return { incidents: tidy(d.map(heroku.one)).filter((i) => !i.m), full: false }; },
};
const SONY = { Outage: 'down', Degraded: 'degraded', Maintenance: 'maintenance' };
const playstation = {
  urls: () => ({ now: 'https://status.playstation.com/data/statuses/region/SCEA.json' }),
  now(text) {
    const c = obj(text).countries?.find((x) => x.countryCode === 'US'); if (!Array.isArray(c?.services)) throw new FeedError('not a service list');
    const seen = (s) => (s.status || []).concat((s.resources || []).flatMap((r) => r.status || []));
    const open = c.services.flatMap((s) => (s.status || []).map((e) => ({ id: key(`${s.serviceId}-${time(e.startDate) || ''}`), title: `${cut(s.serviceName, 60)}: ${cut(e.statusType, 30).toLowerCase()}`, url: 'https://status.playstation.com', at: time(e.startDate), end: null, impact: e.statusType === 'Outage' ? 'critical' : 'minor', stage: '', p: [slug(s.serviceName)], up: [[time(e.startDate), '', cut(e.message?.messages?.['en-US'] || e.message?.messageKey || '', MAX.text)]], ...(e.statusType === 'Maintenance' ? { m: 1 } : {}) })));
    return { parts: c.services.map((s) => ({ id: slug(s.serviceName), name: cut(s.serviceName, MAX.part), state: SONY[seen(s)[0]?.statusType] || (seen(s).length ? 'degraded' : 'up') })), open: tidy(open.filter((i) => !i.m)), planned: tidy(open.filter((i) => i.m)) };
  },
};
const microsoft = {
  urls: () => ({ now: 'https://status.cloud.microsoft/api/posts/m365Consumer' }),
  now(text) {
    const d = obj(text); if (!Array.isArray(d) || !d[0]?.ServiceDisplayName) throw new FeedError('not a service list');
    const state = (s) => (/^operational$/i.test(s) ? 'up' : /degrad|advis|recover|restor|investig/i.test(s) ? 'degraded' : /interrupt|outage/i.test(s) ? 'down' : 'degraded');
    return { parts: d.map((s) => ({ id: slug(s.ServiceDisplayName), name: cut(s.ServiceDisplayName, MAX.part), state: state(String(s.Status || '')) })), planned: [],
      open: tidy(d.filter((s) => !/^operational$/i.test(s.Status || '') && s.Id).map((s) => ({ id: key(s.Id), title: cut(s.Title, MAX.title) || `${cut(s.ServiceDisplayName, 60)}: ${cut(s.Status, 40)}`, url: 'https://status.cloud.microsoft', at: time(s.AuthoredDateTime) || time(s.LastUpdatedTime), end: null, impact: /outage|interrupt/i.test(s.Status) ? 'major' : 'minor', stage: '', p: [slug(s.ServiceDisplayName)], up: [[time(s.LastUpdatedTime), '', cut(s.Message, MAX.text)]] }))) };
  },
};
const xbox = {
  accept: 'application/xml',
  urls: () => ({ now: 'https://xnotify.xboxlive.com/servicestatusv6/US/en-US' }),
  now(text) {
    if (!/<ServiceStatus\b/.test(text.slice(0, 400))) throw new FeedError('not a status answer');
    const parts = [], core = between(text, 'CoreServices')?.text || '';
    for (let at = 0; ;) { const m = between(core, 'Category', at); if (!m) break; at = m.next; const head = m.text.split('<Scenarios>')[0], name = cut(decode(inner(head, 'Name')), MAX.part), st = Number(/<Status><Name>[^<]*<\/Name><Id>(\d+)<\/Id>/.exec(head)?.[1]); if (name) parts.push({ id: slug(name), name, state: st === 1 ? 'up' : st === 2 ? 'degraded' : 'down' }); }
    if (!parts.length) throw new FeedError('no parts');
    return { parts, open: [], planned: [] };
  },
};

export const KINDS = { statuspage, instatus, sorry, betterstack, statusio, rss, slack, google, apple, aws, heroku, playstation, microsoft, xbox, meta, riot };
export { slug, FeedError };
// what the reading thread calls: kind, which address, the text, the source and the parts known so far
export const read = (kind, name, text, source, parts) => KINDS[kind][name](text, source, parts);
