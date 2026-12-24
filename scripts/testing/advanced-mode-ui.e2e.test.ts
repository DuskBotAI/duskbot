// Advanced mode in the real ChatView: the chat gallery's advanced scenarios with the setting off (normal chat, no tool
// steps) and on, desktop and phone, light and dark, folded and opened, plus a frame recording of a turn playing in
// (frames/ and frames.json, the screencast with its timestamps). Evidence goes to DUSK_ADVANCED_DIR (default
// .dusk-scratch/verify-evidence/advanced-mode).
//
//   DUSK_UI_E2E=1 pnpm exec vitest run scripts/testing/advanced-mode-ui.e2e.test.ts
//   DUSK_ADVANCED_SKINS=grok narrows the run.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk, type VerificationServer } from "../control-dusk.ts";
import { waitForExit } from "../../server/testing/cleanup.ts";
import { ensureUiBrowser } from "./control-dusk-ui.ts";
import { fixtureApi, mountPreview, REPO_ROOT, type MountedPreview } from "./preview-fixture.ts";
import { ADVANCED_SCENARIOS } from "./chat-gallery/advanced-fixtures.ts";
import { connect } from "./chat-gallery/cdp.ts";
import { NOTICES } from "../../src/lib/notices.ts";
import { analyzeTrace, RECORDER, unpinned, type TraceFrame } from "./advanced-mode/frame-trace.ts";

const enabled = process.env.DUSK_UI_E2E === "1";
if (!enabled) console.log("skipping advanced mode: set DUSK_UI_E2E=1 for isolated browser qualification");

const VIEWPORTS = [
  { id: "desktop", width: 1100, height: 900, touch: false },
  { id: "phone", width: 390, height: 844, touch: true },
] as const;
const SKINS = (process.env.DUSK_ADVANCED_SKINS ?? "grok,grok-dark").split(",");

// opens every turn, the first explore group, each failed call, the first edit and the running call, so one picture shows each body
const OPEN_DETAILS = `(async () => {
  const pause = () => new Promise((done) => setTimeout(done, 60));
  for (const head of document.querySelectorAll('.adv-turn-head[aria-expanded="false"]')) { head.click(); await pause(); }
  const explore = document.querySelector('.adv-explore > .adv-row[aria-expanded="false"]'); if (explore) { explore.click(); await pause(); }
  for (const row of document.querySelectorAll('.adv-call[data-state="failed"] > .adv-row[aria-expanded="false"]')) { row.click(); await pause(); }
  const edit = document.querySelector('.adv-call[data-kind="edit"] > .adv-row[aria-expanded="false"], .adv-call[data-kind="write"] > .adv-row[aria-expanded="false"]'); if (edit) { edit.click(); await pause(); }
  const summary = document.querySelector('.adv-compaction > .adv-row[aria-expanded="false"]'); if (summary) { summary.click(); await pause(); }
  const running = document.querySelector('.adv-call[data-state="running"] > .adv-row[aria-expanded="false"]'); if (running) { running.click(); await pause(); }
  await new Promise((done) => setTimeout(done, 400));
  return document.querySelectorAll('.adv-collapse[data-open]').length;
})()`;

