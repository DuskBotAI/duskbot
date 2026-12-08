// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { appliedTextScale, followSystemTextSize, readTextSize, RESUME_REMEASURE_MS, setTextSize, textScale, textScaleFor } from "./text-scale";

const saved = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); }, clear: () => saved.clear() });
afterEach(() => saved.clear());

describe("system text size", () => {
  it("is the system body size over its default, kept inside what the layout holds", () => {
    expect(textScaleFor(17)).toBe(1);
    expect(textScaleFor(19)).toBe(1.12);
    expect(textScaleFor(14)).toBe(0.9);
    expect(textScaleFor(28)).toBe(1.35);
    expect(textScaleFor(53)).toBe(1.35);
    expect(textScaleFor(Number.NaN)).toBe(1);
    expect(textScaleFor(0)).toBe(1);
  });

  it("sets the page's text zoom on an iPhone, and again when the app comes back", () => {
    let size = 21;
    const zoom = vi.fn();
    let resumed: (() => void) | undefined;
    const stop = vi.fn();
    const off = followSystemTextSize({ kind: "ios", onResume: (listener) => { resumed = listener; return stop; } }, () => size, zoom);
    expect(zoom).toHaveBeenLastCalledWith(124);
    size = 17;
    resumed?.();
    expect(zoom).toHaveBeenLastCalledWith(100);
    off();
    expect(stop).toHaveBeenCalled();
  });

  it("gives the same size after any number of returns as at launch, however WebKit lets the page's zoom reach the probe", () => {
    vi.useFakeTimers();
    const systemBody = 19;
    // happy-dom drops the WebKit-only property, so the root's inline style keeps it here
    const root = new Map<string, string>();
    const style = document.documentElement.style;
    vi.spyOn(style, "setProperty").mockImplementation((name, value) => { root.set(name, String(value)); });
    vi.spyOn(style, "getPropertyValue").mockImplementation((name) => root.get(name) ?? "");
    // as WebKit computes it: every font, the probes' too, carries the zoom set on the page's root
    vi.spyOn(window, "getComputedStyle").mockImplementation((el) => {
      const zoom = Number.parseFloat(document.documentElement.style.getPropertyValue("-webkit-text-size-adjust") || "100") / 100;
      const font = (el as HTMLElement).style.font || (el as HTMLElement).style.cssText;
      const size = font.includes("-apple-system-body") ? systemBody : Number.parseFloat((el as HTMLElement).style.fontSize || /(\d+)px/.exec(font)?.[1] || "16");
      return { fontSize: `${size * zoom}px` } as CSSStyleDeclaration;
    });
    let resumed: (() => void) | undefined;
    const launch = followSystemTextSize({ kind: "ios", onResume: (listener) => { resumed = listener; return () => {}; } });
    const atLaunch = document.documentElement.style.getPropertyValue("-webkit-text-size-adjust");
    expect(atLaunch).toBe("112%");
    for (let i = 0; i < 5; i++) {
      resumed?.();
      vi.advanceTimersByTime(RESUME_REMEASURE_MS);
      expect(document.documentElement.style.getPropertyValue("-webkit-text-size-adjust")).toBe(atLaunch);
    }
    expect(appliedTextScale()).toBe(1.12);
    launch();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("reads the setting again a moment after the app comes back, when iOS has handed the web view its new size", () => {
    vi.useFakeTimers();
    let size = 17;
    const zoom = vi.fn();
    let resumed: (() => void) | undefined;
    const off = followSystemTextSize({ kind: "ios", onResume: (listener) => { resumed = listener; return () => {}; } }, () => size, zoom);
    expect(zoom).toHaveBeenLastCalledWith(100);
    resumed?.();
    size = 23;
    vi.advanceTimersByTime(RESUME_REMEASURE_MS);
    expect(zoom).toHaveBeenLastCalledWith(135);
    expect(zoom).toHaveBeenCalledTimes(2);
    off();
    vi.useRealTimers();
  });

  it("leaves Android's and the browser's own text zoom alone while the phone's setting is followed", () => {
    expect(textScale("system", "android", () => 30)).toBe(1);
    expect(textScale("system", "web", () => 30)).toBe(1);
  });
});

describe("a text size picked in Settings", () => {
  it("wins over the phone's Larger Text and applies at once", () => {
    const zoom = vi.fn();
    const off = followSystemTextSize({ kind: "ios" }, () => 23, zoom);
    expect(zoom).toHaveBeenLastCalledWith(135);
    setTextSize("default");
    expect(zoom).toHaveBeenLastCalledWith(100);
    setTextSize("small");
    expect(zoom).toHaveBeenLastCalledWith(88);
    expect(readTextSize()).toBe("small");
    off();
  });

  it("reads an unknown saved value as the phone's setting", () => {
    localStorage.setItem("dusk.mobile.textSize", "huge");
    expect(readTextSize()).toBe("system");
  });
});
