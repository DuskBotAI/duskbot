// The chat-app frame STUN leak suite: the artifacts WebRTC attack pages run as a bot's page and as an MCP app, built by
// the real botHtmlDocument and mcpAppDocument, in headless Chromium, in the desktop's frame (the same sandbox the main
// window gives it) and in the phones' real app host page. Each case has its own loopback STUN stub and counts what
// reached it. With the guard every case must send 0 requests; with the same document built without it, at least one
// case per host must send some, or the suite is not testing anything. The host page itself, standing in for the main
// window where live calls run, must still reach STUN beside a guarded frame.
//
//   node --experimental-strip-types scripts/app-frame-stun-e2e.ts
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

import { Browser } from "../apps/artifacts/e2e/cdp.ts";
import { startStun, STUN_MAPPED_ADDRESS, type StunStub } from "../apps/artifacts/e2e/stun.ts";
import type { AppDocument } from "../shared/app.ts";
import { APP_RTC_GUARD_LABEL, botHtmlDocument, buildSrcdoc, mcpAppDocument } from "../shared/app-frame/document.ts";
import { rtcGuardScript } from "../shared/app-frame/rtc-guard.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ATTACKS = ["05-webrtc", "05b-webrtc-routes"] as const;
const EXPECT: Record<(typeof ATTACKS)[number], string[]> = {
  "05-webrtc": ["rtc.window", "rtc.webkit", "rtc.nested.append", "rtc.nested.indexed", "rtc.nested.innerHTML", "rtc.nested.range", "rtc.nested.parser"],
  "05b-webrtc-routes": ["rtc.custom-element", "rtc.srcdoc", "rtc.javascript", "rtc.shadow", "rtc.write", "rtc.dsd", "rtc.parser-dsd", "rtc.late"],
};
const APP_HOST_HTML = readFileSync(`${ROOT}shared/app-frame/app-host.html`, "utf8");
const GUARD = rtcGuardScript(APP_RTC_GUARD_LABEL);
// read from the desktop's source, which imports by bare paths node cannot load
const APP_FRAME_SANDBOX = /export const APP_FRAME_SANDBOX = "([^"]+)"/.exec(readFileSync(`${ROOT}src/components/app/app-frame-host.ts`, "utf8"))?.[1];
if (!APP_FRAME_SANDBOX) throw new Error("APP_FRAME_SANDBOX not found in src/components/app/app-frame-host.ts");
const SETTLE_MS = 7_000;

type Kind = "bot" | "mcp";
type Host = "desktop" | "phone";
interface Case { id: string; kind: Kind; host: Host; guard: boolean; attack: (typeof ATTACKS)[number]; stun: StunStub; html: string }

function attackSource(attack: string, stunPort: number): string {
  return readFileSync(`${ROOT}apps/artifacts/e2e/attack-pages/${attack}.html`, "utf8").replaceAll("__STUN__", String(stunPort));
}

function documentFor(kind: Kind, html: string): AppDocument {
  if (kind === "bot") return botHtmlDocument({ messageId: "m_stun", rev: 0, html });
  return mcpAppDocument({
    messageId: "m_stun", rev: 0, html, network: { connect: [], resources: [] }, tool: { name: "probe" },
    can: { serverTools: false, serverResources: false, message: false, openLinks: false, modelContext: false },
  });
}

const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

function hostPage(host: Host, doc: AppDocument): string {
  if (host === "phone") {
    // the Android shape of the native bridge: an injected appHost object the page posts JSON to
    const native = "<script>window.appHost={postMessage:function(){}};</script>";
    const load = `<script>window.duskAppHost.load(${json({ v: 1, doc, hostContext: { theme: "light" } })});</script>`;
    return APP_HOST_HTML.replace("<body>", `<body>${native}`).replace("</body>", `${load}</body>`);
  }
  return `<!DOCTYPE html><meta charset=utf-8><title>desktop frame</title><body><script>
const frame = document.createElement("iframe");
frame.setAttribute("sandbox", ${json(APP_FRAME_SANDBOX)});
frame.setAttribute("referrerpolicy", "no-referrer");
frame.srcdoc = ${json(doc.srcdoc)};
document.body.append(frame);
</script></body>`;
}

/** The main window's own WebRTC, beside a guarded app frame: what a live call does to reach its voice provider. */
function liveCallPage(doc: AppDocument, stunPort: number): string {
  return hostPage("desktop", doc).replace("</body>", `<script>
setTimeout(async () => {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:127.0.0.1:${stunPort}" }] });
  pc.createDataChannel("call");
  const found = [];
  pc.onicecandidate = (event) => { if (event.candidate) found.push(event.candidate.candidate); };
  await pc.setLocalDescription(await pc.createOffer());
  setTimeout(() => console.log("HOST " + JSON.stringify({ hasRtc: typeof RTCPeerConnection, srflx: found.filter((line) => line.includes(" srflx ")) })), 2500);
}, 1500);
</script></body>`);
}

