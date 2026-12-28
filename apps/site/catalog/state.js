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

const backup = (dir) => `${releaseFile(dir)}.before`;
const text = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch (err) { if (err.code === 'ENOENT') return null; throw err; } };
const parsed = (t) => { try { return t === null ? null : parseState(t); } catch { return null; } };
export const sizeOf = (state) => Object.keys(state?.pages || {}).length;
export class ReleaseLost extends Error {}

// with neither the file nor its backup nothing was ever released. a broken file, or one that is gone while its backup is there,
// throws: nobody may go on as if nothing had been released, or write over what is left
export function readState(dir) {
  const now = text(releaseFile(dir)), good = parsed(now);
  if (good) return good;
  const was = parsed(text(backup(dir)));
  if (now === null && !was) return emptyState();
  throw new ReleaseLost(`the release file is ${now === null ? 'gone' : 'broken'}${was ? `; its backup has ${sizeOf(was)} pages (node catalog/release.mjs --restore)` : ' and there is no backup beside it (node catalog/release.mjs --restore <the copy in the loop\'s state folder>)'}`);
}

// to a new file that then takes the old one's place, with the one before kept beside it. an empty one never becomes the backup
// of a fuller one
export function writeState(dir, state) {
  const file = releaseFile(dir), tmp = `${file}.${process.pid}.new`, was = readState(dir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(state) + '\n', { mode: 0o644 });
  if (sizeOf(was) || !sizeOf(parsed(text(backup(dir))))) try { fs.copyFileSync(file, backup(dir)); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  fs.renameSync(tmp, file);
}
// puts a good copy back: the backup beside it, or a file somebody names
export function restoreState(dir, from = null) {
  const good = parseState(fs.readFileSync(from || backup(dir), 'utf8')), file = releaseFile(dir), tmp = `${file}.${process.pid}.new`;
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(tmp, JSON.stringify(good) + '\n', { mode: 0o644 }); fs.renameSync(tmp, file); return good;
}

// the running server's view: read again when the file changes. when it is broken or gone, the last good answer stays, and a server
// that has just started takes the backup, so pages never all turn to noindex by accident. trouble says so in health.json
export function watchState(dir, log) {
  let mark = null, state = emptyState(), pages = new Map(), trouble = null;
  const file = releaseFile(dir), use = (next) => { state = next; pages = new Map(Object.entries(next.pages)); };
  function refresh() {
    const st = fs.statSync(file, { throwIfNoEntry: false }), now = st ? `${st.mtimeMs}:${st.size}` : '';
    if (now === mark) return false;
    mark = now;
    try { use(readState(dir)); trouble = null; return true; } catch (err) {
      trouble = err.message; log.error(`catalog: ${err.message}; ${pages.size ? 'keeping the last good one' : 'using the backup'}`);
      if (pages.size) return false; const was = parsed(text(backup(dir))); if (was) use(was); return Boolean(was);
    }
  }
  return { refresh, stateOf: (p) => (pages.has(p) ? 'released' : 'stock'), waveOf: (p) => pages.get(p)?.[0] ?? null, get trouble() { return trouble; }, get size() { return pages.size; }, get waves() { return state.waves; } };
}
