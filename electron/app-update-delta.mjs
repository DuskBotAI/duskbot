// a delta update: the release's block map (app-update-blocks.mjs, its sha256 in the signed SHA256SUMS) says which blocks
// make the new file; blocks the installer already on disk (`base`) holds are copied from it, the rest are fetched with
// single Range requests. blocks are appended to `${file}.part` in order, each only after its sha256 matched, so the .part
// is always a true prefix of the new file: a delta that stops resumes from it, and the whole-file download that takes
// over after any failure (resumableDownload) resumes from it too. the file takes its name only once its sha256 matches.
import { createHash } from "node:crypto";
import { openSync, closeSync, ftruncateSync, readSync, renameSync, rmSync, statSync, writeSync } from "node:fs";
import { Readable } from "node:stream";

import { blocksOf, MAP_LIMIT, parseMap } from "./app-update-blocks.mjs";
import { BACKOFF_MS, failReason, hashOf, HEADERS_MS, resumableDownload, STALL_MS, UpdateError } from "./app-update-download.mjs";

/** tries in a row that add no block before the delta gives way to the whole download */
export const DELTA_TRIES = 3;
/** a delta that would fetch more than this share of the file is not worth its extra requests */
export const MOST_FETCHED = 0.8;
/** base bytes between two missing spans shorter than this are fetched with them, one request instead of two */
export const MERGE_GAP = 64 * 1024;

/** why a delta could not be used; the whole download runs instead */
export class NoDelta extends Error {
  constructor(code, message = code) {
    super(message);
    this.code = code;
  }
}

const sizeOf = (file) => statSync(file, { throwIfNoEntry: false })?.size ?? 0;
const sha = (buf) => createHash("sha256").update(buf).digest();

async function cappedText(response, limit) {
  if (Number(response.headers.get("content-length")) > limit) { await response.body?.cancel?.().catch(() => {}); return null; }
  const parts = [];
  let length = 0;
  for await (const chunk of Readable.fromWeb(response.body)) {
    length += chunk.length;
    if (length > limit) return null;
    parts.push(chunk);
  }
  return Buffer.concat(parts, length).toString("utf8");
}

/** the first map from `sources` whose sha256 is `sha256`, parsed for the file whose sha256 is `fileSha256` */
async function mapFrom({ sources, sha256, fileSha256, fetchImpl, headersMs }) {
  for (const url of sources) {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(headersMs), cache: "no-store" });
      if (!response.ok || !response.body) { await response.body?.cancel?.().catch(() => {}); continue; }
      const text = await cappedText(response, MAP_LIMIT);
      if (text === null || createHash("sha256").update(text).digest("hex") !== sha256) continue;
      const map = parseMap(text, fileSha256);
      if (map) return map;
    } catch { /* the next source */ }
  }
  throw new NoDelta("no_map");
}

/** each block's offset in `base`, or -1 to fetch it; short runs of base blocks between fetched ones are fetched too */
export function planBlocks(map, baseBlocks) {
  const have = new Map();
  for (const b of baseBlocks) have.set(b.hash.toString("hex"), b.offset);
  const from = map.blocks.map((b) => have.get(b.hash.toString("hex")) ?? -1);
  for (let i = 0; i < from.length;) {
    if (from[i] < 0) { i += 1; continue; }
    let j = i, bytes = 0;
    while (j < from.length && from[j] >= 0) { bytes += map.blocks[j].length; j += 1; }
    if (i > 0 && j < from.length && bytes < MERGE_GAP) for (let k = i; k < j; k += 1) from[k] = -1;
    i = j;
  }
  return from;
}

/**
 * `file` (sha256 `sha256`) built from `base` and the blocks it lacks, fetched from `sources`; the map comes from
 * `map.sources` and must hash to `map.sha256`. resolves `{ fetched, copied }` in bytes; throws NoDelta (or any error)
 * when the delta can't be used, leaving `${file}.part` a true prefix of the file.
 */
