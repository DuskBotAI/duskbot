// A human check card hands back by itself on real Chrome: the watch reads the page through fill_login's reads, sees the
// check, and settles once the page behind it loads, without anyone pressing Done.
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createHumanCheckWatch, HUMAN_CHECK_PAGE, humanCheckState, parseHumanCheckPage, reloadHumanCheckPage, type HumanCheckRef } from "../host/human-check-watch.ts";
import { hostTimeout } from "../testing/host-timeout.ts";
import { FixtureServer } from "./cdp/testing/fixtures.ts";
import { CHROME } from "./cdp/testing/real-chrome.ts";
import type { BrowserTarget } from "./service.ts";
import { startService, type RealService } from "./testing/real-service.ts";

const suite = CHROME ? describe : describe.skip;

suite("a human check that clears while its card waits, on real Chrome", () => {
  let fx: FixtureServer;
  let real: RealService;

  beforeAll(async () => {
    fx = await FixtureServer.start();
    real = await startService();
  }, hostTimeout(240_000));

  afterAll(async () => {
    await real?.close();
    await fx?.close();
  });

  it("sees the check, then settles the card once the site behind it loads", async () => {
    const target: BrowserTarget = { session: "human-check", key: "bot:human-check" };
    const page = (path: string, title: string, body: string) => fx.page(path, `<!doctype html><meta charset="utf-8"><title>${title}</title>${body}`);
    page("/paste", "Pastebin", `<h1>New paste</h1><textarea name="paste"></textarea><button>Create</button>`);
    // stands in for the person ticking the box: the check lets the page through a few seconds after it loads
    const gate = page("/gate", "Just a moment...", `<div id="challenge-running">Performing security verification</div>
      <script>setTimeout(() => location.replace("/paste"), 3_000);</script>`);
    const start = page("/start", "Start", `<a href="${gate}">go</a><script>setTimeout(() => { location.href = ${JSON.stringify(gate)}; }, 300);</script>`);
    await real.call(target, "agent_browser_open", { url: start });

    const engine = real.service.loginDeps(target).engine;
    const readPage = async () => parseHumanCheckPage((await engine(["eval", HUMAN_CHECK_PAGE]).catch(() => null))?.result);
    // the card is asked for while the check shows
    for (let tries = 0; tries < 40; tries++) {
      const shown = await readPage();
      if (shown && humanCheckState(shown) === "check") break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const states: string[] = [];
    const cleared: HumanCheckRef[] = [];
    const ref: HumanCheckRef = { botId: "b1", threadId: "t1", messageId: "m1", site: "127.0.0.1", place: "browser" };
    const watch = createHumanCheckWatch({
      read: async () => {
        const read = await readPage();
        if (read) states.push(humanCheckState(read));
        return read;
      },
      waits: () => cleared.length === 0,
      cleared: (one) => { cleared.push(one); },
      pollMs: 500,
      limitMs: 20_000,
    });
    const started = Date.now();
    await watch.watch(ref);
    expect(cleared).toEqual([ref]);
    expect(states[0]).toBe("check");
    expect(states.slice(-2)).toEqual(["clear", "clear"]);
    expect(Date.now() - started).toBeLessThan(10_000);
  }, hostTimeout(60_000));
  it.each([
    ["disabled", 'document.querySelector("#name")', "value"],
    ["iframe", 'document.querySelector("iframe").contentDocument.querySelector("textarea")', "value"],
    ["shadow", 'document.querySelector("#host").shadowRoot.querySelector("input")', "value"],
    ["editor", 'document.querySelector("[contenteditable]")', "textContent"],
  ])("keeps unsaved edits until the field is cleared (%s)", async (kind, field, property) => {
    const target = { session: `form-${kind}`, key: `bot:form-${kind}` };
    const url = fx.page(`/form-${kind}`, `<!doctype html><title>Draft</title>
      <input id="name"><iframe srcdoc="<textarea></textarea>"></iframe>
      <div id="host"></div><div contenteditable="true"><br></div>
      <script>document.querySelector("#host").attachShadow({mode:"open"}).innerHTML = "<input>";
      sessionStorage.loads = Number(sessionStorage.loads ?? 0) + 1;</script>`);
    await real.call(target, "agent_browser_open", { url });
    const engine = real.service.loginDeps(target).engine;
    const deps = { boxChrome: async () => null, browserEval: async (_ref: HumanCheckRef, expression: string) => (await engine(["eval", expression]))?.result };
    const ref: HumanCheckRef = { botId: "b1", threadId: "t1", messageId: "form", site: "127.0.0.1", place: "browser" };
    const value = `${field}.${property}`;
    await real.peek(target, `${value} = "Unsaved draft"`);
    if (kind === "disabled") await real.peek(target, `${field}.disabled = true`);
    expect(await reloadHumanCheckPage(ref, deps)).toBe(false);
    expect(await real.peek(target, value)).toBe("Unsaved draft");
    await real.peek(target, `${value} = ""`);
    expect(await reloadHumanCheckPage(ref, deps)).toBe(true);
    await expect.poll(async () => real.peek(target, "sessionStorage.loads").catch(() => null), { timeout: 5_000 }).toBe("2");
  }, hostTimeout(60_000));

  it("never reloads a page behind a check while it holds what the bot typed, and reloads it once it holds nothing", async () => {
    const target: BrowserTarget = { session: "human-check-form", key: "bot:human-check-form" };
    const form = fx.page("/apply", `<!doctype html><meta charset="utf-8"><title>Apply</title><form><input id="name" value="">
      <textarea id="cover"></textarea><select id="city"><option>Pune</option><option>Delhi</option></select>
      <input type="checkbox" id="terms"></form><script>window.loadedOnce = (window.loadedOnce ?? 0) + 1; sessionStorage.loads = Number(sessionStorage.loads ?? 0) + 1;</script>`);
    await real.call(target, "agent_browser_open", { url: form });
    const engine = real.service.loginDeps(target).engine;
    const deps = { boxChrome: async () => null, browserEval: async (_ref: HumanCheckRef, expression: string) => (await engine(["eval", expression]))?.result };
    const ref: HumanCheckRef = { botId: "b1", threadId: "t1", messageId: "m2", site: "127.0.0.1", place: "browser" };
    const loads = async () => Number(await real.peek(target, "sessionStorage.loads"));

    const kept = async () => {
      expect(await reloadHumanCheckPage(ref, deps)).toBe(false);
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(await loads()).toBe(1);
    };
    await real.call(target, "agent_browser_fill", { selector: "#cover", text: "Five years of TypeScript" });
    await kept();
    expect(await real.peek(target, `document.querySelector("#cover").value`)).toBe("Five years of TypeScript");
    await real.call(target, "agent_browser_fill", { selector: "#cover", text: "" });
    await real.call(target, "agent_browser_select", { selector: "#city", values: ["Delhi"] });
    await kept();
    await real.call(target, "agent_browser_select", { selector: "#city", values: ["Pune"] });
    await real.call(target, "agent_browser_check", { selector: "#terms" });
    await kept();
    await real.call(target, "agent_browser_check", { selector: "#terms", checked: false });
    expect(await reloadHumanCheckPage(ref, deps)).toBe(true);
    for (let tries = 0; tries < 50 && await loads().catch(() => 1) < 2; tries++) await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await loads()).toBe(2);
  }, hostTimeout(60_000));
});
