// tiny static server for the dusk.bot placeholder sites. zero deps.
// usage: node server.js <site>   (serves public/<site>/ on process.env.PORT)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { openStore } from './waitlist-store.js';
import { openMongoStore } from './waitlist-mongo.js';
import { emailFromToken } from './unsubscribe.js';
import { serveMirrored, serveVoiceModel } from './release-mirror.js';
import { createStatus } from './status/index.js';
import { createCatalog } from './catalog/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = process.argv[2] || 'landing';
if (!/^[a-z0-9-]+$/.test(site)) throw new Error(`bad site name ${site}`);
const root = path.join(here, 'public', site);
// a one-page site (the waitlist on dusk.bot before launch): every page address that is not there goes home
const HOME_ONLY = process.env.DUSK_HOME_ONLY === '1';
// a staging copy (preview) is never indexed: search engines only see dusk.bot
const NO_INDEX = process.env.DUSK_NO_INDEX === '1';
if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`no such site: ${root}`);
const port = Number(process.env.PORT) || 3000;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.sha256': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function resolveFile(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }
  // a name that starts with _ is the build's note to this server (the redirects), not something to serve
  if (rel.includes('\0') || rel === '/_redirects.json' || rel === '/_gone.json' || rel === '/_status.json' || rel === '/_shell.json') return null;
  let file = path.join(root, path.normalize(rel));
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  if (statOf(file)?.isDirectory()) file = path.join(file, 'index.html');
  return statOf(file)?.isFile() ? file : null;
}

// throwIfNoEntry covers only ENOENT; a name too long for the disk (ENAMETOOLONG) or a file used as a folder still throws
function statOf(file) {
  try { return fs.statSync(file, { throwIfNoEntry: false }); } catch { return undefined; }
}

// what is served for a program or a person to download rather than read as a page
const isDownload = (urlPath) => /^\/(releases|install-mac)(\/|$)|\.(sh|sha256|json|tgz|dmg|exe|msi|deb|rpm|appimage|apk)$|\/SHA256SUMS$/i.test(urlPath)
  || (/\.txt$/i.test(urlPath) && !/^\/(robots|llms)\.txt$/.test(urlPath));

// seo pages taken down for good (seo/release.json status pruned, with nowhere to send people), listed by the build in
// _gone.json and answered 410 so search engines drop them; read again when it changes
let gone = { at: 0, set: new Set() };
function isGone(urlPath) {
  const file = path.join(root, '_gone.json'), at = fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs || 0;
  if (at !== gone.at) { try { gone = { at, set: new Set(at ? JSON.parse(fs.readFileSync(file, 'utf8')) : []) }; } catch { gone = { at, set: new Set() }; } }
  return gone.set.has(urlPath.length > 1 ? urlPath.replace(/\/+$/, '').toLowerCase() : urlPath);
}

// an assistant that asks for markdown first gets the page's markdown copy (build-pages.mjs writes one beside every page)
function wantsMarkdown(req) {
  const q = {};
  for (const part of String(req.headers.accept || '').split(',')) {
    const [type, ...params] = part.trim().toLowerCase().split(/\s*;\s*/);
    q[type] = Number(params.find((p) => p.startsWith('q='))?.slice(2) ?? 1);
  }
  return (q['text/markdown'] || 0) > 0 && q['text/markdown'] >= (q['text/html'] || 0);
}

// short and old addresses the build listed in _redirects.json, each with the page that answers it; read again when it changes
let redirects = { at: 0, map: {} };
function redirectFor(urlPath) {
  const file = path.join(root, '_redirects.json'), at = fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs || 0;
  if (at !== redirects.at) { try { redirects = { at, map: at ? JSON.parse(fs.readFileSync(file, 'utf8')) : {} }; } catch { redirects = { at, map: {} }; } }
  const key = urlPath.length > 1 ? urlPath.replace(/\/+$/, '').toLowerCase() : urlPath;
  return Object.hasOwn(redirects.map, key) ? redirects.map[key] : null;
}

