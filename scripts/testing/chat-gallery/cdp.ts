// The gallery runs' one DevTools connection: requests by id, and every event to the listeners (console errors, crashes).
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { waitForExit } from "../../../server/testing/cleanup.ts";

export async function connect(url: string) {
  const socket = new WebSocket(url);
  const pending = new Map<number, { resolve(value: any): void; reject(error: Error): void }>();
  const listeners: Array<(method: string, params: any) => void> = [];
  let next = 0;
  socket.addEventListener("message", (event) => {
    const value = JSON.parse(String(event.data));
    if (value.method) for (const listener of listeners) listener(value.method, value.params);
    const waiting = pending.get(value.id);
    if (!waiting) return;
    pending.delete(value.id);
    if (value.error) waiting.reject(new Error(value.error.message)); else waiting.resolve(value.result);
  });
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    socket.addEventListener("error", () => reject(new Error("gallery Chrome connection failed")), { once: true });
  });
  return {
    on(listener: (method: string, params: any) => void) { listeners.push(listener); },
    close() { socket.close(); },
    request(method: string, params: unknown = {}, sessionId?: string): Promise<any> {
      const id = ++next;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(`gallery Chrome ${method} timed out`)); }, 60_000);
        pending.set(id, { resolve(value) { clearTimeout(timer); resolve(value); }, reject(error) { clearTimeout(timer); reject(error); } });
        socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      });
    },
  };
}

export interface GalleryTab {
  request(method: string, params?: unknown): Promise<any>;
  evaluate(expression: string): Promise<any>;
  on(listener: (method: string, params: any) => void): void;
  close(): Promise<void>;
}

/** One headless Chrome for Testing with a mouse for a pointer, its own profile, and one tab: reduced motion on and the
 * app's one-time notices already seen. */
export async function openGalleryTab(binary: string, profile: string, home: string, notices: readonly string[]): Promise<GalleryTab> {
  mkdirSync(profile, { recursive: true });
  const mouse = "--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2";
  const chrome: ChildProcess = spawn(binary, ["--headless=new", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--password-store=basic", "--use-mock-keychain", "--hide-scrollbars", mouse, "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], {
    env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) }, stdio: "ignore",
  });
  const stop = async () => { if (chrome.exitCode === null) { chrome.kill(); await waitForExit(chrome).catch(() => undefined); } };
  try {
    const portFile = join(profile, "DevToolsActivePort");
    for (let tries = 0; !existsSync(portFile); tries++) {
      if (tries > 300) throw new Error("gallery Chrome did not start");
      await new Promise((done) => setTimeout(done, 100));
    }
    const [port, endpoint] = readFileSync(portFile, "utf8").trim().split("\n");
    const cdp = await connect(`ws://127.0.0.1:${port}${endpoint}`);
    const target = await cdp.request("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.request("Target.attachToTarget", { targetId: target.targetId, flatten: true });
    const request = (method: string, params: unknown = {}) => cdp.request(method, params, sessionId);
    const evaluate = async (expression: string) => {
      const response = await request("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      return response.result.value;
    };
    await request("Page.enable");
    await request("Runtime.enable");
    await request("Page.addScriptToEvaluateOnNewDocument", { source: `try { for (const notice of ${JSON.stringify(notices)}) localStorage.setItem(notice, "1"); } catch {}` });
    await request("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    return { request, evaluate, on: (listener) => cdp.on(listener), async close() { cdp.close(); await stop(); } };
  } catch (error) {
    await stop();
    throw error;
  }
}
