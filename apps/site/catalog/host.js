// one family with everything it is given: its shell, its files, which of its addresses are released, its part of the wave
// sitemaps. worker.js runs it beside the site; release.mjs, the loop and the tests use the same thing directly
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { FAMILIES, LIMITS, isCatalog } from './config.js';
import { createPage } from './page.js';
import { watchState } from './state.js';
import { pageMarkdown } from '../seo/page-markdown.mjs';

const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/rss+xml; charset=utf-8', '.ics': 'text/calendar; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const xml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const day = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10); };
const breathe = () => new Promise((r) => { setImmediate(r); });

// tens of thousands of pages wait in stock. search engines are led to what is released and to a few close neighbours of a page, and not
// through long lists of the rest: past the first few of a released page, a link to a stock page says nofollow. so does a link with a question in it (one
// more copy of its page) and one to a file. visitors see no difference
export function quiet(html, isReleased, most = LIMITS.neighbours) {
  const near = new Set();
  return html.replace(/<a\b([^>]*?)\shref="(\/[^"]*)"([^>]*)>/g, (all, before, href, after) => {
    const at = href.split(/[?#]/)[0].replace(/&amp;/g, '&'); if (!isCatalog(at)) return all;
    if (!/[?]/.test(href) && !/\.(?:json|xml|svg|ics)$/.test(at) && (isReleased(at) || near.has(at) || near.size < most)) { if (!isReleased(at)) near.add(at); return all; }
    const rest = `${before} href="${href}"${after}`, rel = /\srel="([^"]*)"/.exec(rest); if (rel) return /\bnofollow\b/.test(rel[1]) ? all : `<a${rest.replace(rel[0], ` rel="${rel[1]} nofollow"`)}>`;
    return `<a${rest} rel="nofollow">`;
  });
}

// node keeps a pool of connections for every address it ever asked, some 23 kb each, and never lets one go. a family that asks thousands of companies filled its
// thread with them until it ran out of memory (30 december 2026). so the pools are thrown away now and then: what is still out finishes on the old ones, which
// then close. the symbol is how undici itself shares its dispatcher; where it is not there, or cannot be made anew (node 26), the old one stays and it is said once.
// a question that follows a redirect would fail when this falls between its two steps: ask with redirect: 'error' or 'manual' in these threads
const POOL = Symbol.for('undici.globalDispatcher.1');
let poolSaid = false;
export function freshConnections(log = console) {
  const old = globalThis[POOL]; if (typeof old?.close !== 'function') return;
  let next; try { next = new old.constructor(); if (typeof next.dispatch !== 'function') throw new Error('it is no dispatcher'); } catch (err) { if (!poolSaid) { poolSaid = true; log.warn(`catalog: the connections could not be renewed (${err.message}); this thread will need more and more memory`); } return; }
  globalThis[POOL] = next; Promise.resolve(old.close()).catch(() => {});
}

