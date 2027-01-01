// reads feeds away from the thread that makes pages. a feed that takes too long is ended with this thread, and the next one
// gets a new one
import { parentPort } from 'node:worker_threads';
import { read } from './formats.js';

parentPort.on('message', ({ n, kind, name, text, source, parts }) => {
  try { parentPort.postMessage({ n, out: read(kind, name, text, source, parts) }); } catch (err) { parentPort.postMessage({ n, error: String(err?.message || err).slice(0, 90) }); }
});
