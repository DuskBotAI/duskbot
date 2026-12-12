// A tap on the remote desktop from a phone lands where the person aimed, at any scale the frame is drawn at: the real
// noVNC client, the app's own connection path, and an RFB desktop that records where the tap arrived.
import { createServer } from "node:http";
import { connect } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { expect, it } from "vitest";
import { resolveAgentBrowserBinary } from "../../server/browser-engine.ts";
import { ensureUiBrowser, UI_TOOLS_DIR } from "./control-dusk-ui.ts";
import { mountPreview } from "./preview-fixture.ts";
import { fakeVncDesktop } from "./fake-vnc-desktop.ts";

const binary = resolveAgentBrowserBinary({ dataDir: UI_TOOLS_DIR, env: process.env });
const enabled = process.env.DUSK_UI_E2E === "1" || Boolean(binary);
if (!enabled) console.info("skipping desktop tap mapping: set DUSK_UI_E2E=1 to install the pinned browser");

const WIDTH = 1280;
const HEIGHT = 800;

/** The desktop the app talks to, and the desktop's own proxy in front of it: a viewer config, and the RFB socket. */
async function stand() {
  const desktop = await fakeVncDesktop({ width: WIDTH, height: HEIGHT });
  const proxy = createServer((_request, response) => {
    response.setHeader("content-type", "application/json");
    response.end("{}");
  });
  proxy.on("upgrade", (request, socket, head) => {
    const upstream = connect(desktop.port, "127.0.0.1", () => {
      const headers = Object.entries(request.headers).map(([name, value]) => `${name}: ${value}`).join("\r\n");
      upstream.write(`${request.method} /websockify HTTP/1.1\r\n${headers}\r\n\r\n`);
      if (head.length) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const { port } = proxy.address() as { port: number };
  return {
    desktop,
    close: async () => {
      await desktop.close();
      proxy.closeAllConnections();
      await new Promise<void>((resolve) => proxy.close(() => resolve()));
    },
    url: `http://127.0.0.1:${port}`,
  };
}

(enabled ? it : it.skip)("a tap on the phone's trackpad reaches the guest where it was aimed, at any drawn scale", async () => {
  const { chrome } = await ensureUiBrowser(process.env);
  if (!chrome) throw new Error("no Chrome for Testing under the tools directory");
  process.env.DUSK_CDP_CHROME = chrome;
  const { openHeadlessChrome } = await import("./headless-chrome.ts");
  const stand1 = await stand();
  const profile = mkdtempSync(join(tmpdir(), "dusk-tap-"));
  const preview = await mountPreview({ info: { url: stand1.url } }, { entry: "/scripts/testing/desktop-tap-fixture.ts", route: "/__tap.html", title: "trackpad", logLevel: "silent", hmr: false });
  const page = await openHeadlessChrome(profile);
  /** Where a tap on the picture, at the same share of its drawn box, must arrive on the desktop. */
  const tap = async ({ frame, scale, at }: { frame: string; scale: number; at: [number, number] }) => {
    await page.send("Page.navigate", { url: `${preview.previewUrl}?frame=${frame}&scale=${scale}` });
    await page.until("window.tapFixture?.connected === true && document.querySelector('canvas')?.width === 1280", 30_000);
    await delay(300);
    stand1.desktop.pointer.length = 0;
    const box = await page.evaluate(`(() => {
      const canvas = document.querySelector('canvas').getBoundingClientRect();
      return { left: canvas.left, top: canvas.top, width: canvas.width, height: canvas.height };
    })()`) as { left: number; top: number; width: number; height: number };
    const clientX = Math.round(box.left + box.width * at[0]);
    const clientY = Math.round(box.top + box.height * at[1]);
    await page.evaluate(`(() => {
      const canvas = document.querySelector('canvas');
      const touch = () => new Touch({ identifier: 1, target: canvas, clientX: ${clientX}, clientY: ${clientY} });
      canvas.dispatchEvent(new TouchEvent('touchstart', { touches: [touch()], changedTouches: [touch()], bubbles: true, cancelable: true }));
      canvas.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [touch()], bubbles: true, cancelable: true }));
      return true;
    })()`);
    await delay(400);
    const sent = stand1.desktop.pointer.filter((pointer) => pointer.buttons === 1).at(-1);
    return { sent, box, aimed: { x: Math.round(((clientX - box.left) / box.width) * WIDTH), y: Math.round(((clientY - box.top) / box.height) * HEIGHT) } };
  };

  try {
    await page.send("Emulation.setDeviceMetricsOverride", { width: 440, height: 956, deviceScaleFactor: 3, mobile: true });
    await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

    // every aim sits inside the picture: noVNC clamps a point on the canvas edge to its last pixel
    const cases = [
      { frame: "400x600", scale: 1, at: [0.25, 0.3] as [number, number] },
      { frame: "640x400", scale: 0.5, at: [0.25, 0.4] as [number, number] },
      { frame: "640x600", scale: 0.5, at: [0.25, 0.3] as [number, number] },
    ];
    for (const one of cases) {
      const { sent, aimed } = await tap(one);
      const seen = JSON.stringify({ one, sent, aimed });
      expect(sent, seen).toBeDefined();
      // a touch reports whole client pixels, so the aimed share of the picture is whole too: within one desktop pixel
      expect(Math.abs(sent!.x - aimed.x), seen).toBeLessThanOrEqual(1);
      expect(Math.abs(sent!.y - aimed.y), seen).toBeLessThanOrEqual(1);
    }
  } finally {
    page.close();
    await preview.close();
    await stand1.close();
    rmSync(profile, { recursive: true, force: true });
  }
}, 180_000);
