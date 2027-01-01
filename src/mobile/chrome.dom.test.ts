// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { BAR_RANK, useNativeBar } from "./chrome";
import { PlatformContext, webPlatform, type MobileChrome } from "./platform";

it("keeps the home bar inset while native search closes and remeasures after rotation", async () => {
  const chrome: MobileChrome = {
    setBar: () => {},
    onBarPress: () => () => {},
    onPictureTaken: () => () => {},
    freeze: async () => {},
    thaw: async () => {},
    presentSheet: async () => {},
    resizeSheet: () => {},
    dismissSheet: async () => {},
    onSheetDismissed: () => () => {},
  };
  const platform = { ...webPlatform(), chrome };
  const bar = { leading: [], trailing: [] };
  function Bars({ searching }: { searching: boolean }) {
    useNativeBar(BAR_RANK.home, bar, {});
    useNativeBar(BAR_RANK.sheet, searching ? { ...bar, search: { key: "search", placeholder: "Search" } } : null, {});
    return null;
  }

  const root = createRoot(document.body);
  const style = document.documentElement.style;
  const inset = () => style.getPropertyValue("--m-home-bar-top");
  let height = 105;
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => setTimeout(() => fn(performance.now()), 0));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("innerWidth", 393);
  const screen = document.createElement("div");
  screen.dataset.barScreen = "";
  vi.spyOn(document, "elementFromPoint").mockReturnValue(screen);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, 0, height));
  const render = async (searching: boolean) => {
    await act(async () => {
      root.render(createElement(PlatformContext, { value: platform }, createElement(Bars, { searching })));
    });
    await vi.advanceTimersByTimeAsync(100);
  };
  try {
    await render(false);
    expect(inset()).toBe("105px");
    await render(true);
    height = 59;
    await render(false);
    expect(inset()).toBe("105px");

    height = 44;
    vi.stubGlobal("innerWidth", 852);
    window.dispatchEvent(new Event("resize"));
    await vi.advanceTimersByTimeAsync(100);
    expect(inset()).toBe("44px");
  } finally {
    await act(async () => root.unmount());
    style.removeProperty("--m-home-bar-top");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
