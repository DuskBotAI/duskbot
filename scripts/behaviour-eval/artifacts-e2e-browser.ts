// Opens an artifact in the real artifacts web app in headless Chromium (apps/artifacts/e2e/cdp.ts), signed in as the
// account that owns it, and reports what the shim said, what the artifact's own frame shows, every console error and a
// screenshot. Actions are real mouse and keyboard input at the element's place on the page, so they carry user
// activation and behave as a person's would.
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Browser, findChromium, type Page } from "../../apps/artifacts/e2e/cdp.ts";

export interface FrameButton { text: string; bg: string; bgImage: string }
export interface FrameState { text: string; buttons: FrameButton[] }
/** `click` presses the first button whose text matches the pattern; `type` clicks the first text field and types */
export type Action = { kind: "click"; match: string } | { kind: "type"; text: string };
export interface Opened {
  /** the shim's notes to the parent, in order (ready, size, bg, rendered, error) */
  notes: Array<{ t: string; ms?: number; message?: string }>;
  /** the artifact's own frame (about:srcdoc), null when it never appeared */
  frame: FrameState | null;
  /** console errors while it loaded, and after the actions; Chromium's known CSP notice is kept apart */
  errors: string[];
  errorsAfterActions: string[];
  knownNoise: string[];
  screenshot: string;
  actions: string[];
  after: FrameState | null;
}

/** Chromium 158 logs this at error level for the shim's `webrtc 'block'`, which docs/artifacts.md keeps on purpose */
const KNOWN_NOISE = /^log\(security\): Unrecognized Content-Security-Policy directive 'webrtc'\./;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// bridge-host reads the shim's notes from a MessagePort's onmessage; wrapping that setter on the shell's origin only
// records them without changing what the web app does
const noteHook = (origin: string) => `(() => {
  if (location.origin !== ${JSON.stringify(origin)}) return;
  const notes = (window.__duskNotes = []);
  const d = Object.getOwnPropertyDescriptor(MessagePort.prototype, "onmessage");
  Object.defineProperty(MessagePort.prototype, "onmessage", { configurable: true, enumerable: d.enumerable,
    get() { return d.get.call(this); },
    set(fn) { d.set.call(this, typeof fn !== "function" ? fn : function (event) {
      const data = event.data;
      if (data && typeof data === "object" && typeof data.t === "string") notes.push({ t: data.t, ms: data.ms, message: typeof data.message === "string" ? data.message.slice(0, 300) : undefined });
      return fn.call(this, event);
    }); } });
})()`;

const FRAME_STATE = `({ text: (document.body ? document.body.innerText : "").trim().slice(0, 800),
  buttons: [...document.querySelectorAll("button")].map((b) => { const s = getComputedStyle(b); return { text: b.innerText.trim().slice(0, 60), bg: s.backgroundColor, bgImage: s.backgroundImage.slice(0, 200) }; }) })`;
const rectOf = (element: string) => `(() => { const el = ${element}; if (!el) return { missing: true }; el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (el.innerText || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 40) }; })()`;
const TEXT_FIELD = `document.querySelector('input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=radio]):not([type=checkbox]), textarea')`;
const buttonMatching = (pattern: string) => `[...document.querySelectorAll("button, [role=button], input[type=submit], input[type=button]")].find((b) => new RegExp(${JSON.stringify(pattern)}, "i").test(b.innerText || b.value || ""))`;

/** cdp.ts looks in the Playwright cache; agent-browser keeps its own Chrome for Testing */
export function agentBrowserChrome(): string | null {
  const root = join(homedir(), ".agent-browser", "browsers");
  if (!existsSync(root)) return null;
  for (const dir of readdirSync(root).filter((name) => /^chrome-[\d.]+$/.test(name)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))) {
    const binary = join(root, dir, "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing");
    if (existsSync(binary)) return binary;
  }
  return null;
}

export async function launchBrowser(): Promise<Browser> {
  if (!process.env.CHROMIUM_PATH) {
    try { findChromium(); } catch {
      const found = agentBrowserChrome();
      if (found) process.env.CHROMIUM_PATH = found;
    }
  }
  // Chromium may try ::1 first for *.localhost; the service listens on 127.0.0.1 only
  return Browser.launch(["--host-resolver-rules=MAP *.localhost 127.0.0.1", "--window-size=1280,860"]);
}

function errorsOf(browser: Browser, page: Page): string[] {
  const lines: string[] = [];
  for (const event of browser.events) {
    if (!event.sessionId || !page.sessions.has(event.sessionId)) continue;
    if (event.method === "Runtime.exceptionThrown") {
      const details = event.params.exceptionDetails as { text: string; exception?: { description?: string } };
      lines.push(`exception: ${details.exception?.description ?? details.text}`.slice(0, 400));
    } else if (event.method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(String(event.params.type))) {
      lines.push(`console.${event.params.type}: ${(event.params.args as Array<{ value?: unknown; description?: string }>).map((a) => String(a.value ?? a.description ?? "")).join(" ")}`.slice(0, 400));
    } else if (event.method === "Log.entryAdded") {
      const entry = event.params.entry as { level: string; text: string; url?: string; source?: string };
      if (entry.level === "error") lines.push(`log(${entry.source}): ${entry.text}${entry.url ? ` ${entry.url}` : ""}`.slice(0, 400));
    }
  }
  return lines;
}

/** evaluates in the newest frame whose URL passes `where` (a JS expression over `location.href`), in any session:
 * the shim and the artifact may each sit in a process of their own */
