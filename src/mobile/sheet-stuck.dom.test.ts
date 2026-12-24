// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MobileChrome, MobilePlatform } from "./platform";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function chromeWith(overrides: Partial<MobileChrome>): MobileChrome & { dismissed: () => void; thaws: number } {
  let dismissed = () => {};
  const chrome = {
    thaws: 0,
    setBar: () => {},
    onBarPress: () => () => {},
    onPictureTaken: () => () => {},
    freeze: async () => {},
    thaw: async () => { chrome.thaws += 1; },
    presentSheet: async () => {},
    resizeSheet: () => {},
    dismissSheet: async () => {},
    onSheetDismissed: (listener: () => void) => { dismissed = listener; return () => {}; },
    dismissed: () => dismissed(),
    ...overrides,
  };
  return chrome;
}

async function mount(chrome: MobileChrome, open: boolean) {
  const { PlatformContext, webPlatform } = await import("./platform");
  const { Sheet } = await import("./Sheet");
  const platform: MobilePlatform = { ...webPlatform(), chrome };
  await act(async () => {
    root.render(createElement(PlatformContext, { value: platform }, createElement(Sheet, { open, onClose: () => {}, title: "Settings", children: createElement("p", null, "rows") })));
  });
}

const settle = async (ms = 10) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => setTimeout(() => fn(performance.now()), 0) as unknown as number);
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  host = document.createElement("div");
  host.className = "dusk-mobile";
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a system sheet that goes wrong", () => {
  it("gives the page back when the system takes the sheet down and its owner keeps it open", async () => {
    const chrome = chromeWith({});
    await mount(chrome, true);
    await settle(50);
    expect(host.ownerDocument.querySelector(".mobile-sheet-layer")).not.toBeNull();
    await act(async () => { chrome.dismissed(); });
    await settle(50);
    expect(chrome.thaws).toBe(1);
    expect(host.ownerDocument.querySelector(".mobile-sheet-layer")).toBeNull();
  });

  it("does not hold up the next sheet step when the native side never answers", async () => {
    const chrome = chromeWith({ presentSheet: () => new Promise<void>(() => {}) });
    await mount(chrome, true);
    await settle(50);
    await mount(chrome, false);
    await settle(50);
    expect(chrome.thaws).toBe(0);
    const { SHEET_STEP_LIMIT_MS } = await import("./chrome");
    await settle(SHEET_STEP_LIMIT_MS);
    expect(chrome.thaws).toBe(1);
  });

  it("a screen opened as the sheet closes still gets its back button in the bar once the sheet is down", async () => {
    // add another account: Settings closes and the sign-in screen opens over the app in the same moment
    const log: string[] = [];
    const chrome = chromeWith({
      setBar: (config) => { log.push(`bar ${JSON.stringify(config?.leading?.map((item) => item.id) ?? null)}`); },
      // the system's sheet takes its time to go down; a bar sent meanwhile lands in the sheet and goes with it
      dismissSheet: () => new Promise<void>((resolve) => setTimeout(() => { log.push("down"); resolve(); }, 300)),
    });
    const { PlatformContext, webPlatform } = await import("./platform");
    const { Sheet } = await import("./Sheet");
    const { BackButton } = await import("./onboarding/parts");
    const platform: MobilePlatform = { ...webPlatform(), chrome };
    const render = (settings: boolean) => act(async () => {
      root.render(createElement(PlatformContext, { value: platform },
        createElement(Sheet, { open: settings, onClose: () => {}, title: "Settings", children: createElement("p", null, "rows") }),
        settings ? null : createElement(BackButton, { onClick: () => {} })));
    });
    await render(true);
    await settle(50);
    await render(false);
    await settle(400);
    const down = log.indexOf("down");
    expect(down).toBeGreaterThan(-1);
    expect(log.slice(down + 1), "the screen's bar is sent again after the sheet went down").toContain(`bar ${JSON.stringify(["leave"])}`);
  });
});