(enabled ? it : it.skip)("draws tool calls only in advanced mode, desktop and phone, light and dark, folded and opened, with its motion recorded", async () => {
  let fixture: VerificationServer | undefined;
  let preview: MountedPreview | undefined;
  let chrome: ChildProcess | undefined;
  let cdp: Awaited<ReturnType<typeof connect>> | undefined;
  const evidence = process.env.DUSK_ADVANCED_DIR || join(REPO_ROOT, ".dusk-scratch", "verify-evidence", "advanced-mode");
  mkdirSync(evidence, { recursive: true });
  try {
    const tools = await ensureUiBrowser();
    if (!tools.chrome) throw new Error("advanced mode needs the pinned Chrome for Testing");
    fixture = await launchVerificationServer(process.env);
    const api = fixtureApi(fixture.info.url);
    await api("PATCH", "/api/config", { language: "en" });
    const { bots } = await api("GET", "/api/bots");
    for (const bot of bots.filter((bot: { defaultBot?: unknown }) => bot.defaultBot)) await api("PATCH", `/api/bots/${bot.id}`, { welcomed: true });
    await runControlDusk(["new-bot", "--name", "Pepper", "--url", fixture.info.url]);
    for (const one of (await api("GET", "/api/bots")).bots) await api("PATCH", `/api/bots/${one.id}`, { color: one.name === "Pepper" ? "orange" : "silver" });
    preview = await mountPreview(fixture, { entry: "/scripts/testing/chat-gallery-preview.tsx", route: "/__chat-gallery.html", title: "Advanced mode", logLevel: "warn", hmr: false });
    const profile = join(fixture.info.dataDir, "chrome");
    mkdirSync(profile, { recursive: true });
    const mouse = "--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2";
    chrome = spawn(tools.chrome, ["--headless=new", "--no-sandbox", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--password-store=basic", "--use-mock-keychain", "--hide-scrollbars", mouse, "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], {
      env: { PATH: process.env.PATH, HOME: fixture.info.dataDir, USERPROFILE: fixture.info.dataDir, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) }, stdio: "ignore",
    });
    const portFile = join(profile, "DevToolsActivePort");
    await expect.poll(() => existsSync(portFile), { timeout: 30_000 }).toBe(true);
    const [port, endpoint] = readFileSync(portFile, "utf8").trim().split("\n");
    cdp = await connect(`ws://127.0.0.1:${port}${endpoint}`);
    const target = await cdp.request("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.request("Target.attachToTarget", { targetId: target.targetId, flatten: true });
    const request = (method: string, params: unknown = {}) => cdp!.request(method, params, sessionId);
    const evaluate = async (expression: string) => {
      const response = await request("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      return response.result.value;
    };
    await request("Page.enable");
    await request("Runtime.enable");
    await request("Page.addScriptToEvaluateOnNewDocument", { source: `try { for (const notice of ${JSON.stringify(NOTICES)}) localStorage.setItem(notice, "1"); } catch {}` });
    const errors: string[] = [];
    let current = "";
    cdp.on((method, params) => {
      if (method === "Runtime.exceptionThrown") errors.push(`${current}: ${params.exceptionDetails?.exception?.description?.split("\n")[0] ?? params.exceptionDetails?.text}`);
      if (method === "Runtime.consoleAPICalled" && params.type === "error") {
        const text = params.args?.map((arg: any) => arg.value ?? arg.description ?? "").join(" ") ?? "";
        if (/error occurred in|Maximum update depth|Each child in a list|Encountered two children/.test(text)) errors.push(`${current}: ${text.split("\n")[0]}`);
      }
    });
    const shoot = async (shot: string, viewport: typeof VIEWPORTS[number]) => {
      const tall = await evaluate(`(() => { const s = document.querySelector('.glass-scroller'); return s ? Math.ceil(s.scrollHeight + (innerHeight - s.clientHeight)) : innerHeight; })()`);
      await request("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: Math.min(Math.max(viewport.height, tall), 9_000), deviceScaleFactor: 2, mobile: viewport.touch });
      await evaluate(`new Promise((done) => setTimeout(done, 300))`);
      const { data } = await request("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(evidence, `${shot}.png`), Buffer.from(data, "base64"));
    };
    const open = async (scenario: string, skin: string, viewport: typeof VIEWPORTS[number], extra = "") => {
      await request("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: 2, mobile: viewport.touch });
      await request("Page.navigate", { url: `${preview!.previewUrl}?scenario=${scenario}&skin=${skin}${extra}` });
      await expect.poll(() => evaluate(`Boolean(document.querySelector('[data-gallery-ready="${scenario}"] [data-simple-rows]'))`), { timeout: 120_000, interval: 300 }).toBe(true);
      await evaluate(`document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 500)))`);
    };

    for (const viewport of VIEWPORTS) {
      if (viewport.touch) await request("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      for (const skin of SKINS) {
        await api("PATCH", "/api/config", { features: { advancedMode: false } });
        for (const scenario of ADVANCED_SCENARIOS) {
          current = `normal-${scenario.id}-${viewport.id}-${skin}`;
          await open(scenario.id, skin, viewport);
          expect(await evaluate(`document.querySelectorAll('[data-advanced-turn], [data-testid="tool-activity"]').length`)).toBe(0);
          await shoot(current, viewport);
        }
        const config = await api("PATCH", "/api/config", { features: { advancedMode: true } });
        expect(config.features).toMatchObject({ advancedMode: true, showToolCalls: true });
        for (const scenario of ADVANCED_SCENARIOS) {
          current = `advanced-${scenario.id}-${viewport.id}-${skin}`;
          await open(scenario.id, skin, viewport);
          await expect.poll(() => evaluate(`document.querySelectorAll('[data-advanced-turn]').length`), { timeout: 20_000 }).toBeGreaterThan(0);
          if (scenario.live && !scenario.stream) expect(await evaluate(`document.querySelector('[data-advanced-turn][data-live] .adv-turn-head')?.getAttribute('aria-expanded')`)).toBe("true");
          if (scenario.id === "advanced-code") {
            expect(await evaluate(`document.querySelectorAll('[data-testid="digest-chip"]').length`)).toBe(0);
            expect(await evaluate(`document.querySelectorAll('[data-advanced-turn] [data-testid="view-trace"]').length`)).toBe(1);
          }
          await shoot(`${current}-folded`, viewport);
          expect(await evaluate(OPEN_DETAILS)).toBeGreaterThan(0);
          await shoot(`${current}-open`, viewport);
          const overflow = await evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
          expect(overflow, `${current} runs out of the window sideways`).toBeLessThanOrEqual(0);
          // every row puts its duration in the same column: one right edge for all of them
          const edges = await evaluate(`[...new Set([...document.querySelectorAll('.adv-row .adv-duration')].filter((one) => one.getClientRects().length && one.closest('.adv-collapse:not([data-open])') === null && one.closest('.adv-nested') === null).map((one) => Math.round(one.getBoundingClientRect().right)))]`);
          expect(edges.length, `${current} durations line up`).toBeLessThanOrEqual(1);
        }
      }
    }

    // the motion, as real frames: a turn playing in (each step lands running, then finishes; the turn stays open at
    // the reply), then a row and the turn closed and opened again
    if (process.env.DUSK_ADVANCED_RECORD !== "0") {
      if (VIEWPORTS[1].touch) await request("Emulation.setTouchEmulationEnabled", { enabled: false });
      await api("PATCH", "/api/config", { features: { advancedMode: true } });
      const frames = join(evidence, "frames");
      mkdirSync(frames, { recursive: true });
      const shots: Array<{ file: string; at: number }> = [];
      let pending = Promise.resolve();
      cdp.on((method, params) => {
        if (method !== "Page.screencastFrame") return;
        const file = `frame-${String(shots.length).padStart(4, "0")}.jpg`;
        shots.push({ file, at: params.metadata.timestamp });
        writeFileSync(join(frames, file), Buffer.from(params.data, "base64"));
        pending = pending.then(() => request("Page.screencastFrameAck", { sessionId: params.sessionId })).catch(() => undefined);
      });
      await request("Emulation.setDeviceMetricsOverride", { width: 900, height: 760, deviceScaleFactor: 2, mobile: false });
      await request("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1800, maxHeight: 1520, everyNthFrame: 1 });
      await request("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded", () => { ${RECORDER} })` });
      await request("Page.navigate", { url: `${preview.previewUrl}?scenario=advanced-stream&skin=${SKINS[0]}&arriveMs=1100` });
      await expect.poll(() => evaluate(`Boolean(document.querySelector('[data-gallery-ready="advanced-stream"] [data-simple-rows]'))`), { timeout: 60_000, interval: 200 }).toBe(true);
      await evaluate(`new Promise((done) => setTimeout(done, 1200))`);
      const trace = await evaluate(`window.__advTraceStop()`) as TraceFrame[];
      writeFileSync(join(evidence, "trace.json"), JSON.stringify(trace));
      const flicker = [...analyzeTrace(trace), ...unpinned(trace)];
      writeFileSync(join(evidence, "flicker.json"), JSON.stringify(flicker, null, 2));
      expect(flicker).toEqual([]);
      expect(await evaluate(`document.querySelector('.adv-turn-head').getAttribute('aria-expanded')`)).toBe("true");
      const opening = await evaluate(`(async () => {
        const region = document.querySelector('.adv-turn .adv-collapse');
        const head = document.querySelector('.adv-turn-head');
        // a turn that ran on screen is still open after its reply: close it first
        if (head.getAttribute('aria-expanded') === 'true') { head.click(); await new Promise((done) => setTimeout(done, 500)); }
        const seen = [];
        head.click();
        const start = performance.now();
        while (performance.now() - start < 320) {
          await new Promise((done) => requestAnimationFrame(done));
          seen.push([Math.round(performance.now() - start), Math.round(region.getBoundingClientRect().height), region.querySelectorAll('.adv-note').length, Number(getComputedStyle(region).opacity).toFixed(2)]);
        }
        document.querySelector('.adv-turn-head').click();
        await new Promise((done) => setTimeout(done, 500));
        return seen;
      })()`);
      // the turn eases open over several frames, never shrinking on the way, and nothing inside pops in late
      const heights = (opening as number[][]).map(([, height]) => height!);
      const final = heights.at(-1)!;
      expect(heights.filter((height) => height > 0 && height < final).length).toBeGreaterThanOrEqual(3);
      expect(heights.every((height, index) => index === 0 || height >= heights[index - 1]!)).toBe(true);
      expect((opening as number[][]).every(([, , notes]) => notes === 1)).toBe(true);
      await evaluate(`(async () => {
        const pause = (ms) => new Promise((done) => setTimeout(done, ms));
        document.querySelector('.adv-turn-head').click(); await pause(900);
        const failed = document.querySelector('.adv-call[data-state="failed"] > .adv-row'); failed.click(); await pause(1100);
        failed.click(); await pause(700);
        document.querySelector('.adv-turn-head').click(); await pause(900);
      })()`);
      await request("Page.stopScreencast");
      writeFileSync(join(evidence, "frames.json"), JSON.stringify(shots));
      expect(shots.length).toBeGreaterThan(30);
    }
    expect(errors).toEqual([]);
  } finally {
    cdp?.close();
    if (chrome && chrome.exitCode === null) { chrome.kill(); await waitForExit(chrome).catch(() => undefined); }
    await preview?.close();
    await fixture?.close();
  }
}, 900_000);
