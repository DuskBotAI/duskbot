// what the notices add up to for one service: how it is now, its last 90 days, its months, its parts. pure numbers, no words
export const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000, DAYS = 90;
export const dayStart = (t) => Math.floor(t / DAY) * DAY;
export const monthOf = (t) => new Date(t).toISOString().slice(0, 7);
export const monthStart = (m) => Date.parse(`${m}-01T00:00:00Z`);
export const monthEnd = (m) => { const d = new Date(monthStart(m)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
export const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const lengthOf = (i) => (i.end === null || i.unsure ? null : Math.max(1, Math.round((i.end - i.at) / MIN)));
export function covered(spans) { let total = 0, end = -Infinity; for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) { if (b <= end) continue; total += b - Math.max(a, end); end = b; } return Math.round(total / MIN); }

// a service can be one part of a company's page (gmail on google's): then only its own parts and the notices that name them count
// some pages list a sentence or a link among their parts
const REAL = (p) => !/^(?:visit|see|please|for more|note:|subscribe|click)\b|https?:|\bfor more information\b/i.test(p.name) && p.name.length > 1;
export const partsOf = (s, d) => (!d.parts ? null : !s.only ? d.parts.filter(REAL) : s.only ? d.parts.filter((p) => s.only.includes(p.id) || s.only.includes(`group:${p.group}`)) : d.parts);
// maintenance, which some companies keep in the same list as their trouble. one word of trouble in it makes it trouble: work can go wrong, and
// a page must never say that all is well because of how it began. of older ones only the closing word is left, and the name the company gave them
const TROUBLE = new Set(['investigating', 'cause found', 'watching the fix']);
// nor over an open notice that the company itself rates major or critical, whatever it is called
const LOUD = new Set(['major', 'critical']);
export const isWork = (i) => Boolean(i.m) || (!(i.end === null && LOUD.has(i.impact)) && !i.up.some((u) => TROUBLE.has(u[1])) && !TROUBLE.has(i.stage) && (i.stage === 'finished' || i.stage === 'in progress' || i.up.some((u) => u[1] === 'planned' || u[1] === 'in progress') || /^\s*\[scheduled\]/i.test(i.title)));
// the open notice to lead with: one the company itself rates major or critical, the newest first. some stay open for weeks, and those are no news:
// it began in the last three days, not later than now, and moved in the last one. one whose every word is of planned work is no news either
const ONLY_WORK = new Set(['planned', 'in progress', 'checking']), workOnly = (i) => { const said = [i.stage, ...i.up.map((u) => u[1])].filter(Boolean); return said.length > 0 && said.every((w) => ONLY_WORK.has(w)); };
export const loudest = (open, now) => open.filter((i) => i.end === null && LOUD.has(i.impact) && !workOnly(i) && i.at <= now + 5 * MIN && now - i.at < 3 * DAY && now - (i.up[0]?.[0] || i.at) < DAY).sort((a, b) => b.at - a.at)[0] || null;
// when such a notice last moved: opened, got a word or was closed. null when there is none
export const loudAt = (list, now) => { const t = list.filter((i) => LOUD.has(i.impact)).slice(0, 40).flatMap((i) => [i.at, i.up[0]?.[0] || 0, i.unsure ? 0 : i.end || 0]).filter((x) => x && x <= now); return t.length ? Math.max(...t) : null; };
export function noticesOf(s, d) {
  if (!s.only) return d.inc.filter((i) => !isWork(i));
  const own = new Set(d.parts ? partsOf(s, d).map((p) => p.id) : s.only);
  return d.inc.filter((i) => !isWork(i) && i.p?.some((p) => own.has(p)));
}
// a name without the address or the picture some companies put in it
export const clean = (n) => { const t = String(n).replace(/\s*\((?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?\)\s*$/i, '').replace(/[\p{Extended_Pictographic}\ufe0f\u200d]/gu, '').replace(/\s+/g, ' ').trim(); return t.length > 1 ? t : String(n); };
export const nameMap = (d) => new Map([...(d.names || []), ...(d.parts || []).map((p) => [p.id, clean(p.name)])]);

// an open notice nobody has touched for a week no longer speaks for today: many pages forget to close one
export const FORGOTTEN = 7 * DAY;
export const freshOpen = (list, now) => list.filter((i) => i.end === null && now - Math.max(i.at, i.up[0]?.[0] || 0) < FORGOTTEN);
// and it does not colour every day since: for the count of days it ends with the last word about it, at an unknown length
export const asCounted = (list, now) => list.map((i) => { if (i.end !== null) return i; const last = Math.max(i.at, i.up[0]?.[0] || 0); return now - last < FORGOTTEN ? i : { ...i, end: last, unsure: true, left: true }; });
const settled = (i) => i.stage === 'watching the fix';
const BAD = new Set(['degraded', 'down']);

// up, mostly (a smaller piece has trouble), degraded, down, maintenance, watching, quiet (a feed that lists only notices has none
// open) or unknown (no answer lately). what counts as lately depends on how often the feed is asked
export function stateOf(s, d, { okAt, now, staleAfter }) {
  const parts = partsOf(s, d), open = freshOpen(noticesOf(s, d), now), loud = open.filter((i) => !settled(i));
  let state;
  if (!parts?.length) state = loud.some((i) => i.impact === 'critical') ? 'down' : loud.some((i) => i.impact === 'major' || !i.impact) ? 'degraded' : loud.length ? 'mostly' : open.length ? 'watching' : 'quiet';
  else {
    const n = parts.length, bad = parts.filter((p) => BAD.has(p.state)).length / n, down = parts.filter((p) => p.state === 'down').length / n, work = parts.filter((p) => p.state === 'maintenance').length / n, grave = loud.some((i) => i.impact === 'critical');
    state = down >= 0.5 ? 'down' : bad >= 0.34 || (grave && bad >= 0.1) ? 'degraded' : bad || loud.length ? 'mostly' : work >= 0.5 ? 'maintenance' : open.length ? 'watching' : 'up';
  }
  const stale = !okAt || now - okAt > staleAfter;
  return { state: stale ? 'unknown' : state, last: okAt ? state : 'unknown', stale: Boolean(okAt) && stale, checkedAt: okAt || null, parts, open, forgotten: noticesOf(s, d).filter((i) => i.end === null && !open.includes(i)), lists: Boolean(parts?.length) };
}

// from when we have a list. an answer that holds everything the company ever posted covers every day since its page was made,
// or since its first notice when it does not say when that was
export const knownFrom = (d) => (d.full ? d.made || d.inc.findLast((i) => !i.m)?.at || 0 : d.from);

// for each of n days up to today: how many notices were open and for how many minutes. m is null on a day we have no list for
export function daysOf(all, from, now, n = DAYS) {
  const list = asCounted(all, now), today = dayStart(now), out = [];
  for (let k = n - 1; k >= 0; k--) { const a = today - k * DAY; out.push(dayFacts(list, from, now, a)); }
  return out;
}
export function dayFacts(list, from, now, a) {
  if (from === null || from === undefined || a + DAY <= from) return { day: a, n: 0, m: null };
  const spans = []; let n = 0;
  for (const i of list) { if (i.at >= a + DAY) continue; const end = i.end ?? now; if (end < a) continue; n++; spans.push([Math.max(i.at, a), Math.max(Math.min(end, a + DAY), Math.max(i.at, a) + MIN)]); }
  return { day: a, n, m: Math.min(1440, covered(spans)) };
}
// the picture's steps: 0 a quiet day, 1 up to 30 minutes, 2 up to two hours, 3 up to eight, 4 up to a day, 5 all day long
export const depth = (d) => (d.m === null ? -1 : !d.n ? 0 : d.m <= 30 ? 1 : d.m <= 120 ? 2 : d.m <= 480 ? 3 : d.m < 1430 ? 4 : 5);

export function sums(all, now) {
  const list = asCounted(all, now), lengths = list.map((i) => ({ i, l: lengthOf(i) })).filter((x) => x.l !== null), longest = lengths.reduce((a, b) => (!a || b.l > a.l ? b : a), null);
  return { count: list.length, open: list.filter((i) => i.end === null).length, grave: list.filter((i) => i.impact === 'major' || i.impact === 'critical').length, rated: list.filter((i) => i.impact).length, sized: lengths.length, typical: median(lengths.map((x) => x.l)), longest: longest?.i || null, total: covered(list.filter((i) => lengthOf(i) !== null || i.end === null).map((i) => [i.at, i.end ?? now])) };
}
// the last 90 days of one list
export function record(all, from, now, n = DAYS) {
  const list = asCounted(all, now), days = daysOf(list, from, now, n), known = days.filter((d) => d.m !== null), start = known[0]?.day ?? null, mine = start === null ? [] : list.filter((i) => (i.end ?? now) >= start);
  return { days, known: known.length, since: start, touched: known.filter((d) => d.n).length, list: mine, ...sums(mine, now) };
}
// which parts the notices name, most often first
export function byPart(list, names) {
  const m = new Map(); for (const i of list) for (const p of i.p || []) { if (!m.has(p)) m.set(p, []); m.get(p).push(i); }
  return [...m].map(([id, l]) => ({ id, name: names.get(id) || null, list: l })).filter((x) => x.name).sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
}
// when they start: by hour of the utc day and by day of the week. only said out loud with enough of them
export function whens(list) {
  const week = Array(7).fill(0), hours = Array(24).fill(0);
  for (const i of list) { const d = new Date(i.at); week[(d.getUTCDay() + 6) % 7]++; hours[d.getUTCHours()]++; }
  return { week, hours };
}
// the longest run of days with no notice inside what we have a list for
export function quietRun(days) { let best = null, a = null; for (const d of days) { if (d.m === null || d.n) { a = null; continue; } a ??= d.day; const l = (d.day - a) / DAY + 1; if (!best || l > best.days) best = { days: l, from: a, to: d.day }; } return best; }
