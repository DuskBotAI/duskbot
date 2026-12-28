// which addresses google may index. one file, release/released.json in the data folder, written only by release.mjs and read
// by everything else. { v, waves: [{ n, at, count, families }], pages: { "/path": [wave, "2026-12-29"] }, held: [{ what, at, why }] }
import fs from 'node:fs';
import path from 'node:path';

export const releaseFile = (dir) => path.join(dir, 'release', 'released.json');
export const emptyState = () => ({ v: 1, waves: [], pages: {}, held: [] });

export function parseState(text) {
  const s = JSON.parse(text);
  if (s?.v !== 1 || !s.pages || typeof s.pages !== 'object' || !Array.isArray(s.waves)) throw new Error('not a release file');
  return { v: 1, waves: s.waves, pages: s.pages, held: Array.isArray(s.held) ? s.held : [] };
}

// a missing file is an empty one: nothing is released. a broken file throws, so nobody writes over it by mistake
export function readState(dir) {
  try { return parseState(fs.readFileSync(releaseFile(dir), 'utf8')); } catch (err) { if (err.code === 'ENOENT') return emptyState(); throw err; }
}

// to a new file that then takes the old one's place, with the one before kept beside it
export function writeState(dir, state) {
  const file = releaseFile(dir), tmp = `${file}.${process.pid}.new`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(state) + '\n', { mode: 0o644 });
  try { fs.copyFileSync(file, `${file}.before`); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  fs.renameSync(tmp, file);
}

// the running server's view: read again when the file changes. a file that cannot be read keeps the last good answer, and
// with none everything is stock, which is the safe side
export function watchState(dir, log) {
  let mark = null, state = emptyState(), pages = new Map();
  const file = releaseFile(dir);
  function refresh() {
    const st = fs.statSync(file, { throwIfNoEntry: false }), now = st ? `${st.mtimeMs}:${st.size}` : '';
    if (now === mark) return false;
    mark = now;
    try { state = st ? parseState(fs.readFileSync(file, 'utf8')) : emptyState(); } catch (err) { log.warn(`catalog: the release file could not be read (${err.code || err.message}); keeping the last one`); return false; }
    pages = new Map(Object.entries(state.pages));
    return true;
  }
  return { refresh, stateOf: (p) => (pages.has(p) ? 'released' : 'stock'), waveOf: (p) => pages.get(p)?.[0] ?? null, get size() { return pages.size; }, get waves() { return state.waves; } };
}
