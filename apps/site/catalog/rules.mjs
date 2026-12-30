// when a family gets more pages into google, keeps what it has, or gives some back, and when everything stops. pure: numbers
// in, a decision and its reason in plain words out. the numbers it goes by are in pace.json
export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const share = (n, of) => (of ? n / of : 0), pct = (x) => `${Math.round(x * 100)}%`;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const middle = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// pages: [{ path, wave, day }] of one family. index: { path: { indexed, checked } }. seen: { path: { impressions, clicks } }
export function decide({ family, pages, index, seen, pace, today, clicksPerPage = 0 }) {
  const { look, grow, shrink } = pace, on = pace.families[family]?.on;
  const age = (p) => daysBetween(p.day, today), numbers = { out: pages.length };
  const say = (state, why, more = {}) => ({ family, state, count: 0, back: [], why, numbers, ...more });
  if (!on) return say('off', `switched off in pace.json${pace.families[family]?.why ? `: ${pace.families[family].why}` : ''}`);
  if (!pages.length) return say('new', 'nothing of it is out yet; its first wave is made by hand');
  const settled = pages.filter((p) => age(p) >= look.settled_days), size = new Map(); for (const p of pages) size.set(p.wave, (size.get(p.wave) || 0) + 1);
  const counted = pages.filter((p) => size.get(p.wave) >= (pace.batch?.small || 0)), youngest = Math.min(...(counted.length ? counted : pages).map(age));
  const fresh = (p) => index[p.path] && daysBetween(index[p.path].checked, today) <= look.fresh_days;
  const looked = settled.filter(fresh), has = looked.filter((p) => index[p.path].indexed);
  const shown = settled.filter((p) => seen[p.path]?.impressions > 0), clicks = settled.reduce((n, p) => n + (seen[p.path]?.clicks || 0), 0);
  Object.assign(numbers, { settled: settled.length, looked: looked.length, indexed: +share(has.length, looked.length).toFixed(3), seen: +share(shown.length, settled.length).toFixed(3), clicks });
  if (!settled.length) return say('wait', `its first pages are ${Math.max(...pages.map(age))} days old; they count from day ${look.settled_days}`);
  // a family already in trouble gives back even while its newest wave is young
  const old = settled.filter((p) => age(p) >= shrink.page_days), oldLooked = old.filter(fresh), oldHas = oldLooked.filter((p) => index[p.path].indexed);
  if (oldLooked.length >= look.enough && share(oldHas.length, oldLooked.length) < shrink.indexed_share) {
    const back = oldLooked.filter((p) => !index[p.path].indexed && !(seen[p.path]?.impressions > 0)).sort((a, b) => a.day.localeCompare(b.day) || a.path.localeCompare(b.path)).slice(0, shrink.most).map((p) => p.path);
    return say('shrink', `google has ${pct(share(oldHas.length, oldLooked.length))} of the pages that are ${shrink.page_days} days or older, under ${pct(shrink.indexed_share)}: ${back.length} it never showed go back into stock`, { back });
  }
  if (looked.length < Math.min(look.enough, settled.length)) return say('hold', `only ${looked.length} of its pages have been looked at, too few to decide on`);
  if (youngest < grow.rest_days) return say('wait', `its last wave went out ${youngest} days ago; the next one can come after ${grow.rest_days}`);
  const got = `google has ${pct(share(has.length, looked.length))} of the ${looked.length} looked at and showed ${pct(share(shown.length, settled.length))}`;
  if (share(has.length, looked.length) < grow.indexed_share || share(shown.length, settled.length) < grow.seen_share) return say('hold', `${got}; growing needs ${pct(grow.indexed_share)} and ${pct(grow.seen_share)}`);
  const mine = clicks / settled.length, earns = clicksPerPage > 0 && mine > clicksPerPage ? 2 : !clicks && old.length ? 0.5 : 1;
  const count = Math.max(grow.least, Math.min(grow.most, Math.round(pages.length * grow.step_share * earns)));
  return say('grow', `${got}${earns === 2 ? ', and it earns more clicks a page than the others' : earns < 1 ? ', but nobody has clicked one yet' : ''}`, { count });
}

