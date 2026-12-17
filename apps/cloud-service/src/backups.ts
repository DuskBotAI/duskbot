// Backups of each home's volume, kept off the provider in storage only this service writes: a home never holds a credential
// that reaches it. Each generation is one file, written once (O_EXCL) and never changed: AES-256-GCM over the volume's tar,
// gzipped first (OMBB3; OMBB2 files are the plain tar), keyed per cloud from a secret only this service holds (homeBackupKey):
// nothing on the home can open one. Only the retention reconciler removes one (lifecycle.ts).
import { CLOUD_HOME } from "../../../electron/legacy-names.mjs";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, type CipherGCM } from "node:crypto";
import { chmodSync, closeSync, existsSync, fstatSync, fsyncSync, linkSync, mkdirSync, openSync, readdirSync, readSync, rmSync, statfsSync, statSync, writeSync } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip, gunzipSync, gzipSync } from "node:zlib";

const MAGIC = Buffer.from("OMBB2\n"), MAGIC_GZIP = Buffer.from("OMBB3\n");

/** a cloud's backup key: HKDF over this service's backup secret, bound to the cloud id */
export function homeBackupKey(secret: Buffer, cloudId: string): Buffer {
  if (secret.length < 32) throw new Error("Invalid backup secret.");
  return Buffer.from(hkdfSync("sha256", secret, Buffer.from(cloudId), Buffer.from("omb-home-backup-v2"), 32));
}
const IV_BYTES = 12, TAG_BYTES = 16;
const CLOUD_ID = /^c[0-9a-f]{24}$/;
const FILE = /^(\d{13})-([a-f0-9]{8})\.ombb$/;
export const MARKER_FILE = ".omb-cloud-home.json";

export interface BackupRecord { file: string; at: number; bytes: number; sha256: string; verifiedAt: number | null }

