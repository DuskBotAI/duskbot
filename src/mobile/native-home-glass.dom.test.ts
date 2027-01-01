// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { MobilePlatform } from "./platform";
import { readHomeGlass } from "./native-home-glass";

const box = (left: number, top: number, w: number, h: number) => () => ({ left, top, width: w, height: h, right: left + w, bottom: top + h, x: left, y: top, toJSON() {} }) as DOMRect;

function home({ page }: { page?: "moving" | "resting" } = {}) {
  document.body.innerHTML = `<div class="dusk-mobile"><div class="mobile-nav"><div id="list"><header data-home-bar>
    <button data-home-glass="search" aria-label="Search"></button><button data-home-glass="newBot" aria-label="New bot"></button>
  </header></div>${page ? `<div class="mobile-page" ${page === "moving" ? "data-moving" : ""}></div>` : ""}</div></div>`;
  const root = document.querySelector<HTMLElement>(".dusk-mobile")!;
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
  document.querySelector<HTMLElement>("#list")!.getBoundingClientRect = box(0, 0, 390, 844);
  const search = root.querySelector<HTMLElement>('[data-home-glass="search"]')!;
  const plus = root.querySelector<HTMLElement>('[data-home-glass="newBot"]')!;
  search.getBoundingClientRect = box(282, 54, 44, 44);
  plus.getBoundingClientRect = box(334, 54, 44, 44);
  return { root, search, plus };
}

afterEach(() => { document.body.innerHTML = ""; });

it("hands the native bar Home's Search and New bot buttons where they rest", () => {
  const { root, search, plus } = home();
  document.elementFromPoint = (x: number) => (x < 330 ? search : plus);
  expect(readHomeGlass(root)).toEqual([
    { kind: "search", frame: { x: 282, y: 54, w: 44, h: 44 }, label: "Search" },
    { kind: "newBot", frame: { x: 334, y: 54, w: 44, h: 44 }, label: "New bot" },
  ]);
});

it("gives the buttons back to the page under a sheet, and while a chat rests over the list", () => {
  const { root } = home();
  const scrim = document.createElement("div");
  document.body.append(scrim);
  document.elementFromPoint = () => scrim;
  expect(readHomeGlass(root), "covered by a sheet's scrim").toBeNull();
  expect(readHomeGlass(home({ page: "resting" }).root), "a chat is open").toBeNull();
});

it("keeps drawing them while a chat page slides over the list, which clips them natively", () => {
  const { root } = home({ page: "moving" });
  document.elementFromPoint = () => document.querySelector(".mobile-page");
  expect(readHomeGlass(root)?.map((b) => b.kind)).toEqual(["search", "newBot"]);
});

it("draws nothing natively until the launch screen has gone, while the page's own buttons already stay unseen", async () => {
  const { createElement, useRef } = await import("react");
  const { flushSync } = await import("react-dom");
  const { createRoot } = await import("react-dom/client");
  const { useNativeHomeGlass } = await import("./native-home-glass");
  const { noteLaunchScreenGone, resetLaunchScreen } = await import("./first-content");
  resetLaunchScreen();
  const { root, search, plus } = home();
  document.elementFromPoint = (x: number) => (x < 330 ? search : plus);
  const frames: FrameRequestCallback[] = [];
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
  const runFrames = (n: number) => { for (let i = 0; i < n; i++) frames.shift()?.(0); };
  const home$ = vi.fn();
  const platform = { glass: { home: home$, onEvent: () => () => {} } } as unknown as MobilePlatform;
  const host = document.createElement("div");
  function Probe() {
    const ref = useRef<HTMLElement | null>(root);
    useNativeHomeGlass(platform, ref);
    return null;
  }
  const react = createRoot(host);
  flushSync(() => react.render(createElement(Probe)));
  runFrames(5);
  expect(home$).not.toHaveBeenCalled();
  expect(document.documentElement.dataset.nativeGlassHome).toBe("");
  noteLaunchScreenGone();
  runFrames(2);
  expect(home$).toHaveBeenCalledTimes(1);
  expect(home$.mock.calls[0]![0].buttons.map((b: { kind: string }) => b.kind)).toEqual(["search", "newBot"]);
  flushSync(() => react.unmount());
  window.requestAnimationFrame = raf;
  resetLaunchScreen();
});

it("stops asking for frames once Home is still, and starts again when it changes", async () => {
  vi.useFakeTimers();
  const { createElement, useRef } = await import("react");
  const { flushSync } = await import("react-dom");
  const { createRoot } = await import("react-dom/client");
  const { useNativeHomeGlass } = await import("./native-home-glass");
  const { noteLaunchScreenGone } = await import("./first-content");
  noteLaunchScreenGone();
  const { root, search, plus } = home();
  document.elementFromPoint = (x: number) => (x < 330 ? search : plus);
  const frames: FrameRequestCallback[] = [];
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
  const runFrames = (n: number) => { for (let i = 0; i < n && frames.length; i++) frames.shift()!(0); };
  const home$ = vi.fn();
  const platform = { glass: { home: home$, onEvent: () => () => {} } } as unknown as MobilePlatform;
  function Probe() {
    const ref = useRef<HTMLElement | null>(root);
    useNativeHomeGlass(platform, ref);
    return null;
  }
  const react = createRoot(document.createElement("div"));
  flushSync(() => react.render(createElement(Probe)));
  runFrames(200);
  expect(frames, "no frame loop left running on a still Home").toHaveLength(0);
  expect(home$).toHaveBeenCalledTimes(1);

  plus.getBoundingClientRect = box(334, 60, 44, 44);
  await vi.advanceTimersByTimeAsync(600);
  expect(home$, "the slow poll still catches a move no event reported").toHaveBeenCalledTimes(2);

  root.querySelector("[data-home-bar]")!.setAttribute("class", "moved");
  await vi.advanceTimersByTimeAsync(0);
  expect(frames.length, "a change starts frames again").toBe(1);
  flushSync(() => react.unmount());
  window.requestAnimationFrame = raf;
  vi.useRealTimers();
});
