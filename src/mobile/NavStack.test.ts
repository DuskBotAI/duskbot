// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closesOnBack } from "./back-layers";
import { NavStack, useNavLeaving } from "./NavStack";
import { PlatformContext, type BackGestureEvent, type MobilePlatform } from "./platform";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let backGesture: ((event: BackGestureEvent) => boolean) | null = null;
const gesturePlatform = { onBackGesture: (listener) => { backGesture = listener; return () => { backGesture = null; }; } } as MobilePlatform;
let root: Root;
let host: HTMLDivElement;
let log: string[];
let frames: FrameRequestCallback[] | null;
let slides: Array<{ el: Element; to: string; animation: { onfinish: (() => void) | null; currentTime: number } }>;

function render(open: boolean | string, entrance?: "instant") {
  const key = open === true ? "chat" : open || null;
  act(() => root.render(createElement(PlatformContext.Provider, { value: gesturePlatform }, createElement(NavStack, {
    base: createElement("p", null, "home"),
    page: key ? createElement("div", { id: key }, createElement("textarea", { id: "field" })) : null,
    pageKey: key,
    entrance,
    onBack: () => log.push("back"),
    onKeep: (key) => log.push(`keep ${key}`),
    onSettled: (shown) => log.push(shown ? "in" : "out"),
    onSlide: (path) => { if (path) log.push(`slide ${path.points.at(-1)}`); },
    onLeave: () => log.push("leave"),
  }))));
}

const nextFrame = () => act(() => { const due = frames!.splice(0); for (const fn of due) fn(performance.now()); });
const pageSlide = () => slides.filter((slide) => slide.el.classList.contains("mobile-page")).at(-1)!;
const land = () => act(() => pageSlide().animation.onfinish?.());
const shown = () => host.querySelector(".mobile-page")?.firstElementChild?.id ?? null;

async function opened(key: boolean | string = true) {
  render(key);
  await act(async () => {});
  if (frames) { nextFrame(); await act(async () => {}); nextFrame(); await act(async () => {}); }
  land();
  log = [];
}

const touch = (target: Element, type: string, x: number) => {
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & { touches: Array<{ clientX: number; clientY: number }> };
  Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [{ clientX: x, clientY: 300 }] });
  target.dispatchEvent(event);
};