/** the names and sizes of a tar's entries (ustar, GNU long names and pax paths), enough to tell a home's volume from anything else */
export function tarEntries(tar: Buffer): Array<{ name: string; size: number; type: string; data: Buffer }> {
  const entries: Array<{ name: string; size: number; type: string; data: Buffer }> = [];
  let offset = 0, longName: string | null = null;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(byte => byte === 0)) break;
    const field = (start: number, length: number) => header.subarray(start, start + length).toString("utf8").replace(/\0.*$/s, "");
    const sum = parseInt(field(148, 8).trim() || "0", 8);
    let check = 0;
    for (let i = 0; i < 512; i++) check += i >= 148 && i < 156 ? 32 : header[i]!;
    if (sum !== check) throw new Error("Invalid tar header.");
    const size = parseInt(field(124, 12).trim() || "0", 8), type = field(156, 1) || "0";
    const prefix = field(345, 155), data = tar.subarray(offset + 512, offset + 512 + size);
    if (data.length !== size) throw new Error("Truncated tar.");
    let name = longName ?? (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100));
    longName = null;
    if (type === "L") longName = data.toString("utf8").replace(/\0.*$/s, "");
    else if (type === "x") { const path = /\d+ path=([^\n]*)\n/.exec(data.toString("utf8")); if (path) longName = path[1]!; }
    else entries.push({ name: name.replace(/^\.\//, ""), size, type, data });
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return entries;
}

/** a ustar archive of plain files (tests and the fake provider) */
export function makeTar(files: Array<{ name: string; data: Buffer | string; mode?: number }>): Buffer {
  const parts: Buffer[] = [];
  for (const file of files) {
    const data = Buffer.from(file.data), header = Buffer.alloc(512);
    header.write(file.name, 0, 100, "utf8");
    header.write(`${(file.mode ?? 0o600).toString(8).padStart(7, "0")}\0`, 100);
    header.write("0000000\0", 108); header.write("0000000\0", 116);
    header.write(`${data.length.toString(8).padStart(11, "0")}\0`, 124);
    header.write(`${Math.floor(Date.now() / 1000).toString(8).padStart(11, "0")}\0`, 136);
    header.write("        ", 148); header.write("0", 156); header.write("ustar\0", 257); header.write("00", 263);
    let sum = 0; for (const byte of header) sum += byte;
    header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
    parts.push(header, data, Buffer.alloc(Math.ceil(data.length / 512) * 512 - data.length));
  }
  parts.push(Buffer.alloc(1024));
  return Buffer.concat(parts);
}

/** whether a tar is this cloud's home volume: its marker names the cloud */
export function homeVolumeProblem(tar: Buffer, cloudId: string): string | null {
  const scan = homeVolumeScan(cloudId);
  scan.push(tar);
  return scan.end();
}

/** the most of an entry's data a scan keeps: a marker, a long name or a pax header, never file contents */
const KEEP_BYTES = 64 * 1024;

/** homeVolumeProblem over a tar that arrives in pieces: the same rules as tarEntries, holding one header and at most
 *  KEEP_BYTES of an entry at a time, so a volume of any size is checked in a few kilobytes */
export function homeVolumeScan(cloudId: string, onEntry?: (name: string, size: number) => void) {
  const header = Buffer.alloc(512);
  let have = 0, left = 0, pad = 0, done = false, broken = false, longName: string | null = null;
  let entry: { name: string; type: string; keep: Buffer[] | null; kept: number; marker: boolean } | null = null;
  let marker: Buffer | null | "too_large" = null, data = false;
  function finish() {
    const e = entry!; entry = null;
    const body = e.keep ? Buffer.concat(e.keep) : null;
    if (e.type === "L") longName = body!.toString("utf8").replace(/\0.*$/s, "");
    else if (e.type === "x") { const path = /\d+ path=([^\n]*)\n/.exec(body!.toString("utf8")); if (path) longName = path[1]!; }
    else if (e.marker && marker === null) marker = e.kept > KEEP_BYTES ? "too_large" : body!;
  }
  function begin(block: Buffer) {
    if (block.every(byte => byte === 0)) { done = true; return; }
    const field = (start: number, length: number) => block.subarray(start, start + length).toString("utf8").replace(/\0.*$/s, "");
    const sum = parseInt(field(148, 8).trim() || "0", 8);
    let check = 0;
    for (let i = 0; i < 512; i++) check += i >= 148 && i < 156 ? 32 : block[i]!;
    if (sum !== check) { broken = true; return; }
    const size = parseInt(field(124, 12).trim() || "0", 8), type = field(156, 1) || "0", prefix = field(345, 155);
    let name = longName ?? (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100));
    longName = null;
    name = name.replace(/^\.\//, "");
    const parts = name.split("/"), isMarker = type !== "L" && type !== "x" && parts.at(-1) === MARKER_FILE && parts.length <= 3;
    // a cloud home's data folder keeps its name from before the rename (CLOUD_HOME), so its backups do too
    if (type !== "L" && type !== "x" && parts.slice(0, -1).includes(CLOUD_HOME.dataName)) data = true;
    if (type !== "L" && type !== "x") onEntry?.(name, size);
    entry = { name, type, keep: type === "L" || type === "x" || isMarker ? [] : null, kept: 0, marker: isMarker };
    left = size; pad = Math.ceil(size / 512) * 512 - size;
    if (left === 0) finish();
  }
  return {
    push(chunk: Uint8Array) {
      let at = 0;
      while (at < chunk.length && !done && !broken) {
        if (left > 0) {
          const n = Math.min(left, chunk.length - at), e = entry!;
          if (e.keep && e.kept + n <= KEEP_BYTES) e.keep.push(Buffer.from(chunk.subarray(at, at + n)));
          else if (e.keep) e.keep = e.type === "L" || e.type === "x" ? (broken = true, null) : [];
          e.kept += n; left -= n; at += n;
          if (left === 0) finish();
        } else if (pad > 0) {
          const n = Math.min(pad, chunk.length - at); pad -= n; at += n;
        } else {
          const n = Math.min(512 - have, chunk.length - at);
          header.set(chunk.subarray(at, at + n), have); have += n; at += n;
          if (have === 512) { have = 0; begin(header); }
        }
      }
    },
    /** the verdict once every piece is in: null for this cloud's volume */
    end(): string | null {
      if (broken || left > 0) return "unreadable";
      if (marker === null) return "no_marker";
      if (marker === "too_large") return "bad_marker";
      try { if ((JSON.parse((marker as Buffer).toString("utf8")) as { machine?: unknown }).machine !== cloudId) return "other_cloud"; } catch { return "bad_marker"; }
      return data ? null : "no_data";
    },
  };
}

/** a tar path (`data/...`) under one of `entries` (relative to `data/`, `*` matching across `/` as GNU tar's --exclude does) */
export function skippedPath(entries: readonly string[]): (path: string) => boolean {
  const any = entries.map(e => e.split("*").map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")).join("|");
  const pattern = new RegExp(`^data/(?:${any})(?:/|$)`);
  return path => entries.length > 0 && pattern.test(path.replace(/^\.\//, ""));
}

/** META: entries that only describe the next one (GNU long name and long link, pax): they go wherever it goes */
const META = new Set(["L", "K", "x"]), META_MAX = 1 << 20;

/** a tar stream without the entries `skip` names (and hard links into them), the rest byte for byte. Past anything it
 *  cannot read the stream passes through whole, for the volume check after it to judge */
export function tarWithout(source: AsyncIterable<Uint8Array>, skip: (path: string) => boolean) {
  const stats = { skippedEntries: 0, skippedBytes: 0 };
  async function* run(): AsyncGenerator<Buffer> {
    let held = Buffer.alloc(0), pending: Buffer[] = [], longName: string | null = null, longLink: string | null = null;
    let left = 0, keep = true, through = false, meta: { type: string; body: Buffer[]; size: number } | null = null;
    for await (const piece of source) {
      if (through) { yield Buffer.from(piece); continue; }
      let buf = held.length ? Buffer.concat([held, piece]) : Buffer.from(piece), at = 0;
      const out: Buffer[] = [];
      while (at < buf.length && !through) {
        if (left > 0) {
          const n = Math.min(left, buf.length - at), part = buf.subarray(at, at + n);
          if (meta) { meta.body.push(part); pending.push(part); } else if (keep) out.push(part); else stats.skippedBytes += n;
          left -= n; at += n;
          if (left === 0 && meta) {
            const text = Buffer.concat(meta.body).subarray(0, meta.size).toString("utf8");
            if (meta.type === "L") longName = text.replace(/\0.*$/s, "");
            else if (meta.type === "K") longLink = text.replace(/\0.*$/s, "");
            else { longName = /\d+ path=([^\n]*)\n/.exec(text)?.[1] ?? longName; longLink = /\d+ linkpath=([^\n]*)\n/.exec(text)?.[1] ?? longLink; }
            meta = null;
          }
          continue;
        }
        if (buf.length - at < 512) break;
        const h = buf.subarray(at, at + 512);
        const field = (s: number, l: number) => h.subarray(s, s + l).toString("utf8").replace(/\0.*$/s, "");
        let check = 0;
        for (let i = 0; i < 512; i++) check += i >= 148 && i < 156 ? 32 : h[i]!;
        if (h.every(b => b === 0) || parseInt(field(148, 8).trim() || "0", 8) !== check) { out.push(...pending, buf.subarray(at)); pending = []; at = buf.length; through = true; break; }
        const size = parseInt(field(124, 12).trim() || "0", 8), type = field(156, 1) || "0", blocks = Math.ceil(size / 512) * 512;
        at += 512;
        if (META.has(type)) {
          if (size > META_MAX) { out.push(...pending, h, buf.subarray(at)); pending = []; at = buf.length; through = true; break; }
          pending.push(h); meta = { type, body: [], size }; left = blocks;
          continue;
        }
        const prefix = field(345, 155), name = longName ?? (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100)), link = longLink ?? field(157, 100);
        longName = null; longLink = null;
        keep = !skip(name) && !(type === "1" && skip(link));
        if (keep) out.push(...pending, h); else { stats.skippedEntries++; stats.skippedBytes += 512 + pending.reduce((n, p) => n + p.length, 0); }
        pending = []; left = blocks;
      }
      held = Buffer.from(buf.subarray(at));
      buf = Buffer.alloc(0);
      for (const part of out) if (part.length) yield part;
    }
    const rest = [...pending, held].filter(p => p.length);
    for (const part of rest) yield part;
  }
  return { stream: run(), stats };
}

/** OMBB3: the tar gzipped before it is sealed; OMBB2 (plain tar) still opens */
const GZIP_LEVEL = 6;
/** an OMBB3 file's format is authenticated with its cloud, so its header cannot be swapped for another format's */
const aadOf = (cloudId: string, format: "plain" | "gzip") => Buffer.from(format === "gzip" ? `${cloudId}\ngzip` : cloudId);
const formatOf = (head: Buffer): "plain" | "gzip" | null => head.equals(MAGIC) ? "plain" : head.equals(MAGIC_GZIP) ? "gzip" : null;

const CHUNK = 1 << 20;

export function createBackupStore(options: { dir: string; now?: () => number; freeBytes?: () => number }) {
  const now = options.now ?? Date.now;
  mkdirSync(options.dir, { recursive: true, mode: 0o700 });
  const dirOf = (cloudId: string) => { if (!CLOUD_ID.test(cloudId)) throw new Error("Invalid cloud id."); return join(options.dir, cloudId); };
  function pathOf(cloudId: string, file: string) { if (!FILE.test(file)) throw new Error("Invalid backup name."); return join(dirOf(cloudId), file); }
  /** a generation's opened (still compressed) bytes, a piece at a time, to `each` with its format; throws unless it opens
   *  whole under `key` (authenticated, bound to its cloud) */
  function sealedPieces(cloudId: string, key: Buffer, path: string, each: (opened: Buffer, format: "plain" | "gzip") => void): void {
    const fd = openSync(path, "r");
    try {
      const size = fstatSync(fd).size;
      if (size < MAGIC.length + IV_BYTES + TAG_BYTES) throw new Error("Invalid backup.");
      const head = Buffer.alloc(MAGIC.length + IV_BYTES), tag = Buffer.alloc(TAG_BYTES);
      readSync(fd, head, 0, head.length, 0); readSync(fd, tag, 0, TAG_BYTES, size - TAG_BYTES);
      const format = formatOf(head.subarray(0, MAGIC.length));
      if (!format) throw new Error("Invalid backup.");
      const decipher = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length));
      decipher.setAAD(aadOf(cloudId, format)); decipher.setAuthTag(tag);
      const buf = Buffer.alloc(CHUNK), end = size - TAG_BYTES;
      for (let pos = head.length; pos < end;) {
        const n = readSync(fd, buf, 0, Math.min(CHUNK, end - pos), pos);
        if (n === 0) throw new Error("Invalid backup.");
        each(Buffer.from(decipher.update(buf.subarray(0, n))), format); pos += n;
      }
      let last: Buffer;
      try { last = decipher.final(); } catch { throw new Error("Backup failed its integrity check."); }
      each(last, format);
    } finally { closeSync(fd); }
  }
  // a generation half written when the service stopped is never finished: only this service writes here
  for (const cloud of readdirSync(options.dir)) {
    if (!CLOUD_ID.test(cloud) || !statSync(join(options.dir, cloud)).isDirectory()) continue;
    for (const name of readdirSync(join(options.dir, cloud))) if (name.endsWith(".part")) rmSync(join(options.dir, cloud, name), { force: true });
  }
  return {
    /** seals one generation as it arrives, a piece at a time (the volume is never held whole); `inspect` sees each plain
     *  piece first and may throw to stop. written beside its name and linked into place once whole, so a generation
     *  either exists complete or not at all, and never overwrites */
    /** `stored`: told the bytes written so far after each write, so a caller can stop a backup past its size (by throwing) */
    async writeStream(cloudId: string, key: Buffer, source: AsyncIterable<Uint8Array>, inspect: (chunk: Uint8Array) => void = () => {}, stored: (bytes: number) => void = () => {}): Promise<BackupRecord & { plainBytes: number }> {
      const dir = dirOf(cloudId), at = now();
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = `${String(at).padStart(13, "0")}-${randomBytes(4).toString("hex")}.ombb`, path = join(dir, file), part = join(dir, `.${file}.part`);
      const iv = randomBytes(IV_BYTES), cipher = createCipheriv("aes-256-gcm", key, iv), hash = createHash("sha256");
      cipher.setAAD(aadOf(cloudId, "gzip"));
      const fh = await open(part, "wx", 0o600);
      let bytes = 0, plainBytes = 0;
      const put = async (piece: Buffer) => { if (!piece.length) return; stored(bytes + piece.length); hash.update(piece); bytes += piece.length; for (let off = 0; off < piece.length;) off += (await fh.write(piece, off, piece.length - off)).bytesWritten; };
      async function* plain() { for await (const chunk of source) { inspect(chunk); plainBytes += chunk.length; yield chunk; } }
      try {
        await put(Buffer.concat([MAGIC_GZIP, iv]));
        await pipeline(Readable.from(plain()), createGzip({ level: GZIP_LEVEL }), async (zipped: AsyncIterable<Buffer>) => { for await (const z of zipped) await put(cipher.update(z)); });
        await put(cipher.final()); await put(cipher.getAuthTag());
        await fh.sync(); await fh.close();
        chmodSync(part, 0o400); linkSync(part, path);
      } finally {
        await fh.close().catch(() => {});
        rmSync(part, { force: true });
      }
      return { file, at, bytes, sha256: hash.digest("hex"), verifiedAt: null, plainBytes };
    },
    /** opens one generation a piece at a time and checks it end to end: authenticated, bound to its cloud, this cloud's
     *  volume (homeVolumeScan), and the sha256 of the file as stored. memory stays at one read buffer */
    async check(cloudId: string, key: Buffer, file: string): Promise<{ problem: string | null; sha256: string | null; plainBytes?: number }> {
      const path = pathOf(cloudId, file);
      let fh;
      try { fh = await open(path, "r"); } catch { return { problem: "unreadable", sha256: null }; }
      try {
        const size = (await fh.stat()).size, hash = createHash("sha256"), buf = Buffer.alloc(CHUNK);
        if (size < MAGIC.length + IV_BYTES + TAG_BYTES) return { problem: "unreadable", sha256: null };
        const head = Buffer.alloc(MAGIC.length + IV_BYTES), tag = Buffer.alloc(TAG_BYTES);
        await fh.read(head, 0, head.length, 0); await fh.read(tag, 0, TAG_BYTES, size - TAG_BYTES);
        const format = formatOf(head.subarray(0, MAGIC.length));
        if (!format) return { problem: "unreadable", sha256: null };
        const decipher = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length));
        decipher.setAAD(aadOf(cloudId, format)); decipher.setAuthTag(tag);
        const volume = homeVolumeScan(cloudId), bodyEnd = size - TAG_BYTES;
        let plainBytes = 0;
        const scan = { push(chunk: Uint8Array) { plainBytes += chunk.length; volume.push(chunk); }, end: () => volume.end() };
        const unzip = format === "gzip" ? createGunzip() : null;
        let unzipFailed = false;
        unzip?.on("data", (chunk: Buffer) => scan.push(chunk)).on("error", () => { unzipFailed = true; });
        const first = (events: string[]) => new Promise<void>(resolve => {
          const done = () => { for (const event of events) unzip!.off(event, done); resolve(); };
          for (const event of events) unzip!.once(event, done);
        });
        const feed = async (opened: Buffer) => {
          if (!unzip) { scan.push(opened); return; }
          if (!unzipFailed && !unzip.write(opened)) await first(["drain", "error"]);
        };
        hash.update(head);
        for (let pos = head.length; pos < bodyEnd;) {
          const { bytesRead } = await fh.read(buf, 0, Math.min(CHUNK, bodyEnd - pos), pos);
          if (bytesRead === 0) return { problem: "unreadable", sha256: null };
          const sealed = buf.subarray(0, bytesRead);
          hash.update(sealed); await feed(Buffer.from(decipher.update(sealed))); pos += bytesRead;
        }
        hash.update(tag);
        let last: Buffer;
        try { last = decipher.final(); } catch { unzip?.destroy(); return { problem: "unreadable", sha256: hash.digest("hex") }; }
        await feed(last);
        if (unzip && !unzipFailed) { const ended = first(["end", "error"]); unzip.end(); await ended; }
        if (unzipFailed) return { problem: "unreadable", sha256: hash.digest("hex") };
        return { problem: scan.end(), sha256: hash.digest("hex"), plainBytes };
      } finally { await fh.close(); }
    },
    /** one generation's tar a piece at a time (a restore), memory at a piece or two whatever its size; a generation that
     *  fails its integrity check throws at its end, so check() it first and act on what it held only once all was read */
    async *openStream(cloudId: string, key: Buffer, file: string): AsyncGenerator<Buffer> {
      const fh = await open(pathOf(cloudId, file), "r");
      try {
        const size = (await fh.stat()).size;
        if (size < MAGIC.length + IV_BYTES + TAG_BYTES) throw new Error("Invalid backup.");
        const head = Buffer.alloc(MAGIC.length + IV_BYTES), tag = Buffer.alloc(TAG_BYTES);
        await fh.read(head, 0, head.length, 0); await fh.read(tag, 0, TAG_BYTES, size - TAG_BYTES);
        const format = formatOf(head.subarray(0, MAGIC.length));
        if (!format) throw new Error("Invalid backup.");
        const decipher = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length));
        decipher.setAAD(aadOf(cloudId, format)); decipher.setAuthTag(tag);
        const bodyEnd = size - TAG_BYTES;
        async function* opened() {
          const buf = Buffer.alloc(CHUNK);
          for (let pos = head.length; pos < bodyEnd;) {
            const { bytesRead } = await fh.read(buf, 0, Math.min(CHUNK, bodyEnd - pos), pos);
            if (bytesRead === 0) throw new Error("Invalid backup.");
            yield Buffer.from(decipher.update(buf.subarray(0, bytesRead))); pos += bytesRead;
          }
          let last: Buffer;
          try { last = decipher.final(); } catch { throw new Error("Backup failed its integrity check."); }
          if (last.length) yield last;
        }
        if (format !== "gzip") { yield* opened(); return; }
        const unzip = createGunzip(), piped = pipeline(Readable.from(opened()), unzip);
        piped.catch(() => {});
        for await (const piece of unzip) yield piece as Buffer;
        await piped;
      } finally { await fh.close(); }
    },
    /** seals one generation; never overwrites */
    write(cloudId: string, key: Buffer, tar: Buffer): BackupRecord {
      const dir = dirOf(cloudId), at = now();
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = `${String(at).padStart(13, "0")}-${randomBytes(4).toString("hex")}.ombb`, path = join(dir, file);
      const iv = randomBytes(IV_BYTES), cipher = createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(aadOf(cloudId, "gzip"));
      const body = Buffer.concat([cipher.update(gzipSync(tar, { level: GZIP_LEVEL })), cipher.final()]), sealed = Buffer.concat([MAGIC_GZIP, iv, body, cipher.getAuthTag()]);
      const fd = openSync(path, "wx", 0o600);
      try { writeSync(fd, sealed); } finally { closeSync(fd); }
      chmodSync(path, 0o400);
      return { file, at, bytes: sealed.length, sha256: createHash("sha256").update(sealed).digest("hex"), verifiedAt: null };
    },
    /** whether one generation opens with this key (authenticated, bound to its cloud), read a piece at a time and never
     *  unpacked: memory stays at one read buffer whatever its size */
    opensSync(cloudId: string, key: Buffer, file: string): boolean {
      try { sealedPieces(cloudId, key, pathOf(cloudId, file), () => {}); return true; } catch { return false; }
    },
    /** one generation sealed again under a new key (a backup key rotation), a piece at a time and still compressed: the
     *  new file is read back under the new key and its contents' sha256 must match the old one's, or it is removed and
     *  this throws. The old file stays for the caller to remove */
    resealSync(cloudId: string, oldKey: Buffer, newKey: Buffer, file: string): BackupRecord {
      const source = pathOf(cloudId, file), dir = dirOf(cloudId), at = now();
      const next = `${String(at).padStart(13, "0")}-${randomBytes(4).toString("hex")}.ombb`, path = join(dir, next), part = join(dir, `.${next}.part`);
      const fd = openSync(part, "wx", 0o600), sealedHash = createHash("sha256"), plainHash = createHash("sha256");
      let bytes = 0, cipher: CipherGCM | null = null;
      const put = (piece: Buffer) => { if (!piece.length) return; sealedHash.update(piece); bytes += piece.length; for (let off = 0; off < piece.length;) off += writeSync(fd, piece, off, piece.length - off); };
      try {
        sealedPieces(cloudId, oldKey, source, (opened, format) => {
          if (!cipher) {
            const iv = randomBytes(IV_BYTES);
            cipher = createCipheriv("aes-256-gcm", newKey, iv); cipher.setAAD(aadOf(cloudId, format));
            put(Buffer.concat([format === "gzip" ? MAGIC_GZIP : MAGIC, iv]));
          }
          plainHash.update(opened); put(cipher.update(opened));
        });
        const sealing = cipher as CipherGCM | null;
        if (!sealing) throw new Error("Invalid backup.");
        put(sealing.final()); put(sealing.getAuthTag());
        fsyncSync(fd);
      } catch (error) { closeSync(fd); rmSync(part, { force: true }); throw error; }
      closeSync(fd);
      const reread = createHash("sha256");
      let same = false;
      try { sealedPieces(cloudId, newKey, part, opened => { reread.update(opened); }); same = reread.digest("hex") === plainHash.digest("hex"); } catch {}
      if (!same) { rmSync(part, { force: true }); throw new Error("A backup did not verify after sealing it with the new secret."); }
      chmodSync(part, 0o400); linkSync(part, path); rmSync(part, { force: true });
      return { file: next, at, bytes, sha256: sealedHash.digest("hex"), verifiedAt: null };
    },
    /** opens one generation: authenticated, and bound to its cloud */
    read(cloudId: string, key: Buffer, file: string): Buffer {
      const path = pathOf(cloudId, file), fd = openSync(path, "r");
      let sealed: Buffer;
      try { const size = fstatSync(fd).size; sealed = Buffer.alloc(size); let read = 0; while (read < size) read += readSync(fd, sealed, read, size - read, read); } finally { closeSync(fd); }
      const format = sealed.length < MAGIC.length + IV_BYTES + TAG_BYTES ? null : formatOf(sealed.subarray(0, MAGIC.length));
      if (!format) throw new Error("Invalid backup.");
      const iv = sealed.subarray(MAGIC.length, MAGIC.length + IV_BYTES), tag = sealed.subarray(sealed.length - TAG_BYTES);
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAAD(aadOf(cloudId, format)); decipher.setAuthTag(tag);
      let opened: Buffer;
      try { opened = Buffer.concat([decipher.update(sealed.subarray(MAGIC.length + IV_BYTES, sealed.length - TAG_BYTES)), decipher.final()]); }
      catch { throw new Error("Backup failed its integrity check."); }
      return format === "gzip" ? gunzipSync(opened) : opened;
    },
    sha256(cloudId: string, file: string): string | null {
      const path = pathOf(cloudId, file);
      if (!existsSync(path)) return null;
      const fd = openSync(path, "r"), hash = createHash("sha256"), chunk = Buffer.alloc(1 << 20);
      try { for (let n; (n = readSync(fd, chunk, 0, chunk.length, null)) > 0;) hash.update(chunk.subarray(0, n)); } finally { closeSync(fd); }
      return hash.digest("hex");
    },
    /** bytes free to an unprivileged writer on the disk this store is on */
    freeBytes(): number { if (options.freeBytes) return options.freeBytes(); const fs = statfsSync(options.dir); return fs.bavail * fs.bsize; },
    list(cloudId: string): string[] { const dir = dirOf(cloudId); return existsSync(dir) ? readdirSync(dir).filter(f => FILE.test(f)).sort() : []; },
    clouds(): string[] { return readdirSync(options.dir).filter(name => CLOUD_ID.test(name) && statSync(join(options.dir, name)).isDirectory()); },
    /** called only by the retention reconciler after its gate */
    remove(cloudId: string, file: string) { rmSync(pathOf(cloudId, file), { force: true }); },
  };
}
export type BackupStore = ReturnType<typeof createBackupStore>;
