// @vitest-environment happy-dom
import { act, createElement, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScreenControl } from "@/components/ComputerFullscreen";
import type { GlassBridge, GlassEvent, TakeoverGlassState } from "./native-glass";
import { PlatformContext, type MobilePlatform, type SystemMenuAction } from "./platform";
import { PhoneTakeoverShell } from "./PhoneTakeoverViewer";
import { ScreenTrackpad, type RemoteInput } from "./ScreenTrackpad";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

let root: Root | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  delete document.documentElement.dataset.nativeGlassTakeover;
  document.body.innerHTML = "";
});

function makePlatform(overrides: Partial<MobilePlatform> = {}): MobilePlatform {
  return {
    kind: "ios",
    native: true,
    appVersion: "test",
    deviceName: () => "iPhone",
    haptic: vi.fn(),
    openExternal: vi.fn(async () => {}),
    prefs: { get: async () => null, set: async () => {}, remove: async () => {} },
    secrets: { get: async () => null, set: async () => {}, remove: async () => {} },
    setStatusBar: vi.fn(),
    setAppearance: vi.fn(),
    orientation: { allowLandscape: vi.fn(), rotate: vi.fn() },
    ...overrides,
  };
}

describe("PhoneTakeoverShell", () => {
  it("renders Grok-style pure-black top bar, connecting spinner, bottom bar, and dark status/appearance", async () => {
    const platform = makePlatform();
    const onDone = vi.fn();
    const onExit = vi.fn();
    const onKeyboard = vi.fn();
    const control: ScreenControl = { held: true, asked: true, onDone };

    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(PhoneTakeoverShell, {
        label: "Micro's browser",
        bot: { id: "b1", name: "Micro", color: "orange" },
        name: "Micro",
        platform,
        landscape: false,
        onExit,
        frame: createElement("div", { "data-test-frame": "" }),
        connecting: true,
        control,
        watchHint: { count: 0, shown: false },
        onKeyboard,
        trackpadMode: false,
        onToggleTrackpad: vi.fn(),
        onRecenterPointer: vi.fn(),
        onPasteFromPhone: vi.fn(),
        onCopyToPhone: vi.fn(),
      }));
    });

    expect(platform.setStatusBar).toHaveBeenCalledWith("light");
    expect(platform.setAppearance).toHaveBeenCalledWith("dark");
    expect(document.querySelector("[data-takeover-identity]")?.textContent).toContain("Micro");
    expect(document.querySelector("[data-takeover-connecting]")?.textContent).toContain("Connecting…");
    expect(document.querySelector("[data-computer-control='held']")?.textContent).toContain("I'm done");

    await act(async () => {
      document.querySelector<HTMLButtonElement>("[data-computer-control] button")!.click();
    });
    expect(onDone).toHaveBeenCalledTimes(1);

    await act(async () => {
      document.querySelector<HTMLButtonElement>("[data-computer-exit]")!.click();
    });
    expect(onExit).toHaveBeenCalledTimes(1);

    await act(async () => {
      document.querySelector<HTMLButtonElement>("[data-computer-keyboard]")!.click();
    });
    expect(onKeyboard).toHaveBeenCalledTimes(1);
  });

  it("opens the native UIMenu for more options and clipboard when platform.showMenu is provided", async () => {
    const shown: Array<{ items: SystemMenuAction[] }> = [];
    const showMenu = vi.fn(async (_anchor, items: SystemMenuAction[]) => {
      shown.push({ items });
      return items[0]?.key ?? null;
    });
    const platform = makePlatform({ showMenu });
    const onToggleTrackpad = vi.fn();
    const onPasteFromPhone = vi.fn();

    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(PhoneTakeoverShell, {
        label: "Micro's computer",
        name: "Micro",
        platform,
        landscape: false,
        onExit: vi.fn(),
        frame: createElement("div"),
        control: { held: true, asked: true, onDone: vi.fn() },
        watchHint: { count: 0, shown: false },
        trackpadMode: true,
        onToggleTrackpad,
        onRecenterPointer: vi.fn(),
        onPasteFromPhone,
        onCopyToPhone: vi.fn(),
      }));
    });

    await act(async () => {
      document.querySelector<HTMLButtonElement>("[data-takeover-more]")!.click();
    });
    expect(shown[0]?.items.map((i) => i.label)).toEqual(["Trackpad mode", "Recenter pointer"]);
    expect(shown[0]?.items[0]?.checked).toBe(true);
    expect(onToggleTrackpad).toHaveBeenCalledTimes(1);

    await act(async () => {
      document.querySelector<HTMLButtonElement>("[data-takeover-clipboard]")!.click();
    });
    expect(shown[1]?.items.map((i) => i.label)).toEqual(["Paste from phone", "Copy to phone"]);
    expect(onPasteFromPhone).toHaveBeenCalledTimes(1);
  });

  it("opens and closes the Settings-styled Using the computer help sheet with all four sections", async () => {
    const platform = makePlatform();
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(PhoneTakeoverShell, {
        label: "Micro's computer",
        name: "Micro",
        platform,
        landscape: false,
        onExit: vi.fn(),
        frame: createElement("div"),
        control: { held: true, asked: true, onDone: vi.fn() },
        watchHint: { count: 0, shown: false },
      }));
    });

    expect(document.querySelector("[data-takeover-help-sheet]")).toBeNull();
    await act(async () => {
      document.querySelector<HTMLButtonElement>("[data-takeover-help]")!.click();
    });
    const sheet = document.querySelector("[data-takeover-help-sheet]")!;
    expect(sheet).not.toBeNull();
    expect(sheet.querySelectorAll("[data-settings-card]").length).toBe(4);
    expect(sheet.querySelectorAll("[data-settings-row]").length).toBe(9);
    expect(sheet.textContent).toContain("Moving around");
    expect(sheet.textContent).toContain("Typing and the clipboard");
    expect(sheet.textContent).toContain("When a pointer is easier");
    expect(sheet.textContent).toContain("Handing it back");

    await act(async () => {
      document.querySelector<HTMLButtonElement>('.mobile-sheet-layer [aria-label="Close"]')!.click();
    });
    expect(platform.setAppearance).toHaveBeenLastCalledWith("dark");
  });

  it("raises the bottom bar above the software keyboard", async () => {
    let kbListener: ((frame: { height: number; phase: "will" | "did" }) => void) | null = null;
    const platform = makePlatform({
      onKeyboard: (listener) => {
        kbListener = listener;
        return () => { kbListener = null; };
      },
    });
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(PhoneTakeoverShell, {
        label: "Micro's computer",
        name: "Micro",
        platform,
        landscape: false,
        onExit: vi.fn(),
        frame: createElement("div"),
        control: { held: true, asked: true, onDone: vi.fn() },
        watchHint: { count: 0, shown: false },
      }));
    });

    await act(async () => {
      kbListener?.({ height: 336, phase: "did" });
    });
    const viewer = document.querySelector<HTMLElement>("[data-phone-takeover]")!;
    expect(viewer.style.paddingBottom).toBe("336px");
  });

  it("supports direct touch mode in ScreenTrackpad clicking where tapped and two-finger right-click", async () => {
    const sent: Array<[number, number, number]> = [];
    const input: RemoteInput = {
      size: () => ({ width: 1000, height: 500 }),
      pointer: (x, y, mask) => sent.push([Math.round(x), Math.round(y), mask]),
      key() {},
      text() {},
    };
    const screen = createRef<HTMLDivElement>();
    const keyboard = createRef<HTMLInputElement>();
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(PlatformContext.Provider, { value: makePlatform() },
        createElement("div", { "data-computer-fullscreen": "" },
          createElement("div", { className: "relative" },
            createElement("div", { ref: screen }, createElement("canvas")),
            createElement(ScreenTrackpad, { screen, input, keyboard, label: "screen", mode: "direct" }),
          ),
        ),
      ));
    });

    const pad = document.querySelector<HTMLElement>("[data-screen-trackpad]")!;
    const canvas = document.querySelector("canvas")!;
    pad.getBoundingClientRect = () => ({ left: 0, top: 0, right: 500, bottom: 250, width: 500, height: 250, x: 0, y: 0, toJSON() {} });
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 500, bottom: 250, width: 500, height: 250, x: 0, y: 0, toJSON() {} });

    await act(async () => {
      pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 250, clientY: 125, timeStamp: 10 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 250, clientY: 125, timeStamp: 50 } as PointerEventInit));
    });
    expect(sent).toEqual([[500, 250, 0], [500, 250, 1], [500, 250, 0]]);

    // Taps outside the desktop frame (in the black margins) do not spuriously click the webpage edge in direct mode.
    sent.length = 0;
    await act(async () => {
      pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 2, pointerType: "touch", clientX: 250, clientY: 320, timeStamp: 100 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 2, pointerType: "touch", clientX: 250, clientY: 320, timeStamp: 140 } as PointerEventInit));
    });
    expect(sent).toEqual([]);
  });

  it("moves cursor relatively in trackpad mode, clicks at cursor, and recenters on recenterNonce", async () => {
    const sent: Array<[number, number, number]> = [];
    const input: RemoteInput = {
      size: () => ({ width: 1280, height: 800 }),
      pointer: (x, y, mask) => sent.push([Math.round(x), Math.round(y), mask]),
      key() {},
      text() {},
    };
    const screen = createRef<HTMLDivElement>();
    const keyboard = createRef<HTMLInputElement>();
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    const renderTrackpad = (mode: "trackpad" | "direct", recenterNonce = 0) =>
      createElement(PlatformContext.Provider, { value: makePlatform() },
        createElement("div", { "data-computer-fullscreen": "" },
          createElement("div", { className: "relative" },
            createElement("div", { ref: screen }, createElement("canvas")),
            createElement(ScreenTrackpad, { screen, input, keyboard, label: "screen", mode, recenterNonce }),
          ),
        ),
      );
    await act(async () => { root!.render(renderTrackpad("trackpad", 0)); });

    const pad = document.querySelector<HTMLElement>("[data-screen-trackpad]")!;
    const canvas = document.querySelector("canvas")!;
    pad.getBoundingClientRect = () => ({ left: 0, top: 200, right: 400, bottom: 450, width: 400, height: 250, x: 0, y: 200, toJSON() {} });
    canvas.getBoundingClientRect = () => ({ left: 0, top: 200, right: 400, bottom: 450, width: 400, height: 250, x: 0, y: 200, toJSON() {} });

    // Drag in the black margin below the 16:10 frame (y=600) moves the cursor relatively from center (640, 400), then tap clicks there.
    await act(async () => {
      pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 100, clientY: 600, timeStamp: 10 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 140, clientY: 620, timeStamp: 60 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 140, clientY: 620, timeStamp: 80 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 2, pointerType: "touch", clientX: 20, clientY: 700, timeStamp: 200 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 2, pointerType: "touch", clientX: 20, clientY: 700, timeStamp: 230 } as PointerEventInit));
    });
    const clickDown = sent.find(([, , mask]) => mask === 1);
    expect(clickDown).toBeDefined();
    expect(clickDown![0]).toBeGreaterThan(640);
    expect(clickDown![1]).toBeGreaterThan(400);

    // Recenter moves cursor back to center (640, 400).
    sent.length = 0;
    await act(async () => { root!.render(renderTrackpad("trackpad", 1)); });
    await act(async () => {
      pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 3, pointerType: "touch", clientX: 20, clientY: 700, timeStamp: 400 } as PointerEventInit));
      pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 3, pointerType: "touch", clientX: 20, clientY: 700, timeStamp: 430 } as PointerEventInit));
    });
    expect(sent.find(([, , mask]) => mask === 1)).toEqual([640, 400, 1]);
  });

  it("blocks iOS default selection/ghost mouse events and releases held button on lostpointercapture", async () => {
    const sent: Array<[number, number, number]> = [];
    const input: RemoteInput = {
      size: () => ({ width: 1280, height: 800 }),
      pointer: (x, y, mask) => sent.push([Math.round(x), Math.round(y), mask]),
      key() {},
      text() {},
    };
    const screen = createRef<HTMLDivElement>();
    const keyboard = createRef<HTMLInputElement>();
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(PlatformContext.Provider, { value: makePlatform() },
        createElement("div", { "data-computer-fullscreen": "" },
          createElement("div", { className: "relative" },
            createElement("div", { ref: screen }, createElement("canvas")),
            createElement(ScreenTrackpad, { screen, input, keyboard, label: "screen", mode: "trackpad" }),
          ),
        ),
      ));
    });

    const surface = document.querySelector<HTMLElement>("[data-computer-fullscreen]")!;
    const pad = document.querySelector<HTMLElement>("[data-screen-trackpad]")!;
    const canvas = document.querySelector("canvas")!;
    pad.getBoundingClientRect = () => ({ left: 0, top: 200, right: 400, bottom: 450, width: 400, height: 250, x: 0, y: 200, toJSON() {} });
    canvas.getBoundingClientRect = () => ({ left: 0, top: 200, right: 400, bottom: 450, width: 400, height: 250, x: 0, y: 200, toJSON() {} });

    expect(surface.style.getPropertyValue("touch-action")).toBe("none");
    expect(surface.style.getPropertyValue("user-select")).toBe("none");
    expect(surface.style.getPropertyValue("overscroll-behavior")).toBe("none");
    expect(pad.className).toContain("[-webkit-tap-highlight-color:transparent]");

    for (const type of ["mousedown", "mouseup", "click", "dblclick", "contextmenu", "selectstart"]) {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      pad.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(true);
    }

    // pointerdown on trackpad prevents default so Safari/WKWebView does not blur the hidden keyboard input.
    const downEv = new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", clientX: 50, clientY: 50 } as PointerEventInit);
    pad.dispatchEvent(downEv);
    expect(downEv.defaultPrevented).toBe(true);
    pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", clientX: 50, clientY: 50 } as PointerEventInit));

    // Trigger tap-then-drag then lose capture mid-drag without pointerup.
    vi.useFakeTimers();
    try {
      await act(async () => {
        pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", clientX: 100, clientY: 300, timeStamp: 0 } as PointerEventInit));
        vi.advanceTimersByTime(450);
      });
      expect(sent.some(([, , mask]) => mask === 1)).toBe(true);
      sent.length = 0;
      await act(async () => {
        pad.dispatchEvent(new PointerEvent("lostpointercapture", { bubbles: true, pointerId: 1, pointerType: "touch" } as PointerEventInit));
      });
      expect(sent.some(([, , mask]) => mask === 0)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("recomputes cursor geometry on visualViewport shift and clamps cursor when remote resolution shrinks", async () => {
    let remoteSize = { width: 1280, height: 800 };
    const sent: Array<[number, number, number]> = [];
    const input: RemoteInput = {
      size: () => remoteSize,
      pointer: (x, y, mask) => sent.push([Math.round(x), Math.round(y), mask]),
      key() {},
      text() {},
    };
    const screen = createRef<HTMLDivElement>();
    const keyboard = createRef<HTMLInputElement>();
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    const vvTarget = new EventTarget();
    const origVv = window.visualViewport;
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: Object.assign(vvTarget, { width: 400, height: 700, offsetLeft: 0, offsetTop: 0, scale: 1 }),
    });
    try {
      await act(async () => {
        root!.render(createElement(PlatformContext.Provider, { value: makePlatform() },
          createElement("div", { "data-computer-fullscreen": "" },
            createElement("div", { className: "relative" },
              createElement("div", { ref: screen }, createElement("canvas")),
              createElement(ScreenTrackpad, { screen, input, keyboard, label: "screen", mode: "trackpad" }),
            ),
          ),
        ));
      });

      const pad = document.querySelector<HTMLElement>("[data-screen-trackpad]")!;
      const canvas = document.querySelector("canvas")!;
      let canvasTop = 300;
      pad.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800, x: 0, y: 0, toJSON() {} });
      canvas.getBoundingClientRect = () => ({ left: 0, top: canvasTop, right: 400, bottom: canvasTop + 250, width: 400, height: 250, x: 0, y: canvasTop, toJSON() {} });

      await act(async () => {
        pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 200, clientY: 400, timeStamp: 10 } as PointerEventInit));
        pad.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 280, clientY: 450, timeStamp: 30 } as PointerEventInit));
        pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 280, clientY: 450, timeStamp: 50 } as PointerEventInit));
      });
      const cursorEl = document.querySelector<HTMLElement>("[data-screen-cursor]")!;
      const beforeTransform = cursorEl.style.transform;

      // Simulate keyboard opening shifting canvas top without changing element width/height.
      canvasTop = 120;
      await act(async () => {
        vvTarget.dispatchEvent(new Event("resize"));
      });
      await new Promise((r) => setTimeout(r, 30));
      expect(cursorEl.style.transform).not.toBe(beforeTransform);

      // Remote resolution shrinks while cursor was near bottom-right: click must clamp inside new bounds.
      remoteSize = { width: 640, height: 400 };
      sent.length = 0;
      await act(async () => {
        pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 2, pointerType: "touch", clientX: 100, clientY: 500, timeStamp: 100 } as PointerEventInit));
        pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 2, pointerType: "touch", clientX: 100, clientY: 500, timeStamp: 140 } as PointerEventInit));
      });
      const click = sent.find(([, , mask]) => mask === 1)!;
      expect(click[0]).toBeLessThan(640);
      expect(click[1]).toBeLessThan(400);
    } finally {
      Object.defineProperty(window, "visualViewport", { configurable: true, value: origVv });
    }
  });

  it("lands 20 taps accurately on a 24x24 target across portrait, landscape, and debug overlay mode", async () => {
    const sent: Array<[number, number, number]> = [];
    const input: RemoteInput = {
      size: () => ({ width: 1280, height: 800 }),
      pointer: (x, y, mask) => sent.push([x, y, mask]),
      key() {},
      text() {},
    };
    const screen = createRef<HTMLDivElement>();
    const keyboard = createRef<HTMLInputElement>();
    const prevUrl = window.location.href;
    window.history.replaceState(null, "", "?duskDebugTrackpad=1");
    const host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    try {
      await act(async () => {
        root!.render(createElement(PlatformContext.Provider, { value: makePlatform() },
          createElement("div", { "data-computer-fullscreen": "" },
            createElement("div", { className: "relative" },
              createElement("div", { ref: screen }, createElement("canvas")),
              createElement(ScreenTrackpad, { screen, input, keyboard, label: "screen", mode: "trackpad" }),
            ),
          ),
        ));
      });

      const pad = document.querySelector<HTMLElement>("[data-screen-trackpad]")!;
      const canvas = document.querySelector("canvas")!;
      // Portrait letterboxed layout
      pad.getBoundingClientRect = () => ({ left: 0, top: 0, right: 390, bottom: 844, width: 390, height: 844, x: 0, y: 0, toJSON() {} });
      canvas.getBoundingClientRect = () => ({ left: 0, top: 300, right: 390, bottom: 543.75, width: 390, height: 243.75, x: 0, y: 300, toJSON() {} });

      // Move cursor from (640, 400) via a slow drag and then do 20 taps across portrait and rotated landscape.
      vi.useFakeTimers();
      try {
        await act(async () => {
          vi.setSystemTime(new Date(1000));
          pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 50, clientY: 600 } as PointerEventInit));
          vi.advanceTimersByTime(100);
          pad.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 110, clientY: 575 } as PointerEventInit));
          vi.advanceTimersByTime(20);
          pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, pointerType: "touch", clientX: 110, clientY: 575 } as PointerEventInit));
        });

        const cursorEl = document.querySelector<HTMLElement>("[data-screen-cursor]")!;
        let boxLeft = 0;
        let boxTop = 300;
        let boxWidth = 390;
        let boxHeight = 243.75;

        // 20 taps spread across the whole screen (portrait + rotated landscape), spaced >350ms so each is a single tap:
        // all 20 must click at the drawn virtual pointer within 1 remote px.
        for (let i = 0; i < 20; i++) {
          if (i === 10) {
            boxLeft = 110;
            boxTop = 0;
            boxWidth = 624;
            boxHeight = 390;
            pad.getBoundingClientRect = () => ({ left: 0, top: 0, right: 844, bottom: 390, width: 844, height: 390, x: 0, y: 0, toJSON() {} });
            canvas.getBoundingClientRect = () => ({ left: boxLeft, top: boxTop, right: boxLeft + boxWidth, bottom: boxTop + boxHeight, width: boxWidth, height: boxHeight, x: boxLeft, y: boxTop, toJSON() {} });
            window.dispatchEvent(new Event("orientationchange"));
          }
          sent.length = 0;
          await act(async () => {
            vi.advanceTimersByTime(400);
            const tapX = 20 + (i * 19) % 300;
            const tapY = 40 + (i * 29) % 320;
            pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 10 + i, pointerType: "touch", clientX: tapX, clientY: tapY } as PointerEventInit));
            vi.advanceTimersByTime(30);
            pad.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 10 + i, pointerType: "touch", clientX: tapX, clientY: tapY } as PointerEventInit));
          });
          const match = /translate3d\(([\d.-]+)px,\s*([\d.-]+)px/.exec(cursorEl.style.transform);
          expect(match).not.toBeNull();
          const drawnRemoteX = (Number(match![1]) - boxLeft) * (1280 / boxWidth);
          const drawnRemoteY = (Number(match![2]) - boxTop) * (800 / boxHeight);
          const down = sent.find(([, , mask]) => mask === 1)!;
          expect(down).toBeDefined();
          expect(down[0]).toBeGreaterThan(640);
          expect(down[1]).toBeLessThan(400);
          expect(Math.abs(down[0] - drawnRemoteX)).toBeLessThanOrEqual(1);
          expect(Math.abs(down[1] - drawnRemoteY)).toBeLessThanOrEqual(1);
        }
      } finally {
        vi.useRealTimers();
      }

      const debugOverlay = document.querySelector<HTMLElement>("[data-screen-trackpad-debug]")!;
      expect(debugOverlay).not.toBeNull();
      expect(debugOverlay.querySelector("[data-debug-hud]")?.textContent).toContain("remote:1280x800");
    } finally {
      window.history.replaceState(null, "", prevUrl);
    }
  });

  it("syncs floating buttons to native Liquid Glass, dispatches native taps and menu picks, hides for help sheet, and cleans up on unmount", async () => {
    const states: Array<TakeoverGlassState | null> = [];
    const listeners = new Set<(event: GlassEvent) => void>();
    const glass: GlassBridge = {
      update: vi.fn(),
      setText: vi.fn(),
      setAvatar: vi.fn(),
      focus: vi.fn(),
      blur: vi.fn(),
      clear: vi.fn(),
      slide: vi.fn(),
      takeover: (state) => { states.push(state); },
      onEvent: (listener) => {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
    };
    const origRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.hasAttribute("data-takeover-glass")) {
        return { left: 16, top: 60, right: 60, bottom: 104, width: 44, height: 44, x: 16, y: 60, toJSON() {} } as DOMRect;
      }
      return origRect.call(this);
    };

    const onExit = vi.fn();
    const onDone = vi.fn();
    const onKeyboard = vi.fn();
    const onToggleTrackpad = vi.fn();
    const onPasteFromPhone = vi.fn();

    try {
      const host = document.body.appendChild(document.createElement("div"));
      root = createRoot(host);
      await act(async () => {
        root!.render(createElement(PhoneTakeoverShell, {
          label: "Micro's browser",
          name: "Micro",
          platform: makePlatform({ glass }),
          landscape: false,
          onExit,
          frame: createElement("div"),
          control: { held: true, asked: true, onDone },
          watchHint: { count: 0, shown: false },
          onKeyboard,
          trackpadMode: false,
          onToggleTrackpad,
          onRecenterPointer: vi.fn(),
          onPasteFromPhone,
          onCopyToPhone: vi.fn(),
        }));
      });

      expect(document.documentElement.dataset.nativeGlassTakeover).toBe("");
      const latest = states.at(-1);
      expect(latest?.buttons.map((b) => b.id)).toEqual(["back", "help", "more", "clipboard", "control", "keyboard"]);
      expect(latest?.buttons.find((b) => b.id === "more")?.menu?.map((m) => m.key)).toEqual(["trackpad", "recenter"]);
      expect(latest?.buttons.find((b) => b.id === "clipboard")?.menu?.map((m) => m.key)).toEqual(["paste", "copy"]);
      expect(latest?.buttons.find((b) => b.id === "control")?.title).toBe("I'm done");

      const emit = (event: GlassEvent) => { for (const l of listeners) l(event); };
      await act(async () => {
        emit({ type: "takeoverTap", target: "control" });
        emit({ type: "takeoverTap", target: "keyboard" });
        emit({ type: "takeoverMenu", target: "more", key: "trackpad" });
        emit({ type: "takeoverMenu", target: "clipboard", key: "paste" });
        emit({ type: "takeoverTap", target: "help" });
      });

      expect(document.querySelector("[data-takeover-help-sheet]")).not.toBeNull();
      expect(states.at(-1)).toBeNull();
      expect(onDone).toHaveBeenCalledTimes(1);
      expect(onKeyboard).toHaveBeenCalledTimes(1);
      expect(onToggleTrackpad).toHaveBeenCalledTimes(1);
      expect(onPasteFromPhone).toHaveBeenCalledTimes(1);

      await act(async () => { emit({ type: "takeoverTap", target: "back" }); });
      expect(onExit).toHaveBeenCalledTimes(1);

      await act(async () => { root!.unmount(); root = null; });
      expect(document.documentElement.dataset.nativeGlassTakeover).toBeUndefined();
      expect(states.at(-1)).toBeNull();
    } finally {
      HTMLElement.prototype.getBoundingClientRect = origRect;
    }
  });
});
