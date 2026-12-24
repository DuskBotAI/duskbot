// Dragging a bot into another section while the sidebar sorts bots by recent activity (the default), in the real
// sidebar against a disposable fake-engine server, with real pointer input from a headless Chrome. DUSK_SIDEBAR_DRAG_SHOTS=<prefix>
// also writes <prefix>-lifted.png and <prefix>-dropped.png.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../control-dusk.ts";
import { CHROME_PATH, openHeadlessChrome } from "./headless-chrome.ts";
import { fixtureApi, mountPreview, type MountedPreview } from "./preview-fixture.ts";

const enabled = process.env.DUSK_UI_E2E === "1" || existsSync(CHROME_PATH);
if (!enabled) console.info("skipping sidebar recent drag UI e2e: no Chrome at DUSK_CDP_CHROME");
const NAMES = ["Atlas", "Bea", "Cleo", "Dodo", "Echo"];
const shots = process.env.DUSK_SIDEBAR_DRAG_SHOTS;

(enabled ? it : it.skip)("moves a bot to another section by dragging while bots sort by recent activity", async () => {
  const fixture = await launchVerificationServer({ ...process.env, DUSK_TEST_PORTS: process.env.DUSK_TEST_PORTS ?? "19800-19890" });
  let ui: MountedPreview | undefined;
  const profile = mkdtempSync(join(tmpdir(), "dusk-drag-recent-chrome-"));
  let page: Awaited<ReturnType<typeof openHeadlessChrome>> | undefined;
  try {
    const api = fixtureApi(fixture.info.url, { headers: { origin: fixture.info.url } });
    for (const name of NAMES) await runControlDusk(["new-bot", "--name", name, "--url", fixture.info.url]);
    await api("PATCH", "/api/config", { language: "en" });
    const wire = async () => (await api("GET", "/api/bots?messages=0") as { bots: Array<{ id: string; name: string; section?: string }> }).bots;
    const all = await wire();
    const ids = Object.fromEntries(NAMES.map((name) => [name, all.find((bot) => bot.name === name)!.id]));
    await api("POST", "/api/sidebar-sections", { name: "Work", botIds: [ids.Dodo, ids.Echo] });
    const sectionOf = async (name: string) => (await wire()).find((bot) => bot.id === ids[name])?.section ?? "";

    ui = await mountPreview(fixture, { entry: "/scripts/testing/sidebar-groups-preview.tsx", route: "/__sidebar-groups.html", title: "Isolated sidebar drag", logLevel: "warn" });
    page = await openHeadlessChrome(profile);
    const { send, evaluate, until } = page;
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    await send("Page.navigate", { url: `${ui.previewUrl}?skin=daylight` });
    await until(`document.querySelector('[data-sidebar-bot-row="${ids.Echo}"]')`);
    expect(await evaluate(`localStorage.getItem("duskbot.sidebarBotOrder")`), "the default order").toBeNull();
    await delay(800);

    const centre = async (name: string) => await evaluate(`(() => { const box = document.querySelector('[data-sidebar-bot-row="${ids[name]}"]').getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`) as { x: number; y: number };
    const sectionOfRow = (name: string) => evaluate(`document.querySelector('[data-sidebar-bot-row="${ids[name]}"]').closest('[data-bot-drop-list]')?.getAttribute('data-bot-drop-list') ?? null`) as Promise<string | null>;
    const mouse = (type: string, x: number, y: number) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
    const lifted = () => evaluate(`Boolean(document.querySelector('[data-bot-lifted]'))`) as Promise<boolean>;
    const shot = async (suffix: string) => {
      if (!shots) return;
      const box = await evaluate(`(() => { const box = document.querySelector('aside[data-sidebar]').getBoundingClientRect(); return { x: box.left, y: box.top, width: box.width, height: Math.min(box.height, 520) }; })()`) as { x: number; y: number; width: number; height: number };
      writeFileSync(`${shots}-${suffix}.png`, await page!.capture(box));
    };
    const drag = async (from: { x: number; y: number }, to: { x: number; y: number }, steps = 12) => {
      await mouse("mousePressed", from.x, from.y);
      await mouse("mouseMoved", from.x, from.y + Math.sign(to.y - from.y) * 6);
      await delay(60);
      for (let step = 1; step <= steps; step++) {
        await mouse("mouseMoved", from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps);
        await delay(24);
      }
      await delay(260);
    };

    // within its own section nothing opens: the list sorts itself
    const bea = await centre("Bea");
    await drag(bea, { x: bea.x, y: bea.y + 60 });
    expect(await lifted(), "the row lifts").toBe(true);
    expect(await evaluate(`document.querySelector('[data-bot-drop-line]').style.opacity`), "no line in its own section").toBe("0");
    await mouse("mouseReleased", bea.x, bea.y + 60);
    await delay(420);
    expect(await sectionOf("Bea")).toBe("");

    // Atlas, dragged up into Work, joins it and stays there
    const atlas = await centre("Atlas"), dodo = await centre("Dodo");
    await drag(atlas, dodo);
    expect(await lifted()).toBe(true);
    expect(await evaluate(`document.querySelector('[data-bot-drop-line]').style.opacity`), "a line where it will land").toBe("1");
    await shot("lifted");
    await mouse("mouseReleased", dodo.x, dodo.y);
    await delay(420);
    expect(await lifted()).toBe(false);
    await expect.poll(() => sectionOf("Atlas"), { timeout: 5_000 }).toBe("Work");
    await expect.poll(() => sectionOfRow("Atlas"), { timeout: 5_000 }).toBe("Work");
    await delay(300);
    await shot("dropped");
  } finally {
    page?.close();
    await ui?.close();
    await fixture.close();
    await delay(300);
    rmSync(profile, { recursive: true, force: true });
  }
}, 300_000);