async function inFrame<T>(browser: Browser, page: Page, where: string, expression: string): Promise<T | null> {
  const contexts = browser.events.filter((event) => event.method === "Runtime.executionContextCreated" && event.sessionId && page.sessions.has(event.sessionId)).reverse();
  for (const event of contexts) {
    const context = event.params.context as { id: number; auxData?: { isDefault?: boolean } };
    if (context.auxData?.isDefault === false) continue;
    const answer = await browser.send("Runtime.evaluate", { expression: `(${where}) ? (${expression}) : null`, contextId: context.id, returnByValue: true, awaitPromise: true }, event.sessionId)
      .catch(() => null) as { result?: { value?: T | null } } | null;
    if (answer?.result?.value) return answer.result.value;
  }
  return null;
}
const ARTIFACT = `location.href === "about:srcdoc"`;
const SHIM = `location.pathname === "/shim/v1"`;

/** where an element of the artifact sits on the top page: its frame's offset inside the shim, plus the shim's */
async function pointOf(browser: Browser, page: Page, element: string): Promise<{ x: number; y: number; label: string } | string> {
  const inner = await inFrame<{ x: number; y: number; label: string; missing?: boolean }>(browser, page, ARTIFACT, rectOf(element));
  if (!inner || inner.missing) return "not found in the artifact";
  const frameBox = `(() => { const r = document.querySelector("iframe").getBoundingClientRect(); return { x: r.left, y: r.top }; })()`;
  const shim = await inFrame<{ x: number; y: number }>(browser, page, SHIM, frameBox);
  const top = await page.evaluate<{ x: number; y: number } | null>(`(() => { const f = document.querySelector('iframe[src*="/shim/v1"]'); if (!f) return null; const r = f.getBoundingClientRect(); return { x: r.left, y: r.top }; })()`);
  if (!shim || !top) return "the shim frame was not found";
  return { x: top.x + shim.x + inner.x, y: top.y + shim.y + inner.y, label: inner.label };
}

async function press(browser: Browser, page: Page, point: { x: number; y: number }): Promise<void> {
  for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
    await browser.send("Input.dispatchMouseEvent", { type, x: point.x, y: point.y, button: "left", clickCount: type === "mouseMoved" ? 0 : 1 }, page.sessionId);
  }
}

export async function openArtifact(browser: Browser, input: { publicUrl: string; accountId: string; artifactUrl: string; screenshot: string; waitMs?: number; actions?: Action[] }): Promise<Opened> {
  const page = await browser.newPage();
  page.watchChildren();
  const send = (method: string, params: Record<string, unknown> = {}) => browser.send(method, params, page.sessionId);
  const shoot = async (path: string) => writeFileSync(path, Buffer.from((await send("Page.captureScreenshot", { format: "png" }) as { data: string }).data, "base64"));
  try {
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
    await send("Page.addScriptToEvaluateOnNewDocument", { source: noteHook(input.publicUrl) });
    await page.navigate(`${input.publicUrl}/`);
    await sleep(800);
    const status = await page.evaluate<number>(`fetch("/auth/dev-sign-in", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: ${JSON.stringify(input.accountId)} }) }).then((r) => r.status)`);
    if (status !== 200) throw new Error(`browser dev sign-in answered ${status}`);
    await page.navigate(input.artifactUrl);
    const deadline = Date.now() + (input.waitMs ?? 30_000);
    let notes: Opened["notes"] = [];
    while (Date.now() < deadline) {
      notes = await page.evaluate<Opened["notes"]>("window.__duskNotes || []").catch(() => []);
      if (notes.some((note) => note.t === "rendered" || note.t === "error")) break;
      await sleep(250);
    }
    // the rendered note comes after the first paint; give a React artifact's effects a moment
    await sleep(1_500);
    notes = await page.evaluate<Opened["notes"]>("window.__duskNotes || []").catch(() => notes);
    const frame = await inFrame<FrameState>(browser, page, ARTIFACT, FRAME_STATE);
    await shoot(input.screenshot);
    const loaded = errorsOf(browser, page);
    const actions: string[] = [];
    let after: FrameState | null = null;
    if (input.actions?.length && frame) {
      for (const action of input.actions) {
        const point = await pointOf(browser, page, action.kind === "click" ? buttonMatching(action.match) : TEXT_FIELD);
        if (typeof point === "string") { actions.push(`${action.kind} ${action.kind === "click" ? action.match : action.text}: ${point}`); break; }
        await press(browser, page, point);
        if (action.kind === "type") await send("Input.insertText", { text: action.text });
        actions.push(action.kind === "click" ? `clicked "${point.label}"` : `typed "${action.text}" into ${point.label}`);
        await sleep(400);
      }
      await sleep(600);
      after = await inFrame<FrameState>(browser, page, ARTIFACT, FRAME_STATE);
      await shoot(input.screenshot.replace(/\.png$/, "-after.png"));
    }
    const all = errorsOf(browser, page);
    const real = (lines: string[]) => lines.filter((line) => !KNOWN_NOISE.test(line));
    return { notes, frame, errors: real(loaded), errorsAfterActions: real(all.slice(loaded.length)), knownNoise: all.filter((line) => KNOWN_NOISE.test(line)),
      screenshot: input.screenshot, actions, after };
  } finally {
    await browser.send("Target.closeTarget", { targetId: page.targetId }).catch(() => {});
  }
}
