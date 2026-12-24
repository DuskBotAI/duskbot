// A live turn in advanced mode through the real server and the whole app (the fake engine plays a scripted turn whose
// tools are held long enough to be seen running), in headless Chrome: a screencast and a frame trace record it while
// it streams, a row is opened mid-turn and the turn folds when the reply lands. Fails on a remount, a flash, jitter,
// a height pop or a chat that lets go of the bottom. Evidence goes to DUSK_ADVANCED_DIR (default
// .dusk-scratch/verify-evidence/advanced-mode-live).
//
//   DUSK_UI_E2E=1 pnpm exec vitest run scripts/testing/advanced-mode-live.e2e.test.ts
//   DUSK_ADVANCED_WIDTH=390 DUSK_ADVANCED_SKIN=grok-dark for the phone width or dark.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk, type VerificationServer } from "../control-dusk.ts";
import { ensureUiBrowser } from "./control-dusk-ui.ts";
import { fixtureApi, mountPreview, REPO_ROOT, type MountedPreview } from "./preview-fixture.ts";
import { NOTICES } from "../../src/lib/notices.ts";
import { openHeadlessPage, type HeadlessPage } from "./advanced-mode/browser.ts";
import { analyzeTrace, RECORDER, unpinned, type TraceFrame } from "./advanced-mode/frame-trace.ts";
import { LIVE_TURN_SCRIPT, LIVE_TURN_REPLY } from "./advanced-mode/live-turn.ts";

const enabled = process.env.DUSK_UI_E2E === "1";
if (!enabled) console.log("skipping the advanced mode live turn: set DUSK_UI_E2E=1 for isolated browser qualification");

