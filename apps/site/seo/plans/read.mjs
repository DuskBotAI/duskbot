// reading one value from one vendor page. seo/facts/plans.json holds every value with the page it came from and how to
// find it there: a number has a "read" pattern with one captured group, words are a quote that must still be on the page.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
// a page as one line of plain text, so a pattern does not depend on markup, link addresses or line breaks.
// format: markdown, html (tabs the markdown leaves out) or source (prices that sit in the page's own data)
export function flat(page, format = 'markdown') {
  let s = String(page || '');
  if (format === 'html') s = s.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');
  else if (format !== 'source') s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\]\((?:[^()]|\([^)]*\))*\)/g, ']').replace(/<br\s*\/?>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/[[\]\\*_`#⁠]/g, (c) => (c === '_' ? '_' : ''));
  if (format === 'source') s = s.replace(/`/g, '');
  return s.replace(/&(\w+);/g, (all, e) => ENTITIES[e] ?? all).replace(/[\u2010\u2011]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[\s ]+/g, ' ').replace(/ ([.,;])(?=\s|$)/g, '$1').trim();
}

export const isNumber = (entry) => typeof entry.value === 'number';
// comma: the page writes 1.234,56, as germany and brazil do
export const toNumber = (s, comma = false) => Number(comma ? String(s).replace(/\./g, '').replace(',', '.') : String(s).replace(/,/g, ''));

// what the page says for one entry: { found, value }. words are found or not found; they are never rewritten by a machine
export function readEntry(entry, text) {
  if (entry.read) {
    const m = new RegExp(entry.read, 'i').exec(text), value = m ? toNumber(m[1], entry.comma) : NaN;
    return Number.isFinite(value) ? { found: true, value } : { found: false };
  }
  const quote = flat(entry.quote ?? entry.value).toLowerCase();
  return text.toLowerCase().includes(quote) ? { found: true, value: entry.value } : { found: false };
}

// every value in the file that is read from a page, as { ref, entry }. an entry is an object with a value and a source
export function entries(plans) {
  const out = [];
  const walk = (node, at) => {
    if (!node || typeof node !== 'object') return;
    if ('value' in node) { if (node.source && node.value !== null) out.push({ ref: at.join('.'), entry: node }); return; }
    for (const [k, v] of Object.entries(node)) walk(v, [...at, k]);
  };
  walk(plans.vendors, []);
  // prices as another country sees them, for the pages in other languages (seo/languages): local.de.chatgpt.plus.month
  if (plans.local) walk(plans.local, ['local']);
  return out;
}

// a page is whole when it is long enough and still has the words that mark its top and its end
export function whole(source, text) {
  if (!text || text.length < (source.min || 400)) return 'the page came back empty or cut short';
  const gone = (source.must || []).filter((w) => !text.toLowerCase().includes(flat(w).toLowerCase()));
  // the words of the other view: a monthly switch that had not taken when the page was read
  const wrong = (source.not || []).find((w) => text.toLowerCase().includes(flat(w).toLowerCase()));
  if (wrong) return `the page still shows "${wrong}"`;
  return gone.length ? `the page no longer has "${gone[0]}"` : null;
}

// a key file that is named is the only one that counts, as everywhere in the loop. DUSK_PAID=0 (a rehearsal, a dry run) means no key at all
export function readerKey(env = process.env) {
  if (env.DUSK_PAID === '0') return '';
  if (env.NIMBLE_API_KEY && !env.DUSK_NIMBLE_KEY_FILE) return env.NIMBLE_API_KEY.trim();
  try { return fs.readFileSync(env.DUSK_NIMBLE_KEY_FILE || path.join(env.HOME || os.homedir(), '.config/nimble/key'), 'utf8').trim(); } catch { return ''; }
}
// vendors show prices by where the reader is, so every page is read as a visitor in the united states,
// unless the source names another country. a source with
// "click" shows its value only after that button is pressed (a monthly or yearly switch), so a real browser presses it
export async function fetchPage(source) {
  const key = readerKey();
  if (!key) throw new Error('no key: set NIMBLE_API_KEY, or name a file with one in DUSK_NIMBLE_KEY_FILE or write ~/.config/nimble/key (DUSK_PAID=0 leaves it alone)');
  const format = source.format || 'markdown', wire = format === 'source' ? 'html' : format;
  const res = await fetch('https://api.nimbleway.com/v2/extract', {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(75_000),
    body: JSON.stringify({ url: source.url, country: source.country || 'US', locale: source.locale || 'en-US', formats: [wire], ...(source.click ? { driver: 'vx10', render: true, browser_actions: [{ wait: 3000 }, { click: source.click }, { wait: 2500 }] } : { driver: 'max' }) }),
  });
  if (!res.ok) throw new Error(`the page reader answered ${res.status}`);
  const body = await res.json();
  if (body.status_code >= 400) throw new Error(`the page answered ${body.status_code}`);
  // a switch that was not pressed leaves the other price on the page, so its text is not what was asked for
  if (source.click && body.data?.browser_actions?.success !== true) throw new Error('the switch on the page could not be pressed');
  return flat(body.data?.[wire], format);
}
