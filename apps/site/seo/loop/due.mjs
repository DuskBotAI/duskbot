// what makes the loop put the site out although no page was written: links to pages that were taken back, and words that stopped being true on a day.
// pure: lists and days in, a decision out
import fs from 'node:fs';
import path from 'node:path';
import { addDays, daysBetween } from './config.mjs';

// many linked pages are missing from the live sitemap for the second time (was: what was missing before, from data-pages-held.json). the smaller list
// is taken when most of them are the ones that were missing then: another lot each day is a site in trouble, not a decision
export const sameLoss = (was, gone, today) => { if (!was || was.day >= today || !gone.length) return false; const before = new Set(was.gone); return gone.filter((p) => before.has(p)).length * 2 >= gone.length; };

// records with words that hold until a day, read as they are written. there are two ways to write it: "until" names the last day (records.mjs), and
// {{until 2027-01-04 words}} in a text the first day without them (plans/data.mjs)
export function endings(root) {
  const out = [];
  for (const type of fs.readdirSync(root)) for (const f of fs.readdirSync(path.join(root, type)).filter((x) => x.endsWith('.json'))) { const text = fs.readFileSync(path.join(root, type, f), 'utf8'), r = JSON.parse(text), days = [...(r.until || []).map((x) => x.day), ...[...text.matchAll(/\{\{until (\d{4}-\d{2}-\d{2}) /g)].map((m) => addDays(m[1], -1))]; for (const day of new Set(days)) out.push({ path: r.path, day }); }
  return out;
}
const keyOf = (e) => `${e.path} ${e.day}`;
// the ones that are over and were not put out for it yet. on the first run what ended more than two weeks ago is taken as done
export function ended(all, done, today) {
  const past = all.filter((e) => e.day < today), had = new Set(done || past.filter((e) => e.day < addDays(today, -14)).map(keyOf));
  return { due: [...new Set(past.filter((e) => !had.has(keyOf(e))).map((e) => e.path))], done: past.map(keyOf) };
}

// a page of these that is wrong on the live site after its deploy costs a deploy and a way back. once is enough: it is left out for four weeks and a person
// hears of it. when anything else is wrong too, the home page or a sample, it is the site that is ill and not these pages: none rests, and all go again.
// broken: { path: the day it failed }
export const REST = 28;
export const resting = (broken, today) => Object.fromEntries(Object.entries(broken || {}).filter(([, day]) => daysBetween(day, today) < REST));
export function afterFailure({ waiting, wrong, broken, today }) {
  const bad = wrong.every((p) => waiting.includes(p)) ? waiting.filter((p) => wrong.includes(p)) : []; return { bad, waiting: waiting.filter((p) => !bad.includes(p)), broken: { ...broken, ...Object.fromEntries(bad.map((p) => [p, today])) } };
}
// a page that was looked at after a good deploy is fine, whatever it was before
export const afterSuccess = ({ checked, broken }) => Object.fromEntries(Object.entries(broken).filter(([p]) => !checked.includes(p)));

// a page that rests is no reason to deploy
export const awake = (paths, broken) => paths.filter((p) => !broken[p]);
// when a deploy is put back, the commits of the run are undone, and so must be what it wrote down about them: that an offer's words are gone, that a small link
// list was taken, what a judgement taught. otherwise nobody does it again. what waits for a deploy (relinked, undeployed) has a rule of its own
export function rememberStart(state) { const files = ['ended.json', 'data-pages-held.json'].map((f) => [f, state.read(f, null)]), lessons = state.readText('lessons.md', ''); return () => { for (const [f, v] of files) state.write(f, v); state.writeText('lessons.md', lessons); }; }
