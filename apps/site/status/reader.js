// reads feeds away from the thread that answers visitors (poller.js starts it, and stops it when a feed takes too long)
import { parentPort } from 'node:worker_threads';
import { SOURCES } from './catalog.js';

parentPort.on('message', ({ n, id, name, text, all }) => {
  try { parentPort.postMessage({ n, out: SOURCES[id].read[name](text, all) }); } catch (err) { parentPort.postMessage({ n, error: String(err?.message || err).slice(0, 80) }); }
});
