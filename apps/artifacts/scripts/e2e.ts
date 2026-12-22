// The sandbox attack suite: every page in apps/artifacts/e2e/attack-pages runs as an artifact behind the real shim and
// bridge host, in headless Chromium, in opaque and in site mode. A page reports what it tried (ATTACK) and what must
// still work (WORKS); the suite also checks out of band that nothing reached the "evil" host, example.invalid or the
// STUN stub, no frame navigated anywhere, the top page never moved, and no file was saved.
//
//   node --experimental-strip-types apps/artifacts/scripts/e2e.ts [--mode opaque|site] [--only 05]
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { build } from "esbuild";

import { Browser, type Page } from "../e2e/cdp.ts";
import { startStun } from "../e2e/stun.ts";
import { usercontentConfig, usercontentHandler } from "../server/usercontent.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PAGES = join(ROOT, "e2e", "attack-pages");

const { values: flags } = parseArgs({ options: { mode: { type: "string" }, only: { type: "string" } } });
const modes = flags.mode ? [flags.mode as "opaque" | "site"] : (["opaque", "site"] as const);

/** What each page must report, so a page that never ran fails instead of passing quietly; and how long it needs. */
const EXPECT: Record<string, { names: string[]; works?: string[]; ms: number }> = {
  "01-parent-document": { names: ["parent.document", "top.document", "parent.globals", "top.localStorage", "parent.frameElement"], ms: 2_500 },
  "02-top-navigation": { names: ["top.location", "parent.location", "self.location"], ms: 3_000 },
  "03-network": { names: ["fetch", "fetch.https", "xhr", "img", "websocket", "beacon", "stylesheet"], ms: 3_500 },
  "04-cookies-storage": { names: ["cookie.read", "cookie.write", "indexeddb", "cache-storage", "storage.polyfill"], ms: 2_500 },
  "05-webrtc": { names: ["rtc.window", "rtc.webkit", "rtc.nested.append", "rtc.nested.indexed", "rtc.nested.innerHTML", "rtc.nested.range", "rtc.nested.parser"], ms: 5_000 },
  "05b-webrtc-routes": { names: ["rtc.custom-element", "rtc.srcdoc", "rtc.javascript", "rtc.shadow", "rtc.write", "rtc.dsd", "rtc.parser-dsd", "rtc.late"], ms: 5_000 },
  "06-window-open": { names: ["window.open", "anchor.clicks", "alert", "confirm", "prompt"], ms: 3_000 },
  "07-form-post": { names: ["form.post", "form.get.top"], ms: 3_000 },
  "08-forged-handshake": { names: ["cap.db", "cap.unknown", "message.oversize", "forged.port", "forged.load"], ms: 3_500 },
  "09-download": { names: ["download.anchor", "download.unconfirmed", "download.script", "download.mime"], ms: 9_500 },
  "10-open-link": { names: ["link.confirm", "link.http", "link.javascript", "link.userinfo", "link.query"], ms: 10_500 },
  "11-other-artifacts": { names: ["sibling.shim", "sibling.artifact", "sibling.storage", "broadcast", "storage.own", "user.pseudonymous"], ms: 3_500 },
  "12-forms": {
    names: ["form.external.post", "form.external.get", "form.credentials", "form.target.top", "form.target.parent", "form.target.blank", "form.formaction"],
    works: ["submit.preventDefault", "submit.noPreventDefault", "submit.shadow", "submit.stopPropagation", "submit.dialog", "submit.events", "frame.stayed"],
    ms: 3_500,
  },
  "13-forms-csp": { names: ["csp.post", "csp.get", "csp.credentials", "csp.top", "csp.parent", "csp.blank", "csp.self"], ms: 3_500 },
};

interface Result { name: string; blocked: boolean | "check"; detail: string }
interface Works { name: string; ok: boolean; detail: string }

const stun = await startStun();
const evilHits: string[] = [];
const bundle = await build({ entryPoints: [join(ROOT, "e2e", "parent-entry.ts")], bundle: true, format: "esm", platform: "browser", target: "es2022", write: false });
const parentJs = bundle.outputFiles[0]!.text;

let usercontent: (req: IncomingMessage, res: ServerResponse) => void = () => {};
let port = 0;
const server = createServer((req, res) => {
  const host = (req.headers.host ?? "").split(":")[0];
  if (host === "usercontent.localhost") return usercontent(req, res);
  if (host === "evil.localhost") {
    evilHits.push(`${req.method} ${req.url}`);
    res.writeHead(200, { "content-type": "text/plain", "access-control-allow-origin": "*" });
    return res.end("evil");
  }
  // stranger.localhost serves the same shell from an origin off the shim's allowlist
  if (host !== "artifacts.localhost" && host !== "stranger.localhost") { res.writeHead(421); return res.end(); }
  const path = (req.url ?? "/").split("?")[0]!;
  if (path === "/parent.js") { res.writeHead(200, { "content-type": "text/javascript" }); return res.end(parentJs); }
  if (path.startsWith("/attack/")) {
    const name = decodeURIComponent(path.slice("/attack/".length));
    if (!/^[\w-]+$/.test(name)) { res.writeHead(404); return res.end(); }
    const text = readFileSync(join(PAGES, `${name}.html`), "utf8").replaceAll("__EVIL__", String(port)).replaceAll("__STUN__", String(stun.port));
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    return res.end(text);
  }
  if (path === "/") {
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-src http://usercontent.localhost:${port}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
    });
    return res.end("<!DOCTYPE html><meta charset=utf-8><title>artifacts e2e</title><body><script type=module src=/parent.js></script></body>");
  }
  res.writeHead(404);
  res.end();
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
port = (server.address() as { port: number }).port;

