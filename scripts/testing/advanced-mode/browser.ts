// One headless Chrome for Testing page over the DevTools protocol, in its own profile under the fixture's data folder:
// what the advanced mode recordings drive. A mouse with hover, never the person's screen.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { waitForExit } from "../../../server/testing/cleanup.ts";
import { connect } from "../chat-gallery/cdp.ts";

export interface HeadlessPage {
  request(method: string, params?: unknown): Promise<any>;
  evaluate(expression: string): Promise<any>;
  on(listener: (method: string, params: any) => void): void;
  close(): Promise<void>;
}

export async function openHeadlessPage(chromePath: string, dataDir: string): Promise<HeadlessPage> {
  const profile = join(dataDir, "chrome-advanced");
  mkdirSync(profile, { recursive: true });
  const mouse = "--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2";
  const chrome: ChildProcess = spawn(chromePath, ["--headless=new", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--password-store=basic", "--use-mock-keychain", "--hide-scrollbars", mouse, "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], {
    env: { PATH: process.env.PATH, HOME: dataDir, USERPROFILE: dataDir }, stdio: "ignore",
  });
  const portFile = join(profile, "DevToolsActivePort");
  for (let tries = 0; !existsSync(portFile); tries++) {
    if (tries > 300) throw new Error("headless Chrome did not start");
    await new Promise((done) => setTimeout(done, 100));
  }
  const [port, endpoint] = readFileSync(portFile, "utf8").trim().split("\n");
  const cdp = await connect(`ws://127.0.0.1:${port}${endpoint}`);
  const target = await cdp.request("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.request("Target.attachToTarget", { targetId: target.targetId, flatten: true });
  const request = (method: string, params: unknown = {}) => cdp.request(method, params, sessionId);
  await request("Page.enable");
  await request("Runtime.enable");
  return {
    request,
    on: (listener) => cdp.on(listener),
    async evaluate(expression) {
      const response = await request("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      return response.result.value;
    },
    async close() {
      cdp.close();
      if (chrome.exitCode === null) { chrome.kill(); await waitForExit(chrome).catch(() => undefined); }
    },
  };
}