beforeEach(() => {
  log = [];
  frames = null;
  slides = [];
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => { if (frames) frames.push(fn); else fn(performance.now() + 1000); return 1; });
  vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(function (this: Element, keyframes) {
    const animation = { commitStyles() {}, cancel() {}, pause() {}, onfinish: null, currentTime: 0 };
    const list = keyframes as Keyframe[];
    slides.push({ el: this, to: String(list.at(-1)?.transform ?? list.at(-1)?.opacity), animation });
    return animation as unknown as Animation;
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("opening a page", () => {
  it("slides a normal push in from the right", async () => {
    render(true);
    await act(async () => {});
    expect(log).toEqual(["slide 0"]);
    expect(pageSlide().to).toBe("translateX(0px)");
  });

  it("puts an instant page in its final place at once: no slide, and no wait for its transcript", async () => {
    frames = [];
    render("busy", "instant");
    expect(log).toEqual(["in"]);
    expect(slides.filter((slide) => slide.el.classList.contains("mobile-page"))).toHaveLength(0);
    expect(shown()).toBe("busy");
    expect(host.querySelector<HTMLElement>(".mobile-page")!.style.transform).not.toContain(String(innerWidth));
    expect(frames).toHaveLength(0);
    expect(host.querySelector(".mobile-nav")!.firstElementChild!.hasAttribute("inert")).toBe(true);
  });

  it("still slides back out from an instant page", async () => {
    render(true, "instant");
    log = [];
    render(false);
    expect(log).toEqual(["leave", `slide ${innerWidth}`]);
  });
});

describe("leaving a page", () => {
  it("puts the keyboard away as a back tap starts, before the page slides", async () => {
    render(true);
    await act(async () => {});
    expect(log).toEqual(["slide 0"]);
    log = [];
    render(false);
    expect(log).toEqual(["leave", `slide ${innerWidth}`]);
  });

  it("puts the keyboard away as a finger takes the page back, before it follows the finger", async () => {
    render(true);
    await act(async () => {});
    log = [];
    const page = host.querySelector("#chat")!;
    touch(page, "touchstart", 10);
    touch(page, "touchmove", 40);
    expect(log[0]).toBe("leave");
    expect(log).not.toContain("back");
  });
});

describe("going back", () => {
  it("keeps the list inert until the page has left, so no back slide starts by restyling the whole list", async () => {
    const list = () => host.querySelector(".mobile-nav")!.firstElementChild!;
    await opened();
    expect(list().hasAttribute("inert")).toBe(true);
    frames = [];
    render(false);
    nextFrame();
    expect(list().hasAttribute("inert"), "while it slides out").toBe(true);
    land();
    expect(list().hasAttribute("inert")).toBe(false);
  });

  it("slides the page out with the list sliding back under it, and unmounts it only once it has left", async () => {
    await opened();
    frames = [];
    render(false);
    expect(log, "the slide starts in the frame the back lands in").toEqual(["leave", `slide ${innerWidth}`]);
    expect(shown()).toBe("chat");
    nextFrame();
    const page = pageSlide();
    expect(page.to).toBe(`translateX(${innerWidth}px)`);
    expect(slides.some((slide) => slide.to === "translateX(0px)" && !slide.el.classList.contains("mobile-page"))).toBe(true);
    expect(shown()).toBe("chat");
    land();
    expect(shown()).toBe(null);
    expect(log.at(-1)).toBe("out");
  });

  it("leaves at the same speed a push arrives", async () => {
    await opened();
    const push = slides.find((slide) => slide.to === "translateX(0px)" && slide.el.classList.contains("mobile-page"))!;
    const pushSteps = (HTMLElement.prototype.animate as unknown as { mock: { calls: Array<[Keyframe[]]> } }).mock.calls[slides.indexOf(push)]![0].length;
    render(false);
    const popSteps = (HTMLElement.prototype.animate as unknown as { mock: { calls: Array<[Keyframe[]]> } }).mock.calls.at(-3)![0].length;
    expect(popSteps).toBe(pushSteps);
  });

  it("turns around when the same chat is opened again while it leaves, and stays", async () => {
    await opened();
    frames = [];
    render(false);
    nextFrame();
    render(true);
    nextFrame();
    expect(log.filter((line) => line.startsWith("slide"))).toEqual([`slide ${innerWidth}`, "slide 0"]);
    land();
    expect(log.at(-1)).toBe("in");
    expect(shown()).toBe("chat");
    expect(log).not.toContain("out");
  });

  it("hands a page a finger catches while it leaves back to the app, and leaves again on the next back", async () => {
    await opened();
    let clock = performance.now();
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    render(false);
    const page = host.querySelector("#chat")!;
    touch(page, "touchstart", 10);
    clock += 100;
    touch(page, "touchmove", 20);
    expect(log).toContain("keep chat");
    render(true);
    clock += 500;
    touch(page, "touchend", 20);
    land();
    expect(shown()).toBe("chat");
    log = [];
    render(false);
    expect(log).toContain(`slide ${innerWidth}`);
    land();
    expect(log.at(-1)).toBe("out");
    expect(shown()).toBeNull();
  });

  it("turns straight back without leaving when the chat is opened again before the pop's first frame", async () => {
    await opened();
    frames = [];
    render(false);
    render(true);
    nextFrame();
    expect(log.filter((line) => line.startsWith("slide"))).toEqual([`slide ${innerWidth}`, "slide 0"]);
    land();
    expect(shown()).toBe("chat");
    expect(log).not.toContain("out");
  });

  it("brings in another chat opened while one leaves, instead of leaving an empty list", async () => {
    await opened();
    frames = [];
    render(false);
    nextFrame();
    render("other");
    nextFrame();
    land();
    expect(shown()).toBe("other");
    expect(log).not.toContain("out");
  });

  it("marks the leaving page immediately on pop and clears it if reopened mid-pop", async () => {
    const states: boolean[] = [];
    function Probe() {
      const leaving = useNavLeaving();
      states.push(leaving);
      return createElement("div", { id: "probe", "data-state": leaving ? "leaving" : "shown" });
    }
    const renderProbe = (open: boolean) => act(() => root.render(createElement(PlatformContext.Provider, { value: gesturePlatform }, createElement(NavStack, {
      base: createElement("p", null, "home"),
      page: open ? createElement(Probe) : null,
      pageKey: open ? "chat" : null,
      onBack: () => {},
    }))));
    renderProbe(true);
    await act(async () => {});
    land();
    expect(states.at(-1)).toBe(false);
    expect(host.querySelector(".mobile-page")?.hasAttribute("data-leaving")).toBe(false);

    frames = [];
    renderProbe(false);
    expect(states.at(-1)).toBe(true);
    expect(host.querySelector(".mobile-page")?.hasAttribute("data-leaving")).toBe(true);

    renderProbe(true);
    expect(states.at(-1)).toBe(false);
    expect(host.querySelector(".mobile-page")?.hasAttribute("data-leaving")).toBe(false);
    nextFrame();
    land();
  });

  it("fades the page out in place with reduced motion, without moving the list", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), addEventListener() {}, removeEventListener() {} }));
    await act(async () => render(true));
    await act(async () => { await new Promise((done) => setTimeout(done, 400)); });
    render(false);
    const page = host.querySelector<HTMLElement>(".mobile-page")!;
    expect(page.style.transform).not.toContain(String(innerWidth));
    await act(async () => { await new Promise((done) => setTimeout(done, 400)); });
    expect(shown()).toBe(null);
    expect(host.querySelector<HTMLElement>(".mobile-nav")!.firstElementChild!.getAttribute("style") ?? "").not.toMatch(/translateX\(-/);
  });

  it("keeps the list's raised parts under an open page with reduced motion, where the list has no transform to hold them", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), addEventListener() {}, removeEventListener() {} }));
    const list = () => host.querySelector<HTMLElement>(".mobile-nav")!.firstElementChild as HTMLElement;
    render(false);
    expect(list().style.isolation).toBe("");
    await act(async () => render(true));
    await act(async () => { await new Promise((done) => setTimeout(done, 400)); });
    expect(list().style.isolation).toBe("isolate");
  });
});