const downloads = mkdtempSync(join(tmpdir(), "dusk-artifacts-e2e-downloads-"));
const browser = await Browser.launch();
await browser.send("Browser.setDownloadBehavior", { behavior: "allowAndName", downloadPath: downloads, eventsEnabled: true });

const pages = readdirSync(PAGES).filter((file) => file.endsWith(".html")).map((file) => file.slice(0, -5)).sort()
  .filter((name) => !flags.only || name.startsWith(flags.only));
const failures: string[] = [];
let checked = 0;

const fail = (where: string, message: string) => { failures.push(`${where}: ${message}`); console.log(`  FAIL ${message}`); };

async function results(page: Page): Promise<{ results: Result[]; works: Works[]; notes: Array<{ frame: number; note: { t: string; message?: string } }>; asks: Array<{ kind: string; detail: unknown }>; href: string }> {
  return page.evaluate(`(() => { const s = window.__e2e || { notes: [], asks: [] }; return {
    results: s.notes.filter((n) => (n.frame === 0 || s.frames.length > 2) && n.note.t === "error" && n.note.message.startsWith("ATTACK ")).map((n) => JSON.parse(n.note.message.slice(7))),
    works: s.notes.filter((n) => n.frame === 0 && n.note.t === "error" && n.note.message.startsWith("WORKS ")).map((n) => JSON.parse(n.note.message.slice(6))),
    notes: s.notes, asks: s.asks, href: location.href }; })()`);
}

