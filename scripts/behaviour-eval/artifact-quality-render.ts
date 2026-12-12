// Renders a stored artifact the way the artifacts site does: the real user-content shim (usercontentHandler) on
// usercontent.localhost, opaque mode, and a parent page on artifacts.localhost that mounts it with the real bridge host
// (mountArtifactFrame, bundled with esbuild as apps/artifacts/scripts/e2e.ts does). The shim builds the artifact's
// srcdoc with BOT_HTML_CSP, the SDK and, for jsx, the JSX shell, inside an `allow-scripts allow-forms` frame. Docs are
// Markdown: rendered plainly with react-markdown for a screenshot only.
import { agentBrowserChrome } from "./artifacts-e2e-browser.ts";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { build } from "esbuild";
import { Browser, type Page } from "../../apps/artifacts/e2e/cdp.ts";
import { usercontentConfig, usercontentHandler } from "../../apps/artifacts/server/usercontent.ts";
import { artifactErrors, type Interaction, type Measure } from "./artifact-quality-score.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const HEADLESS_SHELL = join(process.env.HOME ?? "", "Library", "Caches", "ms-playwright", "chromium_headless_shell-1255", "chrome-headless-shell-mac-arm64", "chrome-headless-shell");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const PARENT_ENTRY = `
import { mountArtifactFrame } from "./apps/artifacts/web/src/lib/bridge-host.ts";
const state = { notes: [], asks: [], ready: false, height: 0 };
window.__q = state;
const id = new URLSearchParams(location.search).get("id");
const item = await fetch("/source/" + encodeURIComponent(id)).then((r) => r.json());
const container = document.createElement("div");
container.style.cssText = "width:100%;height:" + innerHeight + "px";
document.body.append(container);
window.__setHeight = (h) => { container.style.height = h + "px"; };
const frame = mountArtifactFrame({
  container,
  usercontent: { mode: "opaque", origin: location.protocol + "//usercontent.localhost:" + location.port },
  load: { format: item.format, source: item.source, title: item.title, theme: "light", caps: ["downloads", "links", "user"], user: null },
  onNote: (note) => { state.notes.push(note); if (note.t === "size") state.height = note.height; },
  confirmDownload: async (ask) => { state.asks.push({ kind: "download", ask }); return false; },
  confirmLink: async (url) => { state.asks.push({ kind: "link", url }); return false; },
  notice: (shown) => state.asks.push({ kind: "notice", shown }),
});
await frame.ready;
state.ready = true;
`;

const DOC_STYLE = "body{margin:0;background:#fff;color:#1d1d1f;font:16px/1.6 -apple-system,system-ui,sans-serif}main{max-width:760px;margin:0 auto;padding:48px 24px}"
  + "table{border-collapse:collapse;margin:16px 0;display:block;overflow-x:auto}th,td{border:1px solid #ddd;padding:6px 10px;text-align:left}h1{font-size:32px;line-height:1.2}"
  + "code{background:#f4f4f5;padding:1px 4px;border-radius:4px}pre{background:#f4f4f5;padding:12px;overflow:auto}";

export interface RenderInput { id: string; format: "html" | "jsx" | "markdown"; source: string; title: string }
export interface AppRender { widths: Record<string, Measure>; interaction?: Interaction; judgeShots: Record<string, string> }

/** the inner document's facts; run inside the artifact's own frame */
const MEASURE = `(() => {
  const doc = document.documentElement, body = document.body || doc;
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const all = [...body.querySelectorAll("*")].filter((el) => !["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"].includes(el.tagName));
  const heading = document.querySelector("h1, h2");
  return {
    scrollWidth: Math.max(doc.scrollWidth, body.scrollWidth), clientWidth: doc.clientWidth,
    height: Math.max(doc.scrollHeight, body.scrollHeight),
    textChars: (body.innerText || "").trim().length, elements: all.filter(visible).length,
    canvases: [...document.querySelectorAll("canvas")].filter(visible).length,
    controls: [...document.querySelectorAll("button, input, select, textarea, a[href], [role=button], [tabindex], [onclick]")].filter(visible).length,
    visibleText: (body.innerText || "").slice(0, 6000),
    bodyFont: getComputedStyle(body).fontFamily, headingFont: heading ? getComputedStyle(heading).fontFamily : "",
  };
})()`;

/** a fingerprint of what a game shows: canvas pixels, text and markup */
const SIGNATURE = `(() => {
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
  const canvases = [...document.querySelectorAll("canvas")].map((c) => { try { return hash(c.toDataURL()); } catch { return 0; } }).join(",");
  return canvases + "|" + hash(document.body.innerText) + "|" + hash(document.body.innerHTML);
})()`;

/** where to click first in a game: a start-like button, else the biggest canvas, else the first two pointer targets */
const TARGETS = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.top >= 0 && r.top < innerHeight - 4; };
  const centre = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, (innerHeight - r.top) / 2)), what: el.tagName.toLowerCase() + (el.textContent ? ":" + el.textContent.trim().slice(0, 20) : "") }; };
  const out = [];
  const start = [...document.querySelectorAll("button, [role=button]")].filter(vis).find((el) => /start|play|begin|new game/i.test(el.textContent || ""));
  if (start) out.push(centre(start));
  const canvas = [...document.querySelectorAll("canvas")].filter(vis).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (canvas) out.push(centre(canvas));
  if (!canvas) for (const el of [...document.querySelectorAll("body *")].filter((el) => vis(el) && getComputedStyle(el).cursor === "pointer" && !el.querySelector("*[style*=pointer]") && el.children.length <= 3).slice(0, 2)) out.push(centre(el));
  return out;
})()`;