// the waitlist (landing only): POST /api/waitlist takes {email, source?, ref?, website?}, GET /api/waitlist/count.
// signups go to mongodb (waitlist-mongo.js) when MONGODB_URI is set (database MONGODB_DB, default dusk); otherwise to
// waitlist-store.js, a jsonl file at DUSK_WAITLIST_FILE (default data/waitlist.jsonl here)
const waitlistFile = path.resolve(here, process.env.DUSK_WAITLIST_FILE || 'data/waitlist.jsonl');
if (waitlistFile.startsWith(path.join(here, 'public') + path.sep)) throw new Error('DUSK_WAITLIST_FILE must not be inside public/');
const store = site !== 'landing' ? null
  : process.env.MONGODB_URI ? openMongoStore(process.env.MONGODB_URI, process.env.MONGODB_DB || 'dusk') : openStore(waitlistFile);
if (store) console.log(`waitlist: stored in ${process.env.MONGODB_URI ? 'mongodb' : 'a jsonl file'}`);
// the "is it down" pages (status/): one poller in this process, and a history file beside the waitlist's so a deploy keeps it
// (DUSK_STATUS_DIR moves it). DUSK_STATUS=0 turns the live part off and the built pages stand as they are; "still" shows
// what is on disk and asks nobody (the checks and tests)
const statusMode = process.env.DUSK_STATUS || '1';
const statusDir = path.resolve(here, process.env.DUSK_STATUS_DIR || path.dirname(waitlistFile));
if (`${statusDir}${path.sep}`.startsWith(path.join(here, 'public') + path.sep)) throw new Error('DUSK_STATUS_DIR must not be inside public/');
// the pages made from data (catalog/), each family in a thread of its own. only with a DUSK_CATALOG_DIR, which deploy.sh sets, so a
// test or a server started by hand never asks thousands of companies how they are. DUSK_CATALOG=0 is as if they never existed, "still"
// shows what is on disk and asks nobody; a STOP file in DUSK_CATALOG_DIR turns them off while the server runs
const catalogMode = process.env.DUSK_CATALOG_DIR ? process.env.DUSK_CATALOG || '1' : '0', catalogDir = path.resolve(here, process.env.DUSK_CATALOG_DIR || 'data/catalog');
if (`${catalogDir}${path.sep}`.startsWith(path.join(here, 'public') + path.sep)) throw new Error('DUSK_CATALOG_DIR must not be inside public/');
let catalog = null;
if (site === 'landing' && !HOME_ONLY && catalogMode !== '0') try { catalog = createCatalog({ dir: catalogDir, root, siteData: statusDir, poll: catalogMode !== 'still', news: process.env.DUSK_CATALOG_NEWS === '1' && !NO_INDEX, named: process.env.DUSK_CATALOG_FAMILIES?.split(',') || null }); } catch (err) { console.error(`catalog: could not be set up (${err.message}); the site goes on without it`); }
const isItDown = site !== 'landing' || HOME_ONLY || statusMode === '0' ? null : createStatus({ root, dir: statusDir, file: NO_INDEX ? 'ai-status-preview.json' : 'ai-status.json', sitemapIndex: (xml) => catalog?.sitemapIndex(xml) ?? xml, more: () => Boolean(catalog?.has('status')) });
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const JUNK = new Set(['mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'grr.la', '10minutemail.com', 'temp-mail.org',
  'tempmail.com', 'tempmail.dev', 'yopmail.com', 'trashmail.com', 'getnada.com', 'dispostable.com', 'throwawaymail.com', 'maildrop.cc',
  'fakeinbox.com', 'mailnesia.com', 'mintemail.com', 'example.com', 'example.org', 'example.net', 'test.com']);
