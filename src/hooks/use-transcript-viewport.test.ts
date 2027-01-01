// Runs against a small stand-in for React's hooks (no DOM) and a scroller whose height is its mounted row count.
import type { DependencyList } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => {
  type Committed = { deps?: DependencyList; cleanup?: void | (() => void) };
  type Pending = { slot: number; layout: boolean; deps?: DependencyList; run: () => void | (() => void) };
  const runtime = { slots: [] as unknown[], cursor: 0, dirty: false, pending: [] as Pending[] };
  const same = (a?: DependencyList, b?: DependencyList) =>
    Boolean(a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index])));
  const effect = (layout: boolean) => (run: () => void | (() => void), deps?: DependencyList) => {
    const slot = runtime.cursor++;
    if (same((runtime.slots[slot] as Committed | undefined)?.deps, deps)) return;
    runtime.pending.push({ slot, layout, deps, run });
  };
  const memo = <T,>(factory: () => T, deps: DependencyList): T => {
    const slot = runtime.cursor++;
    const held = runtime.slots[slot] as { value: T; deps: DependencyList } | undefined;
    if (held && same(held.deps, deps)) return held.value;
    const value = factory();
    runtime.slots[slot] = { value, deps };
    return value;
  };
  const hooks = {
    useState<T>(initial: T | (() => T)) {
      const slot = runtime.cursor++;
      if (!runtime.slots[slot]) {
        const cell = {
          value: typeof initial === "function" ? (initial as () => T)() : initial,
          set: (next: T | ((current: T) => T)) => {
            const value = typeof next === "function" ? (next as (current: T) => T)(cell.value) : next;
            if (Object.is(value, cell.value)) return;
            cell.value = value;
            runtime.dirty = true;
          },
        };
        runtime.slots[slot] = cell;
      }
      const cell = runtime.slots[slot] as { value: T; set: (next: T | ((current: T) => T)) => void };
      return [cell.value, cell.set] as const;
    },
    useRef<T>(initial: T) {
      const slot = runtime.cursor++;
      return (runtime.slots[slot] ??= { current: initial }) as { current: T };
    },
    useMemo: memo,
    useCallback: <T,>(callback: T, deps: DependencyList) => memo(() => callback, deps),
    useEffect: effect(false),
    useLayoutEffect: effect(true),
  };
  /** A render-phase update re-renders before committing, as React does; layout effects run before passive ones. */
  function render(draw: () => void, commit: () => void) {
    for (let pass = 0; pass < 20; pass++) {
      runtime.cursor = 0;
      runtime.dirty = false;
      runtime.pending = [];
      draw();
      if (runtime.dirty) continue;
      commit();
      const pending = [...runtime.pending.filter((e) => e.layout), ...runtime.pending.filter((e) => !e.layout)];
      for (const { slot, deps, run } of pending) {
        (runtime.slots[slot] as Committed | undefined)?.cleanup?.();
        runtime.slots[slot] = { deps, cleanup: run() };
      }
      if (!runtime.dirty) return;
    }
    throw new Error("render did not settle");
  }
  return { runtime, hooks, render };
});
vi.mock("react", async (original) => ({ ...await original<typeof import("react")>(), ...react.hooks }));

