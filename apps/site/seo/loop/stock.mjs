// new pages in two steps: written and checked pages wait in stock, and a paced number of them goes out each day. the
// stock is the page factory's queue (seo/factory-queue.json, when it is there) and what the loop wrote itself
import fs from 'node:fs';
import path from 'node:path';
import { frozen, lastInLane, evaluateGate, sliceSize } from '../jobs/release.mjs';
import { seoDir } from '../records.mjs';
import { addDays, daysBetween, omit, PACE } from './config.mjs';

const text = (v) => (typeof v === 'string' ? v : '');
// the queue, whatever its exact shape: a list, or a list under pages, queue or items. each entry says which page, the
// search it is for, volume, difficulty and whether it is ready
export function readQueue(file = path.join(seoDir, 'factory-queue.json')) {
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, 'utf8')), rows = Array.isArray(data) ? data : data.pages || data.queue || data.items || [];
  return rows.map((r) => ({ path: text(r.page) || text(r.path), q: (text(r.search) || text(r.target) || text(r.target_search) || text(r.keyword) || text(r.q)).toLowerCase(), volume: Number(r.volume) || 0, kd: Number(r.difficulty ?? r.kd ?? 30), type: text(r.type) || null, ready: r.ready === true || r.status === 'ready' }))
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
  const out = mine.filter((r) => r.state.live_at === today).length, biggest = Math.max(...release.cohorts.filter((c) => c.released).map((c) => records.filter((r) => r.state.cohort === c.id).length), 1);
  const room = sliceSize({ waiting: Math.max(0, daily - out), growth: { ...growth, caps: { ...growth.caps, per_day: Math.max(0, growth.caps.per_day - out) } }, indexedTotal: records.filter((r) => r.indexable && index[r.path]?.indexed).length, lastCohortSize: biggest });
  return { room, daily, share, why };
}

// approved pages that are not out: the factory's ready ones in its order, then the loop's own by demand
export function inStock({ records, release, queue }) {
  const held = new Set(release.cohorts.filter((c) => c.hold).map((c) => c.id)), by = new Map(records.map((r) => [r.path, r]));
  const waits = (r) => r && r.review?.status === 'approved' && ['draft', 'queued'].includes(r.state.status) && !held.has(r.state.cohort);
  const ready = queue.filter((q) => q.ready && waits(by.get(q.path))).map((q) => q.path);
  const own = records.filter((r) => waits(r) && r.state.stock === 'loop' && !ready.includes(r.path)).sort((a, b) => (b.state.score || 0) - (a.state.score || 0) || a.path.localeCompare(b.path)).map((r) => r.path);
  return [...ready, ...own];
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