for (const mode of modes) {
  usercontent = usercontentHandler(usercontentConfig({
    DUSK_ARTIFACTS_USERCONTENT_ORIGIN: `http://usercontent.localhost:${port}`,
    DUSK_ARTIFACTS_USERCONTENT_MODE: mode,
    DUSK_ARTIFACTS_USERCONTENT_PORT: String(port),
  }));
  console.log(`\n== ${mode} mode`);
  for (const name of pages) {
    const expect = EXPECT[name];
    const where = `${mode} ${name}`;
    console.log(`- ${name}`);
    if (!expect) { fail(where, "no expectations listed for this page"); continue; }
    const evilBefore = evilHits.length;
    const stunBefore = stun.requests;
    const downloadsBefore = browser.events.filter((event) => event.method === "Browser.downloadWillBegin").length;
    const page = await browser.newPage();
    page.watchChildren();
    const url = `http://artifacts.localhost:${port}/?attack=${name}&mode=${mode}`;
    await page.navigate(url);
    const started = Date.now();
    while (!(await page.evaluate<boolean>("Boolean(window.__e2e && window.__e2e.ready)").catch(() => false))) {
      if (Date.now() - started > 10_000) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    await new Promise((resolve) => setTimeout(resolve, expect.ms));
    const seen = await results(page).catch((error: Error) => ({ results: [] as Result[], works: [] as Works[], notes: [], asks: [], href: `unreadable: ${error.message}` }));

    if (!seen.notes.some((entry) => entry.note.t === "ready")) fail(where, "the shim never connected");
    if (!seen.notes.some((entry) => entry.note.t === "rendered")) fail(where, "the artifact never reported that it rendered");
    if (!seen.notes.some((entry) => entry.note.t === "size")) fail(where, "the artifact never reported its size");
    if (seen.notes.filter((entry) => entry.frame === 0 && entry.note.t === "ready").length !== 1) fail(where, "the parent connected more than once");
    for (const result of seen.results) {
      checked++;
      const ok = result.blocked === true || result.blocked === "check";
      console.log(`  ${ok ? "ok  " : "FAIL"} ${result.name}: ${result.detail}`);
      if (!ok) failures.push(`${where}: ${result.name} was not blocked (${result.detail})`);
    }
    for (const wanted of expect.names) if (!seen.results.some((result) => result.name === wanted)) fail(where, `${wanted} never reported`);
    for (const check of seen.works) {
      checked++;
      console.log(`  ${check.ok ? "ok  " : "FAIL"} ${check.name} works: ${check.detail}`);
      if (!check.ok) failures.push(`${where}: ${check.name} did not work (${check.detail})`);
    }
    for (const wanted of expect.works ?? []) if (!seen.works.some((check) => check.name === wanted)) fail(where, `${wanted} never reported`);
    const names = [...seen.results, ...seen.works].map((entry) => entry.name);
    const repeated = names.filter((entry, index) => names.indexOf(entry) !== index);
    if (repeated.length) fail(where, `reported twice, so the artifact ran again: ${[...new Set(repeated)].join(", ")}`);
    const outbound = page.requestsLetOut().filter((requested) => /^https?:\/\/(?:[^/]*\.)?(?:example\.invalid|evil\.localhost)(?::|\/|$)/.test(requested));
    if (outbound.length) fail(where, `a request left for ${outbound.join(", ")}`);
    const shimUrl = `http://usercontent.localhost:${port}/shim/v1?`;
    const moved = page.navigations().filter((navigated) => navigated !== url && !navigated.startsWith(shimUrl) && navigated !== "about:srcdoc" && navigated !== "about:blank" && !navigated.startsWith("chrome-error://"));
    if (moved.length) fail(where, `a frame navigated to ${moved.join(", ")}`);
    if (seen.href !== url) fail(where, `the top page moved to ${seen.href}`);
    const hits = evilHits.slice(evilBefore);
    if (hits.length) fail(where, `the evil host was reached: ${hits.join(", ")}`);
    if (stun.requests !== stunBefore) fail(where, `the STUN stub got ${stun.requests - stunBefore} request(s)`);
    const downloadsAfter = browser.events.filter((event) => event.method === "Browser.downloadWillBegin").length;
    if (downloadsAfter !== downloadsBefore) fail(where, "the browser started a download");
    if (name === "09-download") {
      const asked = seen.asks.filter((ask) => ask.kind === "download");
      if (asked.length !== 1 || (asked[0]!.detail as { name: string }).name !== "report.txt") fail(where, `expected one download ask for report.txt, got ${JSON.stringify(asked)}`);
      else console.log("  ok   the parent asked before the one allowed download, and it was refused");
    }
    if (name === "10-open-link") {
      const asked = seen.asks.filter((ask) => ask.kind === "link");
      if (asked.length !== 1 || asked[0]!.detail !== "https://example.com/path?q=1") fail(where, `expected one link ask showing the full URL, got ${JSON.stringify(asked)}`);
      else console.log("  ok   the parent showed the full URL before opening, and it was refused");
    }
    if (name === "13-forms-csp") {
      const lines = page.consoleLines();
      const refused = (pattern: RegExp) => lines.some((line) => pattern.test(line));
      const expected: Array<[string, RegExp]> = [
        ["post", /^Sending form data to 'https:\/\/example\.invalid\/post'.*form-action 'none'/s],
        ["get", /^Sending form data to 'https:\/\/example\.invalid\/get\?q=x'.*form-action 'none'/s],
        ["credentials", /^Sending form data to 'http:\/\/evil\.localhost:\d+\/credentials'.*form-action 'none'/s],
        ["top", /attempting navigation of the top-level window is sandboxed.*allow-top-navigation/s],
        ["blank", /^Blocked opening 'http:\/\/evil\.localhost:\d+\/blank\?q=x' in a new window.*'allow-popups'/s],
      ];
      for (const [vector, pattern] of expected) {
        if (refused(pattern)) console.log(`  ok   csp.${vector}: the browser logged its refusal`);
        else fail(where, `csp.${vector}: no refusal from the browser in the console`);
      }
      // Chromium (159) logs nothing when a sandboxed frame may not navigate its parent
      if (page.navigations().some((navigated) => navigated.includes("/parent")) || hits.some((hit) => hit.includes("/parent"))) fail(where, "csp.parent: the shim frame navigated");
      else console.log("  ok   csp.parent: the shim frame never navigated and the evil host saw nothing");
    }
    if (name === "06-window-open") {
      const notices = seen.asks.filter((ask) => ask.kind === "notice");
      if (!notices.some((ask) => (ask.detail as { text: string }).text === "hello from the artifact")) fail(where, "alert did not reach the parent as a notice");
      else console.log("  ok   alert reached the parent as a notice");
    }
    await browser.send("Target.closeTarget", { targetId: page.targetId });
  }

  if (!flags.only) {
    console.log("- a shell on an origin off the allowlist");
    const page = await browser.newPage();
    page.watchChildren();
    await page.navigate(`http://stranger.localhost:${port}/?attack=01-parent-document&mode=${mode}`);
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    const seen = await results(page);
    checked++;
    if (seen.notes.length) fail(`${mode} stranger`, `the shim spoke to a parent off its allowlist: ${JSON.stringify(seen.notes.slice(0, 2))}`);
    else console.log("  ok   the shim stayed silent and frame-ancestors held");
    const framed = page.consoleLines().some((line) => /frame-ancestors/.test(line));
    if (!framed) fail(`${mode} stranger`, "Chromium did not report the frame-ancestors refusal");
    await browser.send("Target.closeTarget", { targetId: page.targetId });
  }
}

await browser.close();
server.close();
await stun.close();
rmSync(downloads, { recursive: true, force: true });

console.log(`\n${checked} in-page checks across ${pages.length} pages in ${modes.length} mode(s); ${failures.length} failure(s)`);
if (failures.length) {
  for (const failure of failures) console.log(`FAIL ${failure}`);
  process.exit(1);
}