const store = vi.hoisted(() => ({
  state: {
    focusMessage: null as null | { threadId: string; messageId: string; nonce: number; consumed: boolean },
    loadingOlder: {} as Record<string, true>,
  },
  dispatch: (() => {}) as (action: unknown) => void,
}));
vi.mock("@/state/store", () => ({ useStore: () => store }));
// Scrolling a hit into view needs the real DOM; this suite checks the window around it.
vi.mock("@/lib/focus-message", () => ({ useFocusMessage: () => {} }));
// arrival motion reads real layout and runs Web Animations; it has its own test
vi.mock("@/hooks/use-arrival-flow", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/hooks/use-arrival-flow")>()), useArrivalFlow: () => {} }));

import { noteSentHere } from "@/state/optimistic-id";
import { transcriptPieces } from "@/lib/transcript-pieces";
import { useTranscriptViewport } from "./use-transcript-viewport";

type Row = { id: string; role?: "user" | "bot"; hidden?: boolean; sendId?: string };
const rows = (count: number, from = 0): Row[] => Array.from({ length: count }, (_, index) => ({ id: `m${from + index}` }));

const ROW = 50;
class Scroller {
  rows = 0;
  ids: string[] = [];
  heights: Map<string, number> | null = null;
  extra = 0;
  scrollTop = 0;
  clientHeight = 400;
  clientWidth = 400;
  calls: ScrollToOptions[] = [];
  private heightOf(id: string) {
    return this.heights?.get(id) ?? ROW;
  }
  get scrollHeight() {
    if (!this.heights) return this.rows * ROW + this.extra;
    return this.ids.reduce((sum, id) => sum + this.heightOf(id), 0) + this.extra;
  }
  get bottom() {
    return Math.max(0, this.scrollHeight - this.clientHeight);
  }
  scrollTo(options: ScrollToOptions) {
    this.calls.push(options);
    this.scrollTop = Math.max(0, Math.min(options.top ?? this.scrollTop, this.bottom));
  }
  getBoundingClientRect() {
    return { top: 0, bottom: this.clientHeight };
  }
  private row(index: number) {
    const id = this.ids[index]!;
    const height = this.heightOf(id);
    let offset = index * ROW;
    if (this.heights) {
      offset = 0;
      for (let i = 0; i < index; i++) offset += this.heightOf(this.ids[i]!);
    }
    const top = offset - this.scrollTop;
    return { dataset: { mid: id }, firstElementChild: null, getBoundingClientRect: () => ({ top, bottom: top + height, height, width: 1 }) };
  }
  querySelectorAll() {
    return this.ids.map((_, index) => this.row(index));
  }
  querySelector(selector: string) {
    const index = this.ids.indexOf(JSON.parse(selector.slice("[data-mid=".length, -1)) as string);
    return index < 0 ? null : this.row(index);
  }
}

type Props = Parameters<typeof useTranscriptViewport<Row>>[0];
let scroller: Scroller;
let frames: FrameRequestCallback[];
let frameId: number;
let cancelled: Set<number>;
let keyListeners: Set<(event: Partial<KeyboardEvent>) => void>;
let intersectionCallbacks: Array<(entries: Array<{ isIntersecting: boolean }>) => void>;
let observers: number;
let resized: Array<(entries?: Array<{ target: unknown }>) => void>;
let replyRows: Array<{ getAttribute: (name: string) => string | null; getBoundingClientRect: () => { top: number } }>;
const transcript = { querySelectorAll: () => replyRows };
const onPhone = () => vi.stubGlobal("document", { documentElement: { dataset: { mobileApp: "ios" } } });
let clip: { style: { transform: string } };
let dispatched: unknown[];

const rowPieces = (thread: Row[], drawn: (row: Row) => boolean) => transcriptPieces(thread, thread.filter(drawn).map((row) => [row]));

function mount(initial: Partial<Props> = {}) {
  let props: Props = { ownerId: "bot", threadId: "thread", messages: rows(10), pinOn: [false], ...initial };
  let result!: ReturnType<typeof useTranscriptViewport<Row>>;
  const draw = () => {
    result = useTranscriptViewport(props);
  };
  // React's commit before layout effects; a browser clamps scrollTop when content gets shorter.
  const commit = () => {
    result.scrollRef.current = scroller as unknown as HTMLDivElement;
    result.transcriptRef.current = transcript as unknown as HTMLDivElement;
    result.topSentinelRef.current = {} as HTMLDivElement;
    result.clipRef.current = clip as unknown as HTMLDivElement;
    const { pieces } = props;
    const drawn = pieces ? result.windowedMessages.filter((row) => pieces.leads.includes(row)) : result.windowedMessages;
    scroller.rows = drawn.length;
    scroller.ids = drawn.map((row) => row.id);
    scroller.scrollTop = Math.min(scroller.scrollTop, scroller.bottom);
  };
  const flushFrames = () => {
    const queued = frames;
    frames = [];
    for (const frame of queued) frame(0);
  };
  react.render(draw, commit);
  return {
    get current() {
      return result;
    },
    rerender(next: Partial<Props>) {
      props = { ...props, ...next };
      react.render(draw, commit);
    },
    act(handler: () => void) {
      handler();
      react.render(draw, commit);
      flushFrames();
    },
  };
}

beforeEach(() => {
  react.runtime.slots = [];
  scroller = new Scroller();
  frames = [];
  frameId = 0;
  cancelled = new Set();
  keyListeners = new Set();
  intersectionCallbacks = [];
  observers = 0;
  resized = [];
  replyRows = [];
  clip = { style: { transform: "" } };
  dispatched = [];
  store.state.focusMessage = null;
  store.state.loadingOlder = {};
  store.dispatch = (action) => dispatched.push(action);
  vi.stubGlobal("window", {
    addEventListener: (_: string, listener: (event: Partial<KeyboardEvent>) => void) => keyListeners.add(listener),
    removeEventListener: (_: string, listener: (event: Partial<KeyboardEvent>) => void) => keyListeners.delete(listener),
  });
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
    const id = ++frameId;
    frames.push((time) => { if (!cancelled.has(id)) frame(time); });
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => cancelled.add(id));
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: (entries?: Array<{ target: unknown }>) => void) {
      observers++;
      resized.push(callback);
    }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
      intersectionCallbacks.push(callback);
    }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("HTMLTextAreaElement", class {});
  vi.stubGlobal("HTMLInputElement", class {});
  return () => vi.unstubAllGlobals();
});

/** Runs the frames Jump to latest's glide asks for, 16 ms apart, and returns where the list was after each. */
const glideFrames = (until = 2_000) => {
  const seen: number[] = [];
  for (let now = 16; frames.length > 0 && now <= until; now += 16) {
    const queued = frames;
    frames = [];
    for (const frame of queued) frame(now);
    seen.push(scroller.scrollTop);
  }
  return seen;
};

const press = (key: string, target: unknown = {}) => {
  for (const listener of keyListeners) listener({ key, target } as unknown as KeyboardEvent);
};

