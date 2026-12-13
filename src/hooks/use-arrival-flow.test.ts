// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pacedMs } from "@/lib/motion-speed";


import { FOLLOW, OWN_ENTRANCE, PHONE_SEND_FLOW, ROW_ENTER_EASE, ROW_ENTER_MS, ROW_RISE_PX, rowEnter, sendFlow, springTiming, useArrivalFlow } from "./use-arrival-flow";

// happy-dom has no layout: each element reports the offsets the test gives it, and animations are recorded
type Recorded = { el: Element; keyframes: Keyframe[]; options: KeyframeAnimationOptions };
let recorded: Recorded[] = [];
let finishers: (() => void)[] = [];
const fakeAnimation = () => ({ playState: "running", effect: { getComputedTiming: () => ({ progress: 0 }) }, cancel: vi.fn(), addEventListener: (_type: string, listener: () => void) => finishers.push(listener) });

function place(el: HTMLElement, top: number, parent: HTMLElement) {
  Object.defineProperty(el, "offsetTop", { configurable: true, get: () => top });
  Object.defineProperty(el, "offsetParent", { configurable: true, get: () => parent });
}

let root: Root;
let scroller: HTMLDivElement, clip: HTMLDivElement, column: HTMLDivElement, slot: HTMLDivElement;
let scrollHeight = 1000;
const CLIENT = 600;

let holds = 0;
function Probe({ following, n, thread = "t" }: { following: boolean; n: number; thread?: string }) {
  useArrivalFlow({ scrollRef: { current: scroller }, clipRef: { current: clip }, columnRef: { current: column }, transcriptKey: thread, following, onHold: () => { holds += 1; } });
  return createElement("span", null, n);
}
const draw = (following: boolean, n: number, thread?: string) => act(() => root.render(createElement(Probe, { following, n, thread })));

function addRow(top: number, arrival?: "start" | "end") {
  const row = document.createElement("div");
  row.setAttribute("data-message-row", "");
  if (arrival) row.setAttribute("data-arrival", arrival);
  place(row, top, column);
  row.getBoundingClientRect = () => ({ top: top - scroller.scrollTop }) as DOMRect;
  column.insertBefore(row, slot);
  return row;
}
const moved = (el: Element) => recorded.filter((r) => r.el === el && String(r.keyframes[0]?.transform ?? "").startsWith("translateY"));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  recorded = [];
  finishers = [];
  holds = 0;
  vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(function (this: HTMLElement, keyframes, options) {
    recorded.push({ el: this, keyframes: keyframes as Keyframe[], options: options as KeyframeAnimationOptions });
    return fakeAnimation() as unknown as Animation;
  });
  scroller = document.createElement("div");
  clip = document.createElement("div");
  column = document.createElement("div");
  slot = document.createElement("div");
  slot.className = "turn-status-slot";
  scroller.append(clip);
  clip.append(column);
  column.append(slot);
  document.body.append(scroller);
  scrollHeight = 1000;
  Object.defineProperty(scroller, "scrollHeight", { configurable: true, get: () => scrollHeight });
  Object.defineProperty(scroller, "clientHeight", { configurable: true, get: () => CLIENT });
  scroller.scrollTop = scrollHeight - CLIENT;
  addRow(800);
  place(slot, 900, column);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  scroller.remove();
  vi.restoreAllMocks();
});

