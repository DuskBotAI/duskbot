#!/usr/bin/env node
// Bad-network proxy for the native apps: point -duskURL at it instead of the fixture.
//   node apps/native-test/stress-proxy.mjs --target http://127.0.0.1:PORT [--port 21999] [--latency 0] [--kbps 0]
// Control while running (same port): GET /__proxy?latency=800&kbps=50&offline=1&mode=reset|hang|refuse
//   offline=1 + mode=reset  -> every request and open stream is destroyed (connection reset)
//   offline=1 + mode=hang   -> requests are accepted and never answered (captive / dead wifi)
//   offline=1 + mode=refuse -> the listener closes (ECONNREFUSED) until offline=0
// GET /__proxy alone prints the current settings and open stream count.
import http from "node:http";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const target = new URL(arg("--target", process.env.STRESS_TARGET ?? "http://127.0.0.1:20933"));
const port = Number(arg("--port", 21999));
const cfg = { latency: Number(arg("--latency", 0)), kbps: Number(arg("--kbps", 0)), offline: false, mode: "reset" };
const open = new Set();
let server;
let reqs = 0;

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);

function throttle(src, dst) {
  if (!cfg.kbps) { src.pipe(dst); return; }
  src.on("data", async (chunk) => {
    src.pause();
    for (let i = 0; i < chunk.length; i += 1024) {
      if (dst.destroyed) return;
      dst.write(chunk.subarray(i, i + 1024));
      await delay((Math.min(1024, chunk.length - i) * 8) / cfg.kbps);
    }
    src.resume();
  });
  src.on("end", () => dst.end());
}

async function handle(req, res) {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/__proxy") {
    for (const k of ["latency", "kbps"]) if (url.searchParams.has(k)) cfg[k] = Number(url.searchParams.get(k));
    if (url.searchParams.has("mode")) cfg.mode = url.searchParams.get("mode");
    if (url.searchParams.has("offline")) setOffline(url.searchParams.get("offline") === "1");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ...cfg, openStreams: open.size, requests: reqs }));
    return;
  }
  reqs++;
  if (cfg.offline) { if (cfg.mode === "hang") { open.add(res); res.on("close", () => open.delete(res)); return; } req.socket.destroy(); return; }
  if (cfg.latency) await delay(cfg.latency);
  const headers = { ...req.headers, host: target.host };
  const up = http.request({ host: target.hostname, port: target.port, method: req.method, path: req.url, headers }, (ur) => {
    res.writeHead(ur.statusCode, ur.headers);
    if (String(ur.headers["content-type"]).includes("event-stream")) { open.add(res); res.on("close", () => open.delete(res)); }
    throttle(ur, res);
  });
  up.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  res.on("close", () => up.destroy());
  req.pipe(up);
}

function setOffline(on) {
  cfg.offline = on;
  log(on ? `offline (${cfg.mode}), dropping ${open.size} streams` : "online");
  if (on && cfg.mode !== "hang") for (const r of open) r.socket?.destroy();
  if (on && cfg.mode === "refuse") { server.close(); for (const r of open) r.socket?.destroy(); setTimeout(() => listen(true), 0); }
  if (!on && !server.listening) listen();
}

// in refuse mode a tiny control listener stays up on port+1 so the proxy can be switched back on
let control;
function listen(refuseMode = false) {
  if (refuseMode) {
    control ??= http.createServer((req, res) => { const u = new URL(req.url, "http://x"); if (u.searchParams.get("offline") === "0") { cfg.offline = false; listen(); } res.end(JSON.stringify(cfg)); }).listen(port + 1, "127.0.0.1");
    return;
  }
  server = http.createServer(handle);
  server.listen(port, "127.0.0.1", () => log(`proxy :${port} -> ${target.href} latency=${cfg.latency}ms kbps=${cfg.kbps}`));
}
listen();
