// one family in a thread of its own (index.js starts it, limits its memory and ends it when it hangs)
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { createHost } from './host.js';
import { LIMITS } from './config.js';
import { createNews } from './news.js';

const { id, dir, root, siteUrl, poll, siteData, news: tells } = workerData;
const say = (level) => (...words) => parentPort.postMessage({ log: level, text: words.map(String).join(' ').slice(0, 500) });
const log = { log: say('log'), info: say('log'), warn: say('warn'), error: say('error') };
const host = await createHost({ id, dir, root, siteUrl, siteData, log });
// a family that is busy taking in new data says so, or it would be ended for being slow
let said = Date.now(); const alive = () => { if (Date.now() - said > 2000) { said = Date.now(); parentPort.postMessage({ alive: true }); } };
await host.family.start({ poll, alive });

parentPort.on('message', async (m) => {
  if (m.stop) { try { await host.family.stop(); } catch (err) { log.warn(`catalog: ${id} did not stop well (${err.message})`); } parentPort.postMessage({ stopped: true }); return; }
  parentPort.postMessage({ took: m.n });
  try {
    const out = await host.answer(m.path, { query: m.query, wantsMarkdown: m.markdown });
    if (!out) return parentPort.postMessage({ n: m.n, out: null });
    const body = out.body === undefined ? null : Buffer.from(out.body), text = body && /^text\/|json|svg|xml/.test(out.type);
    parentPort.postMessage({ n: m.n, out: { ...out, body, zip: text && body.length > 900 ? zlib.gzipSync(body, { level: 6 }) : null, tag: body ? `W/"${createHash('sha1').update(body).digest('base64url').slice(0, 16)}"` : null } });
  } catch (err) {
    parentPort.postMessage({ n: m.n, error: String(err?.stack || err).slice(0, 400) });
  }
});

// the sitemap lines go out again when the release file changed, and otherwise when the family's data moved, every ten minutes at most
let seen = null, madeAt = 0, busy = false;
async function look(first = false) {
  if (busy) return; busy = true;
  try {
    const changed = host.released.refresh() || first, health = host.family.health(), mark = String(health.updatedAt);
    if (changed) parentPort.postMessage({ released: true });
    if (changed || (mark !== seen && Date.now() - madeAt > 600_000)) { parentPort.postMessage({ maps: await host.sitemaps() }); seen = mark; madeAt = Date.now(); }
    // pages that are not said to be released any more must not go unnoticed
    parentPort.postMessage({ health: host.released.trouble ? { ...health, ok: false, note: `${host.released.trouble}; ${health.note}` } : health });
  } catch (err) { log.error(`catalog: ${id} could not list its pages (${err.message})`); } finally { busy = false; }
}
parentPort.postMessage({ ready: true });
await look(true);
setInterval(look, LIMITS.watchMs);
// only where the site is the real one and asks the companies itself (deploy.sh says so). a hold on the releases holds this too
if (tells && poll && host.family.outages) try {
  const rule = JSON.parse(fs.readFileSync(new URL('./pace.json', import.meta.url), 'utf8')).indexnow.news;
  const news = createNews({ file: path.join(host.dataDir, 'news.json'), held: () => ['HOLD', '../STOP'].some((f) => fs.existsSync(path.join(dir, 'release', f))), siteUrl, key: fs.readFileSync(new URL('../seo/indexnow-key.txt', import.meta.url), 'utf8').trim(), rule, log });
  setInterval(() => { try { news.look(host.family.outages()); } catch (err) { log.warn(`news: ${err.message}`); } }, 60_000);
} catch (err) { log.warn(`news: could not be set up (${err.message}); the pages go on without it`); }
