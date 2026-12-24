// @vitest-environment happy-dom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AppUpdateState } from "../../electron/app-update.mjs";
import { closeFeedback, useFeedbackOpen } from "@/lib/feedback-sheet";
import { SIDEBAR_FEEDBACK_HIDDEN_KEY, setSidebarFeedbackHidden } from "@/lib/sidebar-preferences";
import { RailSpot, SidebarSpot, type SpotCta } from "./SidebarSpot";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tell: (state: AppUpdateState) => void = () => {};
let now: AppUpdateState = { ready: null, available: null, progress: null };
const bridge = {
  state: vi.fn(async () => now),
  restart: vi.fn(async () => true),
  download: vi.fn(async () => "0.2.7" as string | null),
  open: vi.fn(async () => true),
  move: vi.fn(async () => true),
  seen: vi.fn(async () => {}),
  onState: vi.fn((cb: (state: AppUpdateState) => void) => { tell = cb; return () => {}; }),
};
const openExternal = vi.fn(async () => true);
let opened = false;
function Probe() { opened = useFeedbackOpen(); return null; }

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
  now = { ready: null, available: null, progress: null, mode: "self" };
  (window as unknown as { duskDesktop: unknown }).duskDesktop = { appUpdate: bridge, openExternal };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
  closeFeedback();
  setSidebarFeedbackHidden(false);
  vi.unstubAllGlobals();
});

const spot = () => host.querySelector<HTMLButtonElement>("[data-sidebar-spot]");
const mount = async (component: typeof SidebarSpot | typeof RailSpot = SidebarSpot) => {
  await act(async () => { root.render([createElement(component, { key: "spot" }), createElement(Probe, { key: "probe" })]); });
};
const hear = async (state: AppUpdateState) => { await act(async () => { tell(state); }); };

