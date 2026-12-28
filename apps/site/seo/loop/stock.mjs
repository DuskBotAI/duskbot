// new pages in two steps: written and checked pages wait in stock, and a paced number of them goes out each day. the
// stock is the page factory's queue (seo/factory-queue.json, when it is there) and what the loop wrote itself
import fs from 'node:fs';
import path from 'node:path';
import { frozen, lastInLane, evaluateGate, sliceSize } from '../jobs/release.mjs';
import { seoDir } from '../records.mjs';
import { addDays, daysBetween, omit, PACE } from './config.mjs';
import { demandOf, tokens } from './plan.mjs';

const text = (v) => (typeof v === 'string' ? v : '');
// the queue, whatever its exact shape: a list, or a list under pages, queue or items. each entry says which page, the
// search it is for, volume, difficulty and whether it is ready
export function readQueue(file = path.join(seoDir, 'factory-queue.json')) {
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, 'utf8')), rows = Array.isArray(data) ? data : data.pages || data.queue || data.items || [];
  return rows.map((r) => ({ path: text(r.page) || text(r.path), q: (text(r.search) || text(r.target) || text(r.target_search) || text(r.keyword) || text(r.q)).toLowerCase(), volume: Number(r.volume) || 0, kd: Number(r.difficulty ?? r.kd ?? 30), type: text(r.type) || null, also: (Array.isArray(r.also) ? r.also : []).map((a) => /^(.+?)\s+(\d+)\/(\d+)$/.exec(text(a))).filter(Boolean).map(([, q, volume, kd]) => ({ q: q.toLowerCase(), volume: Number(volume), kd: Number(kd) })), ready: r.ready === true || r.status === 'ready' }))
    .filter((r) => /^\/[a-z0-9]+(?:[/-][a-z0-9]+)*$/.test(r.path));
}

export function loopCohortId(day) { return `auto-${addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7))}`; }
const isLoops = (r) => r.state.cohort?.startsWith('auto-') && r.state.live_at;

// how many pages may go out today. it starts at `start`; once enough of the loop's own pages are old enough to know, more
// go out while google takes most of them in and far fewer when it does not. seo/growth.json stays above all of it: its
// freeze, its caps, and its gate on the last pages put out by hand, until the loop's own can be measured
export function releasePace({ release, records, index, snapshot, growth, today, siteUrl, pace = PACE }) {
  const freeze = frozen(growth, today);
  if (freeze) return { room: 0, why: `release freeze until ${freeze.until}` };
  const mine = records.filter(isLoops), old = mine.filter((r) => daysBetween(r.state.live_at, today) > pace.settledDays), taken = old.filter((r) => index[r.path]?.indexed).length, share = old.length ? taken / old.length : null;
  let daily = pace.releaseStart, why = `${daily} a day to start with`;
  if (old.length >= 10) {
    daily = share >= pace.highShare ? pace.releaseHigh : share < pace.lowShare ? pace.releaseLow : pace.releaseStart;
    why = `google has ${taken} of the ${old.length} pages older than ${pace.settledDays} days (${Math.round(share * 100)}%), so ${daily} a day`;
  }
  if (old.length < 10) {
    const last = lastInLane(release.cohorts.filter((c) => !c.id.startsWith('auto-')), { id: 'next' });
    if (last) {
      const gate = evaluateGate({ cohort: last, pages: records.filter((r) => r.state.cohort === last.id && r.indexable).map((r) => siteUrl + r.path), snapshot, growth, today, seed: last === release.cohorts[0], weekOfProgram: Math.floor(daysBetween(release.cohorts[0].released, today) / 7) + 1 });
      if (gate.state === 'wait') { daily = Math.min(daily, pace.releaseYoung); why = `${daily} a day while cohort ${last.id} is too young to measure`; }
      else if (gate.state !== 'green') return { room: 0, daily, why: `cohort ${last.id} is ${gate.state}: ${gate.why}` };
    }
  }
  // google's daily limit can leave most pages unread, and a page nobody looked at is not a page google refused
  const live = records.filter((r) => r.indexable), known = live.filter((r) => index[r.path]).length * 2 >= live.length;
  const out = mine.filter((r) => r.state.live_at === today).length, biggest = Math.max(...release.cohorts.filter((c) => c.released).map((c) => records.filter((r) => r.state.cohort === c.id).length), 1);
  const room = sliceSize({ waiting: Math.max(0, daily - out), growth: { ...growth, caps: { ...growth.caps, per_day: Math.max(0, growth.caps.per_day - out) } }, indexedTotal: known ? live.filter((r) => index[r.path]?.indexed).length : Infinity, lastCohortSize: biggest });
  return { room, daily, share, why };
}

// the visits a page could bring from the searches it is for, whoever planned it: the queue's numbers and the tracked list's
const meaning = (q) => tokens(q).sort().join(' ');
export function expectedVisits(record, { queue = [], tracked = [] }) {
  const mine = new Set([record.keyword, ...(record.keywords || [])].filter(Boolean).map(meaning)), entry = queue.find((q) => q.path === record.path), by = new Map();
  for (const k of [...(entry ? [entry, ...(entry.also || [])] : []), ...tracked.filter((t) => t.page === record.path || (!t.page && mine.has(meaning(t.q))))]) { const key = meaning(k.q); if (k.volume && demandOf(k, 0) > (by.get(key) || 0)) by.set(key, demandOf(k, 0)); }
  return [...by.values()].reduce((a, b) => a + b, 0);
}
// approved pages that are not out, the most expected visits first. `hold` are pages that still say a fact that has changed
export function inStock({ records, release, queue, tracked = [], hold = new Set() }) {
  const held = new Set(release.cohorts.filter((c) => c.hold).map((c) => c.id)), by = new Map(records.map((r) => [r.path, r]));
  const waits = (r) => r && r.review?.status === 'approved' && ['draft', 'queued'].includes(r.state.status) && !held.has(r.state.cohort);
  const ready = new Set(queue.filter((q) => q.ready).map((q) => q.path)), stock = [...by.values()].filter((r) => waits(r) && !hold.has(r.path) && (ready.has(r.path) || r.state.stock === 'loop'));
  const visits = new Map(stock.map((r) => [r.path, expectedVisits(r, { queue, tracked })]));
  return stock.sort((a, b) => visits.get(b.path) - visits.get(a.path) || (b.state.score || 0) - (a.state.score || 0) || a.path.localeCompare(b.path)).map((r) => r.path);
}
// how many more pages to write today, so that the stock lasts a few days
export const toWrite = ({ stock, daily, pace = PACE }) => (stock < pace.stockDays * daily ? Math.min(pace.writePerDay, Math.ceil(pace.stockDays * daily - stock)) : 0);

export function markLive(release, paths, today) {
  const id = loopCohortId(today);
  let cohort = release.cohorts.find((c) => c.id === id);
  if (!cohort) release.cohorts.push(cohort = { id, label: 'put out by the seo loop (seo/loop)', planned: today });
  cohort.released ??= today;
  for (const p of paths) release.pages[p] = { ...omit(release.pages[p] || {}, ['stock', 'score']), cohort: id, status: 'live', live_at: today };
  return release;
}
