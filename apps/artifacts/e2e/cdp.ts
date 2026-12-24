// A headless Chromium driven over the DevTools protocol with Node's own WebSocket, so the attack suite needs no
// browser package. It never opens the person's own browser: CHROMIUM_PATH, or Chrome for Testing from the
// Playwright cache, with a throwaway profile.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

export interface CdpEvent { method: string; params: Record<string, unknown>; sessionId?: string }

export function findChromium(): string {
  const fromEnv = process.env.CHROMIUM_PATH;
  if (fromEnv) return fromEnv;
  const cache = join(homedir(), "Library", "Caches", "ms-playwright");
  const linuxCache = join(homedir(), ".cache", "ms-playwright");
  for (const root of [cache, linuxCache]) {
    if (!existsSync(root)) continue;
    for (const dir of readdirSync(root).filter((name) => /^chromium-\d+$/.test(name)).sort().reverse()) {
      for (const candidate of [
        join(root, dir, "chrome-mac-arm64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"),
        join(root, dir, "chrome-mac", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"),
        join(root, dir, "chrome-linux64", "chrome"),
        join(root, dir, "chrome-linux", "chrome"),
      ]) if (existsSync(candidate)) return candidate;
    }
  }
  throw new Error("No Chromium found: set CHROMIUM_PATH, or run `npx playwright install chromium`.");
}

export class Browser {
  readonly events: CdpEvent[] = [];
  private socket!: WebSocket;
  private seq = 0;
  private pending = new Map<number, { resolve: (value: Record<string, unknown>) => void; reject: (error: Error) => void }>();
  private listeners = new Set<(event: CdpEvent) => void>();
  private child!: ChildProcess;
  private profile = "";

  static async launch(extraArgs: string[] = []): Promise<Browser> {
    const browser = new Browser();
    browser.profile = mkdtempSync(join(tmpdir(), "dusk-artifacts-e2e-"));
    browser.child = spawn(findChromium(), [
      "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${browser.profile}`, "--no-first-run",
      "--no-default-browser-check", "--use-mock-keychain", "--password-store=basic", "--disable-background-networking",
      "--disable-component-update", "--disable-sync", "--metrics-recording-only", ...extraArgs, "about:blank",
    ], { stdio: ["ignore", "ignore", "pipe"] });
    const url = await new Promise<string>((resolve, reject) => {
      let text = "";
      const timer = setTimeout(() => reject(new Error(`Chromium did not start: ${text.slice(-500)}`)), 20_000);
      browser.child.stderr!.on("data", (chunk: Buffer) => {
        text += chunk.toString();
        const match = /DevTools listening on (ws:\/\/\S+)/.exec(text);
        if (match) { clearTimeout(timer); resolve(match[1]!); }
      });
      browser.child.on("exit", (code) => { clearTimeout(timer); reject(new Error(`Chromium exited ${code}: ${text.slice(-500)}`)); });
    });
    browser.socket = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      browser.socket.onopen = () => resolve();
      browser.socket.onerror = () => reject(new Error("DevTools socket failed"));
    });
    browser.socket.onmessage = (message) => {
      const data = JSON.parse(String(message.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string }; method?: string; params?: Record<string, unknown>; sessionId?: string };
      if (typeof data.id === "number") {
        const waiter = browser.pending.get(data.id);
        browser.pending.delete(data.id);
        if (data.error) waiter?.reject(new Error(data.error.message));
        else waiter?.resolve(data.result ?? {});
        return;
      }
      if (data.method) {
        const event: CdpEvent = { method: data.method, params: data.params ?? {}, ...(data.sessionId ? { sessionId: data.sessionId } : {}) };
        browser.events.push(event);
        for (const listener of browser.listeners) listener(event);
      }
    };
    return browser;
  }

  send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<Record<string, unknown>> {
    const id = ++this.seq;
    this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  on(listener: (event: CdpEvent) => void): void {
    this.listeners.add(listener);
  }

  waitFor(test: (event: CdpEvent) => boolean, ms = 10_000): Promise<CdpEvent> {
    const seen = this.events.find(test);
    if (seen) return Promise.resolve(seen);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.listeners.delete(listener); reject(new Error("timed out waiting for a browser event")); }, ms);
      const listener = (event: CdpEvent) => {
        if (!test(event)) return;
        clearTimeout(timer);
        this.listeners.delete(listener);
        resolve(event);
      };
      this.listeners.add(listener);
    });
  }

  /** A fresh page with every frame, worker and request reported, including out-of-process frames. `isolated`: in its own
   * browser context, with cookies and storage no other page shares, as a second person on another computer. */
  async newPage(options: { isolated?: boolean } = {}): Promise<Page> {
    const context = options.isolated ? (await this.send("Target.createBrowserContext", { disposeOnDetach: true }) as { browserContextId: string }).browserContextId : undefined;
    const { targetId } = await this.send("Target.createTarget", { url: "about:blank", ...(context ? { browserContextId: context } : {}) }) as { targetId: string };
    const { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true }) as { sessionId: string };
    const page = new Page(this, sessionId, targetId);
    await page.instrument(sessionId);
    return page;
  }

  async close(): Promise<void> {
    try { await this.send("Browser.close"); } catch { /* already gone */ }
    const exited = this.child.exitCode !== null || this.child.signalCode !== null
      ? Promise.resolve()
      : new Promise<void>((resolve) => this.child.once("exit", () => resolve()));
    this.child.kill("SIGKILL");
    await exited;
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

export class Page {
  readonly sessions = new Set<string>();
  readonly browser: Browser;
  readonly sessionId: string;
  readonly targetId: string;

  constructor(browser: Browser, sessionId: string, targetId: string) {
    this.browser = browser;
    this.sessionId = sessionId;
    this.targetId = targetId;
  }

  async instrument(sessionId: string): Promise<void> {
    this.sessions.add(sessionId);
    const send = (method: string, params: Record<string, unknown> = {}) => this.browser.send(method, params, sessionId);
    await Promise.all([send("Runtime.enable"), send("Network.enable"), send("Log.enable"), send("Page.enable").catch(() => {})]);
    await send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    await send("Runtime.runIfWaitingForDebugger").catch(() => {});
  }

  /** Children (out-of-process frames, workers) attach paused; each is instrumented, then let go. */
  watchChildren(): void {
    this.browser.on((event: CdpEvent) => {
      if (event.method !== "Target.attachedToTarget" || !event.sessionId || !this.sessions.has(event.sessionId)) return;
      const child = event.params.sessionId as string;
      void this.instrument(child);
    });
  }

  navigate(url: string): Promise<Record<string, unknown>> {
    return this.browser.send("Page.navigate", { url }, this.sessionId);
  }

  async evaluate<T>(expression: string, sessionId = this.sessionId): Promise<T> {
    const result = await this.browser.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId) as { result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } };
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }

  /** Console text from this page and every frame and worker in it. */
  consoleLines(): string[] {
    const lines: string[] = [];
    for (const event of this.browser.events) {
      if (!event.sessionId || !this.sessions.has(event.sessionId)) continue;
      if (event.method === "Runtime.consoleAPICalled") {
        lines.push((event.params.args as Array<{ value?: unknown; description?: string }>).map((arg) => String(arg.value ?? arg.description ?? "")).join(" "));
      } else if (event.method === "Log.entryAdded") {
        lines.push(String((event.params.entry as { text: string }).text));
      } else if (event.method === "Runtime.exceptionThrown") {
        const details = event.params.exceptionDetails as { text: string; exception?: { description?: string } };
        lines.push(`${details.text} ${details.exception?.description ?? ""}`);
      }
    }
    return lines;
  }

  /** Every URL a frame of this page committed to, the top included. */
  navigations(): string[] {
    return this.browser.events
      .filter((event) => event.method === "Page.frameNavigated" && event.sessionId && this.sessions.has(event.sessionId))
      .map((event) => String((event.params.frame as { url: string }).url));
  }

  /** Requests the browser let out: Network.requestWillBeSent also fires for one CSP or the sandbox stopped (Chromium
   * 159), which then ends in Network.loadingFailed with a blockedReason. */
  requestsLetOut(): string[] {
    const mine = this.browser.events.filter((event) => event.sessionId && this.sessions.has(event.sessionId));
    const blocked = new Set(mine.filter((event) => event.method === "Network.loadingFailed" && event.params.blockedReason).map((event) => String(event.params.requestId)));
    return mine
      .filter((event) => event.method === "Network.requestWillBeSent" && !blocked.has(String(event.params.requestId)))
      .map((event) => String((event.params.request as { url: string }).url));
  }

  requestUrls(): string[] {
    return this.browser.events
      .filter((event) => event.method === "Network.requestWillBeSent" && event.sessionId && this.sessions.has(event.sessionId))
      .map((event) => String((event.params.request as { url: string }).url));
  }
}
