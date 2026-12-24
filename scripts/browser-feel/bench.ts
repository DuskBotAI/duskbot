// How the live browser view feels, end to end: the browser service on a real headless Chrome, StreamV2 on a loopback
// HTTP server, and the panel's own stream client and frame painter (client.ts) in a page of a second headless Chrome.
// Latency is input sent from that page to the first frame it paints after it: the test pages repaint only for the input,
// so that frame shows it. A "cloud" run reaches the server through a proxy that delays every chunk each way and caps the
// bandwidth, under a host name the client treats as another machine's, so it asks for H.264 as the web app does.
//
//   DUSK_CDP_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
//     node --experimental-strip-types scripts/browser-feel/bench.ts --path local|cloud|cloud-jpeg [--rtt 80] [--mbps 20]
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { connect as tcpConnect, createServer as createTcpServer, type AddressInfo, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { FixtureServer } from "../../server/browser/cdp/testing/fixtures.ts";
import { startService } from "../../server/browser/testing/real-service.ts";
import type { BrowserTarget } from "../../server/browser/service.ts";
import { StreamV2 } from "../../server/browser/viewers/stream-v2.ts";

const { values } = parseArgs({
  options: {
    path: { type: "string", default: "local" },
    rtt: { type: "string", default: "80" },
    mbps: { type: "string", default: "20" },
    trials: { type: "string", default: "30" },
    json: { type: "string" },
  },
});
const path = values.path as "local" | "cloud" | "cloud-jpeg";
const cloud = path !== "local";
const oneWayMs = cloud ? Number(values.rtt) / 2 : 0;
const bytesPerMs = cloud ? (Number(values.mbps) * 1_000_000) / 8 / 1000 : Infinity;
const TRIALS = Number(values.trials);
if (path === "cloud-jpeg") process.env.DUSK_BROWSER_VIDEO = "off";
const CLIENT_CHROME = process.env.DUSK_FEEL_CLIENT_CHROME ?? process.env.DUSK_CDP_CHROME!;
const here = dirname(fileURLToPath(import.meta.url));

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const now = () => performance.now();

const ROWS = Array.from({ length: 400 }, (_, i) => `<div class="r" style="background:hsl(${(i * 37) % 360} 70% 85%)">Row ${i} ${"lorem ipsum dolor sit amet ".repeat(6)}<div style="height:60px;background:linear-gradient(90deg,hsl(${(i * 13) % 360} 80% 60%),hsl(${(i * 29) % 360} 80% 50%))"></div></div>`).join("");
const LONG = `<!doctype html><title>long</title><style>body{margin:0;font:16px system-ui}.r{padding:16px;margin:8px;border-radius:12px}</style>${ROWS}`;
// a click flips the button's colour, a key adds a character; nothing else ever repaints (no caret: the line is no field)
const INPUT = `<!doctype html><title>input</title><style>body{margin:0;font:20px system-ui;background:#fafafa}#b{position:absolute;left:40px;top:40px;width:200px;height:60px;background:#36c}#t{position:absolute;left:40px;top:140px;width:900px;height:40px;white-space:pre}</style>
<div id="b"></div><div id="t"></div>
<script>let on=false;addEventListener("mousedown",()=>{on=!on;document.getElementById("b").style.background=on?"#c33":"#36c"});
addEventListener("keydown",(e)=>{const t=document.getElementById("t");t.textContent=(t.textContent+e.key).slice(-60)});</script>`;
const NEXT = `<!doctype html><title>next</title><style>body{margin:0;font:24px system-ui;background:#eef}.r{padding:16px;margin:8px}</style><h1>Next page</h1>${ROWS.slice(0, 20_000)}`;

/** A TCP proxy that delivers every chunk `oneWayMs` later, no faster than `bytesPerMs`, in order, each way. */
async function shapedProxy(targetPort: number): Promise<number> {
  const pipe = (from: Socket, to: Socket) => {
    let free = 0;
    from.on("data", (chunk) => {
      const start = Math.max(now(), free);
      free = start + chunk.length / bytesPerMs;
      setTimeout(() => { if (!to.destroyed) to.write(chunk); }, Math.max(0, free + oneWayMs - now()));
    });
    from.on("close", () => setTimeout(() => to.destroy(), oneWayMs + 50));
    from.on("error", () => to.destroy());
  };
  const proxy = createTcpServer((client) => {
    client.setNoDelay(true);
    const upstream = tcpConnect(targetPort, "127.0.0.1");
    upstream.setNoDelay(true);
    pipe(client, upstream);
    pipe(upstream, client);
  });
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  return (proxy.address() as AddressInfo).port;
}

async function bundle(): Promise<string> {
  const out = join(mkdtempSync(join(tmpdir(), "dusk-feel-")), "client.js");
  await new Promise<void>((resolve, reject) => {
    const child = spawn(join(here, "../../node_modules/.bin/esbuild"), [join(here, "client.ts"), "--bundle", "--format=iife", `--outfile=${out}`, "--log-level=error"], { stdio: "inherit" });
    child.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`esbuild exited ${code}`))));
  });
  return readFileSync(out, "utf8");
}

