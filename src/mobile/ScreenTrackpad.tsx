import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { t } from "@/lib/i18n";
import type { HapticKind } from "./platform";
import {
  FIT_VIEW, HOLD_MS, PINCH_RATIO, PointerDispatchQueue, SCROLL_SLOP, SPECIAL_KEYS, TAP_SLOP, TWO_TAP_MS, TrackpadGestures,
  clampRemotePoint, clampView, clientToRemote, containRect, followCursor, moveCursor, pointerEvents, remoteToClient,
  resizeView, wheelEvents, wheelSteps, zoomView,
  type FrameRect, type FrameSize, type ScreenView, type SequencedPointerMessage, type TrackpadAction,
} from "./screen-trackpad";

/** What the trackpad drives: the remote desktop's pointer and keyboard, in desktop pixels and X keysyms. */
export interface RemoteInput {
  size(): { width: number; height: number } | null;
  pointer(x: number, y: number, mask: number): void;
  key(keysym: number, code: string): void;
  text(text: string): void;
}

/** The viewer that holds the trackpad: touches anywhere on it, margins included, are trackpad touches. */
export const TRACKPAD_SURFACE = "[data-computer-fullscreen]";
/** What keeps its own touches on that surface: the viewer's buttons, menus, dialogs and the control pill. */
const OWN_TOUCHES = "button, a, input, textarea, select, [data-computer-control], [data-takeover-help-sheet], [data-takeover-menu], [data-browser-surface] [role=dialog], [role=listbox], [role=menu]";
const BLOCKED_EMULATED_EVENTS = ["mousedown", "mouseup", "click", "dblclick", "contextmenu", "selectstart"] as const;

type DirectTouch = { x: number; y: number; startX: number; startY: number };

function readTrackpadDebugFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("duskDebugTrackpad") === "1") return true;
  } catch { /* ignore malformed search */ }
  try {
    return window.localStorage?.getItem("dusk.trackpadDebug") === "1";
  } catch {
    return false;
  }
}

/** The phone's touch layer over a remote screen: in `trackpad` mode touches anywhere on the viewer drive a drawn cursor;
 * in `direct` mode taps click where touched, one finger drags, two fingers scroll (or pan when zoomed) or right-click,
 * and pinch zooms. The hidden field takes the phone keyboard's typing. */
