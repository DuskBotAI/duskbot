// Settings > Advanced on the desktop (wide and at 390px) and the phone app's Settings > Advanced, in light and dark, in
// normal mode, with the top switch on and with each group on alone; then the top switch pressed like a person would.
// Headless Chrome in a throwaway profile against a disposable fake-engine server.
// Run: node --experimental-strip-types scripts/verify-advanced-tab.ts <dir> [only-regex]
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { launchVerificationServer } from "./control-dusk.ts";
import { openHeadlessChrome, type HeadlessPage } from "./testing/headless-chrome.ts";
import { fixtureApi, mountPreview } from "./testing/preview-fixture.ts";
import { advancedModePatch } from "../shared/advanced-features.ts";

const shots = resolve(process.argv[2] ?? "advanced-tab-shots");
const only = process.argv[3] ? new RegExp(process.argv[3]) : null;

const NORMAL = { ...advancedModePatch(false), acpPlanLines: false };
const STATES: Record<string, Record<string, boolean>> = {
  normal: NORMAL,
  master: { ...advancedModePatch(true) },
  see: { ...NORMAL, advancedSteps: true, advancedContext: true, advancedCompactions: true, advancedModelName: true, advancedTurnUsage: true },
  controls: { ...NORMAL, advancedSteps: true, advancedStopStep: true, advancedStopInComposer: true },
  developer: { ...NORMAL, advancedSteps: true, advancedTrace: true, advancedTurnTiming: true, acpPlanLines: true },
};

const scroller = `document.querySelector("[data-settings-scroll]")`;
const switches = `JSON.stringify([...document.querySelectorAll("[data-advanced-switch]")].map((el) => el.dataset.advancedSwitch + ":" + el.getAttribute("aria-checked") + (el.disabled ? ":disabled" : "")))`;

async function view(page: HeadlessPage, kind: "wide" | "narrow" | "phone", dark: boolean) {
  const phone = kind !== "wide";
  await page.send("Emulation.setDeviceMetricsOverride", phone ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1100, height: 900, deviceScaleFactor: 2, mobile: false });
  await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
}

const fixture = await launchVerificationServer();
const closers: Array<() => Promise<void>> = [];
try {
  const api = fixtureApi(fixture.info.url, { headers: { origin: fixture.info.url } });
  for (const name of ["Nova", "Quill"]) await api("POST", "/api/bots", { name }).catch(() => {});
  const desk = await mountPreview(fixture, { entry: "/scripts/testing/advanced-tab-preview.tsx", route: "/__advanced.html", title: "Advanced", logLevel: "warn" });
  closers.push(desk.close);
  const phone = await mountPreview(fixture, { entry: "/scripts/testing/updates-ui-phone.tsx", route: "/__advanced-phone.html", title: "dusk bot", logLevel: "warn",
    viewport: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" });
  closers.push(phone.close);
  mkdirSync(shots, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "dusk-advanced-chrome-"));
  const page = await openHeadlessChrome(profile);
  const report: Record<string, unknown> = {};
  const save = async (name: string) => { const file = join(shots, `${name}.png`); writeFileSync(file, await page.capture()); console.log(file); };
  const go = async (url: string) => { await page.send("Page.navigate", { url: "about:blank" }); await page.send("Page.navigate", { url }); };
  try {
    for (const [state, patch] of Object.entries(STATES)) for (const dark of [false, true]) for (const kind of ["wide", "narrow", "phone"] as const) {
      const name = `${state}-${kind}${dark ? "-dark" : ""}`;
      if (only && !only.test(name)) continue;
      await api("PATCH", "/api/config", { features: patch });
      await view(page, kind, dark);
      if (kind === "phone") {
        await go(`${phone.previewUrl}?os=android&v=1.2.12&feed=current&server=current&scheme=${dark ? "dark" : "light"}`);
        await delay(800);
        await page.evaluate(`localStorage.setItem("dusk.mobile.introSeen", "1")`);
        await go(`${phone.previewUrl}?os=android&v=1.2.12&feed=current&server=current&scheme=${dark ? "dark" : "light"}`);
        await page.until(`Boolean(document.querySelector('[aria-label^="you and settings" i]'))`, 60_000);
        await delay(1000);
        await page.evaluate(`[...document.querySelectorAll("button")].find((el) => el.textContent.trim().toLowerCase() === "allow")?.click()`);
        await delay(400);
        await page.evaluate(`document.querySelector('[aria-label^="you and settings" i]').click()`);
        await delay(1300);
        await page.evaluate(`[...document.querySelectorAll("[data-settings-row]")].find((el) => el.textContent.trim() === "Advanced").click()`);
        await page.until(`Boolean(document.querySelector("[data-advanced-switch]"))`, 20_000);
        await delay(1200);
        report[name] = JSON.parse(await page.evaluate(switches));
        await save(name);
        if (state === "normal" && !dark) {
          await page.evaluate(`(() => { for (const el of document.querySelectorAll("*")) if (el.scrollHeight > el.clientHeight + 40 && getComputedStyle(el).overflowY !== "visible") el.scrollTop = el.scrollHeight; })()`);
          await delay(600);
          await save(`${name}-end`);
        }
        continue;
      }
      await go(`${desk.previewUrl}?skin=${dark ? "grok-dark" : "grok"}`);
      await page.until(`Boolean(document.querySelector("[data-preview-ready]") && document.querySelector("[data-advanced-switch]"))`, 60_000);
      await delay(1000);
      report[name] = JSON.parse(await page.evaluate(switches));
      await save(name);
      if (kind === "narrow" && state === "normal" && !dark) {
        await page.evaluate(`${scroller}.scrollTop = ${scroller}.scrollHeight`);
        await delay(500);
        await save(`${name}-end`);
      }
    }
    // a person turns the top switch on, then one piece off, then the top switch off again
    if (!only || only.test("press")) {
      await api("PATCH", "/api/config", { features: NORMAL });
      await view(page, "wide", false);
      await go(`${desk.previewUrl}?skin=grok`);
      await page.until(`Boolean(document.querySelector("[data-preview-ready]") && document.querySelector("[data-advanced-switch]"))`, 60_000);
      await delay(800);
      const press = async (key: string, label: string) => {
        await page.evaluate(`document.querySelector('[data-advanced-switch="${key}"]').click()`);
        await delay(1200);
        report[label] = JSON.parse(await page.evaluate(switches));
        await save(label);
      };
      await press("advancedTrace", "press-0-trace-on-turns-on-steps");
      await press("advancedSteps", "press-0b-steps-off-again");
      await press("advancedMode", "press-1-master-on");
      await press("advancedTrace", "press-2-trace-off");
      await press("advancedSteps", "press-3-steps-off");
      await press("advancedMode", "press-4-master-off");
      report.saved = (await api("GET", "/api/config")).features;
      await go(`${desk.previewUrl}?skin=grok&pane=general`);
      await page.until(`Boolean(document.querySelector("[data-preview-ready]"))`, 60_000);
      await delay(1200);
      report.generalHasAdvancedRow = await page.evaluate(`Boolean(document.querySelector('[aria-label="Advanced mode"]'))`);
      await save("general-wide");
    }
  } finally {
    writeFileSync(join(shots, "switches.json"), JSON.stringify(report, null, 2));
    page.close();
    await delay(500);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
} finally {
  for (const close of closers) await close().catch(() => {});
  await fixture.close();
}
