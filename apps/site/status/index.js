// the live half of the "is it down" pages. build-pages.mjs writes each one as a whole page with no answer in it yet; this
// puts the answer in from memory, so a visit costs one string and never waits for a feed. if anything here fails, the
// page the build wrote is served as it is
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createPoller } from './poller.js';
import { SERVICES, byId, byPath } from './catalog.js';
import { incidentsFor } from './compute.js';
import { serviceBody, hubBody, serviceJson, hubJson, rss, badge, revOf, SITE } from './render.js';
import { pageMarkdown } from '../seo/page-markdown.mjs';

export const HUB = '/status';
const PER_MINUTE = 120;
// a copy at the edge is at most this old: short enough that "up" is never kept through an outage
const PAGE_CACHE = 'public, max-age=0, s-maxage=20, stale-while-revalidate=20, stale-if-error=60';
const DATA_CACHE = 'public, max-age=30, s-maxage=30, stale-while-revalidate=30, stale-if-error=60';
// a file ending in .svg is one cloudflare keeps by itself and hands browsers for 4 hours, so a badge says it is private
const BADGE_CACHE = 'private, max-age=30';
const FILE = /^\/status(?:\/([a-z-]{2,20}))?\.(json|xml|svg)$/;

export function createStatus({ root, dir, file, fetch, now = Date.now, log = console, every, sitemapIndex = (xml) => xml, more = () => false } = {}) {
  const poller = createPoller({ dir, file, fetch, now, log, every });
  let art = null, pictures = '';
  const shells = new Map(), kept = new Map(), asks = new Map();

  function artNow() {
    const f = path.join(root, '_status.json'), at = fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs || 0;
    if (`${at}` !== pictures) { art = at ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; pictures = `${at}`; }
    return art;
  }
  function shell(at) {
    const f = path.join(root, at, 'index.html'), when = fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs;
    if (!when) return null;
    if (shells.get(at)?.when !== when) {
      const html = fs.readFileSync(f, 'utf8'), a = html.indexOf('<!--st-->'), b = html.indexOf('<!--/st-->');
      shells.set(at, { when, head: a < 0 || b < a ? null : html.slice(0, a), tail: html.slice(b), title: /<title>([^<]*)/.exec(html)?.[1] || '', description: /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || '' });
    }
    const s = shells.get(at);
    return s.head ? s : null;
  }
  const viewOf = (s) => poller.view(s);
  const all = () => Object.fromEntries(SERVICES.map((s) => [s.id, viewOf(s)]));
  // the page with all of them is only as fresh as its oldest answer
  const oldest = (views) => { const t = Object.values(views).map((v) => v.checkedAt).filter(Boolean); return t.length ? Math.min(...t) : null; };
  // the last time something was said about a service, for the sitemap: a notice, a word in it, or its end
  const movedAt = (s) => { const src = poller.sourceFor(s); let t = 0; for (const i of incidentsFor(s, src.incidents)) for (const x of [i.at, i.end, i.updates?.[0]?.at]) if (x && x <= now() && x > t) t = x; return t; };

  // one answer is made for each round of checks and kept until the next, whole and zipped
  function keep(key, make) {
    // the minute is part of it: "we can't tell" has to appear even when no check ever finishes
    const mark = `${poller.rev}:${Math.floor(now() / 60_000)}:${pictures}:${more()}`, was = kept.get(key);
    if (was?.mark === mark) return was;
    const text = make();
    if (text === null) return null;
    const body = Buffer.from(text), entry = { mark, body, zip: body.length > 900 ? zlib.gzipSync(body, { level: 6 }) : null, tag: `W/"${key.length.toString(36)}${hash(text)}"` };
    kept.set(key, entry);
    return entry;
  }
  const hash = (t) => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

  function html(at) {
    const s = byPath.get(at), sh = shell(at), a = artNow();
    if (!sh || !a) return null;
    const views = all(), t = now(), body = s ? serviceBody(a, s, views[s.id], poller.sourceFor(s), { now: t, since: poller.since, all: views }) : hubBody(a, views, { now: t, since: poller.since, sourceFor: poller.sourceFor, checkedAt: oldest(views), more: more() });
    const moved = s ? movedAt(s) : Math.max(...SERVICES.map(movedAt));
    return `${moved ? sh.head.replace(/"dateModified":"([^"]*)"/, (all_, was) => (new Date(moved).toISOString() > was ? `"dateModified":"${new Date(moved).toISOString().slice(0, 19)}Z"` : all_)) : sh.head}<!--st-->${body}${sh.tail}`;
  }
  const markdown = (at) => { const page = html(at), sh = shell(at), un = (v) => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); return page && pageMarkdown(page, { url: SITE + at, title: un(sh.title), description: un(sh.description), base: SITE }); };
  function data(id, kind) {
    const s = id ? byId.get(id) : null, t = now();
    if (id && !s) return null;
    if (kind === 'svg') return s ? badge(s, viewOf(s)) : null;
    if (kind === 'json') return `${JSON.stringify(s ? serviceJson(s, viewOf(s), poller.sourceFor(s), { now: t, since: poller.since }) : (() => { const v = all(); return hubJson(v, { checkedAt: oldest(v) }); })())}\n`;
    const entries = (s ? [s] : SERVICES).flatMap((x) => incidentsFor(x, poller.sourceFor(x).incidents.slice(0, 80)).filter((i) => i.kind !== 'maintenance' && !i.planned).map((i) => ({ s: x, i })));
    return rss(entries, { title: s ? `${s.name} status` : 'ai status', path: `/status${s ? `/${s.id}` : ''}.xml`, page: s ? s.path : HUB });
  }
  function sitemap(at) {
    const f = path.join(root, at);
    if (!fs.statSync(f, { throwIfNoEntry: false })?.isFile()) return null;
    const day = (t) => new Date(t).toISOString().slice(0, 10), later = (was, t) => (t && day(t) > was ? day(t) : was), xml = fs.readFileSync(f, 'utf8'), top = Math.max(0, ...SERVICES.map(movedAt));
    return xml.replace(at === '/sitemap.xml' ? /(<loc>[^<]*\/sitemaps\/(status)\.xml<\/loc><lastmod>)([^<]*)/g : /(<loc>https:\/\/[^/<]+([^<]*)<\/loc><lastmod>)([^<]*)/g, (_, lead, p, was) => lead + later(was, at === '/sitemap.xml' || p === HUB ? top : byPath.has(p) ? movedAt(byPath.get(p)) : 0));
  }

  function tooMany(ip) {
    const minute = Math.floor(now() / 60_000);
    if (asks.minute !== minute || asks.size > 20_000) { asks.clear(); asks.minute = minute; }
    const n = (asks.get(ip) || 0) + 1; asks.set(ip, n);
    return n > PER_MINUTE;
  }
  function send(req, res, entry, type, cache, extra = {}) {
    const headers = { 'Content-Type': type, 'Cache-Control': cache, ETag: entry.tag, Vary: 'Accept-Encoding', ...extra };
    if (String(req.headers['if-none-match'] || '').split(',').some((t) => t.trim() === entry.tag)) { res.writeHead(304, headers); res.end(); return true; }
    let body = entry.body;
    if (entry.zip && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { body = entry.zip; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers); res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  }
  const isPage = (p) => p === HUB || byPath.has(p);

  // true when it answered; false leaves the request to the static site
  function handle(req, res, urlPath, { markdown: wants = false, ip = '' } = {}) {
    try {
      const m = FILE.exec(urlPath);
      if (m) {
        // these are for other people's pages and scripts, so any site may read them
        res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); res.setHeader('X-Robots-Tag', 'noindex');
        if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Max-Age': '86400' }); res.end(); return true; }
        if (req.method !== 'GET' && req.method !== 'HEAD') return false;
        if (tooMany(ip)) { res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '60', 'Cache-Control': 'no-store' }); res.end('too many requests, try again in a minute\n'); return true; }
        const entry = keep(`${m[1] || ''}.${m[2]}`, () => data(m[1], m[2]));
        if (!entry) return false;
        return send(req, res, entry, { json: 'application/json; charset=utf-8', xml: 'application/rss+xml; charset=utf-8', svg: 'image/svg+xml; charset=utf-8' }[m[2]], m[2] === 'svg' ? BADGE_CACHE : DATA_CACHE);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return false;
      if (urlPath === '/sitemap.xml' || urlPath === '/sitemaps/status.xml') { const entry = keep(urlPath, () => { const xml = sitemap(urlPath); return xml && urlPath === '/sitemap.xml' ? sitemapIndex(xml) : xml; }); return entry ? send(req, res, entry, 'application/xml; charset=utf-8', 'public, max-age=300') : false; }
      const md = urlPath.endsWith('.md') && isPage(urlPath.slice(0, -3)), at = md ? urlPath.slice(0, -3) : urlPath;
      if (!md && !isPage(at)) return false;
      if (md || wants) {
        const entry = keep(`${at}.md`, () => markdown(at));
        return entry ? send(req, res, entry, 'text/markdown; charset=utf-8', wants ? 'no-store' : PAGE_CACHE, { 'X-Robots-Tag': 'noindex', Link: `<${SITE}${at}>; rel="canonical"`, Vary: 'Accept, Accept-Encoding' }) : false;
      }
      const entry = keep(at, () => html(at));
      return entry ? send(req, res, entry, 'text/html; charset=utf-8', PAGE_CACHE, { Vary: 'Accept, Accept-Encoding' }) : false;
    } catch (err) {
      log.error(`status: ${urlPath.slice(0, 60)} could not be made (${err?.message || err})`);
      if (res.headersSent) { res.destroy(); return true; }
      return false;
    }
  }
  return { handle, poller, start: () => poller.start(), stop: () => poller.stop(), viewOf, revOf };
}