/** Chromium's console line when a sandbox without allow-forms stops a submit; the submit event never fires then */
const FORM_BLOCKED = /Blocked form submission/i;

/** fills each form's empty fields with a plausible value and submits it the way a press of its submit button does */
const SUBMIT_FORMS = `(() => {
  const forms = [...document.forms].slice(0, 4);
  for (const form of forms) {
    for (const field of form.querySelectorAll("input, textarea")) {
      if (field.value || ["checkbox", "radio", "submit", "button", "hidden", "file", "range", "color"].includes(field.type)) continue;
      field.value = field.type === "email" ? "sam@example.invalid" : field.type === "number" ? "3" : field.type === "date" ? "2027-01-15" : field.type === "time" ? "09:30" : "Buy oat milk";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const button = form.querySelector("button:not([type=button]):not([type=reset]), input[type=submit]");
    try { form.requestSubmit(button || undefined); } catch { /* a button outside the form */ }
  }
  return forms.length;
})()`;

const KEYS: Array<{ key: string; code: string; vk: number; text?: string }> = [
  { key: " ", code: "Space", vk: 32, text: " " }, { key: "ArrowRight", code: "ArrowRight", vk: 39 }, { key: "ArrowRight", code: "ArrowRight", vk: 39 },
  { key: "ArrowUp", code: "ArrowUp", vk: 38 }, { key: "ArrowLeft", code: "ArrowLeft", vk: 37 }, { key: "ArrowDown", code: "ArrowDown", vk: 40 }, { key: "Enter", code: "Enter", vk: 13, text: "\r" },
];

export class Renderer {
  private server!: Server;
  private port = 0;
  private browser!: Browser;
  private sources = new Map<string, RenderInput>();
  private files = new Map<string, string>();
  private lock: Promise<unknown> = Promise.resolve();

  static async start(): Promise<Renderer> {
    const renderer = new Renderer();
    if (!process.env.CHROMIUM_PATH) {
      const found = existsSync(HEADLESS_SHELL) ? HEADLESS_SHELL : agentBrowserChrome();
      if (found) process.env.CHROMIUM_PATH = found;
    }
    const bundle = await build({ stdin: { contents: PARENT_ENTRY, resolveDir: ROOT, loader: "ts", sourcefile: "quality-parent.ts" }, bundle: true, format: "esm", platform: "browser", target: "es2022", write: false, logLevel: "silent" });
    const parentJs = bundle.outputFiles[0]!.text;
    let usercontent: ReturnType<typeof usercontentHandler> = () => {};
    renderer.server = createServer((req, res) => {
      const host = (req.headers.host ?? "").split(":")[0];
      if (host === "usercontent.localhost") return usercontent(req, res);
      if (host !== "artifacts.localhost") { res.writeHead(421); return res.end(); }
      const path = decodeURIComponent((req.url ?? "/").split("?")[0]!);
      if (path === "/parent.js") { res.writeHead(200, { "content-type": "text/javascript" }); return res.end(parentJs); }
      if (path === "/favicon.ico") { res.writeHead(204); return res.end(); }
      if (path.startsWith("/source/")) {
        const item = renderer.sources.get(path.slice(8));
        if (!item) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(JSON.stringify(item));
      }
      if (path.startsWith("/file/")) {
        const file = renderer.files.get(path.slice(6));
        if (!file) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { "content-type": file.endsWith(".png") ? "image/png" : "text/html; charset=utf-8" });
        return res.end(readFileSync(file));
      }
      if (path === "/") {
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-security-policy": `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-src http://usercontent.localhost:${renderer.port}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
        });
        return res.end("<!DOCTYPE html><meta charset=utf-8><meta name=viewport content=width=device-width,initial-scale=1><title>artifact quality</title><style>html,body{margin:0}</style><body><script type=module src=/parent.js></script></body>");
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((ready) => renderer.server.listen(0, "127.0.0.1", ready));
    renderer.port = (renderer.server.address() as AddressInfo).port;
    usercontent = usercontentHandler(usercontentConfig({
      DUSK_ARTIFACTS_USERCONTENT_ORIGIN: `http://usercontent.localhost:${renderer.port}`,
      DUSK_ARTIFACTS_USERCONTENT_MODE: "opaque",
      DUSK_ARTIFACTS_USERCONTENT_PORT: String(renderer.port),
    }));
    renderer.browser = await Browser.launch(["--hide-scrollbars", "--font-render-hinting=none"]);
    return renderer;
  }

