// a delta update between two real files over real HTTP: a server on 127.0.0.1 serves the new file and its block map
// the way GitHub and dusk.bot do (one Range per request), and the updater's own download (electron/app-update-delta.mjs)
// builds the new file from the old one and the ranges it lacks. the first range request is cut off part way, so the
// delta resumes. it prints the bytes the server sent, and fails unless the result has the new file's sha256 and the
// server sent less than a third of it.
//   node scripts/testing/app-update-delta-real.mjs <old file> <new file> [--keep]
import { copyFileSync, createReadStream, mkdtempSync, rmSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

import { blockMap } from "../../electron/app-update-blocks.mjs";
import { updateDownload } from "../../electron/app-update-delta.mjs";
import { hashOf } from "../../electron/app-update-download.mjs";

const [from, to] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!from || !to) { console.error("usage: app-update-delta-real.mjs <old file> <new file> [--keep]"); process.exit(2); }
const keep = process.argv.includes("--keep");
const work = mkdtempSync(join(tmpdir(), "dusk-delta-real-"));
const say = (line) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${line}`);
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;

const size = statSync(to).size, sha256 = await hashOf(to);
let started = Date.now();
const map = await blockMap(to);
say(`map of ${basename(to)}: ${mb(size)}, ${JSON.parse(map).lengths.length} blocks, ${(map.length / 1024).toFixed(0)} KB, ${Date.now() - started} ms`);

let sent = 0, requests = 0, cut = false;
const server = createServer((req, res) => {
  requests += 1;
  if (req.url === "/new.blocks") { res.writeHead(200, { "content-length": Buffer.byteLength(map) }); return res.end(map); }
  if (req.url !== "/new") return res.writeHead(404).end();
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  const start = m ? Number(m[1]) : 0, end = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size) return res.writeHead(416, { "content-range": `bytes */${size}` }).end();
  res.writeHead(m ? 206 : 200, { "content-length": String(end - start + 1), "accept-ranges": "bytes", ...(m ? { "content-range": `bytes ${start}-${end}/${size}` } : {}) });
  const stream = createReadStream(to, { start, end });
  const dropAt = !cut && m && m[2] && end - start > 256 * 1024 ? 200 * 1024 : Infinity;
  let mine = 0;
  stream.on("data", (chunk) => {
    mine += chunk.length; sent += chunk.length;
    if (mine >= dropAt) { cut = true; say(`server: cut the connection after ${mb(mine)} of a ${mb(end - start + 1)} range`); stream.destroy(); res.destroy(); }
  });
  stream.pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const base = join(work, `old-${basename(from)}`), file = join(work, `new-${basename(to)}`);
copyFileSync(from, base);
const logs = [];
started = Date.now();
await updateDownload({ sources: [`${origin}/new`], file, sha256, base, map: { sha256: createHash("sha256").update(map).digest("hex"), sources: [`${origin}/new.blocks`] },
  wait: async () => {}, log: (line) => { logs.push(line); say(line); }, onRetry: (error) => say(`retry after ${error.code ?? error.message}`) });
const secs = (Date.now() - started) / 1000;
server.close();
const ok = (await hashOf(file)) === sha256;
say(`result sha256 ${ok ? "matches" : "DOES NOT MATCH"} ${sha256.slice(0, 16)}...`);
say(`server sent ${mb(sent)} of ${mb(size)} (${(100 * sent / size).toFixed(1)}%, ${(size / sent).toFixed(1)}x less) in ${requests} requests, ${secs.toFixed(1)} s`);
if (!keep) rmSync(work, { recursive: true, force: true });
const delta = logs.some((line) => line.includes("delta fetched"));
process.exit(ok && delta && cut && sent * 3 < size ? 0 : 1);
