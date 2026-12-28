// what the feeds mean for one service: is it up, which parts are not, and what the last 90 days looked like
export const DAY = 86_400_000, HOUR = 3_600_000, MIN = 60_000;
export const DAYS = 90;
// a feed that has not answered for this long no longer speaks for now
export const STALE = 5 * MIN;
// quiet: a feed that only lists notices has none open. that is all it can say, and it is never written as "up".
// watching: the company says a fix is in and is watching it, so it is neither down nor over
const RANK = { up: 0, quiet: 0, watching: 1, maintenance: 2, degraded: 3, down: 4 };
const worst = (states, from = 'up') => states.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), from);
const IMPACT_STATE = { info: 'degraded', minor: 'degraded', major: 'degraded', critical: 'down' };
const watched = (i) => /watching/.test(i.stage || '');

const names = (part) => part.feed || [part.name];
// which of a service's own parts a notice touches. a notice that names its parts is believed; one that does not is read by
// its words, and one that says neither lands on the service's fallback
export function touches(service, incident) {
  if (incident.parts) return service.parts.filter((p) => names(p).some((n) => incident.parts.includes(n))).map((p) => p.id);
  const text = [incident.title, ...(incident.updates || []).map((u) => u.text)].join(' ');
  if (service.only && !service.only.test(text)) return [];
  const hit = service.parts.filter((p) => p.words && p.words.test(incident.title)).map((p) => p.id);
  return hit.length ? hit : service.fallback ? [service.fallback] : [];
}
export function incidentsFor(service, incidents) {
  const out = [];
  for (const i of incidents) {
    const parts = touches(service, i);
    if (parts.length) out.push({ ...i, touches: parts, core: parts.some((id) => service.parts.find((p) => p.id === id)?.core) });
  }
  return out;
}

// what an open notice makes of a part it touches. a feed with no word of its own for its parts is all notice; where there is
// one, it can lag behind the notice, so a major one counts at once, and so does one that names no part
function noticeState(i, listsParts) {
  if (i.kind === 'maintenance') return listsParts ? 'up' : 'maintenance';
  if (watched(i)) return i.impact === 'info' && listsParts ? 'up' : 'watching';
  if (!listsParts) return IMPACT_STATE[i.impact] || 'degraded';
  return i.impact === 'major' || i.impact === 'critical' || (!i.parts && i.impact !== 'info') ? 'degraded' : 'up';
}
export function partStates(service, source) {
  // no answer yet says nothing about any part
  if (!source.checkedAt) return service.parts.map((p) => ({ id: p.id, state: 'unknown' }));
  const open = incidentsFor(service, source.incidents.filter((i) => i.end === null && !i.planned));
  return service.parts.map((p) => {
    const told = open.filter((i) => i.touches.includes(p.id)).map((i) => noticeState(i, Boolean(source.parts)));
    if (!source.parts) return { id: p.id, state: worst(told, 'quiet') };
    // the vendor's own word for the part, when its page has one. a part that is no longer on the page is unknown
    const said = source.parts.filter((c) => (p.ids ? p.ids.includes(c.id) : names(p).includes(c.name)));
    return { id: p.id, state: said.length ? worst([...said.map((c) => c.state), ...told]) : 'unknown' };
  });
}

// up, quiet, watching, maintenance, degraded, down or unknown, for the parts people mean when they say the service's name
export function stateOf(service, source, now) {
  // a check dated in the future (the clock was set back) says as little about now as an old one
  const parts = partStates(service, source), checked = source.checkedAt || 0, stale = Math.abs(now - checked) > STALE;
  const core = parts.filter((p) => service.parts.find((x) => x.id === p.id).core), known = core.filter((p) => p.state !== 'unknown');
  const open = incidentsFor(service, source.incidents.filter((i) => i.end === null && !i.planned));
  let state = 'unknown';
  if (checked && known.length) {
    const down = known.filter((p) => p.state === 'down').length;
    state = down * 2 >= known.length ? 'down' : worst(known.map((p) => (p.state === 'down' ? 'degraded' : p.state)), source.parts ? 'up' : 'quiet');
  }
  const others = parts.filter((p) => !core.includes(p) && RANK[p.state] > 0);
  return { state: stale ? 'unknown' : state, last: state, stale: Boolean(checked) && stale, checkedAt: checked || null, reads: Boolean(source.parts), parts, open, others: others.map((p) => p.id) };
}

const dayStart = (t) => Math.floor(t / DAY) * DAY;
// each of the last 90 utc days: how many minutes a notice was open, for the main thing and for the rest, and whether we
// have any record of that day at all
export function days(service, incidents, from, now) {
  const today = dayStart(now), out = [];
  const mine = incidentsFor(service, incidents).filter((i) => i.kind !== 'maintenance' && !i.planned);
  for (let k = DAYS - 1; k >= 0; k--) {
    const a = today - k * DAY, b = Math.min(a + DAY, now), known = from !== null && a >= dayStart(from);
    let main = 0, rest = 0, n = 0;
    const spans = { main: [], rest: [] };
    if (known) for (const i of mine) {
      const s = Math.max(i.at, a), e = Math.min(i.end ?? now, b);
      if (i.at >= a + DAY || (i.end ?? now) < a || e < s) continue;
      n++;
      spans[i.core ? 'main' : 'rest'].push([s, Math.max(e, s + MIN)]);
    }
    main = covered(spans.main); rest = covered(spans.rest);
    out.push({ day: new Date(a).toISOString().slice(0, 10), known, n, main, rest });
  }
  return out;
}
// minutes covered by spans that may overlap
export function covered(spans) {
  let total = 0, end = -Infinity;
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) { if (b <= end) continue; total += b - Math.max(a, end); end = b; }
  return Math.round(total / MIN);
}
const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// the numbers under the picture, only over days we have a record of
export function numbers(service, incidents, from, now) {
  const list = days(service, incidents, from, now), known = list.filter((d) => d.known), since = known.length ? Date.parse(known[0].day) : null;
  const mine = since === null ? [] : incidentsFor(service, incidents).filter((i) => i.kind !== 'maintenance' && !i.planned && (i.end ?? now) >= since);
  const of = (set) => {
    // a length counts only when the feed says when the notice was closed
    const over = set.filter((i) => i.end !== null && !i.unsure).map((i) => (i.end - i.at) / MIN);
    return { count: set.length, days: known.filter((d) => set.some((i) => i.at < Date.parse(d.day) + DAY && (i.end ?? now) >= Date.parse(d.day))).length, typical: median(over), longest: over.length ? Math.max(...over) : null };
  };
  return { days: known.length, since, all: of(mine), main: of(mine.filter((i) => i.core)), rest: of(mine.filter((i) => !i.core)),
    parts: service.parts.map((p) => ({ id: p.id, ...of(mine.filter((i) => i.touches.includes(p.id))) })), recent: mine.sort((a, b) => b.at - a.at) };
}

export function span(min) {
  if (min === null || !Number.isFinite(min)) return '';
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) { const h = Math.floor(m / 60), r = m % 60; return r && h < 10 ? `${h} h ${r} min` : `${Math.round(m / 60)} h`; }
  return `${Math.round(m / 1440)} days`;
}
