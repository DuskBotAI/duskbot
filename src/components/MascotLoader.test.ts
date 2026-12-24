// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetLoadingLaunch } from "@/lib/mascot-loading";
import { MAX_HOLD_MS, MascotLoader, loaderRecentlyShown } from "./MascotLoader";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("MascotLoader", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    resetLoadingLaunch();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const faces = (naps: boolean) => {
    act(() => root.render(createElement(MascotLoader, { naps, waking: true })));
    const seen = new Set<string>();
    const lines = new Set<string>();
    for (let i = 0; i < 160; i += 1) {
      act(() => { vi.advanceTimersByTime(200); });
      seen.add(host.querySelector("[data-mascot-loader]")!.getAttribute("data-loader-face")!);
      lines.add(host.textContent ?? "");
    }
    return { seen, lines: [...lines].join("|") };
  };

  it("naps on a long wait by default", () => {
    expect(faces(true).seen).toContain("sleeping");
  });

  it("stays awake however long the wait runs when it may not nap", () => {
    const { seen, lines } = faces(false);
    expect(seen).not.toContain("sleeping");
    expect(seen).not.toContain("waking");
    expect(lines).not.toMatch(/stretch/i);
  });

  const leave = (onExit: () => void, onGone: () => void, leaving: boolean) =>
    act(() => root.render(createElement(MascotLoader, { leaving, onExit, onGone })));

  it("lets ready content in within 300 ms after a long wait", () => {
    const exits: number[] = [];
    const t0 = performance.now();
    leave(() => {}, () => {}, false);
    act(() => { vi.advanceTimersByTime(2000); });
    leave(() => exits.push(performance.now() - t0 - 2000), () => {}, true);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(exits).toHaveLength(1);
    expect(exits[0]).toBeLessThanOrEqual(300);
    expect(MAX_HOLD_MS).toBeLessThanOrEqual(300);
  });

  it("skips the hop when data came right after the mascot showed", () => {
    const calls: string[] = [];
    leave(() => calls.push("exit"), () => calls.push("gone"), false);
    act(() => { vi.advanceTimersByTime(300); });
    leave(() => calls.push("exit"), () => calls.push("gone"), true);
    expect(calls).toEqual(["exit"]);
    expect(host.querySelector("[data-mascot-loader]")!.getAttribute("data-mascot-loader")).toBe("fade");
    act(() => { vi.advanceTimersByTime(300); });
    expect(calls).toEqual(["exit", "gone"]);
  });

  it("shows at once, without arriving, when another loader was just on screen", () => {
    act(() => { vi.advanceTimersByTime(2000); });
    expect(loaderRecentlyShown()).toBe(false);
    act(() => root.render(createElement(MascotLoader, {})));
    expect(host.querySelector<HTMLElement>("[data-mascot-loader]")!.style.opacity).toBe("0");
    expect(loaderRecentlyShown()).toBe(true);
    act(() => root.render(createElement(MascotLoader, { resumed: true, key: "next" })));
    expect(host.querySelector<HTMLElement>("[data-mascot-loader]")!.style.opacity).toBe("1");
  });
});