const WAIT_MSG = {
  bad_email: "that doesn't look like an email address. check it for a typo and try again.",
  junk_email: "throwaway inboxes can't join. use one you'll still check when we write.",
  too_many: 'too many tries from here. wait a minute and try again.',
  too_many_today: 'a lot of people joined from this network today. try again tomorrow.',
  too_large: 'that request was too big. reload the page and try again.',
  bad_request: 'something was off with that request. reload the page and try again.',
  not_json: 'this address only takes json.',
  server: "we couldn't save that just now. try again in a minute.",
};
// twenty tries a minute per address (people share one behind carrier nat or an office); behind cloudflare the visitor is in CF-Connecting-IP, else nginx's X-Real-IP (this server only listens on loopback)
const tries = new Map();
function tooMany(ip) {
  const now = Date.now(), recent = (tries.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now); tries.set(ip, recent);
  if (tries.size > 5000) for (const [k, v] of tries) if (now - v[v.length - 1] > 60_000) tries.delete(k);
  return recent.length > 20;
}
// and a generous day's cap on new joins per network (DUSK_WAITLIST_PER_IP_DAY, default 200), so a script cannot fill the list
// with made-up addresses; an ipv6 caller counts by its /64. the count starts over each utc day
const PER_DAY = Math.max(1, Number(process.env.DUSK_WAITLIST_PER_IP_DAY) || 200);
let joins = { day: '', map: new Map() };
function netOf(ip) {
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4 || !ip.includes(':')) return v4 ? v4[1] : ip;
  const [head, tail] = ip.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const groups = tail === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t];
  return `${groups.slice(0, 4).map((g) => parseInt(g || '0', 16).toString(16)).join(':')}::/64`;
}
function joinsToday(ip) {
  const day = new Date().toISOString().slice(0, 10);
  if (joins.day !== day || joins.map.size > 100_000) joins = { day, map: new Map() };
  return { key: netOf(ip), get count() { return joins.map.get(this.key) || 0; }, add() { joins.map.set(this.key, this.count + 1); } };
}
// a new signup also goes on the brevo list when BREVO_API_KEY and BREVO_WAITLIST_LIST_ID are set. fire and forget:
// network errors, 429 and 5xx are retried twice, other answers are final; failures only log, never the email
function addToBrevo(email, meta, attempt = 0) {
  const key = process.env.BREVO_API_KEY, list = Number(process.env.BREVO_WAITLIST_LIST_ID);
  if (!key || !list) return;
  const attributes = { POSITION: meta.position, SIGNED_UP_AT: new Date().toISOString().slice(0, 10) };
  if (meta.source) attributes.SOURCE = meta.source;
  const retry = (why) => {
    if (attempt < 2) return void setTimeout(() => addToBrevo(email, meta, attempt + 1), 1000 * 3 ** attempt).unref();
    console.warn(`waitlist: brevo gave up on #${meta.position} (${why})`);
  };
  fetch('https://api.brevo.com/v3/contacts', {
    method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email, listIds: [list], updateEnabled: true, attributes }),
  }).then((r) => {
    if (r.ok) return;
    if (r.status === 429 || r.status >= 500) return retry(r.status);
    console.warn(`waitlist: brevo answered ${r.status} for #${meta.position}`);
  }, (err) => retry(err.name));
}
const clean = (v, max = 64) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max).replace(/[^\w .:/@-]/g, '') || null : null);
// browsers check a page on every load; the edge may answer for 5 minutes and keep serving the old copy for a day while it
// fetches the new one. cloudflare caches html only under a cache rule that respects origin headers (s-maxage)
const PAGE_CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';
const sendJson = (res, status, data, extra = {}) => { const body = JSON.stringify(data); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body), ...extra }); res.end(body); };
const fail = (res, status, error) => sendJson(res, status, { ok: false, error, message: WAIT_MSG[error] });