(enabled ? it : it.skip)("plays a live turn in advanced mode without flicker", async () => {
  let fixture: VerificationServer | undefined;
  let preview: MountedPreview | undefined;
  let page: HeadlessPage | undefined;
  const width = Number(process.env.DUSK_ADVANCED_WIDTH ?? 1000);
  const skin = process.env.DUSK_ADVANCED_SKIN ?? "grok";
  const evidence = process.env.DUSK_ADVANCED_DIR || join(REPO_ROOT, ".dusk-scratch", "verify-evidence", "advanced-mode-live");
  mkdirSync(join(evidence, "frames"), { recursive: true });
  try {
    const tools = await ensureUiBrowser();
    if (!tools.chrome) throw new Error("the live turn needs the pinned Chrome for Testing");
    fixture = await launchVerificationServer({ ...process.env, FAKE_CLAUDE_SCRIPT: JSON.stringify(LIVE_TURN_SCRIPT) });
    const api = fixtureApi(fixture.info.url);
    await api("PATCH", "/api/config", { language: "en", features: { advancedMode: true } });
    const { bots } = await api("GET", "/api/bots");
    for (const bot of bots.filter((bot: { defaultBot?: unknown }) => bot.defaultBot)) await api("PATCH", `/api/bots/${bot.id}`, { welcomed: true });
    await runControlDusk(["new-bot", "--name", "Pepper", "--url", fixture.info.url]);
    for (const one of (await api("GET", "/api/bots")).bots) await api("PATCH", `/api/bots/${one.id}`, { color: one.name === "Pepper" ? "orange" : "silver" });
    preview = await mountPreview(fixture, { entry: "/scripts/testing/threads-preview.tsx", route: "/__threads.html", title: "Advanced mode live", logLevel: "warn", hmr: false });
    page = await openHeadlessPage(tools.chrome, fixture.info.dataDir);
    const { request, evaluate } = page;
    const shots: Array<{ file: string; at: number }> = [];
    page.on((method, params) => {
      if (method !== "Page.screencastFrame") return;
      const file = `frame-${String(shots.length).padStart(4, "0")}.jpg`;
      shots.push({ file, at: params.metadata.timestamp });
      writeFileSync(join(evidence, "frames", file), Buffer.from(params.data, "base64"));
      void request("Page.screencastFrameAck", { sessionId: params.sessionId }).catch(() => undefined);
    });
    await request("Page.addScriptToEvaluateOnNewDocument", { source: `try { for (const notice of ${JSON.stringify(NOTICES)}) localStorage.setItem(notice, "1"); localStorage.setItem("dusk-skin-grok", "1"); localStorage.setItem("dusk-skin", ${JSON.stringify(skin)}); } catch {}` });
    await request("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: width < 500 });
    await request("Page.navigate", { url: preview.previewUrl });
    await expect.poll(() => evaluate(`Boolean(document.querySelector('textarea[aria-label="Message Pepper"]'))`).catch(() => false), { timeout: 120_000 }).toBe(true);
    await evaluate(`document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 1200)))`);
    await evaluate(RECORDER);
    await request("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: width * 2, maxHeight: 1400, everyNthFrame: 1 });
    await evaluate(`(() => { const box = document.querySelector('textarea[aria-label="Message Pepper"]'); box.focus(); return true; })()`);
    await request("Input.insertText", { text: "Upgrade the project to Python 3.14 and make the tests pass." });
    await request("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await request("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    // open the first step while later steps keep landing
    await expect.poll(() => evaluate(`Boolean(document.querySelector('[data-advanced-turn] .adv-row'))`), { timeout: 30_000 }).toBe(true);
    await evaluate(`new Promise((done) => setTimeout(done, 1600))`);
    await evaluate(`document.querySelector('[data-advanced-turn] .adv-row').click(), true`);
    await expect.poll(() => evaluate(`document.querySelector('[data-simple-rows]')?.textContent?.includes(${JSON.stringify(LIVE_TURN_REPLY.slice(0, 40))}) ?? false`), { timeout: 90_000 }).toBe(true);
    await evaluate(`new Promise((done) => setTimeout(done, 1500))`);
    // the finished turn stays open while it is in view; a second turn pushes it out of sight above, where it folds
    // without moving anything on screen
    expect(await evaluate(`document.querySelector('[data-advanced-turn] .adv-turn-head').getAttribute('aria-expanded')`)).toBe("true");
    await evaluate(`(() => { const box = document.querySelector('textarea[aria-label="Message Pepper"]'); box.focus(); return true; })()`);
    await request("Input.insertText", { text: "Now do the same for the docs project." });
    await request("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await request("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await expect.poll(() => evaluate(`document.querySelector('[data-simple-rows]')?.textContent?.split(${JSON.stringify(LIVE_TURN_REPLY.slice(0, 40))}).length ?? 0`), { timeout: 90_000 }).toBe(3);
    await evaluate(`new Promise((done) => setTimeout(done, 2500))`);
    const first = await evaluate(`(() => { const turn = document.querySelector('[data-advanced-turn]'); const top = turn.closest('.glass-scroller').getBoundingClientRect().top; return { out: turn.getBoundingClientRect().bottom < top, open: turn.querySelector('.adv-turn-head').getAttribute('aria-expanded') }; })()`);
    expect(first).toEqual({ out: true, open: "false" });
    await request("Page.stopScreencast");
    const trace = await evaluate(`window.__advTraceStop()`) as TraceFrame[];
    writeFileSync(join(evidence, "trace.json"), JSON.stringify(trace));
    writeFileSync(join(evidence, "frames.json"), JSON.stringify(shots));
    const flicker = [...analyzeTrace(trace), ...unpinned(trace)];
    writeFileSync(join(evidence, "flicker.json"), JSON.stringify(flicker, null, 2));
    const { data } = await request("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(evidence, "end.png"), Buffer.from(data, "base64"));
    expect(trace.length).toBeGreaterThan(100);
    expect(flicker).toEqual([]);
  } catch (error) {
    const shot = await page?.request("Page.captureScreenshot", { format: "png" }).catch(() => null);
    if (shot) writeFileSync(join(evidence, "failed.png"), Buffer.from(shot.data, "base64"));
    throw error;
  } finally {
    await page?.close();
    await preview?.close();
    await fixture?.close();
  }
}, 600_000);