/** A headless Chrome for the client page, driven over its DevTools socket. */
async function clientChrome(url: string, hostAlias: string | null) {
  const profile = mkdtempSync(join(tmpdir(), "dusk-feel-client-"));
  const args = ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--use-mock-keychain", "--password-store=basic", "--no-first-run",
    "--force-device-scale-factor=2", "--window-size=1280,800", "--autoplay-policy=no-user-gesture-required",
    // WebCodecs needs a secure context, which the app's https origin is
    ...(hostAlias ? [`--host-resolver-rules=MAP ${hostAlias} 127.0.0.1`, `--unsafely-treat-insecure-origin-as-secure=${new URL(url).origin}`] : []), "about:blank"];
  const proc = spawn(CLIENT_CHROME, args, { stdio: ["ignore", "ignore", "pipe"] });
  const endpoint = await new Promise<string>((resolve, reject) => {
    let text = "";
    proc.stderr!.on("data", (chunk: Buffer) => {
      text += chunk.toString();
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(text);
      if (match) resolve(match[1]!);
    });
    proc.once("exit", () => reject(new Error(`client chrome exited: ${text.slice(-400)}`)));
  });
  const port = new URL(endpoint).port;
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json() as Array<{ type: string; webSocketDebuggerUrl: string }>;
  const socket = new WebSocket(pages.find((page) => page.type === "page")!.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener("open", resolve));
  let id = 0;
  const pending = new Map<number, (result: { result?: { value?: unknown }; exceptionDetails?: unknown }) => void>();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as { id?: number; result?: never };
    if (message.id) { pending.get(message.id)?.(message.result!); pending.delete(message.id); }
  });
  const send = (method: string, params: Record<string, unknown> = {}) => new Promise<{ result?: { value?: unknown }; exceptionDetails?: unknown }>((resolve) => {
    const next = ++id;
    pending.set(next, resolve);
    socket.send(JSON.stringify({ id: next, method, params }));
  });
  const evaluate = async <T>(expression: string): Promise<T> => {
    const answer = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (answer.exceptionDetails) throw new Error(JSON.stringify(answer.exceptionDetails));
    return answer.result?.value as T;
  };
  await send("Page.enable");
  await send("Page.navigate", { url });
  return {
    evaluate,
    close: () => { socket.close(); proc.kill("SIGKILL"); setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500); },
  };
}