  /** one render at a time, so animation timing and CPU do not depend on what else runs */
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.lock.then(work, work);
    this.lock = next.catch(() => undefined);
    return next;
  }

  async close(): Promise<void> {
    await this.browser.close();
    await new Promise<void>((done) => this.server.close(() => done()));
  }

  /** the artifact's own frame: the about:srcdoc document under the shim, in whichever session Chromium put it */
  private async innerContext(page: Page): Promise<{ session: string; contextId: number } | null> {
    const contexts = this.browser.events.filter((event) => event.method === "Runtime.executionContextCreated" && event.sessionId && page.sessions.has(event.sessionId))
      .map((event) => ({ session: event.sessionId!, context: event.params.context as { id: number; auxData?: { isDefault?: boolean } } }))
      .filter((entry) => entry.context.auxData?.isDefault)
      .reverse();
    for (const entry of contexts) {
      const href = await this.browser.send("Runtime.evaluate", { expression: "location.href", contextId: entry.context.id, returnByValue: true }, entry.session)
        .then((r) => (r as { result: { value?: string } }).result.value).catch(() => null);
      if (href === "about:srcdoc") return { session: entry.session, contextId: entry.context.id };
    }
    return null;
  }

  private async inner<T>(page: Page, expression: string): Promise<T> {
    const target = await this.innerContext(page);
    if (!target) throw new Error("the artifact's frame was not found");
    const r = await this.browser.send("Runtime.evaluate", { expression, contextId: target.contextId, returnByValue: true, awaitPromise: true }, target.session) as { result: { value: T }; exceptionDetails?: { text: string } };
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  }

  /** console errors, uncaught exceptions and failed loads from every frame of the page, plus the shim's error notes */
  private errorsOf(page: Page, notes: Array<{ t: string; message?: string }>): string[] {
    const lines: string[] = [];
    for (const event of this.browser.events) {
      if (!event.sessionId || !page.sessions.has(event.sessionId)) continue;
      if (event.method === "Runtime.exceptionThrown") {
        const details = event.params.exceptionDetails as { text: string; exception?: { description?: string } };
        lines.push(`uncaught: ${details.exception?.description?.split("\n")[0] ?? details.text}`);
      } else if (event.method === "Runtime.consoleAPICalled" && event.params.type === "error") {
        lines.push(`console.error: ${(event.params.args as Array<{ value?: unknown; description?: string }>).map((arg) => String(arg.value ?? arg.description ?? "")).join(" ")}`);
      } else if (event.method === "Log.entryAdded") {
        const entry = event.params.entry as { level: string; text: string; url?: string };
        if (entry.level === "error") lines.push(`${entry.text}${entry.url ? ` (${entry.url})` : ""}`);
      }
    }
    const seen = artifactErrors(lines);
    // the SDK also forwards uncaught errors and console.error as shim notes; only ones the console did not show are new
    for (const note of notes) {
      const message = note.t === "error" ? note.message?.trim() : "";
      if (message && !seen.some((line) => line.includes(message.slice(0, 80)) || message.includes(line.replace(/^(uncaught|console\.error): /, "").slice(0, 80)))) seen.push(`shim error note: ${message.slice(0, 400)}`);
    }
    return seen;
  }

  private async open(id: string, width: number, height: number): Promise<{ page: Page; rendered: boolean }> {
    const page = await this.browser.newPage();
    page.watchChildren();
    await this.browser.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: width < 500 ? 2 : 1, mobile: width < 500 }, page.sessionId);
    if (width < 500) await this.browser.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, page.sessionId);
    await page.navigate(`http://artifacts.localhost:${this.port}/?id=${encodeURIComponent(id)}`);
    const started = Date.now();
    let rendered = false;
    while (Date.now() - started < 25_000) {
      rendered = await page.evaluate<boolean>("Boolean(window.__q && window.__q.notes.some((n) => n.t === 'rendered'))").catch(() => false);
      if (rendered) break;
      await sleep(200);
    }
    await this.inner(page, "document.fonts ? document.fonts.ready.then(() => true) : true").catch(() => undefined);
    await sleep(1_500);
    return { page, rendered };
  }

  private async shoot(page: Page, file: string, contentHeight: number, width: number, viewport: number): Promise<string> {
    const height = Math.min(Math.max(contentHeight, viewport), 12_000);
    await page.evaluate(`window.__setHeight(${height})`);
    await sleep(700);
    const clip = { x: 0, y: 0, width, height, scale: 1 };
    const png = await this.browser.send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true }, page.sessionId) as { data: string };
    writeFileSync(file, Buffer.from(png.data, "base64"));
    const judgeClip = { ...clip, height: Math.min(height, width < 500 ? 3_000 : 2_400), scale: width < 500 ? 0.5 : 0.75 };
    const jpeg = await this.browser.send("Page.captureScreenshot", { format: "jpeg", quality: 70, clip: judgeClip, captureBeyondViewport: true }, page.sessionId) as { data: string };
    return jpeg.data;
  }

  private async play(page: Page): Promise<Interaction> {
    const tried: string[] = [];
    const before = await this.inner<string>(page, SIGNATURE);
    const targets = await this.inner<Array<{ x: number; y: number; what: string }>>(page, TARGETS).catch(() => []);
    for (const target of targets) {
      for (const type of ["mousePressed", "mouseReleased"]) await this.browser.send("Input.dispatchMouseEvent", { type, x: target.x, y: target.y, button: "left", clickCount: 1 }, page.sessionId);
      tried.push(`click ${target.what}`);
      await sleep(400);
    }
    for (const key of KEYS) {
      await this.browser.send("Input.dispatchKeyEvent", { type: "keyDown", key: key.key, code: key.code, windowsVirtualKeyCode: key.vk, ...(key.text ? { text: key.text } : {}) }, page.sessionId);
      await this.browser.send("Input.dispatchKeyEvent", { type: "keyUp", key: key.key, code: key.code, windowsVirtualKeyCode: key.vk }, page.sessionId);
      await sleep(150);
    }
    tried.push("keys space, arrows, enter");
    await sleep(1_200);
    const after = await this.inner<string>(page, SIGNATURE);
    return { tried, changed: before !== after };
  }

  renderApp(input: RenderInput, outDir: string, play: boolean): Promise<AppRender> {
    return this.serial(async () => {
      this.sources.set(input.id, input);
      const widths: Record<string, Measure> = {};
      const judgeShots: Record<string, string> = {};
      let interaction: Interaction | undefined;
      for (const [width, viewport] of [[390, 844], [1440, 900]] as const) {
        const { page, rendered } = await this.open(input.id, width, viewport);
        try {
          const facts = await this.inner<Omit<Measure, "width" | "rendered" | "errors">>(page, MEASURE).catch(() => null);
          judgeShots[String(width)] = await this.shoot(page, join(outDir, `${input.id}-${width}.png`), facts?.height ?? viewport, width, viewport);
          if (play && width === 1440 && facts) {
            await page.evaluate(`window.__setHeight(${viewport})`);
            await sleep(300);
            interaction = await this.play(page).catch((error: Error) => ({ tried: [`failed: ${error.message}`], changed: false }));
          }
          // a person submitting each form (add a todo, sign up): after the screenshots, so the shots show the first view
          const forms = facts ? await this.inner<number>(page, SUBMIT_FORMS).catch(() => 0) : 0;
          if (forms) await sleep(500);
          const notes = await page.evaluate<Array<{ t: string; message?: string }>>("window.__q ? window.__q.notes : []").catch(() => []);
          const lines = this.errorsOf(page, notes);
          const blocked = lines.filter((line) => FORM_BLOCKED.test(line));
          widths[String(width)] = { width, rendered, ...(facts ?? { scrollWidth: 0, clientWidth: 0, height: 0, textChars: 0, elements: 0, canvases: 0, controls: 0, visibleText: "", bodyFont: "", headingFont: "" }),
            errors: lines.filter((line) => !FORM_BLOCKED.test(line)), forms, formBlocked: blocked.length };
        } finally {
          await this.browser.send("Target.closeTarget", { targetId: page.targetId }).catch(() => undefined);
        }
      }
      return { widths, ...(interaction ? { interaction } : {}), judgeShots };
    });
  }

  /** a doc's Markdown in a plain reading style, for the review folder; the judge reads the text */
  renderDoc(input: RenderInput, outDir: string): Promise<void> {
    return this.serial(async () => {
      const body = renderToStaticMarkup(createElement(Markdown, { remarkPlugins: [remarkGfm] }, input.source));
      const file = join(outDir, `${input.id}.preview.html`);
      writeFileSync(file, `<!DOCTYPE html><meta charset=utf-8><title>${input.title.replace(/</g, "&lt;")}</title><meta name=viewport content="width=device-width,initial-scale=1"><style>${DOC_STYLE}</style><main>${body}</main>`);
      await this.screenshotFile(file, [[390, 844, join(outDir, `${input.id}-390.png`)], [1440, 900, join(outDir, `${input.id}-1440.png`)]]);
    });
  }

  private async screenshotFile(file: string, shots: Array<[number, number, string]>, wait = 300): Promise<void> {
    const key = `f${this.files.size}${file.endsWith(".png") ? ".png" : ".html"}`;
    this.files.set(key, file);
    for (const [width, viewport, out] of shots) {
      const page = await this.browser.newPage();
      try {
        await this.browser.send("Emulation.setDeviceMetricsOverride", { width, height: viewport, deviceScaleFactor: width < 500 ? 2 : 1, mobile: width < 500 }, page.sessionId);
        await page.navigate(`http://artifacts.localhost:${this.port}/file/${key}`);
        await sleep(wait);
        const height = Math.min(await page.evaluate<number>("document.documentElement.scrollHeight"), 16_000);
        const png = await this.browser.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width, height, scale: 1 }, captureBeyondViewport: true }, page.sessionId) as { data: string };
        writeFileSync(out, Buffer.from(png.data, "base64"));
      } finally {
        await this.browser.send("Target.closeTarget", { targetId: page.targetId }).catch(() => undefined);
      }
    }
  }

  /** every task's 1440 and 390 shots, cropped to their top, in one grid with the task names */
  contactSheet(outDir: string, tiles: Array<{ id: string; note: string }>): Promise<string> {
    return this.serial(async () => {
      const cell = (id: string, width: number) => {
        const file = join(outDir, `${id}-${width}.png`);
        if (!existsSync(file)) return `<div class="miss w${width}">no shot</div>`;
        const key = `s${this.files.size}.png`;
        this.files.set(key, file);
        return `<div class="shot w${width}" style="background-image:url(/file/${key})"></div>`;
      };
      const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      const html = `<!DOCTYPE html><meta charset=utf-8><style>body{margin:0;padding:24px;background:#eceae6;font:13px/1.3 -apple-system,system-ui,sans-serif;color:#222}`
        + `.grid{display:grid;grid-template-columns:repeat(4,max-content);gap:20px}.t{background:#fff;padding:10px;border-radius:8px}.row{display:flex;gap:8px;align-items:flex-start}`
        + `.shot,.miss{background-size:100% auto;background-position:top;background-repeat:no-repeat;outline:1px solid #ddd}.w1440{width:288px;height:300px}.w390{width:78px;height:300px}.miss{display:grid;place-items:center;color:#999}`
        + `b{display:block;margin:0 0 6px}i{display:block;margin-top:6px;color:#666;font-style:normal;max-width:374px}</style><div class=grid>`
        + tiles.map((tile) => `<div class=t><b>${esc(tile.id)}</b><div class=row>${cell(tile.id, 1440)}${cell(tile.id, 390)}</div><i>${esc(tile.note)}</i></div>`).join("") + "</div>";
      const file = join(outDir, "contact-sheet.html");
      writeFileSync(file, html);
      const out = join(outDir, "contact-sheet.png");
      await this.screenshotFile(file, [[1700, 900, out]], 1_500);
      return out;
    });
  }
}

export function ensureDir(dir: string): string {
  mkdirSync(dir, { recursive: true });
  return dir;
}