export async function createHost({ id, dir, root, siteUrl, siteData = null, log = console, now = Date.now, families = FAMILIES }) {
  const def = families[id], entry = new URL(def.module, import.meta.url), home = path.dirname(fileURLToPath(entry));
  const { createFamily } = await import(entry.href);
  const shell = JSON.parse(fs.readFileSync(path.join(root, '_shell.json'), 'utf8')), page = createPage({ shell, siteUrl }), released = watchState(dir, log), assets = new Map();
  released.refresh();
  // a file of the family's own folder, at an address that changes with its content, so browsers may keep it for good
  function asset(file) {
    const full = path.join(home, file);
    if (!full.startsWith(home + path.sep) || !TYPES[path.extname(full)]) throw new Error(`${id}: ${file} is not an asset`);
    const body = fs.readFileSync(full), hash = createHash('sha256').update(body).digest('hex').slice(0, 10), ext = path.extname(file), name = file.slice(0, -ext.length).replace(/[^\w-]+/g, '-');
    assets.set(`${name}${ext}`, { body, hash, type: TYPES[ext] });
    return `/catalog/${id}/${name}.${hash}${ext}`;
  }
  const dataDir = path.join(dir, id);
  // a page whose address changed keeps the state it had under the old one
  const waveOf = (p) => released.waveOf(p) ?? (family.former?.(p) || []).map(released.waveOf).find((w) => w !== null) ?? null, stateOf = (p) => (waveOf(p) === null ? 'stock' : 'released');
  const family = createFamily({ dataDir, siteData, siteUrl, page, asset, state: stateOf, released, log, now });
  if (family.id !== id) throw new Error(`${id}: its createFamily says it is ${family.id}`);

  const ASSET = new RegExp(`^/catalog/${id}/([\\w-]+)\\.([0-9a-f]{10})(\\.[a-z0-9]+)$`);
  function assetAnswer(at) {
    const m = ASSET.exec(at), a = m && assets.get(m[1] + m[3]);
    if (!a) return null;
    // an old page asking for its old file gets today's, which must not be kept under the old address
    return { status: 200, type: a.type, body: a.body, cache: m[2] === a.hash ? 'public, max-age=31536000, immutable' : 'no-cache' };
  }

  // what a request gets: null (nothing here) or { status, type, body, cache, robots, headers, keep }
  async function answer(at, { query = {}, wantsMarkdown = false } = {}) {
    if (at.startsWith(`/catalog/${id}/`)) return assetAnswer(at);
    const md = at.endsWith('.md'), p = md ? at.slice(0, -3) : at;
    if (!md && /\.[a-z0-9]{1,5}$/i.test(at)) {
      const f = await family.files?.(at);
      if (f) return { status: 200, type: f.type || TYPES[path.extname(at)] || 'application/octet-stream', body: f.body, cache: `public, max-age=${f.cacheSeconds ?? 60}, s-maxage=${f.cacheSeconds ?? 60}, stale-if-error=60`, keep: f.cacheSeconds ?? 60, robots: 'noindex', headers: { 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' } };
      // a model may be called gpt-4.1, so an address with a dot in it can still be a page
    }
    if (!family.owns(p)) {
      // one address per page: no slash at the end, lower case
      const plain = p.toLowerCase().replace(/(.)\/+$/, '$1');
      return plain !== p && family.owns(plain) ? { status: 301, location: plain + (md ? '.md' : ''), cache: 'public, max-age=300', keep: 300 } : null;
    }
    const state = stateOf(p), text = md || wantsMarkdown, out = await family.render(p, { state, query, wantsMarkdown: text });
    if (!out) return null;
    const seconds = Math.max(0, out.cacheSeconds ?? 300);
    // temporary: the page may come back, so nobody should forget its address
    if (out.redirect) return { status: out.temporary ? 302 : 301, location: out.redirect, cache: 'public, max-age=300', keep: 300 };
    const html = page({ ...out, body: quiet(out.body, (at) => stateOf(at) === 'released', state === 'released' ? LIMITS.neighbours : 0), path: p, state }), canonical = /^https?:/.test(out.canonical || '') ? out.canonical : siteUrl + (out.canonical || p), cache = `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds}, stale-if-error=60`;
    if (text) return { status: 200, type: 'text/markdown; charset=utf-8', body: typeof out.markdown === 'string' ? out.markdown : pageMarkdown(html, { url: siteUrl + p, title: out.title, description: out.description, base: siteUrl }), cache: md ? cache : 'no-store', keep: seconds, robots: 'noindex', vary: 'Accept, Accept-Encoding', headers: { Link: `<${canonical}>; rel="canonical"` } };
    return { status: out.status || 200, type: 'text/html; charset=utf-8', body: html, cache, keep: seconds, robots: state === 'released' ? null : 'noindex, follow', vary: 'Accept, Accept-Encoding', connect: (out.connect || []).filter((x) => /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x)).slice(0, 4) };
  }

  // this family's lines of each wave's sitemap, made a slice at a time so visitors never wait for it
  async function sitemaps() {
    const waves = new Map(); let n = 0;
    for (const x of family.list()) {
      if (++n % 1000 === 0) await breathe();
      const w = waveOf(x.path); if (w === null) continue;
      if (!waves.has(w)) waves.set(w, { rows: [], last: '' });
      const at = waves.get(w), when = x.exact ? new Date(x.updatedAt).toISOString().replace(/\.\d+Z$/, 'Z') : day(x.updatedAt);
      at.rows.push(`  <url><loc>${xml(siteUrl + encodeURI(x.path))}</loc>${when ? `<lastmod>${when}</lastmod>` : ''}</url>`);
      if (when > at.last) at.last = when;
    }
    return { listed: n, waves: [...waves].map(([wave, { rows, last }]) => ({ wave, count: rows.length, last, xml: rows.join('\n') })) };
  }
  return { id, family, answer, sitemaps, released, stateOf, dataDir };
}