describe("useArrivalFlow", () => {
  const rises = (el: Element) => recorded.filter((r) => r.el === el);

  it("puts a bot's reply on screen whole: the view is at its end at once and the column glides up by what it added", () => {
    draw(true, 0);
    const before = scroller.scrollTop;
    const reply = addRow(900, "start");
    place(slot, 960, column);
    scrollHeight = 1060;
    draw(true, 1);

    expect(scroller.scrollTop).toBe(scrollHeight - CLIENT);
    // the rows already on screen start where they were drawn, 60px lower, and glide into place: no one-frame jump
    const [glide] = moved(column);
    expect(glide?.keyframes).toEqual([{ transform: `translateY(${scroller.scrollTop - before}px)` }, { transform: "translateY(0px)" }]);
    expect(glide?.options).toEqual({ duration: FOLLOW.duration, easing: FOLLOW.easing });
    // the reply rides the column: no rise, fade or clip reveal of its own, and the status line is left alone
    expect(rises(reply)).toHaveLength(0);
    expect(glide?.keyframes.every((frame) => frame.opacity === undefined && frame.clipPath === undefined)).toBe(true);
    expect(rises(slot)).toHaveLength(0);
  });

  it("stops a reply taller than the view at its top, under the end of the person's message, and stops following", () => {
    draw(true, 0);
    const before = scroller.scrollTop;
    addRow(900, "start");
    place(slot, 1800, column);
    scrollHeight = 1900;
    draw(true, 1);

    expect(scroller.scrollTop).toBe(860);
    expect(holds).toBe(1);
    expect(moved(column)[0]?.keyframes[0]?.transform).toBe(`translateY(${860 - before}px)`);
  });

  it("on the phone follows a reply taller than the view to its end, and keeps following", () => {
    document.documentElement.dataset.mobileApp = "ios";
    try {
      draw(true, 0);
      addRow(900, "start");
      place(slot, 1800, column);
      scrollHeight = 1900;
      draw(true, 1);
      expect(scroller.scrollTop).toBe(scrollHeight - CLIENT);
      expect(holds).toBe(0);
    } finally {
      delete document.documentElement.dataset.mobileApp;
    }
  });

  it("follows a reply that fits to the end, as before", () => {
    draw(true, 0);
    addRow(900, "start");
    place(slot, 1200, column);
    scrollHeight = 1300;
    draw(true, 1);

    expect(scroller.scrollTop).toBe(scrollHeight - CLIENT);
    expect(holds).toBe(0);
  });

  it("gives the person's own bubble the same glide, and clips the column only while it moves", () => {
    draw(true, 0);
    const mine = addRow(900, "end");
    place(slot, 956, column);
    scrollHeight = 1056;
    draw(true, 1);

    expect(scroller.scrollTop).toBe(scrollHeight - CLIENT);
    expect(moved(column)[0]?.keyframes[0]?.transform).toBe("translateY(56px)");
    expect(rises(mine)).toHaveLength(0);
    expect(clip.style.overflowY).toBe("clip");
    act(() => finishers.forEach((finish) => finish()));
    expect(clip.style.overflowY).toBe("");
  });

  it("moves a batch of rows as one column, with no stagger", () => {
    draw(true, 0);
    const file = addRow(900, "start");
    const summary = addRow(970, "start");
    place(slot, 1040, column);
    scrollHeight = 1140;
    draw(true, 1);
    expect(moved(column)).toHaveLength(1);
    expect(rises(file)).toHaveLength(0);
    expect(rises(summary)).toHaveLength(0);
  });

  it("lets a row rise 12px into place when there was room for it and nothing on screen moves", () => {
    scrollHeight = CLIENT;
    scroller.scrollTop = 0;
    draw(true, 0);
    const reply = addRow(300, "start");
    draw(true, 1);
    expect(moved(column)).toHaveLength(0);
    const [entrance] = rises(reply);
    expect(entrance?.keyframes).toEqual([{ transform: `translateY(${ROW_RISE_PX}px)` }, { transform: "translateY(0px)" }]);
    expect(entrance?.options).toEqual({ duration: ROW_ENTER_MS, easing: ROW_ENTER_EASE });
    expect(rowEnter).toBeTypeOf("function");
  });

  it("lets a row that plays its own entrance land with no rise, when there was room for it", () => {
    scrollHeight = CLIENT;
    scroller.scrollTop = 0;
    draw(true, 0);
    const reply = addRow(300, "start");
    reply.setAttribute(OWN_ENTRANCE, "");
    draw(true, 1);
    expect(recorded).toHaveLength(0);
  });

  it("never re-animates the rows that were already there when the next one lands", () => {
    draw(true, 0);
    const sent = addRow(900, "end");
    place(slot, 956, column);
    scrollHeight = 1056;
    draw(true, 1);
    const reply = addRow(956, "start");
    place(slot, 1040, column);
    scrollHeight = 1140;
    draw(true, 2);
    // the person's bubble (its optimistic copy's node, kept when the server's copy replaces it) is never animated alone
    expect(rises(sent)).toHaveLength(0);
    expect(rises(reply)).toHaveLength(0);
    expect(moved(column)).toHaveLength(2);
  });

  it("reads no layout on a render where no row arrives (the composer's own observer keeps the end pinned), and no glide", () => {
    draw(true, 0);
    addRow(900, "end");
    place(slot, 956, column);
    scrollHeight = 1056;
    draw(true, 1);
    const glides = moved(column).length;
    let reads = 0;
    Object.defineProperty(scroller, "scrollHeight", { configurable: true, get: () => { reads += 1; return scrollHeight; } });
    scrollHeight = 1096;
    draw(true, 2);
    draw(true, 3);
    expect(reads, "each read forces the page's style and layout").toBe(0);
    expect(moved(column)).toHaveLength(glides);
  });

  it("moves nothing on screen for a reader scrolled up", () => {
    draw(false, 0);
    scroller.scrollTop = 100;
    addRow(900, "start");
    place(slot, 960, column);
    scrollHeight = 1060;
    draw(false, 1);

    expect(scroller.scrollTop).toBe(100);
    expect(moved(column)).toHaveLength(0);
    expect(clip.style.overflowY).toBe("");
  });

  it("lands history in place: rows that are not live arrivals never move the transcript", () => {
    draw(true, 0);
    // a thread's snapshot (or a cached tail catching up) appends rows with no arrival mark
    addRow(900);
    addRow(960);
    place(slot, 1020, column);
    scrollHeight = 1120;
    draw(true, 1);

    expect(recorded).toHaveLength(0);
    expect(clip.style.overflowY).toBe("");
  });

  it("opens another conversation without motion, even when its rows are marked fresh", () => {
    draw(true, 0);
    addRow(900, "start");
    scrollHeight = 3000;
    draw(true, 1, "other");
    expect(recorded).toHaveLength(0);
  });

  it("plays a row's entrance once, however often the transcript renders", () => {
    draw(true, 0);
    const reply = addRow(900, "start");
    place(slot, 960, column);
    scrollHeight = 1060;
    draw(true, 1);
    const count = recorded.filter((r) => r.el === reply).length;
    draw(true, 2);
    draw(true, 3);
    expect(recorded.filter((r) => r.el === reply)).toHaveLength(count);
  });
});

