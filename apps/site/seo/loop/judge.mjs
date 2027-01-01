// did a change work? 14 and 28 days after it went live its page is held against itself before, and against what happened
// in the same days to pages of the same kind nobody touched, so a good or bad week for the whole site does not count
import { addDays, daysBetween, JUDGE_DAYS, LAG_DAYS } from './config.mjs';

const SURE = 1.64, MATTERS = Math.log(1.15);

// which look is due: 14, 28 or none. search console's last days are not final yet, so each look waits for them
export function dueLook(entry, today) {
  if (!entry.live_at || entry.verdict || entry.kind === 'merge') return null;
  const age = daysBetween(entry.live_at, today) - LAG_DAYS;
  if (age >= JUDGE_DAYS[1]) return JUDGE_DAYS[1];
  return age >= JUDGE_DAYS[0] && !entry.looked ? JUDGE_DAYS[0] : null;
}
export const windows = (entry, days) => ({ before: [addDays(entry.live_at, -days), addDays(entry.live_at, -1)], after: [addDays(entry.live_at, 1), addDays(entry.live_at, days)] });

// pages of the same type that no change touched in either window; every untouched page when that is too few to mean much
export function untouched({ entry, records, ledger, days }) {
  const { before, after } = windows(entry, days);
  const busy = new Set(ledger.filter((e) => e !== entry && [e.live_at, e.reverted_at].some((d) => d && d >= before[0] && d <= after[1])).flatMap((e) => [e.path, ...(e.from || [])]));
  const free = records.filter((r) => r.indexable && r.path !== entry.path && !busy.has(r.path) && r.state.live_at < before[0]), type = records.find((r) => r.path === entry.path)?.type;
  const same = free.filter((r) => r.type === type);
  return (same.length >= 5 ? same : free).map((r) => r.path);
}

const total = (pages, paths) => paths.reduce((n, p) => ({ clicks: n.clicks + (pages[p]?.clicks || 0), impressions: n.impressions + (pages[p]?.impressions || 0) }), { clicks: 0, impressions: 0 });

// how far the page moved beyond the others, and how sure that is. views come in bursts, so they count as a tenth
function moved(b, a, cb, ca, burst) {
  const n = (x) => x + 0.5;
  const lift = Math.log(n(a) / n(b)) - Math.log(n(ca) / n(cb)), noise = Math.sqrt(burst / n(a) + burst / n(b) + burst / n(ca) + burst / n(cb));
  return { lift, sure: lift / noise };
}

export function judge({ entry, before, after, others, indexed, last }) {
  const b = total(before, [entry.path]), a = total(after, [entry.path]), cb = total(before, others), ca = total(after, others);
  const numbers = { clicks: [b.clicks, a.clicks], views: [b.impressions, a.impressions], others_clicks: [cb.clicks, ca.clicks], others_views: [cb.impressions, ca.impressions] };
  if (entry.kind === 'link') return { verdict: indexed ? 'won' : last ? 'lost' : null, numbers };
  if (entry.kind === 'new') return { verdict: a.clicks > 0 || (indexed && a.impressions >= 20) ? 'won' : last && (!indexed || !a.impressions) ? 'lost' : last ? 'unclear' : null, numbers };
  let m;
  if (entry.kind === 'retitle') {
    if (Math.min(b.impressions, a.impressions) < 100) return { verdict: last ? 'unclear' : null, numbers };
    // the share of people who click, so a change in how often it is shown does not count
    const share = (x) => (x.impressions ? x.clicks / x.impressions : 0), now = a.clicks, then = share(b) * a.impressions;
    m = moved(then, now, share(cb) * ca.impressions, ca.clicks, 1);
  } else if (a.clicks + b.clicks >= 20) m = moved(b.clicks, a.clicks, cb.clicks, ca.clicks, 1);
  else if (a.impressions + b.impressions >= 100) m = moved(b.impressions, a.impressions, cb.impressions, ca.impressions, 10);
  else return { verdict: last ? 'unclear' : null, numbers };
  const verdict = m.sure >= SURE && m.lift >= MATTERS ? 'won' : m.sure <= -SURE && m.lift <= -MATTERS ? 'lost' : last ? 'unclear' : null;
  return { verdict, numbers: { ...numbers, times: +Math.exp(m.lift).toFixed(2) } };
}

export const reverts = (entry, verdict) => verdict === 'lost' && ['improve', 'retitle', 'answer'].includes(entry.kind);

export function lesson(entry, { verdict, numbers }, type, today) {
  const beside = numbers.times ? `, ${numbers.times} times what untouched pages did` : '';
  return `- ${today} ${verdict}: ${entry.kind} on a ${type} page (${entry.path}). ${entry.note || 'no note'} [clicks ${numbers.clicks.join(' to ')}, views ${numbers.views.join(' to ')}${beside}]`;
}
// newest last; the writer reads all of it, so it stays short. unclear ones go first when room runs out
export function addLesson(text, line, most = 60) {
  const lines = [...text.split('\n').filter((l) => l.startsWith('- ')), line.replace(/\s+/g, ' ').slice(0, 420)];
  while (lines.length > most) { const dull = lines.findIndex((l) => / unclear: /.test(l)); lines.splice(dull < 0 ? 0 : dull, 1); }
  return `what past changes did, oldest first\n${lines.join('\n')}\n`;
}