export function ScreenTrackpad({ screen, input, keyboard, haptic, label, mode = "trackpad", recenterNonce = 0 }: {
  screen: RefObject<HTMLElement | null>;
  input: RemoteInput;
  keyboard: RefObject<HTMLInputElement | null>;
  haptic?: (kind: HapticKind) => void;
  label: string;
  mode?: "trackpad" | "direct";
  recenterNonce?: number;
}) {
  const pad = useRef<HTMLDivElement>(null);
  const cursorEl = useRef<HTMLDivElement>(null);
  const debugEl = useRef<HTMLDivElement>(null);
  const debugEnabled = readTrackpadDebugFlag();
  const remote = useRef(input);
  remote.current = input;
  const buzz = useRef(haptic);
  buzz.current = haptic;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const live = useRef({
    gestures: new TrackpadGestures(),
    view: FIT_VIEW as ScreenView,
    cursor: null as { x: number; y: number } | null,
    remoteSize: null as { width: number; height: number } | null,
    lastClick: null as { x: number; y: number } | null,
    lastMsg: null as SequencedPointerMessage | null,
    mask: 0,
    wheel: { x: 0, y: 0 },
    frame: { width: 0, height: 0 },
    raf: 0,
    hold: 0 as ReturnType<typeof setTimeout> | 0,
    direct: {
      touches: new Map<number, DirectTouch>(),
      phase: "idle" as "idle" | "one" | "drag" | "long" | "two" | "scroll" | "pinch" | "done",
      twoAt: 0,
      twoMoved: false,
      center: { x: 0, y: 0 },
      startCenter: { x: 0, y: 0 },
      spread: 0,
      startSpread: 0,
      lastDesktop: null as { x: number; y: number } | null,
      hold: 0 as ReturnType<typeof setTimeout> | 0,
    },
    repaint: null as (() => void) | null,
  });

  useEffect(() => {
    const state = live.current;
    if (mode === "direct") {
      if (state.mask && state.cursor) remote.current.pointer(state.cursor.x, state.cursor.y, 0);
      state.mask = 0;
      state.gestures.cancel();
      clearTimeout(state.hold);
      if (cursorEl.current) cursorEl.current.style.opacity = "0";
    } else {
      if (state.mask && state.direct.lastDesktop) {
        remote.current.pointer(state.direct.lastDesktop.x, state.direct.lastDesktop.y, 0);
      }
      state.mask = 0;
      state.direct.lastDesktop = null;
      state.direct.touches.clear();
      state.direct.phase = "idle";
      clearTimeout(state.direct.hold);
      state.repaint?.();
    }
  }, [mode]);

  useEffect(() => {
    if (!recenterNonce) return;
    const state = live.current;
    const size = remote.current.size();
    state.view = FIT_VIEW;
    if (size) {
      state.remoteSize = { width: size.width, height: size.height };
      state.cursor = { x: size.width / 2, y: size.height / 2 };
    }
    state.repaint?.();
  }, [recenterNonce]);

  useLayoutEffect(() => {
    const state = live.current;
    const element = pad.current;
    const picture = screen.current;
    if (!element || !picture) return;
    const surface = element.closest<HTMLElement>(TRACKPAD_SURFACE) ?? element;
    // Claim touch and selection suppression on the enclosing takeover surface so black margins match the screen.
    const claimed = [
      "touch-action",
      "user-select",
      "-webkit-user-select",
      "-webkit-touch-callout",
      "-webkit-tap-highlight-color",
      "overscroll-behavior",
    ];
    const before = claimed.map((name) => surface.style.getPropertyValue(name));
    const claimedValues = ["none", "none", "none", "none", "transparent", "none"];
    if (surface !== element) {
      claimed.forEach((name, idx) => surface.style.setProperty(name, claimedValues[idx]!));
    } else {
      surface.style.setProperty("overscroll-behavior", "none");
      surface.style.setProperty("-webkit-tap-highlight-color", "transparent");
    }

    const desktop = (): { width: number; height: number } | null => {
      const size = remote.current.size();
      if (!size || size.width <= 0 || size.height <= 0) return null;
      return size;
    };

    const syncCursorToBounds = (): { size: FrameSize; cursor: { x: number; y: number } } | null => {
      const size = desktop();
      if (!size) return null;
      const prev = state.remoteSize;
      if (!prev || prev.width !== size.width || prev.height !== size.height) {
        state.remoteSize = { width: size.width, height: size.height };
        state.cursor = state.cursor
          ? clampRemotePoint(state.cursor, { w: size.width, h: size.height })
          : { x: size.width / 2, y: size.height / 2 };
        dispatcher.reset();
      } else if (!state.cursor) {
        state.cursor = { x: size.width / 2, y: size.height / 2 };
      }
      return { size: { w: size.width, h: size.height }, cursor: state.cursor };
    };

    const dispatcher = new PointerDispatchQueue((msg) => {
      state.lastMsg = msg;
      remote.current.pointer(msg.x, msg.y, msg.mask);
    });

    const fitRect = (): FrameRect | null => {
      const size = desktop();
      const canvas = picture.querySelector("canvas");
      if (!size || !canvas) return null;
      const outer = element.getBoundingClientRect();
      const inner = canvas.getBoundingClientRect();
      const { view } = state;
      const unzoomedInner: FrameRect = {
        left: (inner.left - outer.left - view.x) / view.scale,
        top: (inner.top - outer.top - view.y) / view.scale,
        width: inner.width / view.scale,
        height: inner.height / view.scale,
      };
      if (unzoomedInner.width <= 0 || unzoomedInner.height <= 0) return null;
      if (getComputedStyle(canvas).objectFit === "contain") {
        return containRect(unzoomedInner, { w: size.width, h: size.height });
      }
      return unzoomedInner;
    };

    const clientToDesktop = (clientX: number, clientY: number, clamp = true) => {
      const size = desktop();
      const box = fitRect();
      if (!size || !box || !box.width || !box.height) return null;
      const outer = element.getBoundingClientRect();
      const { view } = state;
      const unzoomed = {
        x: (clientX - outer.left - view.x) / view.scale,
        y: (clientY - outer.top - view.y) / view.scale,
      };
      if (!clamp && (
        unzoomed.x < box.left ||
        unzoomed.y < box.top ||
        unzoomed.x > box.left + box.width ||
        unzoomed.y > box.top + box.height
      )) {
        return null;
      }
      return clientToRemote(unzoomed, box, { w: size.width, h: size.height });
    };

    const renderDebug = (box: FrameRect | null, remoteSize: FrameSize | null, cursor: { x: number; y: number } | null) => {
      const host = debugEl.current;
      if (!host) return;
      const vv = window.visualViewport;
      const vvText = vv ? `scale=${vv.scale.toFixed(2)} off=(${Math.round(vv.offsetLeft)},${Math.round(vv.offsetTop)})` : "none";
      const boxText = box ? `(${Math.round(box.left)},${Math.round(box.top)}) ${Math.round(box.width)}x${Math.round(box.height)}` : "none";
      const remText = remoteSize ? `${remoteSize.w}x${remoteSize.h}` : "none";
      const scaleText = box && remoteSize && remoteSize.w ? (box.width / remoteSize.w).toFixed(3) : "-";
      const msg = state.lastMsg ? `#${state.lastMsg.seq} ${state.lastMsg.kind} (${Math.round(state.lastMsg.x)},${Math.round(state.lastMsg.y)}) m=${state.lastMsg.mask}` : "none";
      const hud = host.querySelector<HTMLElement>("[data-debug-hud]");
      if (hud) hud.textContent = `box:${boxText} remote:${remText} scale:${scaleText} vv:${vvText} last:${msg}`;
      const boxOutline = host.querySelector<HTMLElement>("[data-debug-box]");
      if (boxOutline) {
        if (box) {
          boxOutline.style.opacity = "1";
          boxOutline.style.transform = `translate3d(${state.view.x + box.left * state.view.scale}px, ${state.view.y + box.top * state.view.scale}px, 0)`;
          boxOutline.style.width = `${box.width * state.view.scale}px`;
          boxOutline.style.height = `${box.height * state.view.scale}px`;
        } else {
          boxOutline.style.opacity = "0";
        }
      }
      const clickDot = host.querySelector<HTMLElement>("[data-debug-click]");
      if (clickDot) {
        if (box && remoteSize && state.lastClick) {
          const pt = remoteToClient(state.lastClick, box, remoteSize);
          clickDot.style.opacity = "1";
          clickDot.style.transform = `translate3d(${state.view.x + pt.x * state.view.scale}px, ${state.view.y + pt.y * state.view.scale}px, 0)`;
        } else {
          clickDot.style.opacity = "0";
        }
      }
      const ptrDot = host.querySelector<HTMLElement>("[data-debug-pointer]");
      if (ptrDot) {
        if (box && remoteSize && cursor) {
          const pt = remoteToClient(cursor, box, remoteSize);
          ptrDot.style.opacity = "1";
          ptrDot.style.transform = `translate3d(${state.view.x + pt.x * state.view.scale}px, ${state.view.y + pt.y * state.view.scale}px, 0)`;
        } else {
          ptrDot.style.opacity = "0";
        }
      }
    };

    const paintOverlay = (flush: boolean) => {
      const isTrackpad = modeRef.current === "trackpad";
      const tracked = isTrackpad ? syncCursorToBounds() : null;
      const box = fitRect();
      if (isTrackpad && tracked) {
        if (flush) {
          dispatcher.queueMove(tracked.cursor.x, tracked.cursor.y, state.mask, tracked.size);
          dispatcher.flushMove();
        }
        if (box) {
          const client = remoteToClient(tracked.cursor, box, tracked.size);
          state.view = followCursor(state.view, client.x, client.y, state.frame.width, state.frame.height);
        }
      }
      const { view } = state;
      const nextOrigin = "0 0";
      if (picture.style.transformOrigin !== nextOrigin) picture.style.transformOrigin = nextOrigin;
      const nextTransform = view.scale === 1 ? "" : `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`;
      if (picture.style.transform !== nextTransform) picture.style.transform = nextTransform;
      if (cursorEl.current) {
        if (isTrackpad && tracked && box) {
          const client = remoteToClient(tracked.cursor, box, tracked.size);
          const x = view.x + client.x * view.scale;
          const y = view.y + client.y * view.scale;
          const cursorTransform = `translate3d(${x}px, ${y}px, 0)`;
          if (cursorEl.current.style.transform !== cursorTransform) cursorEl.current.style.transform = cursorTransform;
          if (cursorEl.current.style.opacity !== "1") cursorEl.current.style.opacity = "1";
        } else if (cursorEl.current.style.opacity !== "0") {
          cursorEl.current.style.opacity = "0";
        }
      }
      if (debugEnabled) {
        const size = desktop();
        renderDebug(box, size ? { w: size.width, h: size.height } : null, tracked?.cursor ?? null);
      }
    };

    const paint = () => {
      state.raf = 0;
      paintOverlay(true);
    };
    const schedule = () => { state.raf ||= requestAnimationFrame(paint); };
    state.repaint = () => paintOverlay(false);

    const flushPendingMove = () => {
      const tracked = syncCursorToBounds();
      if (!tracked) return null;
      if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
      if (!dispatcher.hasSent(tracked.cursor.x, tracked.cursor.y, state.mask)) {
        dispatcher.queueMove(tracked.cursor.x, tracked.cursor.y, state.mask, tracked.size);
      }
      dispatcher.flushMove();
      return tracked;
    };

    const emitWheel = (pt: { x: number; y: number }, size: FrameSize | null, dx: number, dy: number, mask: number) => {
      const vertical = wheelSteps(state.wheel.y, dy);
      const horizontal = wheelSteps(state.wheel.x, dx);
      state.wheel = { x: horizontal.rest, y: vertical.rest };
      for (const [x, y, nextMask] of [...wheelEvents(vertical.steps, false, pt.x, pt.y, mask), ...wheelEvents(horizontal.steps, true, pt.x, pt.y, mask)]) {
        dispatcher.sendScroll(x, y, nextMask, size);
      }
    };
    const emitClick = (pt: { x: number; y: number }, size: FrameSize | null, buttonMask: number, feedback: HapticKind) => {
      dispatcher.queueMove(pt.x, pt.y, 0, size);
      dispatcher.sendButton(pt.x, pt.y, buttonMask, size);
      dispatcher.sendButton(pt.x, pt.y, 0, size);
      state.lastClick = pt;
      buzz.current?.(feedback);
      if (debugEnabled) paintOverlay(false);
    };
    const scrollOrPan = (dx: number, dy: number, center: { x: number; y: number }) => {
      if (state.view.scale > 1.01) {
        state.view = clampView({ ...state.view, x: state.view.x + dx, y: state.view.y + dy }, state.frame.width, state.frame.height);
        schedule();
        return;
      }
      const size = desktop();
      const pt = clientToDesktop(center.x, center.y);
      if (pt) emitWheel(pt, size ? { w: size.width, h: size.height } : null, dx, dy, 0);
    };
    const releaseDirectDrag = (fallback?: { x: number; y: number } | null) => {
      const d = state.direct;
      const pt = fallback ?? d.lastDesktop;
      const size = desktop();
      if (state.mask && pt) dispatcher.sendButton(pt.x, pt.y, 0, size ? { w: size.width, h: size.height } : null);
      state.mask = 0;
      d.lastDesktop = null;
    };

    const run = (actions: TrackpadAction[]) => {
      for (const action of actions) {
        if (action.kind === "move") {
          const tracked = syncCursorToBounds();
          const box = fitRect();
          if (!tracked || !box || !box.width) continue;
          const pxPerFrame = tracked.size.w / box.width;
          state.cursor = moveCursor(
            tracked.cursor,
            action,
            { width: tracked.size.w, height: tracked.size.h },
            pxPerFrame,
            state.view.scale,
          );
          dispatcher.queueMove(state.cursor.x, state.cursor.y, state.mask, tracked.size);
          schedule();
        } else if (action.kind === "press" || action.kind === "click") {
          const tracked = flushPendingMove();
          if (!tracked) continue;
          for (const [x, y, mask] of pointerEvents(action, tracked.cursor.x, tracked.cursor.y, state.mask)) {
            dispatcher.sendButton(x, y, mask, tracked.size);
            if (action.kind === "press") state.mask = mask;
          }
          if (action.kind === "click") state.lastClick = { ...tracked.cursor };
          paintOverlay(false);
          if (action.kind === "click" || action.down) buzz.current?.(action.kind === "press" ? "medium" : "light");
        } else if (action.kind === "scroll") {
          const tracked = flushPendingMove();
          if (!tracked) continue;
          emitWheel(tracked.cursor, tracked.size, action.dx, action.dy, state.mask);
        } else {
          const rect = element.getBoundingClientRect();
          state.view = zoomView(state.view, { ...action, cx: action.cx - rect.left, cy: action.cy - rect.top }, state.frame.width, state.frame.height);
          schedule();
        }
      }
      clearTimeout(state.hold);
      const due = state.gestures.holdDueAt();
      if (due !== null) state.hold = setTimeout(() => run(state.gestures.hold(performance.now())), Math.max(0, due - performance.now()));
    };

    const directHandlers = {
      down(event: PointerEvent) {
        const d = state.direct;
        d.touches.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
        clearTimeout(d.hold);
        if (d.touches.size === 1) {
          d.phase = "one";
          const startX = event.clientX;
          const startY = event.clientY;
          d.hold = setTimeout(() => {
            if (d.phase !== "one") return;
            d.phase = "long";
            const size = desktop();
            const pt = clientToDesktop(startX, startY, false);
            if (pt) emitClick(pt, size ? { w: size.width, h: size.height } : null, 4, "medium");
          }, HOLD_MS);
        } else if (d.touches.size === 2) {
          if (d.phase === "drag") releaseDirectDrag();
          d.phase = "two";
          d.twoAt = performance.now();
          d.twoMoved = false;
          const [a, b] = [...d.touches.values()];
          d.center = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
          d.startCenter = { ...d.center };
          d.spread = d.startSpread = Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y));
        } else {
          if (d.phase === "drag") releaseDirectDrag();
          d.phase = "done";
        }
      },
      move(event: PointerEvent) {
        const d = state.direct;
        const touch = d.touches.get(event.pointerId);
        if (!touch) return;
        touch.x = event.clientX;
        touch.y = event.clientY;
        if (d.phase === "one") {
          if (Math.hypot(touch.x - touch.startX, touch.y - touch.startY) <= TAP_SLOP) return;
          clearTimeout(d.hold);
          const start = clientToDesktop(touch.startX, touch.startY, false);
          if (!start) { d.phase = "done"; return; }
          d.phase = "drag";
          const size = desktop();
          const fSize = size ? { w: size.width, h: size.height } : null;
          const now = clientToDesktop(touch.x, touch.y, true);
          dispatcher.sendButton(start.x, start.y, 0, fSize);
          dispatcher.sendButton(start.x, start.y, 1, fSize);
          state.mask = 1;
          d.lastDesktop = start;
          if (now) {
            dispatcher.sendButton(now.x, now.y, 1, fSize);
            d.lastDesktop = now;
          }
        } else if (d.phase === "drag") {
          const size = desktop();
          const now = clientToDesktop(touch.x, touch.y);
          if (now) {
            dispatcher.sendButton(now.x, now.y, 1, size ? { w: size.width, h: size.height } : null);
            d.lastDesktop = now;
          }
        } else if (d.phase === "two" || d.phase === "scroll" || d.phase === "pinch") {
          if (d.touches.size !== 2) return;
          const [a, b] = [...d.touches.values()];
          const center = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
          const spread = Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y));
          const prev = d.center;
          const prevSpread = d.spread;
          d.center = center;
          d.spread = spread;
          const rect = element.getBoundingClientRect();
          if (d.phase === "two") {
            if (Math.abs(spread / d.startSpread - 1) > PINCH_RATIO) {
              d.phase = "pinch";
              d.twoMoved = true;
              state.view = zoomView(state.view, { factor: spread / d.startSpread, cx: center.x - rect.left, cy: center.y - rect.top, dx: center.x - d.startCenter.x, dy: center.y - d.startCenter.y }, state.frame.width, state.frame.height);
              schedule();
              return;
            }
            if (Math.hypot(center.x - d.startCenter.x, center.y - d.startCenter.y) <= SCROLL_SLOP) return;
            d.phase = "scroll";
            d.twoMoved = true;
            scrollOrPan(center.x - d.startCenter.x, center.y - d.startCenter.y, center);
          } else if (d.phase === "pinch") {
            state.view = zoomView(state.view, { factor: spread / prevSpread, cx: center.x - rect.left, cy: center.y - rect.top, dx: center.x - prev.x, dy: center.y - prev.y }, state.frame.width, state.frame.height);
            schedule();
          } else {
            scrollOrPan(center.x - prev.x, center.y - prev.y, center);
          }
        }
      },
      up(event: PointerEvent) {
        const d = state.direct;
        const touch = d.touches.get(event.pointerId);
        if (!touch) return;
        d.touches.delete(event.pointerId);
        clearTimeout(d.hold);
        const nowMs = performance.now();
        const size = desktop();
        const fSize = size ? { w: size.width, h: size.height } : null;
        if (d.phase === "one") {
          const pt = clientToDesktop(touch.x, touch.y, false);
          if (pt) emitClick(pt, fSize, 1, "light");
        } else if (d.phase === "drag") {
          releaseDirectDrag(clientToDesktop(touch.x, touch.y, true));
        } else if (d.phase === "two") {
          if (d.touches.size === 0 && !d.twoMoved && nowMs - d.twoAt <= TWO_TAP_MS) {
            const pt = clientToDesktop(d.center.x, d.center.y, false);
            if (pt) emitClick(pt, fSize, 4, "light");
          } else if (d.touches.size === 1) {
            d.twoMoved ||= nowMs - d.twoAt > TWO_TAP_MS;
          }
        } else if (d.phase === "scroll" || d.phase === "pinch") {
          d.phase = "done";
        }
        if (d.touches.size === 0) d.phase = "idle";
      },
      cancel() {
        const d = state.direct;
        clearTimeout(d.hold);
        if (d.phase === "drag") releaseDirectDrag();
        d.touches.clear();
        d.phase = "idle";
      },
    };

    const measure = (flush = false) => {
      const next = { width: element.clientWidth, height: element.clientHeight };
      state.view = resizeView(state.view, state.frame, next);
      state.frame = next;
      paintOverlay(flush);
    };
    measure(false);

    let observedCanvas: HTMLCanvasElement | null = null;
    const resizeObserver = new ResizeObserver(() => measure(false));
    resizeObserver.observe(element);
    resizeObserver.observe(picture);
    const syncCanvasObserver = () => {
      const nextCanvas = picture.querySelector("canvas");
      if (nextCanvas === observedCanvas) return;
      if (observedCanvas) resizeObserver.unobserve(observedCanvas);
      observedCanvas = nextCanvas;
      if (observedCanvas) resizeObserver.observe(observedCanvas);
    };
    syncCanvasObserver();

    const mutationObserver = new MutationObserver(() => {
      syncCanvasObserver();
      measure(false);
    });
    mutationObserver.observe(picture, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["width", "height"],
    });

    const onViewportChange = () => measure(false);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", onViewportChange);
    vv?.addEventListener("scroll", onViewportChange);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("orientationchange", onViewportChange);

    let gestureClockOffset: number | null = null;
    const eventTime = (event: { timeStamp?: number }) => {
      const raw = typeof event.timeStamp === "number" && event.timeStamp > 0 ? event.timeStamp : 0;
      const perfNow = performance.now();
      if (!raw) return perfNow;
      // Align browser event timestamps onto `performance.now()` so `hold` timeouts share one clock with pointer events.
      if (gestureClockOffset === null) gestureClockOffset = perfNow - raw;
      return raw + gestureClockOffset;
    };

    const handlers = {
      down(event: PointerEvent) {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if (surface !== element && event.target instanceof Element && event.target.closest(OWN_TOUCHES)) return;
        // Calling preventDefault on pointerdown suppresses Safari focus/blur shifts (keeping the screen keyboard open) and ghost mouse/selection defaults.
        event.preventDefault();
        surface.setPointerCapture?.(event.pointerId);
        measure(false);
        if (modeRef.current === "direct") directHandlers.down(event);
        else run(state.gestures.down(event.pointerId, event.clientX, event.clientY, eventTime(event)));
      },
      move(event: PointerEvent) {
        const tracked = modeRef.current === "direct"
          ? state.direct.touches.has(event.pointerId)
          : state.gestures.hasTouch(event.pointerId);
        if (!tracked) return;
        event.preventDefault();
        if (modeRef.current === "direct") {
          directHandlers.move(event);
          return;
        }
        const samples = event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event];
        for (const sample of samples) {
          run(state.gestures.move(event.pointerId, sample.clientX, sample.clientY, eventTime(sample.timeStamp ? sample : event)));
        }
      },
      up(event: PointerEvent) {
        const tracked = modeRef.current === "direct"
          ? state.direct.touches.has(event.pointerId)
          : state.gestures.hasTouch(event.pointerId);
        if (!tracked) return;
        event.preventDefault();
        if (modeRef.current === "direct") directHandlers.up(event);
        else run(state.gestures.up(event.pointerId, eventTime(event)));
      },
      cancel(event: PointerEvent) {
        const tracked = modeRef.current === "direct"
          ? state.direct.touches.has(event.pointerId)
          : state.gestures.hasTouch(event.pointerId);
        if (!tracked) return;
        if (modeRef.current === "direct") directHandlers.cancel();
        else run(state.gestures.cancel());
      },
      lostCapture(event: PointerEvent) {
        if (modeRef.current === "direct") {
          if (state.direct.touches.has(event.pointerId)) directHandlers.cancel();
        } else if (state.gestures.hasTouch(event.pointerId)) {
          run(state.gestures.cancel());
        }
      },
      blockEmulated(event: Event) {
        if (surface !== element && event.target instanceof Element && event.target.closest(OWN_TOUCHES)) return;
        event.preventDefault();
      },
    };
    const passiveFalse = { passive: false } as const;
    const captureBlock = { passive: false, capture: true } as const;
    surface.addEventListener("pointerdown", handlers.down, passiveFalse);
    surface.addEventListener("pointermove", handlers.move, passiveFalse);
    surface.addEventListener("pointerup", handlers.up, passiveFalse);
    surface.addEventListener("pointercancel", handlers.cancel, passiveFalse);
    surface.addEventListener("lostpointercapture", handlers.lostCapture);
    for (const type of BLOCKED_EMULATED_EVENTS) {
      surface.addEventListener(type, handlers.blockEmulated, captureBlock);
    }
    return () => {
      surface.removeEventListener("pointerdown", handlers.down);
      surface.removeEventListener("pointermove", handlers.move);
      surface.removeEventListener("pointerup", handlers.up);
      surface.removeEventListener("pointercancel", handlers.cancel);
      surface.removeEventListener("lostpointercapture", handlers.lostCapture);
      for (const type of BLOCKED_EMULATED_EVENTS) {
        surface.removeEventListener(type, handlers.blockEmulated, true);
      }
      vv?.removeEventListener("resize", onViewportChange);
      vv?.removeEventListener("scroll", onViewportChange);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("orientationchange", onViewportChange);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      if (surface !== element) {
        claimed.forEach((name, index) => surface.style.setProperty(name, before[index]!));
      } else {
        surface.style.setProperty("overscroll-behavior", before[5]!);
        surface.style.setProperty("-webkit-tap-highlight-color", before[4]!);
      }
      cancelAnimationFrame(state.raf);
      state.raf = 0;
      clearTimeout(state.hold);
      clearTimeout(state.direct.hold);
      state.gestures.cancel();
      state.direct.touches.clear();
      state.direct.phase = "idle";
      dispatcher.reset();
      state.repaint = null;
      const releasePt = state.cursor ?? state.direct.lastDesktop;
      if (state.mask && releasePt) remote.current.pointer(releasePt.x, releasePt.y, 0);
      state.direct.lastDesktop = null;
      state.mask = 0;
      state.view = FIT_VIEW;
      picture.style.transform = "";
    };
  }, [screen, debugEnabled]);

  useEffect(() => {
    const field = keyboard.current;
    if (!field) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const special = SPECIAL_KEYS[event.key];
      if (!special) return;
      event.preventDefault();
      remote.current.key(special.keysym, special.code);
    };
    const beforeinput = (event: InputEvent) => {
      if (event.inputType === "insertText" || event.inputType === "insertReplacementText") {
        event.preventDefault();
        if (event.data) remote.current.text(event.data);
      } else if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") {
        event.preventDefault();
        remote.current.key(SPECIAL_KEYS.Enter!.keysym, "Enter");
      } else if (event.inputType === "deleteContentBackward") {
        event.preventDefault();
        remote.current.key(SPECIAL_KEYS.Backspace!.keysym, "Backspace");
      }
    };
    // composed text (kana, pinyin) cannot be cancelled while it is composed; it is sent whole once it settles
    const compositionend = (event: CompositionEvent) => {
      if (event.data) remote.current.text(event.data);
      field.value = "";
    };
    const fallbackInput = (event: Event) => {
      if (event instanceof InputEvent && event.isComposing) return;
      if (!field.value) return;
      const text = field.value;
      field.value = "";
      remote.current.text(text);
    };
    field.addEventListener("keydown", keydown);
    field.addEventListener("beforeinput", beforeinput);
    field.addEventListener("compositionend", compositionend);
    field.addEventListener("input", fallbackInput);
    return () => {
      field.removeEventListener("keydown", keydown);
      field.removeEventListener("beforeinput", beforeinput);
      field.removeEventListener("compositionend", compositionend);
      field.removeEventListener("input", fallbackInput);
    };
  }, [keyboard]);

  return (
    <>
      <div ref={pad} data-screen-trackpad="" role="application" aria-label={label}
        className="absolute inset-0 z-[2] touch-none select-none overscroll-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] [-webkit-user-select:none]" />
      <div ref={cursorEl} data-screen-cursor="" aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[3] opacity-0 will-change-transform">
        <svg width={16} height={24} viewBox="0 0 14 21" className="absolute -left-px -top-px drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.35)]">
          <path d="M1 1v15.5l3.7-3.5 2.6 6 2.3-1-2.6-5.8H12z" fill="#141414" stroke="#fafafa" strokeWidth="1.6" strokeLinejoin="round" style={{ paintOrder: "stroke" }} />
        </svg>
      </div>
      {debugEnabled && (
        <div ref={debugEl} data-screen-trackpad-debug="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-[4] overflow-hidden">
          <div data-debug-box="" className="absolute left-0 top-0 border border-dashed border-cyan-400/90 opacity-0" />
          <div data-debug-click="" className="absolute left-0 top-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-400 opacity-0" />
          <div data-debug-pointer="" className="absolute left-0 top-0 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 opacity-0" />
          <div data-debug-hud="" className="absolute left-1 top-1 max-w-[calc(100%-8px)] rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] leading-tight text-emerald-300" />
        </div>
      )}
      <input ref={keyboard} type="text" data-screen-keyboard="" aria-label={t("desktopViewer.text")} defaultValue=""
        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="enter"
        className="pointer-events-none absolute bottom-0 left-0 size-px opacity-0" style={{ fontSize: 16 }} />
    </>
  );
}