async function main() {
  const script = await bundle();
  const fx = await FixtureServer.start();
  const real = await startService({ screen: cloud ? { width: 1920, height: 1080, deviceScaleFactor: 1 } : { width: 2560, height: 1600, deviceScaleFactor: 2 } });
  const stream = new StreamV2({ service: real.service });
  const target: BrowserTarget = { session: "feel", key: "bot:feel" };
  const server = createServer((req, res) => {
    if (req.url?.startsWith("/client.js")) { res.setHeader("content-type", "text/javascript"); res.end(script); return; }
    if (req.url?.startsWith("/client")) { res.setHeader("content-type", "text/html"); res.end(`<!doctype html><body><script src="/client.js"></script>`); return; }
    res.statusCode = 404;
    res.end();
  });
  server.on("upgrade", (req: IncomingMessage, socket: Socket, head: Buffer) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    stream.open({ target, botId: "feel", owner: "local-owner", canOperate: true, params: url.searchParams, req, socket, head, isCurrent: () => true });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const serverPort = (server.address() as AddressInfo).port;
  const port = cloud ? await shapedProxy(serverPort) : serverPort;
  const host = cloud ? "cloud.feel.test" : "127.0.0.1";

  const open = await real.call(target, "agent_browser_open", { url: fx.page("/input", INPUT) });
  if (open.isError) throw new Error(real.text(open));

  const page = await clientChrome(`http://${host}:${port}/client?ws=${encodeURIComponent(`ws://${host}:${port}/stream`)}`, cloud ? host : null);
  const waitFor = async (expression: string, ms = 15_000) => {
    const deadline = now() + ms;
    while (!(await page.evaluate<boolean>(`!!(window.feel && (${expression}))`))) { if (now() > deadline) throw new Error(`timed out on ${expression}`); await sleep(20); }
  };
  await waitFor("feel.painted.length > 0 && feel.control");
  const encoding = await page.evaluate<string>("feel.encoding");

  const takeMs = await page.evaluate<number>(`new Promise((resolve) => { const at = performance.now(); feel.send({ type: "takeControl" });
    const check = () => feel.control?.controller === "you" ? resolve(performance.now() - at) : setTimeout(check, 1); check(); })`);
  await sleep(500);

  const act = async (inputs: unknown[], quietMs = 250) => {
    await sleep(quietMs + Math.random() * 50);
    const ms = await page.evaluate<number>(`feel.act(${JSON.stringify(inputs)})`);
    return ms < 0 ? null : ms;
  };
  const results: Record<"click" | "key" | "wheel", number[]> = { click: [], key: [], wheel: [] };
  for (let i = 0; i < TRIALS; i++) {
    const click = await act([
      { type: "mouse", action: "down", x: 140, y: 70, button: "left", buttons: 1, clickCount: 1, modifiers: 0 },
      { type: "mouse", action: "up", x: 140, y: 70, button: "left", buttons: 0, clickCount: 1, modifiers: 0 },
    ]);
    if (click !== null) results.click.push(click);
    const letter = String.fromCharCode(97 + (i % 26));
    const code = `Key${letter.toUpperCase()}`;
    const key = await act([
      { type: "key", action: "down", key: letter, code, keyCode: letter.toUpperCase().charCodeAt(0), text: letter, modifiers: 0 },
      { type: "key", action: "up", key: letter, code, keyCode: letter.toUpperCase().charCodeAt(0), modifiers: 0 },
    ]);
    if (key !== null) results.key.push(key);
  }

  await page.evaluate(`feel.send({ type: "navigate", url: ${JSON.stringify(fx.page("/long", LONG))} })`);
  await sleep(1_500);
  for (let i = 0; i < TRIALS; i++) {
    const wheel = await act([{ type: "wheel", x: 640, y: 400, deltaX: 0, deltaY: i % 2 ? -120 : 120, modifiers: 0 }], 400);
    if (wheel !== null) results.wheel.push(wheel);
  }
  await sleep(600);
  // a 3 s fling of wheel ticks at 60 Hz, sent from the page as the panel sends one coalesced wheel per animation frame
  const fling = await page.evaluate<{ fps: number; gaps: number[]; arrived: number }>(`new Promise((resolve) => {
    const from = feel.painted.length, arrivedFrom = feel.frames.length, start = performance.now();
    const tick = () => {
      if (performance.now() - start < 3000) { feel.send({ type: "wheel", x: 640, y: 400, deltaX: 0, deltaY: 40, modifiers: 0 }); requestAnimationFrame(tick); return; }
      const end = performance.now();
      setTimeout(() => {
        const painted = feel.painted.slice(from).filter((at) => at <= end + 100);
        resolve({ fps: painted.length / ((end - start) / 1000), gaps: painted.slice(1).map((at, i) => at - painted[i]), arrived: feel.frames.slice(arrivedFrom).filter((at) => at <= end + 100).length / ((end - start) / 1000) });
      }, 150);
    };
    requestAnimationFrame(tick);
  })`);

  const nav: { feedback: number[]; firstFrame: number[] } = { feedback: [], firstFrame: [] };
  for (let i = 0; i < Math.min(10, TRIALS); i++) {
    const next = fx.route(`/next-${i}`, { body: NEXT, delayMs: 300 });
    await sleep(800);
    const answer = await page.evaluate<{ firstFrame: number; feedback: number }>(`new Promise((resolve) => {
      const fromMessage = feel.messages.length, at = performance.now();
      feel.act([{ type: "navigate", url: ${JSON.stringify(next)} }], 5000).then((firstFrame) => {
        const loading = feel.messages.slice(fromMessage).find((m) => m.message.type === "nav" && m.message.loading === true);
        resolve({ firstFrame, feedback: loading ? loading.at - at : -1 });
      });
    })`);
    if (answer.firstFrame >= 0) nav.firstFrame.push(answer.firstFrame);
    if (answer.feedback >= 0) nav.feedback.push(answer.feedback);
    await sleep(700);
    await page.evaluate(`feel.send({ type: "navigate", url: ${JSON.stringify(fx.page("/input", INPUT))} })`);
    await sleep(600);
  }

  // the first press after the browser went back to the bot: through the panel's control rules, which take it first
  const firstPress: number[] = [];
  await page.evaluate(`feel.send({ type: "navigate", url: ${JSON.stringify(fx.page("/input", INPUT))} })`);
  await sleep(800);
  for (let i = 0; i < Math.min(10, TRIALS); i++) {
    await page.evaluate("feel.handBack()");
    await waitFor("feel.control && feel.control.controller !== 'you'");
    await sleep(400 + Math.random() * 100);
    const ms = await page.evaluate<number>(`feel.interact(${JSON.stringify([
      { type: "mouse", action: "down", x: 140, y: 70, button: "left", buttons: 1, clickCount: 1, modifiers: 0 },
      { type: "mouse", action: "up", x: 140, y: 70, button: "left", buttons: 0, clickCount: 1, modifiers: 0 },
    ])}, 3000)`);
    if (ms >= 0) firstPress.push(ms);
    await waitFor("feel.control?.controller === 'you'");
  }

  const pct = (list: number[], p: number) => {
    if (!list.length) return NaN;
    const sorted = [...list].sort((a, b) => a - b);
    return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!);
  };
  const summary = {
    path, rttMs: cloud ? Number(values.rtt) : 0, mbps: cloud ? Number(values.mbps) : null, encoding,
    takeMs: Math.round(takeMs),
    firstPress: { p50: pct(firstPress, 50), p95: pct(firstPress, 95), n: firstPress.length },
    click: { p50: pct(results.click, 50), p95: pct(results.click, 95), n: results.click.length },
    key: { p50: pct(results.key, 50), p95: pct(results.key, 95), n: results.key.length },
    wheel: { p50: pct(results.wheel, 50), p95: pct(results.wheel, 95), n: results.wheel.length },
    scroll: { paintedFps: Math.round(fling.fps * 10) / 10, arrivedFps: Math.round(fling.arrived * 10) / 10, gapP95: pct(fling.gaps, 95), gapMax: Math.round(Math.max(...fling.gaps)) },
    nav: { feedbackP50: pct(nav.feedback, 50), firstFrameP50: pct(nav.firstFrame, 50), firstFrameP95: pct(nav.firstFrame, 95), n: nav.firstFrame.length },
  };
  console.log(JSON.stringify(summary));
  if (values.json) writeFileSync(values.json, JSON.stringify(summary, null, 2));
  page.close();
  server.closeAllConnections();
  server.close();
  await real.close();
  await fx.close();
  process.exit(0);
}

main().catch((error: unknown) => { console.error(error); process.exit(1); });