describe("the follow", () => {
  const curve = (timing: { easing: string }) => /linear\(([^)]+)\)/.exec(timing.easing)![1]!.split(",").map(Number);

  it("is one short ease that stops cleanly, with no spring tail to creep after the row looks landed", () => {
    expect(FOLLOW.duration).toBe(pacedMs(240));
    expect(FOLLOW.easing).toMatch(/^cubic-bezier\(/);
  });

  it("lets an underdamped spring settle past its end and back", () => {
    const points = curve(springTiming(420, 32));
    expect(Math.max(...points)).toBeGreaterThan(1);
    expect(points.at(-1)).toBe(1);
  });
});

describe("two sends in a row", () => {
  const send = (top: number, height: number) => {
    addRow(top, "end");
    place(slot, top + height, column);
    scrollHeight += height;
    scroller.scrollTop = scrollHeight - CLIENT;
  };

  it("on the phone stacks the second glide onto the first still running, so the list keeps the speed it has", () => {
    document.documentElement.dataset.mobileApp = "ios";
    try {
      draw(true, 0);
      send(900, 56);
      draw(true, 1);
      send(956, 56);
      draw(true, 2);
      const [first, second] = moved(column);
      expect(first?.options).toEqual({ duration: PHONE_SEND_FLOW.duration, easing: PHONE_SEND_FLOW.easing });
      expect(second?.options).toEqual({ duration: PHONE_SEND_FLOW.duration, easing: PHONE_SEND_FLOW.easing, composite: "add" });
      expect(second?.keyframes[0]?.transform, "only what the second added: the first carries its own").toBe("translateY(56px)");
    } finally {
      delete document.documentElement.dataset.mobileApp;
    }
  });

  it("on the desktop replaces the first glide with one ease, exactly as on dev", () => {
    const cancels: ReturnType<typeof vi.fn>[] = [];
    vi.mocked(HTMLElement.prototype.animate).mockImplementation(function (this: HTMLElement, keyframes, options) {
      recorded.push({ el: this, keyframes: keyframes as Keyframe[], options: options as KeyframeAnimationOptions });
      const anim = fakeAnimation();
      cancels.push(anim.cancel);
      return anim as unknown as Animation;
    });
    draw(true, 0);
    send(900, 56);
    draw(true, 1);
    send(956, 56);
    draw(true, 2);
    const glides = moved(column);
    // dev's desktop send glide: 200ms on the entering ease, at the shipped pace
    const desk = { duration: 280, easing: "cubic-bezier(0.25, 0.85, 0.3, 1)" };
    expect(sendFlow()).toEqual(desk);
    expect(glides.map((glide) => glide.options)).toEqual([desk, desk]);
    expect(cancels[recorded.indexOf(glides[0]!)], "the first glide gives way to the second").toHaveBeenCalled();
  });

  it("never lets a glide the engine refuses break the send", () => {
    document.documentElement.dataset.mobileApp = "ios";
    try {
      vi.mocked(HTMLElement.prototype.animate).mockImplementation(() => { throw new TypeError("Failed to parse easing"); });
      draw(true, 0);
      send(900, 56);
      expect(() => draw(true, 1)).not.toThrow();
      expect(scroller.scrollTop, "the list still reaches its end").toBe(scrollHeight - CLIENT);
    } finally {
      delete document.documentElement.dataset.mobileApp;
    }
  });
});

describe("a chat too short to scroll", () => {
  /** The rows rest on the list's foot: the card above them goes with a send, so the newest row drops by `drop`. */
  const sendDropping = (drop: number) => {
    scrollHeight = CLIENT;
    scroller.scrollTop = 0;
    const intro = column.querySelector<HTMLElement>("[data-message-row]")!;
    let introTop = 300;
    intro.getBoundingClientRect = () => ({ top: introTop }) as DOMRect;
    draw(true, 0);
    introTop = 300 + drop;
    addRow(560, "end");
    draw(true, 1);
  };

  it("on the phone glides its rows down when what sat above them leaves with a send, instead of dropping them in a frame", () => {
    document.documentElement.dataset.mobileApp = "ios";
    try {
      sendDropping(150);
      const [glide] = moved(column);
      expect(glide?.keyframes).toEqual([{ transform: "translateY(-150px)" }, { transform: "translateY(0px)" }]);
      expect(glide?.options).toEqual({ duration: PHONE_SEND_FLOW.duration, easing: PHONE_SEND_FLOW.easing });
      expect(clip.style.overflowY, "rows drawn above the list's foot stay visible: nothing clips them while they glide down").toBe("");
    } finally {
      delete document.documentElement.dataset.mobileApp;
    }
  });

  it("on the desktop leaves the rows where they land, as on dev", () => {
    sendDropping(150);
    expect(moved(column)).toHaveLength(0);
  });
});