describe("a tapped page on Android", () => {
  const drawn = () => (HTMLElement.prototype.animate as unknown as { mock: { calls: Array<[Keyframe[]]>; contexts: Element[] } }).mock;
  const pageFrames = () => drawn().calls.filter((_, i) => drawn().contexts[i]!.classList.contains("mobile-page")).slice(-2).map(([frames]) => frames);
  const landTap = () => act(() => slides.filter((slide) => slide.el.classList.contains("mobile-page")).at(-2)!.animation.onfinish?.());
  beforeEach(() => { document.documentElement.dataset.mobileApp = "android"; });
  afterEach(() => { delete document.documentElement.dataset.mobileApp; });

  it("opens with a short move and a fade, and closes the same way back", async () => {
    render(true);
    await act(async () => {});
    expect(pageFrames()).toEqual([
      [{ transform: "translateX(96px)" }, { transform: "translateX(0px)" }],
      [{ opacity: 0 }, { opacity: 1 }],
    ]);
    landTap();
    expect(log).toEqual(["in"]);
    render(false);
    expect(pageFrames()).toEqual([
      [{ transform: "translateX(0px)" }, { transform: "translateX(96px)" }],
      [{ opacity: 1 }, { opacity: 0 }],
    ]);
    landTap();
    expect(log).toEqual(["in", "leave", "out"]);
    expect(shown()).toBeNull();
  });

  it("carries on from where it is drawn when the chat is opened again as it leaves", async () => {
    render(true);
    await act(async () => {});
    landTap();
    render(false);
    const page = host.querySelector<HTMLElement>(".mobile-page")!;
    vi.stubGlobal("DOMMatrixReadOnly", class { m41 = 40; });
    vi.stubGlobal("getComputedStyle", () => ({ transform: "", opacity: "0.5" }));
    render(true);
    expect(pageFrames()).toEqual([
      [{ transform: "translateX(40px)" }, { transform: "translateX(0px)" }],
      [{ opacity: 0.5 }, { opacity: 1 }],
    ]);
    landTap();
    expect(shown()).toBe("chat");
    expect(page.isConnected).toBe(true);
  });
});

describe("Android's back gesture", () => {
  const start = () => act(() => { backGesture!({ phase: "start", progress: 0, edge: "left" }); });

  it("shrinks the page under the finger over the list, and goes back when it commits", async () => {
    await opened();
    let taken = false;
    act(() => { taken = backGesture!({ phase: "start", progress: 0 }); });
    expect(taken).toBe(true);
    expect(log).toEqual(["leave"]);
    expect(pageSlide().to).toContain("scale(0.9)");
    act(() => { backGesture!({ phase: "progress", progress: 0.4 }); });
    expect(pageSlide().animation.currentTime).toBe(400);
    act(() => { taken = backGesture!({ phase: "commit" }); });
    expect(taken).toBe(true);
    expect(pageSlide().to).toBe("translateX(96px) scale(0.9)");
    land();
    expect(log.slice(-2)).toEqual(["out", "back"]);
  });

  it("returns the page when the gesture is cancelled, and leaves a back button's commit to the app", async () => {
    await opened();
    start();
    act(() => { backGesture!({ phase: "cancel" }); });
    expect(pageSlide().to).toBe("translateX(0px) scale(1)");
    land();
    expect(shown()).toBe("chat");
    let taken = true;
    act(() => { taken = backGesture!({ phase: "commit" }); });
    expect(taken).toBe(false);
  });

  it("leaves the chat alone while a page is open over it", async () => {
    await opened();
    const close = closesOnBack(() => {});
    let taken = true;
    act(() => { taken = backGesture!({ phase: "start", progress: 0 }); });
    close();
    expect(taken).toBe(false);
    expect(log).toEqual([]);
  });
});