function waitlist(req, res, urlPath) {
  if (urlPath === '/api/waitlist/count') {
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok: false, error: 'method' }, { Allow: 'GET, HEAD' });
    return store.count().then((count) => sendJson(res, 200, { count }, { 'Cache-Control': 'public, max-age=60' }), (err) => { console.error('waitlist: count failed:', err?.codeName || err?.message); return fail(res, 500, 'server'); });
  }
  if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'method' }, { Allow: 'POST' });
  const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || req.socket.remoteAddress || '');
  if (tooMany(ip)) return fail(res, 429, 'too_many');
  if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) { req.resume(); return fail(res, 415, 'not_json'); }
  if (Number(req.headers['content-length']) > 2048) { res.setHeader('Connection', 'close'); req.resume(); return fail(res, 413, 'too_large'); }
  const chunks = []; let size = 0, done = false;
  req.on('data', (c) => {
    if (done) return;
    size += c.length;
    if (size > 2048) { done = true; res.setHeader('Connection', 'close'); fail(res, 413, 'too_large'); req.resume(); return; }
    chunks.push(c);
  });
  req.on('end', async () => {
    if (done) return;
    done = true;
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return fail(res, 400, 'bad_request'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(res, 400, 'bad_request');
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !EMAIL.test(email) || email.split('@')[0].length > 64) return fail(res, 400, 'bad_email');
    if (JUNK.has(email.split('@')[1])) return fail(res, 400, 'junk_email');
    // a filled honeypot is a form-filling robot: it hears yes and nothing is kept
    if (typeof body.website === 'string' && body.website.trim()) return sendJson(res, 200, { ok: true, position: (await store.count()) + 1 });
    const today = joinsToday(ip);
    if (today.count >= PER_DAY) return fail(res, 429, 'too_many_today');
    const ua = req.headers['user-agent'] ? createHash('sha256').update(String(req.headers['user-agent'])).digest('hex').slice(0, 12) : null;
    const meta = { source: clean(body.source), ref: clean(body.ref), ua };
    try {
      const { position, existing } = await store.add(email, meta);
      if (!existing) today.add();
      if (!existing) { console.log(`waitlist: #${position} joined${meta.source ? ` from ${meta.source}` : ''}`); addToBrevo(email, { ...meta, position }); }
      sendJson(res, existing ? 200 : 201, { ok: true, position, already: existing });
    } catch (err) {
      console.error(`waitlist: could not save (${err.code || err.name})`);
      fail(res, 500, 'server');
    }
  });
  req.on('error', () => { done = true; });
}