describe("transcript viewport", () => {
  it("follows new rows to the bottom until the reader scrolls up", () => {
    const view = mount({ messages: rows(10) });
    expect(view.current.following).toBe(true);
    expect(scroller.scrollTop).toBe(scroller.bottom);

    view.rerender({ messages: rows(11) });
    expect(scroller.scrollTop).toBe(11 * ROW - 400);

    scroller.extra = 80;
    view.rerender({ pinOn: [true] });
    expect(scroller.scrollTop).toBe(11 * ROW + 80 - 400);

    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    expect(view.current.following).toBe(false);
    const reading = scroller.scrollTop;
    view.rerender({ messages: rows(12) });
    expect(scroller.scrollTop).toBe(reading);
  });

  it("treats scrollbar grabs, scroll keys and a dragging finger as leaving the bottom", () => {
    const view = mount({ messages: rows(30) });
    view.act(() =>
      view.current.scrollHandlers.onPointerDown({ target: scroller, nativeEvent: { offsetX: 404 } } as never),
    );
    expect(view.current.following).toBe(false);

    view.act(() => {
      scroller.scrollTop = 200;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(false);
    view.act(() => {
      scroller.scrollTop = scroller.bottom;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(true);

    view.act(() => press("ArrowUp", new HTMLTextAreaElement()));
    expect(view.current.following).toBe(true);
    view.act(() => press("PageUp"));
    expect(view.current.following).toBe(false);

    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: 30 } as never));
    expect(view.current.following).toBe(true);
    view.act(() => view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never));
    view.act(() => view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 110 }] } as never));
    expect(view.current.following).toBe(false);
  });

  it("on the phone, stays at the latest while a swipe back or a swipe to reply owns the finger", () => {
    onPhone();
    const view = mount({ messages: rows(30) });
    view.act(() => view.current.scrollHandlers.onTouchStart({ touches: [{ clientX: 10, clientY: 100 }] } as never));
    view.act(() => view.current.scrollHandlers.onTouchMove({ touches: [{ clientX: 160, clientY: 110 }] } as never));
    expect(view.current.following).toBe(true);
    view.act(() => view.current.scrollHandlers.onTouchMove({ touches: [{ clientX: 12, clientY: 130 }], defaultPrevented: true } as never));
    expect(view.current.following).toBe(true);
  });

  it("leaves the bottom and pages back when the list is sent to its top with no finger on it, as a tap on the iPhone's status bar does", () => {
    const view = mount({ messages: rows(2_000) });
    expect(view.current.following).toBe(true);
    const before = view.current.hiddenCount;
    view.act(() => {
      scroller.scrollTop = 0;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(false);
    expect(view.current.hiddenCount).toBeLessThan(before);
  });

  it("mounts only the last window of a long thread and re-tails it when another thread opens", () => {
    const view = mount({ messages: rows(300) });
    expect(view.current.windowedMessages).toHaveLength(120);
    expect(view.current.hiddenCount).toBe(180);

    view.act(() => view.current.showEarlier());
    expect(view.current.hiddenCount).toBe(120);

    view.rerender({ threadId: "other", messages: [{ id: "ask", role: "user" }, ...rows(299, 1_001)] });
    expect(view.current.transcriptKey).toBe("bot:other");
    expect(view.current.hiddenCount).toBe(180);
    expect(view.current.windowedMessages[0]?.id).toBe("m1180");
  });

  it("keeps the window bounded while the reader follows new rows", () => {
    const view = mount({ messages: rows(300) });
    for (let total = 301; total <= 900; total++) {
      view.rerender({ messages: rows(total) });
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(120);
      expect(scroller.scrollTop).toBe(scroller.bottom);
    }
    expect(view.current.windowedMessages[0]?.id).toBe("m780");
    expect(view.current.windowedMessages.at(-1)?.id).toBe("m899");
    expect(view.current.hiddenCount).toBe(780);
  });

  it("keeps the person's newest message mounted while a long turn follows it", () => {
    let thread: Row[] = [...rows(30), { id: "ask", role: "user" }];
    const view = mount({ messages: thread });
    for (let step = 0; step < 150; step++) {
      thread = [...thread, { id: `step${step}`, role: "bot" }];
      view.rerender({ messages: thread });
      expect(view.current.windowedMessages.map((row) => row.id)).toContain("ask");
      expect(scroller.scrollTop).toBe(scroller.bottom);
    }
    expect(view.current.windowedMessages[0]?.id).toBe("ask");
    expect(view.current.windowedMessages).toHaveLength(151);

    view.rerender({ messages: [...thread, { id: "ask2", role: "user" }] });
    expect(view.current.windowedMessages).toHaveLength(120);
    expect(view.current.windowedMessages.at(-1)?.id).toBe("ask2");
  });

  it("keeps the person's newest message mounted when many steps arrive at once", () => {
    const asked: Row[] = [...rows(30), { id: "ask", role: "user" }];
    const view = mount({ messages: asked });
    view.rerender({ messages: [...asked, ...rows(150, 100)] });
    expect(view.current.windowedMessages[0]?.id).toBe("ask");
    expect(scroller.scrollTop).toBe(scroller.bottom);
  });

  it("keeps the window to two windows while one long stretch follows a single message", () => {
    let thread: Row[] = [{ id: "ask", role: "user" }];
    const view = mount({ messages: thread });
    for (let step = 0; step < 600; step++) {
      thread = [...thread, { id: `step${step}`, role: "bot" }];
      view.rerender({ messages: thread });
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(2 * 120);
      expect(view.current.following).toBe(true);
      expect(scroller.scrollTop).toBe(scroller.bottom);
      if (thread.length <= 2 * 120) expect(view.current.windowedMessages[0]?.id).toBe("ask");
    }
    expect(view.current.windowedMessages).toHaveLength(120);
    expect(view.current.windowedMessages.at(-1)?.id).toBe("step599");
  });

  it("does not hold for a message that is already above the window", () => {
    let thread: Row[] = [...rows(30), { id: "ask", role: "user" }, ...rows(200, 1_000)];
    const view = mount({ messages: thread });
    expect(view.current.hiddenCount).toBe(111);
    for (let step = 0; step < 300; step++) {
      thread = [...thread, { id: `step${step}`, role: "bot" }];
      view.rerender({ messages: thread });
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(120);
      expect(scroller.scrollTop).toBe(scroller.bottom);
    }
    expect(view.current.windowedMessages.at(-1)?.id).toBe("step299");
  });

  it("holds the reader's rows and grows the window once they have scrolled away", () => {
    const view = mount({ messages: rows(300) });
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    scroller.scrollTop = 2_000;
    for (let total = 301; total <= 900; total++) view.rerender({ messages: rows(total) });
    expect(view.current.hiddenCount).toBe(180);
    expect(view.current.windowedMessages).toHaveLength(720);
    expect(scroller.scrollTop).toBe(2_000);
  });

  it("slides back to the latest window when the reader returns to the bottom", () => {
    const view = mount({ messages: rows(300) });
    scroller.scrollTop = 0;
    view.act(() => view.current.showEarlier());
    expect(view.current.laterCount).toBe(60);
    view.act(() => {
      scroller.scrollTop = 1_000;
      view.current.scrollHandlers.onScroll();
    });
    view.act(() => {
      scroller.scrollTop = scroller.bottom;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.laterCount, "the window's end brings the newest rows back first").toBe(0);
    expect(view.current.following).toBe(false);
    view.rerender({ messages: rows(301) });
    expect(view.current.hiddenCount).toBe(180);

    view.act(() => {
      scroller.scrollTop = scroller.bottom;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(true);
    expect(view.current.hiddenCount).toBe(181);
    expect(scroller.scrollTop).toBe(scroller.bottom);
  });

  it("shows the tail of a thread that shrinks under the window, following or not", () => {
    const view = mount({ messages: rows(300) });
    view.rerender({ messages: rows(400) });
    view.rerender({ messages: rows(150) });
    expect(view.current.hiddenCount).toBe(30);
    expect(view.current.windowedMessages).toHaveLength(120);

    view.act(() => press("PageUp"));
    view.rerender({ messages: rows(20) });
    expect(view.current.hiddenCount).toBe(0);
    expect(view.current.windowedMessages).toHaveLength(20);
  });

  it("re-tails a following window when the thread shrinks but still reaches past its start", () => {
    const view = mount({ messages: rows(300) });
    view.rerender({ messages: rows(620) });
    expect(view.current.hiddenCount).toBe(500);

    const branch: Row[] = [...rows(450), { id: "ask", role: "user" }, ...rows(109, 2_000)];
    view.rerender({ messages: branch });
    expect(view.current.hiddenCount).toBe(440);
    expect(view.current.windowedMessages).toHaveLength(120);
    expect(view.current.windowedMessages.map((row) => row.id)).toContain("ask");
    expect(scroller.scrollTop).toBe(scroller.bottom);

    view.act(() => press("PageUp"));
    view.rerender({ messages: rows(500) });
    expect(view.current.hiddenCount).toBe(440);
  });

  it("shows earlier rows without moving the row under the reader", () => {
    const view = mount({ messages: rows(300) });
    scroller.scrollTop = 1_000;
    view.act(() => view.current.showEarlier());
    expect(view.current.windowedMessages[0]?.id).toBe("m120");
    expect(scroller.scrollTop).toBe(1_000 + 60 * ROW);
    expect(view.current.following).toBe(false);
  });

  it("keeps the reader's row in place when an older page arrives from the server", () => {
    const view = mount({ messages: rows(50, 100) });
    scroller.scrollTop = 300;
    view.act(() => view.current.loadOlder());
    expect(dispatched).toEqual([{ type: "loadOlderMessages", threadId: "thread" }]);
    expect(view.current.following).toBe(false);

    store.state.loadingOlder = { thread: true };
    view.rerender({});
    expect(view.current.olderPending).toBe(true);

    store.state.loadingOlder = {};
    view.rerender({ messages: [...rows(50, 50), ...rows(50, 100)] });
    expect(view.current.olderPending).toBe(false);
    expect(scroller.scrollTop).toBe(300 + 50 * ROW);
  });

  it("keeps the row on screen in place when the reader scrolls on while an older page loads", () => {
    const view = mount({ messages: rows(50, 100) });
    scroller.scrollTop = 300;
    view.act(() => view.current.loadOlder());
    store.state.loadingOlder = { thread: true };
    view.rerender({});
    // a fling carries on up while the page is on its way
    scroller.scrollTop = 100;
    view.current.scrollHandlers.onScroll();

    store.state.loadingOlder = {};
    view.rerender({ messages: [...rows(50, 50), ...rows(50, 100)] });
    expect(scroller.scrollTop).toBe(100 + 50 * ROW);
  });

  it("holds the reader's row while rows above it finish laying out after an older page lands", () => {
    const view = mount({ messages: rows(50, 100) });
    scroller.scrollTop = 300;
    view.act(() => view.current.loadOlder());
    view.rerender({ messages: [...rows(50, 50), ...rows(50, 100)] });
    expect(scroller.scrollTop).toBe(300 + 50 * ROW);
    // a picture in an older row loads and the row grows by 200
    scroller.heights = new Map([["m60", ROW + 200]]);
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(300 + 50 * ROW + 200);
    // growth below the row on screen leaves it where it is
    scroller.heights = new Map([["m60", ROW + 200], ["m140", ROW + 300]]);
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(300 + 50 * ROW + 200);
  });

  it("keeps the row being read in place when a row above it grows, with no page step behind it", () => {
    const view = mount({ messages: rows(60) });
    view.act(() => {
      scroller.scrollTop = 1_000;
      view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never);
      view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 200 }] } as never);
      view.current.scrollHandlers.onScroll();
      view.current.scrollHandlers.onTouchEnd();
    });
    expect(view.current.following).toBe(false);
    // a picture above the reader loads
    scroller.heights = new Map([["m3", ROW + 240]]);
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(1_000 + 240);
    // and a reply growing below moves nothing
    scroller.extra = 600;
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(1_000 + 240);
  });

  it("lets go of the held row once the reader is back at the latest", () => {
    const view = mount({ messages: rows(50, 100) });
    scroller.scrollTop = 300;
    view.act(() => view.current.loadOlder());
    view.rerender({ messages: [...rows(50, 50), ...rows(50, 100)] });
    view.act(() => view.current.jumpToLatest());
    glideFrames();
    expect(view.current.following).toBe(true);
    scroller.heights = new Map([["m60", ROW + 200]]);
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(scroller.bottom);
    expect(clip.style.transform).toBe("");
  });

  describe("on an iPhone, where WebKit drops a scroll written mid-fling", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.stubGlobal("document", { documentElement: { dataset: { mobileApp: "ios" } } });
      return () => vi.useRealTimers();
    });

    // a phone mounts 60 rows, so 30 of the 50 that land are drawn above the reader
    it("draws an older page in place during the fling and moves the scroll once it stops", () => {
      const view = mount({ messages: rows(50, 100) });
      scroller.scrollTop = 300;
      view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never);
      view.act(() => view.current.loadOlder());
      view.current.scrollHandlers.onTouchEnd();
      scroller.scrollTop = 200;
      view.current.scrollHandlers.onScroll();

      view.rerender({ messages: [...rows(50, 50), ...rows(50, 100)] });
      expect(scroller.scrollTop).toBe(200);
      expect(clip.style.transform).toBe(`translateY(${-30 * ROW}px)`);

      scroller.scrollTop = 150;
      view.current.scrollHandlers.onScroll();
      expect(clip.style.transform).toBe(`translateY(${-30 * ROW}px)`);
      vi.advanceTimersByTime(500);
      expect(clip.style.transform).toBe("");
      expect(scroller.scrollTop).toBe(150 + 30 * ROW);
    });

    it("moves the scroll straight away when nothing is scrolling", () => {
      const view = mount({ messages: rows(50, 100) });
      scroller.scrollTop = 300;
      view.act(() => view.current.loadOlder());
      vi.advanceTimersByTime(500);
      view.rerender({ messages: [...rows(50, 50), ...rows(50, 100)] });
      expect(scroller.scrollTop).toBe(300 + 30 * ROW);
      expect(clip.style.transform).toBe("");
    });
  });

  it("drops a height capture taken in the thread the reader left", () => {
    const view = mount({ messages: rows(50, 100) });
    scroller.scrollTop = 300;
    view.act(() => view.current.loadOlder());
    view.rerender({ threadId: "other", messages: rows(80, 500) });
    expect(view.current.following).toBe(true);
    expect(scroller.scrollTop).toBe(scroller.bottom);
    expect(scroller.scrollTop).not.toBe(300);
  });

  it("drops the capture on a switch even when the next thread opens on the same first row", () => {
    const view = mount({ messages: rows(50, 100) });
    scroller.scrollTop = 300;
    view.act(() => view.current.loadOlder());
    view.rerender({ threadId: "other" });
    expect(scroller.scrollTop).toBe(scroller.bottom);
    expect(view.current.following).toBe(true);
    view.rerender({ threadId: "thread", messages: [...rows(50, 50), ...rows(50, 100)] });
    expect(view.current.following).toBe(true);
    expect(scroller.scrollTop).toBe(scroller.bottom);
  });

  it("opens a bounded window around a search result and pages forward from it", () => {
    store.state.focusMessage = { threadId: "thread", messageId: "m10", nonce: 1, consumed: false };
    const view = mount({ messages: rows(300) });
    expect(view.current.windowedMessages.map((row) => row.id)).toContain("m10");
    expect(view.current.windowedMessages).toHaveLength(120);
    expect(view.current.laterCount).toBe(180);
    expect(view.current.following).toBe(false);

    scroller.scrollTop = scroller.bottom;
    view.act(() => view.current.showLater());
    expect(view.current.laterCount).toBe(120);
    expect(view.current.windowedMessages).toHaveLength(120);
  });

  it("brings the next rows in under a search result's window as the reader scrolls to its end, keeping their row", () => {
    store.state.focusMessage = { threadId: "thread", messageId: "m10", nonce: 1, consumed: false };
    const view = mount({ messages: rows(300) });
    expect(view.current.laterCount).toBe(180);
    view.act(() => {
      scroller.scrollTop = scroller.bottom;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following, "the end of a window is not the end of the chat").toBe(false);
    expect(view.current.laterCount).toBe(120);
    expect(view.current.windowedMessages[0]?.id).toBe("m60");
    const shown = Math.floor(scroller.scrollTop / ROW);
    expect(view.current.windowedMessages[shown]?.id, "the row under the reader stays put").toBe("m112");
  });

  it("keeps one window mounted however far the reader pages, either way", () => {
    const view = mount({ messages: rows(2_000) });
    const under = () => view.current.windowedMessages[Math.floor(scroller.scrollTop / ROW)]?.id;
    for (let page = 0; page < 40; page++) {
      view.act(() => {
        scroller.scrollTop = 100;
        view.current.scrollHandlers.onWheel({ deltaY: -40 } as never);
      });
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(120);
    }
    expect(view.current.hiddenCount).toBe(0);
    expect(view.current.laterCount).toBe(1_880);
    let previous = Number(under()?.slice(1));
    for (let page = 0; page < 40; page++) {
      view.act(() => {
        scroller.scrollTop = scroller.bottom;
        view.current.scrollHandlers.onScroll();
      });
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(120);
      const now = Number(under()?.slice(1));
      expect(now - previous, "each page lands just past the rows already read").toBeLessThanOrEqual(120);
      previous = now;
    }
    expect(view.current.laterCount).toBe(0);
    view.act(() => {
      scroller.scrollTop = scroller.bottom;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(true);
  });

  it("lets the newest rows go when an older page from the server lands above a reader paging back", () => {
    const view = mount({ messages: rows(200, 1_000), hasMore: true });
    for (let page = 0; page < 3; page++) {
      view.act(() => {
        scroller.scrollTop = 100;
        view.current.scrollHandlers.onWheel({ deltaY: -40 } as never);
      });
    }
    expect(dispatched).toEqual([{ type: "loadOlderMessages", threadId: "thread" }]);
    const top = view.current.windowedMessages[Math.floor(scroller.scrollTop / ROW)]?.id;
    view.rerender({ messages: [...rows(200, 800), ...rows(200, 1_000)] });
    expect(view.current.windowedMessages.length).toBe(120);
    expect(view.current.windowedMessages[Math.floor(scroller.scrollTop / ROW)]?.id).toBe(top);
  });

  it("pages back through older pages from the server and wheels down to the newest row again", () => {
    let loaded = rows(200, 1_800);
    const view = mount({ messages: loaded, hasMore: true });
    for (let page = 0; page < 60; page++) {
      view.act(() => {
        scroller.scrollTop = 100;
        view.current.scrollHandlers.onWheel({ deltaY: -40 } as never);
      });
      if (dispatched.length > 0 && loaded[0]!.id !== "m0") {
        dispatched = [];
        store.state.loadingOlder = { thread: true };
        view.rerender({});
        const first = Number(loaded[0]!.id.slice(1));
        loaded = [...rows(200, first - 200), ...loaded];
        view.rerender({ messages: loaded, hasMore: first - 200 > 0 });
        store.state.loadingOlder = {};
        view.rerender({});
      }
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(120);
    }
    expect(view.current.windowedMessages[0]?.id).toBe("m0");
    for (let page = 0; page < 60 && view.current.laterCount > 0; page++) {
      view.act(() => {
        scroller.scrollTop = scroller.bottom;
        view.current.scrollHandlers.onWheel({ deltaY: 40 } as never);
      });
      expect(view.current.windowedMessages.length).toBeLessThanOrEqual(120);
    }
    expect(view.current.laterCount).toBe(0);
    expect(view.current.windowedMessages.at(-1)?.id).toBe("m1999");
  });

  it("brings the person's own new message into view from a search result's window", () => {
    store.state.focusMessage = { threadId: "thread", messageId: "m10", nonce: 1, consumed: false };
    const view = mount({ messages: rows(300) });
    expect(view.current.laterCount).toBe(180);
    view.rerender({ messages: [...rows(300), { id: "optimistic-s1", role: "user", sendId: "s1" }] });
    view.act(() => {});
    expect(view.current.following).toBe(true);
    expect(view.current.laterCount).toBe(0);
    expect(view.current.windowedMessages.at(-1)?.id).toBe("optimistic-s1");
  });

  it("brings the reader back when their send's server copy takes the place of what this device drew", () => {
    const view = mount({ messages: [...rows(300), { id: "optimistic-s1", role: "user", sendId: "s1" }] });
    view.act(() => view.current.showEarlier());
    view.rerender({ messages: [...rows(300), { id: "server-s1", role: "user", sendId: "s1" }] });
    view.act(() => {});
    expect(view.current.following).toBe(true);
  });

  it("brings the reader back for a send made here that draws no bubble of its own first, as a voice call's", () => {
    const view = mount({ threadId: "voice", messages: rows(300) });
    view.act(() => view.current.showEarlier());
    noteSentHere("voice");
    view.rerender({ messages: [...rows(300), { id: "said-in-call", role: "user" }] });
    view.act(() => {});
    expect(view.current.following).toBe(true);
  });

  it("on the phone, leaves a reader scrolled up where they are when a message they sent from another device arrives", () => {
    onPhone();
    const view = mount({ messages: rows(300) });
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    scroller.scrollTop = 2_000;
    view.rerender({ messages: [...rows(300), { id: "from-laptop", role: "user", sendId: "laptop-1" }] });
    view.act(() => {});
    expect(view.current.following).toBe(false);
    expect(scroller.scrollTop).toBe(2_000);
  });

  it("leaves a scrolled-up reader where they are when only the bot writes", () => {
    const view = mount({ messages: rows(300) });
    view.act(() => view.current.showEarlier());
    view.rerender({ messages: [...rows(300), { id: "reply", role: "bot" }] });
    view.act(() => {});
    expect(view.current.following).toBe(false);
  });

  it("jumps back to the latest rows and resumes following", () => {
    const view = mount({ messages: rows(300) });
    view.act(() => view.current.showEarlier());
    expect(view.current.following).toBe(false);

    view.act(() => view.current.jumpToLatest());
    expect(view.current.following).toBe(true);
    expect(view.current.hiddenCount).toBe(180);
    glideFrames();
    expect(scroller.scrollTop).toBe(scroller.bottom);
    expect(frames).toHaveLength(0);
  });

  it("takes one tap to reach the true bottom while a reply keeps growing under the glide", () => {
    const view = mount({ messages: rows(60) });
    view.act(() => {
      scroller.scrollTop = 200;
      view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never);
      view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 200 }] } as never);
      view.current.scrollHandlers.onScroll();
      view.current.scrollHandlers.onTouchEnd();
    });
    expect(view.current.following).toBe(false);
    view.act(() => view.current.jumpToLatest());
    const halfway = glideFrames(80);
    // a glide, not a cut: it is on its way down over several frames
    expect(new Set(halfway).size).toBe(halfway.length);
    expect(halfway.every((top, index) => index === 0 || top > halfway[index - 1]!)).toBe(true);
    expect(halfway.at(-1)).toBeLessThan(scroller.bottom);
    // the reply grows: the follow observer leaves the list to the glide instead of cutting it to the end
    scroller.extra = 900;
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(halfway.at(-1));
    glideFrames();
    expect(view.current.following).toBe(true);
    expect(scroller.scrollTop).toBe(scroller.bottom);
    // and once there it follows on as before
    scroller.extra = 1_400;
    for (const callback of resized) callback();
    expect(scroller.scrollTop).toBe(scroller.bottom);
  });

  it("stops the glide where it is when the reader puts a finger on the list", () => {
    const view = mount({ messages: rows(60) });
    view.act(() => {
      scroller.scrollTop = 200;
      view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never);
      view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 200 }] } as never);
      view.current.scrollHandlers.onScroll();
      view.current.scrollHandlers.onTouchEnd();
    });
    view.act(() => view.current.jumpToLatest());
    glideFrames(48);
    view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never);
    const held = scroller.scrollTop;
    expect(held).toBeGreaterThan(200);
    expect(held).toBeLessThan(scroller.bottom);
    glideFrames();
    expect(scroller.scrollTop).toBe(held);
    expect(frames).toHaveLength(0);
  });

  it("keeps following when an upward momentum scroll arrives before jumpToLatest's frame runs", () => {
    const view = mount({ messages: rows(300) });
    view.act(() => {
      scroller.scrollTop = 2000;
      view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never);
      view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 200 }] } as never);
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(false);

    view.act(() => {
      view.current.jumpToLatest();
      scroller.scrollTop = 1600;
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.following).toBe(true);
    glideFrames();
    expect(scroller.scrollTop).toBe(scroller.bottom);
  });

  it("jumps without the smooth animation when motion is reduced", () => {
    const view = mount({ messages: rows(300) });
    view.act(() => view.current.showEarlier());
    vi.stubGlobal("window", {
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: (query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }),
    });
    view.act(() => view.current.jumpToLatest());
    expect(view.current.following).toBe(true);
    expect(scroller.scrollTop).toBe(scroller.bottom);
    expect(frames).toHaveLength(0);
  });

  it("keeps following a transcript too short to scroll, so Jump to latest never shows over nothing", () => {
    const view = mount({ messages: rows(4) });
    expect(scroller.scrollHeight).toBeLessThan(scroller.clientHeight);
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    view.act(() => press("PageUp"));
    view.act(() => press("ArrowUp"));
    view.act(() => view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never));
    view.act(() => view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 200 }] } as never));
    expect(view.current.following).toBe(true);
  });

  it("reveals earlier rows on an upward scroll when the shown rows are too short to scroll (#4365)", () => {
    // Hidden tool steps can leave a whole window shorter than the screen: no scrollbar, so no scroll events.
    scroller.clientHeight = 20_000;
    const view = mount({ messages: rows(300) });
    expect(view.current.hiddenCount).toBe(180);
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    expect(view.current.hiddenCount).toBe(120);
    view.act(() => view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 100 }] } as never));
    view.act(() => view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 200 }] } as never));
    expect(view.current.hiddenCount).toBe(60);
  });

  it("loads an older page on an upward scroll when the whole thread so far is too short to scroll (#4365)", () => {
    scroller.clientHeight = 10_000;
    const view = mount({ messages: rows(50), hasMore: true });
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    expect(dispatched).toEqual([{ type: "loadOlderMessages", threadId: "thread" }]);
  });

  it("keeps following when arrow keys move through a menu or list", () => {
    const view = mount({ messages: rows(30) });
    const inMenu = { closest: (selector: string) => (selector.includes('[role="menu"]') ? {} : null) };
    view.act(() => press("ArrowUp", inMenu));
    view.act(() => press("Home", inMenu));
    view.act(() => press("PageUp", inMenu));
    expect(view.current.following).toBe(true);
    view.act(() => press("ArrowUp", { closest: () => null }));
    expect(view.current.following).toBe(false);
  });

  it("re-arms following when another bot or room opens", () => {
    const view = mount({ messages: rows(30) });
    view.act(() => press("PageUp"));
    expect(view.current.following).toBe(false);
    view.rerender({ ownerId: "other-bot", threadId: "other", messages: rows(30, 100) });
    expect(view.current.following).toBe(true);
  });

  it("re-arms following when the same bot opens another thread", () => {
    const view = mount({ messages: rows(30) });
    view.act(() => press("PageUp"));
    scroller.scrollTop = 200;
    scroller.calls = [];
    expect(view.current.following).toBe(false);
    view.rerender({ threadId: "other", messages: rows(30, 100) });
    expect(view.current.transcriptKey).toBe("bot:other");
    expect(view.current.following).toBe(true);
    expect(scroller.scrollTop).toBe(scroller.bottom);
    expect(scroller.calls).toHaveLength(1);
  });

  it("still stops following when a search jump lands in the thread just opened", () => {
    const view = mount({ messages: rows(300) });
    view.act(() => press("PageUp"));
    scroller.calls = [];
    store.state.focusMessage = { threadId: "other", messageId: "m10", nonce: 1, consumed: false };
    view.rerender({ threadId: "other", messages: rows(300) });
    expect(view.current.following).toBe(false);
    expect(view.current.windowedMessages.map((row) => row.id)).toContain("m10");
    expect(scroller.calls).toHaveLength(0);
  });

  it("watches the transcript for growth only while it is on screen", () => {
    const view = mount({ messages: rows(10), transcriptShown: false });
    expect(observers).toBe(0);
    view.rerender({ transcriptShown: true });
    expect(observers).toBe(1);
  });

  it("automatically expands earlier windowed messages when user scrolls near the top", () => {
    const view = mount({ messages: rows(300) });
    expect(view.current.hiddenCount).toBe(180);

    view.act(() => {
      scroller.scrollTop = 200;
      view.current.scrollHandlers.onWheel({ deltaY: -40 } as never);
      view.current.scrollHandlers.onScroll();
    });

    expect(view.current.hiddenCount).toBe(120);
  });

  it("automatically loads older messages from server when at top of window and hasMore is true", () => {
    const view = mount({ messages: rows(50), hasMore: true });
    expect(view.current.hiddenCount).toBe(0);

    view.act(() => {
      scroller.scrollTop = 150;
      view.current.scrollHandlers.onWheel({ deltaY: -40 } as never);
      view.current.scrollHandlers.onScroll();
    });

    expect(dispatched).toEqual([{ type: "loadOlderMessages", threadId: "thread" }]);
  });

  it("windows by visible rows so hidden tool calls never starve the viewport or inflate laterCount (#205)", () => {
    const isVisible = (row: Row) => !row.hidden;
    const thread: Row[] = [
      ...rows(40),
      { id: "ask", role: "user" },
      ...Array.from({ length: 150 }, (_, i) => ({ id: `tool${i}`, role: "bot" as const, hidden: true })),
      { id: "reply1", role: "bot" },
      { id: "reply2", role: "bot" },
    ];
    const view = mount({ messages: thread, pieces: rowPieces(thread, isVisible) });
    expect(view.current.hiddenCount).toBe(0);
    expect(view.current.laterCount).toBe(0);
    expect(view.current.windowedMessages.filter(isVisible)).toHaveLength(43);
    expect(view.current.windowedMessages.map((r) => r.id)).toContain("m0");
    expect(view.current.windowedMessages.at(-1)?.id).toBe("reply2");

    // In a longer thread, paging counts only visible rows, never hidden tool steps.
    const longThread: Row[] = [];
    for (let i = 0; i < 200; i++) {
      longThread.push({ id: `v${i}`, role: i % 2 === 0 ? "user" : "bot" });
      longThread.push({ id: `h${i}a`, role: "bot", hidden: true });
      longThread.push({ id: `h${i}b`, role: "bot", hidden: true });
    }
    const longView = mount({ messages: longThread, pieces: rowPieces(longThread, isVisible) });
    expect(longView.current.windowedMessages.filter(isVisible)).toHaveLength(120);
    expect(longView.current.hiddenCount).toBe(80);
    expect(longView.current.laterCount).toBe(0);

    scroller.scrollTop = 0;
    longView.act(() => longView.current.showEarlier());
    expect(longView.current.hiddenCount).toBe(20);
    expect(longView.current.laterCount).toBe(60);
    expect(longView.current.windowedMessages.filter(isVisible)).toHaveLength(120);

    scroller.scrollTop = scroller.bottom;
    longView.act(() => longView.current.showLater());
    expect(longView.current.hiddenCount).toBe(80);
    expect(longView.current.laterCount).toBe(0);
  });

  it("anchors forward paging to the bottom visible row and does not ping-pong back to pageEarlier (#205)", () => {
    const thread = rows(240);
    // Tall bubbles in the oldest page (unmounted by pageLater) and short tool chips in the newer pages.
    scroller.heights = new Map(thread.map((row, index) => [row.id, index < 60 ? 200 : 10]));
    store.state.focusMessage = { threadId: "thread", messageId: "m10", nonce: 1, consumed: false };
    const view = mount({ messages: thread });
    expect(view.current.windowedMessages[0]?.id).toBe("m0");
    expect(view.current.laterCount).toBe(120);

    // Scroll to the bottom of [m0..m119] (rows m80..m119 visible, each 10px = 400px viewport), then click Show later.
    scroller.scrollTop = scroller.bottom;
    view.act(() => view.current.showLater());

    expect(view.current.windowedMessages[0]?.id).toBe("m60");
    expect(view.current.laterCount).toBe(60);
    // m119 was at the bottom of the 400px viewport (top=390); after unmounting m0..m59 it stays at top=390 -> scrollTop=200.
    expect(scroller.scrollTop).toBe(200);

    // Even though scrollTop=200 is inside AUTO_EXPAND_TOP_THRESHOLD (250), neither IntersectionObserver nor a
    // non-upward scroll event may bounce the window back to m0..m119.
    view.act(() => {
      for (const callback of intersectionCallbacks) callback([{ isIntersecting: true }]);
      view.current.scrollHandlers.onScroll();
    });
    expect(view.current.windowedMessages[0]?.id).toBe("m60");
    expect(view.current.laterCount).toBe(60);

    // An explicit upward gesture re-enables paging earlier as expected. m80..m119 are on screen, and half a screen of
    // 10px rows under them stays too.
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    expect(view.current.windowedMessages[0]?.id).toBe("m0");
    expect(view.current.laterCount).toBe(100);
  });

  describe("when most rows are steps folded into one line", () => {
    /** Turns of an ask, `steps` rows drawn as one line, and an answer. */
    const turns = (count: number, steps: number, from = 0) => {
      const thread: Row[] = [];
      const drawn: Row[][] = [];
      for (let n = from; n < from + count; n++) {
        const ask: Row = { id: `ask${n}`, role: "user" };
        const rest: Row[] = [...Array.from({ length: steps }, (_, i): Row => ({ id: `step${n}-${i}`, role: "bot" })), { id: `answer${n}`, role: "bot" }];
        thread.push(ask, ...rest);
        drawn.push([ask], rest);
      }
      return { thread, drawn, pieces: transcriptPieces(thread, drawn) };
    };
    const wholeTurns = (rowsShown: readonly Row[], steps: number) => {
      const count = new Map<string, number>();
      for (const row of rowsShown) { const n = /^(?:step|answer)(\d+)/.exec(row.id)?.[1]; if (n) count.set(n, (count.get(n) ?? 0) + 1); }
      return [...count.values()].every((rows) => rows === steps + 1);
    };

    it("keeps every turn whole and the reader's rows mounted however far they page, either way", () => {
      vi.stubGlobal("document", { documentElement: { dataset: { mobileApp: "android" } } });
      const { thread, pieces } = turns(90, 47);
      const view = mount({ messages: thread, pieces });
      expect(view.current.hiddenCount).toBe(120);
      view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
      for (let step = 0; step < 60 && view.current.hiddenCount + scroller.scrollTop > 0; step++) {
        const reading = scroller.ids[Math.floor(scroller.scrollTop / ROW)];
        view.act(() => { scroller.scrollTop = Math.max(0, scroller.scrollTop - 300); view.current.scrollHandlers.onScroll(); });
        expect(scroller.ids).toContain(reading);
        expect(wholeTurns(view.current.windowedMessages, 47)).toBe(true);
        expect(view.current.windowedMessages.length).toBeLessThanOrEqual(60 * 49);
      }
      expect(view.current.hiddenCount).toBe(0);
      while (view.current.laterCount > 0) {
        scroller.scrollTop = scroller.bottom;
        view.act(() => view.current.showLater());
        expect(wholeTurns(view.current.windowedMessages, 47)).toBe(true);
      }
    });

    it("lets go of nothing on screen when the rows of a page are almost nothing to look at", () => {
      onPhone();
      const thread = rows(200);
      scroller.heights = new Map(thread.map((row, index) => [row.id, index < 195 ? 2 : 60]));
      const view = mount({ messages: thread });
      const seen = [...scroller.ids];
      scroller.scrollTop = 0;
      view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
      expect(view.current.hiddenCount).toBe(110);
      expect(scroller.ids.slice(-seen.length)).toEqual(seen);
      expect(view.current.laterCount).toBe(0);
      // thirty rows of 2px came in above, and the reader's rows did not move
      expect(scroller.scrollTop).toBe(60);
    });

    it("stays where it is when an older page only brings more steps of the first turn", () => {
      const { thread, drawn } = turns(3, 40);
      const part = thread.slice(20);
      const partPieces = transcriptPieces(part, [part.slice(0, 22), ...drawn.slice(2)]);
      const view = mount({ messages: part, pieces: partPieces, hasMore: true });
      scroller.scrollTop = 0;
      view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
      expect(dispatched).toEqual([{ type: "loadOlderMessages", threadId: "thread" }]);
      view.rerender({ messages: thread, pieces: transcriptPieces(thread, drawn) });
      expect(view.current.windowedMessages).toHaveLength(thread.length);
      expect(wholeTurns(view.current.windowedMessages, 40)).toBe(true);
      expect(view.current.laterCount).toBe(0);
    });
  });

  it("pages forward on mobile touch swipe down toward newer rows", () => {
    store.state.focusMessage = { threadId: "thread", messageId: "m10", nonce: 1, consumed: false };
    const view = mount({ messages: rows(300) });
    expect(view.current.laterCount).toBe(180);
    scroller.scrollTop = scroller.bottom;
    view.act(() => {
      view.current.scrollHandlers.onTouchStart({ touches: [{ clientY: 300 }] } as never);
      view.current.scrollHandlers.onTouchMove({ touches: [{ clientY: 220 }] } as never);
    });
    expect(view.current.laterCount).toBe(120);
  });
});