describe("the sidebar's feedback and update spot", () => {
  it("is Give feedback until an update comes, and a click opens the feedback sheet", async () => {
    await mount();
    expect(spot()?.dataset.sidebarSpot).toBe("feedback");
    expect(spot()?.textContent).toBe("Give feedback");
    await act(async () => { spot()!.click(); });
    expect(opened).toBe(true);
  });

  it("on a mac that installs its own: the found update, its download, then Restart to update with its version", async () => {
    await mount();
    await hear({ ready: null, available: "0.2.7", progress: null, mode: "self" });
    expect(spot()?.dataset.appUpdateState).toBe("available");
    expect(spot()?.textContent).toBe("Update to 0.2.7");
    await hear({ ready: null, available: "0.2.7", progress: 0.4, mode: "self" });
    expect(spot()?.textContent).toBe("Downloading update40%");
    expect(spot()?.getAttribute("aria-busy")).toBe("true");
    await hear({ ready: "0.2.7", available: "0.2.7", progress: null, mode: "self" });
    expect(spot()?.dataset.sidebarSpot).toBe("update");
    expect(spot()?.textContent).toBe("Restart to update0.2.7");
    await act(async () => { spot()!.click(); });
    expect(bridge.restart).toHaveBeenCalledTimes(1);
    await hear({ ready: null, available: null, progress: null, mode: "self" });
    expect(spot()?.dataset.sidebarSpot).toBe("feedback");
  });

  it("a click on a found update downloads it, then restarts into it once it's ready", async () => {
    now = { ready: null, available: "0.2.7", progress: null, mode: "self" };
    await mount();
    await act(async () => { spot()!.click(); });
    expect(bridge.download).toHaveBeenCalledTimes(1);
    expect(spot()?.dataset.appUpdateState).toBe("downloading");
    await hear({ ready: "0.2.7", available: "0.2.7", progress: null, mode: "self" });
    expect(bridge.restart).toHaveBeenCalledTimes(1);
  });

  it("a download that failed says so and offers dusk.bot, instead of trying again in silence", async () => {
    now = { ready: null, available: "0.2.7", progress: null, mode: "self" };
    bridge.download.mockImplementationOnce(async () => { tell({ ready: null, available: "0.2.7", progress: null, checking: false, failed: true, mode: "self" }); return null; });
    await mount();
    await act(async () => { spot()!.click(); });
    expect(spot()?.dataset.appUpdateState).toBe("failed");
    expect(spot()?.textContent).toBe("Download from dusk.bot0.2.7");
    await act(async () => { spot()!.click(); });
    expect(bridge.open).toHaveBeenCalledTimes(1);
    expect(bridge.download).toHaveBeenCalledTimes(1);
  });

  it("a dropped connection shows the paused download with how far it got, then picks up", async () => {
    await mount();
    await hear({ ready: null, available: "0.2.7", progress: 0.42, retrying: true, checking: true, mode: "self" });
    expect(spot()?.dataset.appUpdateState).toBe("retrying");
    expect(spot()?.textContent).toBe("Retrying download42%");
    expect(spot()?.getAttribute("aria-busy")).toBe("true");
    await hear({ ready: null, available: "0.2.7", progress: 0.43, retrying: false, checking: true, mode: "self" });
    expect(spot()?.textContent).toBe("Downloading update43%");
  });

  it("a press shows the check at once, even before a version is known", async () => {
    now = { ready: null, available: "0.2.7", progress: null, mode: "self" };
    bridge.download.mockImplementationOnce(() => new Promise(() => {}));
    await mount();
    await act(async () => { spot()!.click(); });
    await hear({ ready: null, available: null, progress: null, checking: true, mode: "self" });
    expect(spot()?.dataset.appUpdateState).toBe("checking");
    expect(spot()?.textContent).toBe("Checking for updates");
  });

  it("a mac running from Downloads or a disk image is asked to move to Applications", async () => {
    now = { ready: null, available: "0.2.7", progress: null, blocked: "move", mode: "self" };
    await mount();
    expect(spot()?.dataset.appUpdateState).toBe("move");
    expect(spot()?.textContent).toBe("Move to Applications0.2.7");
    await act(async () => { spot()!.click(); });
    expect(bridge.move).toHaveBeenCalledTimes(1);
    expect(bridge.download).not.toHaveBeenCalled();
  });

  it("on Windows and Linux: Download with its version, which opens that installer", async () => {
    now = { ready: null, available: "0.2.7", progress: null, mode: "notice", manual: { version: "0.2.7", url: "https://dusk.bot/releases/0.2.7/DuskBot-0.2.7-setup.exe" } };
    await mount();
    expect(spot()?.dataset.appUpdateState).toBe("manual");
    expect(spot()?.textContent).toBe("Download 0.2.7");
    await act(async () => { spot()!.click(); });
    expect(bridge.open).toHaveBeenCalledTimes(1);
    expect(bridge.download).not.toHaveBeenCalled();
    expect(bridge.restart).not.toHaveBeenCalled();
  });

  it("stays Give feedback when nothing newer is out", async () => {
    now = { ready: null, available: null, mode: "notice", manual: null };
    await mount();
    expect(spot()?.dataset.sidebarSpot).toBe("feedback");
  });

  it("offers the app's own restart on a client of another server, and is Give feedback in a browser", async () => {
    (window as unknown as { duskDesktop: unknown }).duskDesktop = { appUpdate: bridge, remoteClient: { active: true } };
    now = { ready: "0.2.7", available: "0.2.7", progress: null, mode: "self" };
    await mount();
    expect(spot()?.dataset.sidebarSpot).not.toBe("feedback");
    expect(spot()?.textContent).toContain("Restart to update");
    await act(async () => { root.unmount(); });
    root = createRoot(host);
    (window as unknown as { duskDesktop: unknown }).duskDesktop = undefined;
    await mount();
    expect(spot()?.dataset.sidebarSpot).toBe("feedback");
  });

  it("the collapsed sidebar keeps no Give feedback, only an update as one named round button", async () => {
    await mount(RailSpot);
    expect(spot()).toBeNull();
    await hear({ ready: "0.2.7", available: "0.2.7", progress: null, mode: "self" });
    expect(spot()?.getAttribute("aria-label")).toBe("Restart to update, 0.2.7");
    await act(async () => { spot()!.click(); });
    expect(bridge.restart).toHaveBeenCalledTimes(1);
  });

  describe("an offer in Give feedback's place", () => {
    const started = vi.fn();
    /** the footer's side: the offer holds until its close ends it, as the dusk cloud nudge does */
    function WithOffer() {
      const [on, setOn] = useState(true);
      const cta: SpotCta | null = on ? { id: "cloud", title: "Keep your bots working", hint: "On dusk cloud, they keep replying", art: "clock", closeLabel: "Hide",
        onStart: started, onClose: () => setOn(false) } : null;
      return createElement(SidebarSpot, { cta });
    }
    const mountOffer = async () => { await act(async () => { root.render([createElement(WithOffer, { key: "spot" }), createElement(Probe, { key: "probe" })]); }); };
    const close = () => host.querySelector<HTMLButtonElement>("[data-spot-cta-close]");

    it("shows the offer as the same one-line card, and its press is the offer's", async () => {
      await mountOffer();
      expect(spot()?.dataset.sidebarSpot).toBe("cta");
      expect(spot()?.dataset.spotCta).toBe("cloud");
      expect(host.textContent).toBe("Keep your bots working");
      expect(host.querySelector("[data-sidebar-spot='feedback']")).toBeNull();
      await act(async () => { host.querySelector<HTMLButtonElement>("[data-spot-cta-start]")!.click(); });
      expect(started).toHaveBeenCalledTimes(1);
      expect(opened).toBe(false);
    });

    it("its close is a named button beside the card, and closing brings Give feedback back", async () => {
      await mountOffer();
      expect(close()?.getAttribute("aria-label")).toBe("Hide");
      expect(close()?.closest("[data-spot-cta-start]")).toBeNull();
      await act(async () => { close()!.click(); });
      expect(started).not.toHaveBeenCalled();
      expect(spot()?.dataset.sidebarSpot).toBe("feedback");
      expect(spot()?.textContent).toBe("Give feedback");
    });

    it("an update goes first, and the offer is back once it's gone", async () => {
      await mountOffer();
      await hear({ ready: "0.2.7", available: "0.2.7", progress: null, mode: "self" });
      expect(spot()?.dataset.sidebarSpot).toBe("update");
      await hear({ ready: null, available: null, progress: null, mode: "self" });
      expect(spot()?.dataset.sidebarSpot).toBe("cta");
    });

    it("closing the offer keeps Give feedback hidden once the person hid it", async () => {
      setSidebarFeedbackHidden(true);
      await mountOffer();
      expect(spot()?.dataset.sidebarSpot).toBe("cta");
      await act(async () => { close()!.click(); });
      expect(spot()).toBeNull();
      expect(host.firstElementChild).toBeNull();
    });
  });

  describe("hiding Give feedback from its right-click menu", () => {
    const menu = () => document.body.querySelector<HTMLDivElement>("[data-sidebar-spot-menu]");
    const hideItem = () => document.body.querySelector<HTMLButtonElement>("[data-sidebar-spot-hide]");

    it("right-clicking opens a menu with Hide, and hiding removes the card and persists across mounts", async () => {
      await mount();
      let prevented = false;
      await act(async () => {
        const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 80, clientY: 700 });
        spot()!.dispatchEvent(event);
        prevented = event.defaultPrevented;
      });
      expect(prevented).toBe(true);
      expect(opened).toBe(false);
      expect(menu()).not.toBeNull();
      expect(hideItem()?.textContent).toBe("Hide");

      await act(async () => { hideItem()!.click(); });
      expect(spot()).toBeNull();
      expect(menu()).toBeNull();
      expect(host.firstElementChild).toBeNull();
      expect(localStorage.getItem(SIDEBAR_FEEDBACK_HIDDEN_KEY)).toBe("1");

      await act(async () => { root.unmount(); });
      root = createRoot(host);
      await mount();
      expect(spot()).toBeNull();
      expect(host.firstElementChild).toBeNull();
    });

    it("still shows app updates, and no updated line, when Give feedback is hidden", async () => {
      setSidebarFeedbackHidden(true);
      now = { ready: null, available: null, progress: null, mode: "self", updated: "0.2.25" };
      await mount();
      expect(spot()).toBeNull();
      expect(host.firstElementChild).toBeNull();
      expect(host.textContent).not.toContain("0.2.25");
      expect(bridge.seen).toHaveBeenCalled();

      await hear({ ready: "0.2.26", available: "0.2.26", progress: null, mode: "self" });
      expect(spot()?.dataset.sidebarSpot).toBe("update");
      await act(async () => {
        spot()!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 80, clientY: 700 }));
      });
      expect(menu()).toBeNull();

      await hear({ ready: null, available: null, progress: null, mode: "self", updated: null });
      expect(spot()).toBeNull();
      expect(host.firstElementChild).toBeNull();
    });

    it("opens from the ContextMenu key and Shift+F10, and closes on Escape or outside click without hiding", async () => {
      await mount();
      await act(async () => {
        spot()!.dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }));
      });
      expect(menu()).not.toBeNull();
      expect(document.activeElement).toBe(hideItem());

      await act(async () => {
        hideItem()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(spot()?.dataset.sidebarSpot).toBe("feedback");
      expect(document.activeElement).toBe(spot());
      expect(localStorage.getItem(SIDEBAR_FEEDBACK_HIDDEN_KEY)).toBeNull();

      await act(async () => {
        spot()!.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true }));
      });
      expect(menu()).not.toBeNull();
      await act(async () => {
        menu()!.parentElement!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });
      expect(spot()?.dataset.sidebarSpot).toBe("feedback");
      expect(localStorage.getItem(SIDEBAR_FEEDBACK_HIDDEN_KEY)).toBeNull();
    });

    it("clamps the menu inside the viewport when right-clicked near the bottom-left edge", async () => {
      const originalWidth = window.innerWidth;
      const originalHeight = window.innerHeight;
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 400 });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 300 });
      try {
        await mount();
        await act(async () => {
          spot()!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 380, clientY: 295 }));
        });
        const shown = menu()!;
        expect(shown).not.toBeNull();
        expect(parseFloat(shown.style.left)).toBeLessThanOrEqual(window.innerWidth - 8);
        expect(parseFloat(shown.style.top)).toBeLessThanOrEqual(window.innerHeight - 8);
      } finally {
        Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
        Object.defineProperty(window, "innerHeight", { configurable: true, value: originalHeight });
      }
    });
  });
});

describe("spotFor while a download runs", () => {
  it("shows the download, not the download page, when main also names a manual install", async () => {
    const { spotFor } = await import("./SidebarSpot");
    const update = { ready: null, available: "0.2.37", progress: 0.07, mode: "notice", manual: { version: "0.2.37", url: "https://dusk.bot/download" } } as unknown as AppUpdateState;
    expect(spotFor(update, false, false)).toEqual({ kind: "downloading", version: "0.2.37", percent: 7 });
    expect(spotFor({ ...update, progress: null } as AppUpdateState, false, false).kind).toBe("manual");
  });
});