// /unsubscribe?t=<token> from the news emails: GET shows a page, POST is the one-click answer to List-Unsubscribe-Post
// (rfc 8058). both mark the waitlist entry unsubscribed; nothing is deleted
const UNSUB_SECRET = process.env.DUSK_UNSUBSCRIBE_SECRET || '';
if (store && !UNSUB_SECRET) console.warn('unsubscribe: DUSK_UNSUBSCRIBE_SECRET is not set, every link reads as invalid');
const htmlEsc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function unsubscribePage(title, text) {
  const shell = resolveFile('/404.html');
  const section = `<section class="lost wrap">\n  <h1>${htmlEsc(title)}</h1>\n  <p>${htmlEsc(text)}</p>\n  <p class="actions"><a class="btn dark" href="/">go home</a></p>\n</section>`;
  if (shell) {
    const page = fs.readFileSync(shell, 'utf8');
    const out = page.replace(/<title>[^<]*<\/title>/, `<title>${htmlEsc(title)} / dusk bot</title>`)
      .replace(/<section class="lost wrap">[\s\S]*?<\/section>/, section);
    if (out !== page) return out;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${htmlEsc(title)} / dusk bot</title><link rel="stylesheet" href="/site.css"></head><body><main id="main" class="inner">${section}</main></body></html>`;
}
async function unsubscribe(req, res) {
  const post = req.method === 'POST';
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD, POST', 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('method not allowed\n'); }
  if (post) req.resume();
  const answer = (status, title, text) => {
    const body = post ? `${title}\n` : unsubscribePage(title, text);
    res.writeHead(status, { 'Content-Type': post ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Content-Length': Buffer.byteLength(body) });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  const email = emailFromToken(UNSUB_SECRET, new URL(req.url || '/', 'http://x').searchParams.get('t'));
  const invalid = () => answer(400, "This unsubscribe link doesn't work.", "It may have been cut short. Open it again from the email, or write to hello@dusk.bot and we'll take you off the list.");
  if (!email) return invalid();
  if (req.method === 'HEAD') return answer(200, "You're unsubscribed from dusk bot news.", '');
  try {
    const { found } = await store.unsubscribe(email);
    if (!found) return invalid();
    console.log('unsubscribe: one entry marked');
    answer(200, "You're unsubscribed from dusk bot news.", "We won't send you any more news emails.");
  } catch (err) {
    console.error(`unsubscribe: could not save (${err.code || err.name})`);
    answer(500, "We couldn't do that just now.", 'Try the link again in a minute, or write to hello@dusk.bot.');
  }
}

// text is gzipped once per file version and kept in memory
const zips = new Map();
function zipped(file, body) {
  const key = `${file}:${fs.statSync(file).mtimeMs}`;
  if (!zips.has(key)) zips.set(key, zlib.gzipSync(body, { level: 9 }));
  return zips.get(key);
}

// the ?v= stamp build-pages.mjs puts on an asset url: the first 8 hex of the sha256 of its content
const stampOf = (url) => /[?&]v=([0-9a-f]{8})\b/.exec(url || '')?.[1] ?? null;
const stamps = new Map();
function contentStamp(file, body) {
  const key = `${file}:${body.length}:${fs.statSync(file).mtimeMs}`;
  if (!stamps.has(key)) stamps.set(key, createHash('sha256').update(body).digest('hex').slice(0, 8));
  return stamps.get(key);
}

function handle(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (NO_INDEX) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  // the installers, checksums, release files and json are downloads, not pages: they stay fetchable, never in search
  else if (isDownload((req.url || '/').split('?')[0])) res.setHeader('X-Robots-Tag', 'noindex');
  // /explore/ holds design boards that set positions and colours through style attributes
  const explore = (req.url || '').startsWith('/explore/');
  // cloudflare's edge injects its web analytics beacon into every page; allow just that script and where it reports
  // 'inline-speculation-rules' lets site.js add the prerender rules and nothing else inline
  const beacon = "script-src 'self' 'inline-speculation-rules' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com";
  res.setHeader('Content-Security-Policy', explore
    ? `default-src 'self'; ${beacon}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'`
    : `default-src 'self'; ${beacon}; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'`);
  res.setHeader('X-Frame-Options', 'DENY');
  if (store && /^\/api\/waitlist(\/count)?$/.test((req.url || '/').split('?')[0])) return waitlist(req, res, (req.url || '/').split('?')[0]);
  if (store && (req.url || '/').split('?')[0] === '/unsubscribe') return unsubscribe(req, res);
  if (isItDown?.handle(req, res, (req.url || '/').split('?')[0], { markdown: wantsMarkdown(req), ip: netOf(String(req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || req.socket.remoteAddress || '')) })) return;
  const asked = (req.url || '/').split('?')[0];
  // an address the site itself sends on (/status/claude to /is-claude-down) stays that way whatever becomes of the catalog
  // every page's footer names it, so with the catalog switched off it leads to the page that is always there
  if (!catalog && site === 'landing' && !HOME_ONLY && asked === '/status/all') { res.writeHead(302, { Location: '/status', 'Cache-Control': 'no-store' }); return res.end(); }
  if (catalog?.takes(asked) && !redirectFor(asked)) return catalog.handle(req, res, asked, { markdown: wantsMarkdown(req) }).then((done) => (done ? undefined : files(req, res)));
  return files(req, res);
}

