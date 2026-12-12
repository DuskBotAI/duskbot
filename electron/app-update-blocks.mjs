// block maps for delta updates: a content-defined chunker (gear hash with normalized chunking, after FastCDC) cuts a file
// where its bytes say so, not at fixed offsets, so bytes inserted or removed early in a file move only the cuts around
// them. scripts/release-assets.ts writes `<asset>.blocks` beside each updater asset and lists it in SHA256SUMS; the app
// cuts the installer it already has the same way and fetches only the blocks it lacks (app-update-delta.mjs).
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

export const BLOCKS_KIND = "dusk-blocks";
export const BLOCKS_V = 1;
export const BLOCK_PARAMS = Object.freeze({ min: 16 * 1024, avg: 64 * 1024, max: 256 * 1024 });
/** a map text longer than this is refused before it is parsed */
export const MAP_LIMIT = 8 * 1024 * 1024;
const MOST_BLOCKS = 1_000_000;
const LARGEST_FILE = 8 * 1024 ** 3;
const HASH = 32;

/** `<asset>.blocks`, the map's name beside its asset */
export const blocksName = (name) => `${name}.blocks`;

// fixed forever for BLOCKS_V 1: a release's map and an app's cut of its base must agree byte for byte
const GEAR = (() => {
  const table = new Int32Array(256);
  for (let i = 0; i < 256; i += 1) table[i] = createHash("sha256").update(`dusk-gear-${i}`).digest().readInt32BE(0);
  return table;
})();

const topBits = (n) => (n >= 32 ? -1 : (~0 << (32 - n)) | 0);

/** whether `p` is a chunker setting this code accepts: 1 KiB <= min <= avg <= max <= 8 MiB, avg a power of two */
export function validParams(p) {
  if (!p || ![p.min, p.avg, p.max].every(Number.isSafeInteger)) return false;
  return p.min >= 1024 && p.min <= p.avg && p.avg <= p.max && p.max <= 8 * 1024 * 1024 && (p.avg & (p.avg - 1)) === 0;
}

/** a streaming chunker: `push(buffer)` and `end()` return the blocks completed so far as `{ length, hash }` (sha256, raw) */
export function chunker(params = BLOCK_PARAMS) {
  if (!validParams(params)) throw new Error("bad block params");
  const { min, avg, max } = params;
  const bits = Math.log2(avg);
  const strict = topBits(bits + 2), loose = topBits(bits - 2);
  let pos = 0, h = 0, hash = createHash("sha256");
  const cut = (out) => { out.push({ length: pos, hash: hash.digest() }); pos = 0; h = 0; hash = createHash("sha256"); };
  return {
    push(buf) {
      const out = [];
      let at = 0;
      while (at < buf.length) {
        if (pos < min) {
          const take = Math.min(min - pos, buf.length - at);
          hash.update(buf.subarray(at, at + take));
          pos += take; at += take;
          if (pos === max) cut(out);
          continue;
        }
        const scanEnd = Math.min(buf.length, at + (max - pos));
        const normalEnd = Math.min(scanEnd, at + Math.max(0, avg - pos));
        let i = at, end = -1;
        for (; i < normalEnd; i += 1) { h = ((h << 1) + GEAR[buf[i]]) | 0; if ((h & strict) === 0) { end = i + 1; break; } }
        if (end < 0) for (; i < scanEnd; i += 1) { h = ((h << 1) + GEAR[buf[i]]) | 0; if ((h & loose) === 0) { end = i + 1; break; } }
        if (end < 0 && pos + (scanEnd - at) >= max) end = scanEnd;
        if (end < 0) { hash.update(buf.subarray(at)); pos += buf.length - at; at = buf.length; continue; }
        hash.update(buf.subarray(at, end));
        pos += end - at; at = end;
        cut(out);
      }
      return out;
    },
    end() { const out = []; if (pos > 0) cut(out); return out; },
  };
}

/** the blocks of `file` (`{ offset, length, hash }`), its size and its sha256, in one read */
export async function blocksOf(file, params = BLOCK_PARAMS) {
  const cutter = chunker(params), whole = createHash("sha256"), blocks = [];
  let offset = 0;
  const add = (found) => { for (const b of found) { blocks.push({ offset, length: b.length, hash: b.hash }); offset += b.length; } };
  for await (const buf of createReadStream(file, { highWaterMark: 1024 * 1024 })) { whole.update(buf); add(cutter.push(buf)); }
  add(cutter.end());
  return { size: offset, sha256: whole.digest("hex"), blocks };
}

/** the text of `file`'s block map */
export async function blockMap(file, params = BLOCK_PARAMS) {
  const { size, sha256, blocks } = await blocksOf(file, params);
  return `${JSON.stringify({ kind: BLOCKS_KIND, v: BLOCKS_V, size, sha256, min: params.min, avg: params.avg, max: params.max,
    lengths: blocks.map((b) => b.length), hashes: Buffer.concat(blocks.map((b) => b.hash)).toString("base64") })}\n`;
}

/**
 * a block map text, checked as untrusted input: `{ size, sha256, params, blocks: [{ offset, length, hash }] }`, or null
 * when anything is off (too long, another kind or version, settings out of bounds, lengths that do not add up to the
 * size, a block shorter than min before the last or longer than max, hashes of the wrong length, `sha256` not `expect`)
 */
export function parseMap(text, expect) {
  if (typeof text !== "string" || text.length > MAP_LIMIT) return null;
  let m;
  try { m = JSON.parse(text); } catch { return null; }
  if (!m || m.kind !== BLOCKS_KIND || m.v !== BLOCKS_V || typeof m.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(m.sha256)) return null;
  if (expect !== undefined && m.sha256 !== expect) return null;
  const params = { min: m.min, avg: m.avg, max: m.max };
  if (!validParams(params) || !Number.isSafeInteger(m.size) || m.size < 1 || m.size > LARGEST_FILE) return null;
  if (!Array.isArray(m.lengths) || m.lengths.length < 1 || m.lengths.length > MOST_BLOCKS || m.lengths.length > Math.ceil(m.size / params.min) + 1) return null;
  if (typeof m.hashes !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(m.hashes)) return null;
  const hashes = Buffer.from(m.hashes, "base64");
  if (hashes.length !== m.lengths.length * HASH) return null;
  const blocks = [];
  let offset = 0;
  for (let i = 0; i < m.lengths.length; i += 1) {
    const length = m.lengths[i], last = i === m.lengths.length - 1;
    if (!Number.isSafeInteger(length) || length < 1 || length > params.max || (!last && length < params.min)) return null;
    blocks.push({ offset, length, hash: hashes.subarray(i * HASH, (i + 1) * HASH) });
    offset += length;
  }
  if (offset !== m.size) return null;
  return { size: m.size, sha256: m.sha256, params, blocks };
}
