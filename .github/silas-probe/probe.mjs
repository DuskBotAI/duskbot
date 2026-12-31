import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import path from "node:path";
const exe = path.join(process.env.LOCALAPPDATA, "Silas", "silas.exe");
const setup = process.env.SETUP;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = [];
http.createServer((q, r) => {
  if (q.url.startsWith("/favicon")) return r.writeHead(404).end();
  seen.push({ url: q.url, cookie: q.headers.cookie || "" });
  const headers = { "content-type": "text/html" };
  const set = /^\/set\/(\w+)/.exec(q.url);
  if (set) headers["set-cookie"] = [`keep_${set[1]}=1; Max-Age=31536000; Path=/; HttpOnly`, `session_${set[1]}=1; Path=/`];
  r.writeHead(200, headers).end("<title>probe</title>ok");
}).listen(8765, "127.0.0.1");
const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9222 --remote-allow-origins=*" };
let socket, next = 0;
async function connect() {
  for (let i = 0; i < 30; i++) {
    try {
      const list = await (await fetch("http://127.0.0.1:9222/json/list")).json();
      const page = list.find((t) => t.type === "page" && /tauri\.localhost/.test(t.url));
      if (page) {
        socket = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
        return;
      }
    } catch {}
    await sleep(1000);
  }
  try { console.log(await (await fetch("http://127.0.0.1:9222/json/list")).text()); } catch (e) { console.log("list failed", e.cause?.code); }
  console.log(ps("Get-CimInstance Win32_Process | Where-Object Name -match 'silas|msedgewebview2' | Select-Object -ExpandProperty CommandLine"));
  throw Error("no page");
}
function invoke(cmd, args = {}) {
  const id = ++next;
  const expression = `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)}).then(v=>JSON.stringify({v}),e=>JSON.stringify({e:String(e&&e.message||e)}))`;
  return new Promise((ok) => {
    const on = (m) => { const d = JSON.parse(m.data); if (d.id === id) { socket.removeEventListener("message", on); ok(d.result?.result?.value ? JSON.parse(d.result.result.value) : d); } };
    socket.addEventListener("message", on);
    socket.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
  });
}
const start = () => spawn(exe, [], { env, detached: true, stdio: "ignore" }).unref();
const running = () => execFileSync("tasklist", ["/FI", "IMAGENAME eq silas.exe"]).toString().includes("silas.exe");
const ps = (s) => execFileSync("powershell", ["-NoProfile", "-Command", s]).toString();
const ways = {
  close: () => ps("(Get-Process silas).CloseMainWindow()"),
  kill: () => execFileSync("taskkill", ["/F", "/IM", "silas.exe"]).toString(),
  update: () => execFileSync(setup, ["/S", "/UPDATE"]).toString(),
};
async function visit(botId, route) {
  const from = seen.length;
  const done = await invoke("browser_navigate", { botId, url: `http://127.0.0.1:8765${route}` });
  if (done.e) console.log("navigate error", done.e);
  for (let i = 0; i < 40; i++) { const hit = seen.slice(from).find((s) => s.url === route); if (hit) return hit.cookie; await sleep(500); }
  return "NO VISIT";
}
start();
await connect();
await sleep(5000);
const load = await invoke("workspace_load");
let bot = load.v?.bots?.[0]?.id;
if (!bot) { const made = await invoke("bot_create", JSON.parse(process.env.BOT)); console.log("made", JSON.stringify(made).slice(0, 300)); bot = made.v?.id ?? made.v?.bot?.id ?? (await invoke("workspace_load")).v?.bots?.[0]?.id; }
console.log("bot", bot, JSON.stringify(await invoke("background_set", { keepRunning: false })));
const rows = [];
let n = 0;
for (const [way, wait] of [["close", 40000], ["close", 1000], ["kill", 40000], ["kill", 1000], ["update", 40000], ["update", 1000]]) {
  const tag = `${way}${++n}`;
  await visit(bot, `/set/${tag}`);
  await sleep(wait);
  try { ways[way](); } catch (e) { console.log(way, String(e).slice(0, 300)); }
  for (let i = 0; i < 40 && running(); i++) await sleep(500);
  const stopped = !running();
  await sleep(4000);
  start();
  await connect();
  await sleep(3000);
  const cookie = await visit(bot, `/check/${tag}`);
  rows.push({ way, wait, stopped, kept: cookie.includes(`keep_${tag}=`), session: cookie.includes(`session_${tag}=`) });
  console.log(JSON.stringify(rows.at(-1)));
}
console.table(rows);
process.exit(0);