// numbers that would quietly stop everything, or let everything out, are a person's mistake
export function checkBatch(b) {
  const ok = Array.isArray(b?.floors) && b.floors.length && b.floors.every((x, i) => Number.isFinite(x) && x > 0 && (!i || x <= b.floors[i - 1])) && b.weak && typeof b.weak === 'object' && ['examples', 'proof', 'small', 'parts_each'].every((k) => Number.isInteger(b[k]) && b[k] >= 0) && b.parts_each > 0;
  if (!ok) throw new Error('"batch" in catalog/pace.json is not whole: floors must be numbers above zero that never rise, weak the kinds that wait, and examples, proof, small and parts_each whole numbers');
}
// which weak kinds of a family google has taken and shown, and how many examples of the others may still go. groupOf: the kind of a released address
export function weakKinds({ family, pages, groupOf, index, seen, pace, today }) {
  const { look, grow, batch } = pace, open = new Set(), room = new Map(), why = [];
  for (const kind of batch.weak[family] || []) {
    const mine = pages.filter((p) => groupOf(p.path) === kind), settled = mine.filter((p) => daysBetween(p.day, today) >= look.settled_days), looked = settled.filter((p) => index[p.path] && daysBetween(index[p.path].checked, today) <= look.fresh_days);
    const has = share(looked.filter((p) => index[p.path].indexed).length, looked.length), shown = share(settled.filter((p) => seen[p.path]?.impressions > 0).length, settled.length);
    if (looked.length >= batch.proof && has >= grow.indexed_share && shown >= grow.seen_share) { open.add(kind); why.push(`${kind}: google has ${pct(has)} and showed ${pct(shown)}, so they may go`); continue; }
    room.set(kind, Math.max(0, batch.examples - mine.length)); why.push(`${kind}: ${mine.length} out, ${looked.length} looked at${looked.length ? `, google has ${pct(has)} and showed ${pct(shown)}` : ''}; ${room.get(kind) ? `${room.get(kind)} go ahead as examples` : 'the rest waits'}`);
  }
  return { open, room, why };
}

// days: [{ day, value }] of days search console has numbers for, oldest first. null, or why everything has to stop
export function fell(days, { recent, usual, under, least, what }) {
  const now = days.slice(-recent).map((d) => d.value), before = days.slice(-(recent + usual), -recent).map((d) => d.value);
  if (now.length < recent || before.length < Math.min(14, usual)) return null;
  const normal = middle(before); if (normal < least) return null;
  let worst = Infinity; for (let i = 0; i + recent <= before.length; i++) worst = Math.min(worst, mean(before.slice(i, i + recent)));
  return mean(now) < normal * under && mean(now) < worst ? `${what} fell to ${Math.round(mean(now))} a day over the last ${recent} days with numbers, usually ${Math.round(normal)}, at worst ${Math.round(worst)}` : null;
}
export function reasonsToStop({ brand, site, notice, pace }) {
  const s = pace.stop, common = { recent: s.recent_days, usual: s.usual_days };
  return [notice ? `a notice from google was put down: ${notice}` : null,
    fell(brand, { ...common, under: s.brand_share, least: s.least_clicks, what: 'clicks on our own main pages' }),
    fell(site, { ...common, under: s.site_share, least: s.least_impressions, what: "the whole site's impressions" })].filter(Boolean);
}
// search console leaves out a day with nothing for the filter, so a day the whole site has numbers for and these pages
// do not is a real zero; a day nobody has numbers for is not one
export const perDay = (allRows, rows, key) => { const have = new Map(rows.map((r) => [r.keys[0], r[key]])); return allRows.map((r) => r.keys[0]).sort().map((day) => ({ day, value: have.get(day) || 0 })); };

// who to look at today: a fair mix, not the best ones first. each family gets the same share of the calls, and what one
// does not need goes to the others
const spread = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function toInspect({ byFamily, index, pace, today, most }) {
  const lines = Object.values(byFamily).map((pages) => pages.filter((p) => daysBetween(p.day, today) >= pace.look.settled_days && (!index[p.path] || daysBetween(index[p.path].checked, today) >= pace.look.fresh_days / 2))
    .sort((a, b) => String(index[a.path]?.checked || '').localeCompare(String(index[b.path]?.checked || '')) || spread(a.path) - spread(b.path)));
  const out = [];
  for (let i = 0; out.length < most && lines.some((l) => i < l.length); i++) for (const l of lines) if (i < l.length && out.length < most) out.push(l[i].path);
  return out;
}