describe("a reply growing under a reader at the latest", () => {
  const growing = (top: number) => {
    replyRows = [{ getAttribute: (name) => (name === "data-arrival" ? "start" : null), getBoundingClientRect: () => ({ top: top - scroller.scrollTop }) }];
  };
  const grow = (extra: number) => {
    scroller.extra = extra;
    for (const callback of resized) callback([{ target: transcript }]);
  };
  beforeEach(() => {
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  });

  it("on a computer, parks at the reply's top once it passes the view, while its rows keep growing", () => {
    const view = mount({ messages: rows(10) });
    expect(scroller.scrollTop).toBe(100);
    growing(300);
    grow(50);
    expect(scroller.scrollTop).toBe(150);
    grow(400);
    expect(scroller.scrollTop).toBe(260);
    grow(700);
    glideFrames();
    expect(scroller.scrollTop).toBe(260);
    expect(view.current.following).toBe(true);
  });

  it("on the phone, glides on to the newest line", () => {
    onPhone();
    mount({ messages: rows(10) });
    growing(300);
    grow(50);
    expect(scroller.scrollTop).toBe(100);
    grow(400);
    glideFrames();
    expect(scroller.scrollTop).toBe(scroller.bottom);
  });
});

describe("a glide back to the latest", () => {
  it.each(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"])("stops where the reader is when they press %s", (key) => {
    const view = mount({ messages: rows(30) });
    view.act(() => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never));
    scroller.scrollTop = 0;
    view.act(() => view.current.jumpToLatest());
    const seen = glideFrames(48);
    const at = seen.at(-1)!;
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(scroller.bottom);
    press(key);
    glideFrames();
    expect(scroller.scrollTop).toBe(at);
  });

  it("stops where the reader is when they turn the wheel either way, touch the list or grab its scrollbar", () => {
    const inputs: Array<(view: ReturnType<typeof mount>) => void> = [
      (view) => view.current.scrollHandlers.onWheel({ deltaY: 40 } as never),
      (view) => view.current.scrollHandlers.onWheel({ deltaY: -40 } as never),
      (view) => view.current.scrollHandlers.onTouchStart({ touches: [{ clientX: 0, clientY: 100 }] } as never),
      (view) => view.current.scrollHandlers.onPointerDown({ target: scroller, nativeEvent: { offsetX: 999 } } as never),
    ];
    for (const input of inputs) {
      const view = mount({ messages: rows(30) });
      view.current.scrollHandlers.onWheel({ deltaY: -40 } as never);
      scroller.scrollTop = 0;
      view.act(() => view.current.jumpToLatest());
      const at = glideFrames(48).at(-1)!;
      input(view);
      glideFrames();
      expect(scroller.scrollTop).toBe(at);
    }
  });
});