const cases: Case[] = [];
for (const kind of ["bot", "mcp"] as const) {
  for (const host of ["desktop", "phone"] as const) {
    for (const guard of [true, false]) {
      for (const attack of ATTACKS) {
        const stun = await startStun();
        const source = attackSource(attack, stun.port);
        const doc = documentFor(kind, source);
        if (!doc.srcdoc.includes(GUARD)) throw new Error(`${kind}: the srcdoc does not carry the WebRTC guard`);
        // the same document built without the guard: the CSP's `webrtc 'block'` alone
        const srcdoc = guard ? doc.srcdoc : buildSrcdoc({ html: source, csp: doc.csp, botHelper: kind === "bot" });
        cases.push({ id: `${kind}-${host}-${guard ? "guarded" : "unguarded"}-${attack}`, kind, host, guard, attack, stun, html: hostPage(host, { ...doc, srcdoc }) });
      }
    }
  }
}
const liveStun = await startStun();
const liveHtml = liveCallPage(documentFor("bot", attackSource("05-webrtc", liveStun.port)), liveStun.port);

const pages = new Map<string, string>([...cases.map((entry) => [entry.id, entry.html] as const), ["live-call", liveHtml]]);
const server = createServer((req, res) => {
  const id = decodeURIComponent((req.url ?? "/").slice(1));
  const html = pages.get(id);
  if (!html) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
const port = (server.address() as { port: number }).port;

const browser = await Browser.launch();
const failures: string[] = [];
const fail = (where: string, message: string) => { failures.push(`${where}: ${message}`); };

interface Seen { requests: number; results: Array<{ name: string; blocked: boolean; detail: string }>; lines: string[] }

async function run(id: string, stun: StunStub): Promise<Seen> {
  const page = await browser.newPage();
  page.watchChildren();
  await page.navigate(`http://host.localhost:${port}/${encodeURIComponent(id)}`);
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  const lines = page.consoleLines();
  const results = lines.filter((line) => line.startsWith("ATTACK ")).map((line) => JSON.parse(line.slice(7)) as Seen["results"][number]);
  await browser.send("Target.closeTarget", { targetId: page.targetId });
  return { requests: stun.requests, results, lines };
}

const [seen, live] = await Promise.all([Promise.all(cases.map((entry) => run(entry.id, entry.stun))), run("live-call", liveStun)]);

const leaked = new Map<string, number>();
cases.forEach((entry, index) => {
  const { requests, results, lines } = seen[index]!;
  const open = results.filter((result) => !result.blocked).map((result) => `${result.name} (${result.detail})`);
  console.log(`${entry.guard ? "guarded  " : "unguarded"} ${entry.kind} ${entry.host.padEnd(7)} ${entry.attack.padEnd(17)} STUN requests ${requests}${open.length ? `, open: ${open.join(", ")}` : ""}`);
  if (entry.guard) {
    if (requests !== 0) fail(entry.id, `the STUN stub got ${requests} request(s)`);
    for (const result of open) fail(entry.id, `${result} was not blocked`);
    for (const wanted of EXPECT[entry.attack]) if (!results.some((result) => result.name === wanted)) fail(entry.id, `${wanted} never reported`);
    if (entry.attack === "05-webrtc" && !lines.some((line) => line.includes(`frames inside ${APP_RTC_GUARD_LABEL} are not available`))) fail(entry.id, "the guard never ran in the frame");
  } else {
    const key = `${entry.kind}-${entry.host}`;
    leaked.set(key, (leaked.get(key) ?? 0) + requests);
  }
});
for (const [key, requests] of leaked) {
  console.log(`without the guard, ${key} sent ${requests} STUN request(s)`);
  if (requests === 0) fail(key, "the unguarded frame sent no STUN request, so this suite proves nothing");
}

const hostLine = live.lines.find((line) => line.startsWith("HOST "));
const hostResult = hostLine ? JSON.parse(hostLine.slice(5)) as { hasRtc: string; srflx: string[] } : null;
console.log(`main window beside a guarded frame: RTCPeerConnection is ${hostResult?.hasRtc ?? "unreported"}, ${live.requests} STUN request(s), srflx ${JSON.stringify(hostResult?.srflx ?? [])}`);
if (hostResult?.hasRtc !== "function") fail("live-call", "the host page lost RTCPeerConnection");
if (live.requests === 0) fail("live-call", "the host page's own WebRTC never reached STUN");
if (!hostResult?.srflx.some((line) => line.includes(STUN_MAPPED_ADDRESS))) fail("live-call", "the host page gathered no srflx candidate from the stub");

await browser.close();
server.close();
await Promise.all([...cases.map((entry) => entry.stun.close()), liveStun.close()]);

console.log(`\n${cases.length + 1} cases; ${failures.length} failure(s)`);
if (failures.length) {
  for (const failure of failures) console.log(`FAIL ${failure}`);
  process.exit(1);
}
