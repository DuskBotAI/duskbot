import { Window } from "happy-dom";
import { afterEach, describe, expect, it } from "vitest";

import type { AppDocument } from "../app.ts";
import { createAppBridge, type AppBridge } from "./bridge.ts";
import { BOT_HTML_CSP, BOT_HTML_NETWORK } from "./csp.ts";
import { APP_HELPER_SOURCE, PAGE_POINTER_METHOD } from "./helper.ts";

const DOC: AppDocument = {
  v: 1, messageId: "m1", rev: 0, srcdoc: "", csp: BOT_HTML_CSP,
  network: { connect: [...BOT_HTML_NETWORK.connect], resources: [...BOT_HTML_NETWORK.resources] },
  can: { serverTools: false, serverResources: false, message: true, openLinks: true, modelContext: true },
};

type Listener = (event: { source: unknown; data: unknown }) => void;
const pages: Window[] = [];
afterEach(async () => { for (const page of pages.splice(0)) await page.happyDOM.close(); });

function boot(engaged = true) {
  const page = new Window();
  pages.push(page);
  const listeners = new Set<Listener>();
  const posted: string[] = [];
  let bridge: AppBridge;
  const parent = {
    postMessage(data: unknown) {
      const copy = structuredClone(data) as { method?: string };
      if (copy.method) posted.push(copy.method);
      setTimeout(() => bridge.handleMessage({ source: frame, data: copy }), 0);
    },
  };
  const frame: Record<string, unknown> = {
    parent,
    addEventListener(type: string, listener: Listener) { if (type === "message") listeners.add(listener); else page.addEventListener(type, listener as never, true); },
    postMessage(data: unknown) {
      const copy = structuredClone(data);
      setTimeout(() => { for (const listener of listeners) listener({ source: parent, data: copy }); }, 0);
    },
  };
  const seen = { messages: [] as string[], links: [] as string[], contexts: [] as unknown[], heights: [] as number[] };
  bridge = createAppBridge({
    doc: DOC,
    hostContext: { theme: "dark", styles: { variables: { "--color-text-primary": "#fafafa", "not-a-variable": "x" } } },
    source: () => frame,
    hostVersion: "1",
    adapter: {
      post: (message) => (frame.postMessage as (data: unknown) => void)(message),
      callRpc: async () => ({}),
      sendMessage: async (text) => { seen.messages.push(text); },
      openLink: (url) => { seen.links.push(url); },
      setContext: (update) => { seen.contexts.push(update); },
      resize: (height) => { seen.heights.push(height); },
      engaged: () => engaged,
      teardownRequested: () => {},
      now: () => Date.now(),
    },
  });
  // The helper's free names, bound to this fake frame: it runs exactly as written.
  const run = new Function("window", "document", "ResizeObserver", "requestAnimationFrame", APP_HELPER_SOURCE);
  run(frame, page.document, undefined, (callback: () => void) => setTimeout(callback, 0));
  return { bridge, seen, posted, page, frame, root: page.document.documentElement, dusk: () => frame.dusk as {
    send(text: string): Promise<void>; open(url: string): Promise<void>; setContext(text: string): Promise<void>; theme: string;
  } };
}

describe("the bot-page helper", () => {
  it("initializes, applies the theme and variables, and reports its size", async () => {
    const page = boot();
    await expect.poll(() => page.bridge.initialized).toBe(true);
    expect(page.dusk().theme).toBe("dark");
    expect(page.root.getAttribute("data-theme")).toBe("dark");
    expect(page.root.style.getPropertyValue("--color-text-primary")).toBe("#fafafa");
    expect(page.root.style.getPropertyValue("not-a-variable")).toBe("");
    await expect.poll(() => page.seen.heights.length).toBeGreaterThan(0);
    page.bridge.contextChanged({ theme: "light" });
    await expect.poll(() => page.dusk().theme).toBe("light");
    expect(page.root.style.colorScheme).toBe("light");
  });

  it("sends, opens and sets context through the bridge", async () => {
    const page = boot();
    await page.dusk().send("Book the 3pm slot");
    expect(page.seen.messages).toEqual(["Book the 3pm slot"]);
    await page.dusk().open("https://example.com/docs");
    expect(page.seen.links).toEqual(["https://example.com/docs"]);
    await page.dusk().setContext("Looking at March");
    await expect.poll(() => page.seen.contexts.length).toBe(1);
    expect(page.seen.contexts[0]).toEqual({ content: [{ type: "text", text: "Looking at March" }] });
  });

  it("rejects when the host refuses, as it does without a click in the page", async () => {
    const page = boot(false);
    await expect(page.dusk().send("hi")).rejects.toThrow(/click/);
    await expect(page.dusk().open("https://example.com")).rejects.toThrow(/click/);
    expect(page.seen.messages).toEqual([]);
  });

  it("answers teardown, and its global cannot be replaced by the page", async () => {
    const page = boot();
    await expect.poll(() => page.bridge.initialized).toBe(true);
    const started = Date.now();
    await page.bridge.teardown();
    expect(Date.now() - started).toBeLessThan(900);
    const original = page.dusk();
    expect(() => { "use strict"; (page.frame as { dusk: unknown }).dusk = {}; }).toThrow();
    expect(page.dusk()).toBe(original);
  });

  it("tells the chat of a tap on the page, never of one on its controls, a drag, a long press or a mouse", () => {
    const { page, posted } = boot();
    page.document.body.innerHTML = "<svg role=\"img\"></svg><button><b>Play</b></button><div role=\"slider\"></div>";
    const at = (type: string, on: string, init: Record<string, unknown>) =>
      page.document.querySelector(on)!.dispatchEvent(Object.defineProperty(new page.PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "touch", ...init }), "timeStamp", { value: init.at ?? 0 }) as never);
    const touch = (on: string, end: Record<string, unknown> = {}) => {
      const before = posted.filter((method) => method === PAGE_POINTER_METHOD).length;
      at("pointerdown", on, end.pointerType ? { pointerType: end.pointerType } : {});
      at("pointerup", on, end);
      return posted.filter((method) => method === PAGE_POINTER_METHOD).length - before;
    };
    expect(touch("svg")).toBe(1);
    expect(touch("b")).toBe(0);
    expect(touch("[role=slider]")).toBe(0);
    expect(touch("svg", { clientY: 40 })).toBe(0);
    expect(touch("svg", { at: 900 })).toBe(0);
    expect(touch("svg", { pointerType: "mouse" })).toBe(0);
    const before = posted.length;
    at("pointermove", "svg", {});
    expect(posted).toHaveLength(before);
    at("pointermove", "svg", { pointerType: "mouse", at: 100 });
    at("pointermove", "svg", { pointerType: "mouse", at: 120 });
    expect(posted.slice(before)).toEqual([PAGE_POINTER_METHOD]);
  });
});