// everything the build wrote, and the site's own answer for an address nobody has
function files(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('method not allowed\n');
  }
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end('ok\n');
  }
  if (NO_INDEX && urlPath === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
    return res.end('User-agent: *\nDisallow: /\n');
  }
  if (serveMirrored(req, res, urlPath) || serveVoiceModel(req, res, urlPath)) return;
  // curl -fsSL https://dusk.bot/install-mac | sh: the mac installer has a short address
  let file = resolveFile(urlPath === '/install-mac' ? '/install-mac.sh' : urlPath), status = 200;
  // a page has one address, without the slash at its end
  if (file && urlPath.length > 1 && urlPath.endsWith('/') && file.endsWith('index.html')) {
    res.writeHead(308, { Location: urlPath.replace(/\/+$/, '') + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''), 'Cache-Control': 'public, max-age=300' });
    return res.end();
  }
  if (!file && HOME_ONLY && !/\.[a-z0-9]{1,5}$/i.test(urlPath)) {
    // the query rides along, so /join?ref=x still says who sent you
    res.writeHead(302, { Location: '/' + ((req.url || '').includes('?') ? req.url.slice(req.url.indexOf('?')) : ''), 'Cache-Control': 'no-store' });
    return res.end();
  }
  if (!file) {
    const to = redirectFor(urlPath);
    // the query rides along, so /join?ref=x still says who sent you
    const q = (req.url || '').includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    if (to) { res.writeHead(308, { Location: q && !to.includes('?') ? to.replace(/(#.*)?$/, `${q}$1`) : to, 'Cache-Control': 'public, max-age=300' }); return res.end(); }
    // a page that is not there gets the site's own not-found page; a missing file gets a plain answer
    file = /\.[a-z0-9]{1,5}$/i.test(urlPath) ? null : resolveFile('/404.html');
    status = isGone(urlPath) ? 410 : 404;
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('not found\n');
    }
  }
  let asked = false;
  if (status === 200 && file.endsWith('index.html') && wantsMarkdown(req)) {
    const copy = resolveFile(urlPath === '/' ? '/index.md' : `${urlPath}.md`);
    if (copy) { file = copy; asked = true; }
  }
  // a markdown copy is the same page in another form: search engines index the page itself
  if (file.endsWith('.md')) {
    const page = file.slice(root.length, -3).split(path.sep).join('/');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Link', `<https://dusk.bot${page === '/index' ? '/' : page}>; rel="canonical"`);
  }
  let body = fs.readFileSync(file);
  // apple reads the universal link file as json, and it has no extension
  const type = urlPath === '/.well-known/apple-app-site-association' ? 'application/json' : TYPES[path.extname(file)] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    // the installer, its checksum and the update manifest must never be served stale after a refresh; a url
    // stamped with its content hash never changes, so it can be kept for good. pages are checked on every load too, so
    // a deploy shows at once instead of after a cached page (and the old asset hashes it points at) runs out
    // only when the stamp is this file's own: a page from before a deploy asking for its old stamp gets today's file, and
    // that must not be kept for a year under the old address (a browser or the edge would then mix two builds)
    'Cache-Control': status >= 400 || asked ? 'no-store' : /\.(sh|sha256|json)$/.test(file) ? 'no-cache' : file.endsWith('.html') ? PAGE_CACHE : stampOf(req.url) ? (stampOf(req.url) === contentStamp(file, body) ? 'public, max-age=31536000, immutable' : 'no-cache') : file.endsWith('.woff2') ? 'public, max-age=86400' : 'public, max-age=300',
  };
  // the installer, its checksum and the model list are checked on every use: an unchanged one answers 304 to its tag
  if (status === 200 && /\.(sh|sha256|json)$/.test(file)) {
    const etag = `W/"${contentStamp(file, body)}"`;
    headers.ETag = etag;
    if (String(req.headers['if-none-match'] || '').split(',').some((tag) => tag.trim() === etag)) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': headers['Cache-Control'] });
      return res.end();
    }
  }
  if (/^text\/|svg|json/.test(type) && body.length > 1024) {
    headers.Vary = file.endsWith('.html') || asked ? 'Accept, Accept-Encoding' : 'Accept-Encoding';
    if (/\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { body = zipped(file, body); headers['Content-Encoding'] = 'gzip'; }
  }
  // mail clients fetch the email fonts from another origin
  if (urlPath.startsWith('/email/')) headers['Access-Control-Allow-Origin'] = '*';
  headers['Content-Length'] = body.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

// one request that throws answers 500 and is logged; it never takes the site down for everyone
function failed(req, res, error) {
  console.error(`request failed: ${req.method} ${(req.url || '/').split('?')[0].slice(0, 120)} (${error?.code || error?.name || 'error'})`);
  if (res.headersSent) return res.destroy();
  res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('something went wrong\n');
}

const server = http.createServer((req, res) => {
  try { Promise.resolve(handle(req, res)).catch((error) => failed(req, res, error)); } catch (error) { failed(req, res, error); }
});

server.listen(port, '127.0.0.1', () => { console.log(`dusk ${site} on 127.0.0.1:${port}`); if (statusMode === 'still') isItDown?.poller.load(); else isItDown?.start(); catalog?.start(); });
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { const saved = Promise.all([isItDown?.stop(), catalog?.stop()]); server.close(() => Promise.resolve(saved).finally(() => process.exit(0))); });
