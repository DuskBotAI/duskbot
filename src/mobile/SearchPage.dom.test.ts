// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { layerBackGesture } from "./back-layers";
import { LeavesForChatContext } from "./chrome";
import { SearchPage } from "./SearchPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Run { el: Element; frames: Keyframe[]; currentTime: number; playbackRate: number; playing: boolean; onfinish: (() => void) | null; play(): void; pause(): void; cancel(): void }

let host: HTMLDivElement;
let root: Root;
let runs: Run[];
let toChat: { current: boolean };

const page = () => host.querySelector("[data-search-page]");
const bar = () => runs.find((run) => run.el.hasAttribute("data-search-bar"))!;
const render = (open: boolean, onClose = () => {}) => act(() => root.render(createElement(LeavesForChatContext.Provider, { value: toChat },
  createElement(SearchPage, { open, onClose, label: "Search", field: createElement("input"), children: "found" }))));

beforeEach(() => {
  runs = [];
  toChat = { current: false };
  vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(function (this: Element, frames) {
    const run: Run = { el: this, frames: frames as Keyframe[], currentTime: 0, playbackRate: 1, playing: true, onfinish: null, play() { this.playing = true; }, pause() { this.playing = false; }, cancel() {} };
    runs.push(run);
    return run as unknown as Animation;
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.hasAttribute("data-home-search") ? new DOMRect(72, 0, 268, 48) : new DOMRect(16, 0, 380, 48);
  });
  host = document.createElement("div");
  host.className = "dusk-mobile";
  host.innerHTML = '<div class="mobile-nav"><button data-home-search></button></div><div></div>';
  document.body.append(host);
  root = createRoot(host.lastElementChild!);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("Android's search page", () => {
  it("widens from Home's search bar, and narrows back into it on the same animation", () => {
    render(true);
    expect(bar().frames.map((frame) => frame.clipPath)).toEqual(["inset(0 56px 0 56px round 24px)", "inset(0 0 0 0 round 24px)"]);
    const opened = runs.length;
    render(false);
    expect(runs).toHaveLength(opened);
    expect(bar().playbackRate).toBeLessThan(0);
    expect(page()).not.toBeNull();
    act(() => runs[0].onfinish?.());
    expect(page()).toBeNull();
  });

  it("follows the back gesture toward the bar, and opens again when it is cancelled", () => {
    const onClose = vi.fn();
    render(true, onClose);
    act(() => { layerBackGesture({ phase: "start", progress: 0 }); });
    act(() => { layerBackGesture({ phase: "progress", progress: 0.5 }); });
    expect(bar().playing).toBe(false);
    expect(bar().currentTime).toBeLessThan(300);
    expect(bar().currentTime).toBeGreaterThan(0);
    act(() => { layerBackGesture({ phase: "cancel" }); });
    expect(bar().playing).toBe(true);
    expect(bar().playbackRate).toBe(1);
    expect(onClose).not.toHaveBeenCalled();
    act(() => { layerBackGesture({ phase: "start", progress: 0 }); });
    act(() => { layerBackGesture({ phase: "commit" }); });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("leaves to the left, not into the bar, when it opened a chat", () => {
    render(true);
    act(() => runs[0].onfinish?.());
    const before = runs.length;
    toChat.current = true;
    render(false);
    const left = runs.slice(before);
    expect(left.some((run) => run.el === page() && run.frames.at(-1)!.transform === "translateX(-96px)")).toBe(true);
    expect(left.some((run) => run.el.hasAttribute("data-search-bar"))).toBe(false);
    act(() => left.at(-1)!.onfinish?.());
    expect(page()).toBeNull();
  });
});