export async function deltaDownload({ sources, file, sha256, base, map: mapAt, fetchImpl = fetch, tries = DELTA_TRIES, stallMs = STALL_MS, headersMs = HEADERS_MS,
  backoffMs = BACKOFF_MS, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), onProgress = () => {}, onRetry = () => {}, setKick = () => {} }) {
  if (sizeOf(file) > 0 && await hashOf(file).catch(() => null) === sha256) return { fetched: 0, copied: 0 };
  if (!base || sizeOf(base) === 0) throw new NoDelta("no_base");
  const map = await mapFrom({ sources: mapAt.sources, sha256: mapAt.sha256, fileSha256: sha256, fetchImpl, headersMs });
  const from = planBlocks(map, (await blocksOf(base, map.params)).blocks);
  const total = map.blocks.reduce((sum, b, i) => sum + (from[i] < 0 ? b.length : 0), 0);
  if (total > map.size * MOST_FETCHED) throw new NoDelta("no_gain");

  const part = `${file}.part`;
  let done = 0;
  const have = sizeOf(part);
  while (done < map.blocks.length && map.blocks[done].offset + map.blocks[done].length <= have) done += 1;
  const out = openSync(part, have > 0 ? "r+" : "w"), input = openSync(base, "r");
  let fetched = 0, copied = 0, progressed = 0;
  for (let i = 0; i < done; i += 1) if (from[i] < 0) progressed += map.blocks[i].length;
  const append = (bytes) => { writeSync(out, bytes, 0, bytes.length, map.blocks[done].offset); done += 1; };
  const bad = new Set(), noRange = new Set();
  try {
    ftruncateSync(out, done < map.blocks.length ? map.blocks[done].offset : map.size);
    onProgress(total ? progressed / total : 1);
    let source = 0, fruitless = 0;
    while (done < map.blocks.length) {
      if (from[done] >= 0) {
        const block = map.blocks[done], bytes = Buffer.alloc(block.length);
        if (readSync(input, bytes, 0, block.length, from[done]) !== block.length || !sha(bytes).equals(block.hash)) throw new NoDelta("base_changed");
        append(bytes);
        copied += block.length;
        continue;
      }
      const usable = sources.filter((url) => !bad.has(url) && !noRange.has(url));
      if (!usable.length) throw new NoDelta(noRange.size ? "no_range" : "bad_source");
      const url = usable[source % usable.length], before = done;
      try {
        await span({ url, map, from, fetchImpl, headersMs, stallMs, setKick, done: () => done, append, onBytes: (n) => { fetched += n; progressed += n; onProgress(total ? progressed / total : 1); } });
        fruitless = 0;
        continue;
      } catch (error) {
        if (error instanceof NoDelta) throw error;
        if (error instanceof UpdateError && error.code === "no_range") noRange.add(url);
        if (error instanceof UpdateError && error.code === "bad_block") bad.add(url);
        if (!(error instanceof UpdateError) && typeof error?.code === "string" && /^E(NOSPC|DQUOT|ACCES|PERM|ROFS)$/.test(error.code)) throw error;
        fruitless = done > before ? 0 : fruitless + 1;
        if (fruitless >= tries) throw new NoDelta("network", failReason(error));
        source += 1;
        onRetry(error, fruitless);
        await wait(error instanceof UpdateError && error.code === "woke" ? 0 : backoffMs[Math.min(Math.max(fruitless - 1, 0), backoffMs.length - 1)]);
      }
    }
  } finally {
    closeSync(out);
    closeSync(input);
  }
  if (await hashOf(part) !== sha256) { rmSync(part, { force: true }); throw new NoDelta("checksum"); }
  renameSync(part, file);
  return { fetched, copied };
}

/** fetches the run of missing blocks that starts at `done()` from `url` with one Range request, appending each block once its sha256 matches */
async function span({ url, map, from, fetchImpl, headersMs, stallMs, setKick, done, append, onBytes }) {
  const first = done();
  let last = first;
  while (last + 1 < map.blocks.length && from[last + 1] < 0) last += 1;
  const start = map.blocks[first].offset, end = map.blocks[last].offset + map.blocks[last].length - 1;
  const control = new AbortController();
  let why = null;
  const stop = (error) => { why ??= error; control.abort(); };
  let timer = setTimeout(() => stop(new UpdateError("download", "no_answer")), headersMs);
  setKick(() => stop(new UpdateError("download", "woke")));
  try {
    const response = await fetchImpl(url, { signal: control.signal, cache: "no-store", headers: { range: `bytes=${start}-${end}` } });
    if (response.status !== 206 || !response.body) {
      await response.body?.cancel?.().catch(() => {});
      throw new UpdateError("download", response.status === 200 ? "no_range" : `http_${response.status}`);
    }
    const range = /^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(response.headers.get("content-range") ?? "");
    if (!range || Number(range[1]) !== start || Number(range[2]) !== end || (range[3] !== "*" && Number(range[3]) !== map.size)) {
      await response.body.cancel().catch(() => {});
      throw new UpdateError("download", "bad_range");
    }
    clearTimeout(timer);
    timer = setTimeout(() => stop(new UpdateError("download", "stalled")), stallMs);
    let pending = [], pendingLength = 0;
    for await (const chunk of Readable.fromWeb(response.body, { signal: control.signal })) {
      timer.refresh();
      pending.push(chunk);
      pendingLength += chunk.length;
      while (done() <= last && pendingLength >= map.blocks[done()].length) {
        const block = map.blocks[done()], joined = Buffer.concat(pending, pendingLength);
        const bytes = joined.subarray(0, block.length);
        if (!sha(bytes).equals(block.hash)) throw new UpdateError("download", "bad_block");
        append(bytes);
        onBytes(block.length);
        pending = [joined.subarray(block.length)];
        pendingLength -= block.length;
      }
    }
    if (done() <= last) throw new UpdateError("download", "short_range");
  } catch (error) {
    throw why ?? error;
  } finally {
    clearTimeout(timer);
    setKick(null);
  }
}

/**
 * the update file by delta when `base` and `map` allow one, else (and after any delta failure) by resumableDownload,
 * which resumes from what the delta left. `dropBase()` is called when the delta failed for lack of disk space.
 */
export async function updateDownload({ base = null, map = null, log = () => {}, dropBase = () => {}, ...options }) {
  if (base && map) {
    try {
      const { fetched, copied } = await deltaDownload({ ...options, base, map });
      log(`app update: delta fetched ${Math.round(fetched / 1024)} KB and reused ${Math.round(copied / 1024)} KB`);
      return options.file;
    } catch (error) {
      const why = error instanceof NoDelta ? error.code : failReason(error);
      log(`app update: no delta (${why}); downloading the whole file`);
      if (why === "disk_full") dropBase();
    }
  }
  return resumableDownload(options);
}
