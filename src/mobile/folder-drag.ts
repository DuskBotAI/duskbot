import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { autoScrollStep, pressStep, SLIDE_EASE, SLIDE_MS, TOUCH_HOLD_MS, type Press } from "@/lib/sidebar-reorder";
import { haptic } from "./haptics";
import { folderSlot, moveTo } from "./home-folder-order";
import { prefersReducedMotion } from "./motion";

const LIFT_SCALE = "1.02";

type Session = {
  name: string;
  from: number;
  pointerId: number;
  section: HTMLElement;
  scroller: HTMLElement;
  others: { el: HTMLElement; top: number; height: number; index: number }[];
  top: number;
  height: number;
  grab: number;
  view: { top: number; bottom: number };
  clientY: number;
  slot: number;
  frame: number;
  restore: () => void;
};

/** Holding a folder's heading lifts the whole folder; the others slide to make room, and letting go saves the order.
 * Alt+Up/Down on the heading moves it one place. */
export function useFolderDrag({ enabled, names, onOrder }: { enabled: boolean; names: readonly string[]; onOrder: (names: string[]) => void }) {
  const [lifted, setLifted] = useState<string | null>(null);
  const latest = useRef({ enabled, names, onOrder });
  latest.current = { enabled, names, onOrder };
  const session = useRef<Session | null>(null);

  useEffect(() => () => { if (session.current) { cancelAnimationFrame(session.current.frame); session.current.restore(); } }, []);

  const contentY = (s: Session, clientY: number) => clientY - s.view.top + s.scroller.scrollTop;

  const paint = (s: Session) => {
    for (const other of s.others) {
      const shift = other.index < s.from && other.index >= s.slot ? s.height : other.index > s.from && other.index <= s.slot ? -s.height : 0;
      other.el.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : "";
    }
  };

  const track = (s: Session) => {
    const top = contentY(s, s.clientY) - s.grab;
    const slot = folderSlot(s.others.map((other) => ({ middle: other.top + other.height / 2, above: other.index < s.from })), top, top + s.height);
    if (slot !== s.slot) { s.slot = slot; haptic("pick"); paint(s); }
    return top;
  };

  const frame = () => {
    const s = session.current;
    if (!s) return;
    const step = autoScrollStep(s.clientY, s.view.top, s.view.bottom);
    if (step) s.scroller.scrollTop += step;
    s.section.style.transform = `translate3d(0, ${track(s) - s.top}px, 0)`;
    s.frame = requestAnimationFrame(frame);
  };

  const settle = (cancelled: boolean) => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    cancelAnimationFrame(s.frame);
    if (cancelled) s.slot = s.from; else track(s);
    paint(s);
    const firstTop = Math.min(s.top, ...s.others.map((other) => other.top));
    const landing = s.slot === s.from ? s.top : firstTop + s.others.slice(0, s.slot).reduce((sum, other) => sum + other.height, 0);
    const animate = !prefersReducedMotion();
    s.section.style.transition = animate ? `transform ${SLIDE_MS}ms ${SLIDE_EASE}, scale ${SLIDE_MS}ms ${SLIDE_EASE}` : "none";
    s.section.style.transform = landing === s.top ? "" : `translate3d(0, ${landing - s.top}px, 0)`;
    s.section.style.scale = "";
    const done = () => {
      s.restore();
      setLifted(null);
      if (s.slot !== s.from) latest.current.onOrder(moveTo(latest.current.names, s.from, s.slot));
    };
    if (animate) window.setTimeout(done, SLIDE_MS); else done();
  };

  const lift = (name: string, section: HTMLElement, pointerId: number, clientY: number) => {
    const scroller = section.closest<HTMLElement>("[data-home-scroll]");
    const from = latest.current.names.indexOf(name);
    if (!scroller || from < 0) return;
    const box = scroller.getBoundingClientRect();
    const toContent = (y: number) => y - box.top + scroller.scrollTop;
    const all = [...scroller.querySelectorAll<HTMLElement>("[data-home-folder]")];
    const others = all.flatMap((el) => {
      const index = latest.current.names.indexOf(el.dataset.homeFolder ?? "");
      if (el === section || index < 0) return [];
      const rect = el.getBoundingClientRect();
      return [{ el, top: toContent(rect.top), height: rect.height, index }];
    }).sort((a, b) => a.index - b.index);
    const rect = section.getBoundingClientRect();
    const slide = prefersReducedMotion() ? "none" : `transform ${SLIDE_MS}ms ${SLIDE_EASE}`;
    for (const other of others) other.el.style.transition = slide;
    const onMove = (event: PointerEvent) => { if (event.pointerId === pointerId && session.current) session.current.clientY = event.clientY; };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      if (event.type === "pointerup") s.clientY = event.clientY;
      settle(event.type === "pointercancel");
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); settle(true); } };
    // a finger that held still for the lift must not scroll the list once it moves
    const onTouchMove = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    const onMenu = (event: Event) => event.preventDefault();
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("contextmenu", onMenu, true);
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    const restore = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("touchmove", onTouchMove);
      window.setTimeout(() => window.removeEventListener("contextmenu", onMenu, true), 0);
      for (const el of [section, ...others.map((other) => other.el)]) Object.assign(el.style, { transition: "", transform: "", scale: "" });
    };
    const top = toContent(rect.top);
    const s: Session = {
      name, from, pointerId, section, scroller, others, top, height: rect.height, grab: toContent(clientY) - top,
      view: { top: box.top, bottom: box.bottom }, clientY, slot: from, frame: 0, restore,
    };
    session.current = s;
    section.style.transition = prefersReducedMotion() ? "none" : `scale ${SLIDE_MS}ms ${SLIDE_EASE}`;
    if (!prefersReducedMotion()) section.style.scale = LIFT_SCALE;
    haptic("hold");
    setLifted(name);
    s.frame = requestAnimationFrame(frame);
  };

  const heading = (name: string) => ({
    tabIndex: 0,
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (!latest.current.enabled || event.button !== 0 || session.current) return;
      const section = event.currentTarget.closest<HTMLElement>("[data-home-folder]");
      if (!section) return;
      const pointerId = event.pointerId;
      const press: Press = { kind: event.pointerType === "mouse" ? "mouse" : "touch", x: event.clientX, y: event.clientY, at: performance.now() };
      let clientY = event.clientY;
      let timer = 0;
      const stop = () => {
        window.clearTimeout(timer);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", stop);
        window.removeEventListener("pointercancel", stop);
      };
      const begin = () => { stop(); lift(name, section, pointerId, clientY); };
      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== pointerId) return;
        clientY = move.clientY;
        const step = pressStep(press, move.clientX, move.clientY, performance.now());
        if (step === "drag") begin(); else if (step === "abandon") stop();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", stop);
      window.addEventListener("pointercancel", stop);
      if (press.kind === "touch") timer = window.setTimeout(begin, TOUCH_HOLD_MS);
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
      if (!latest.current.enabled || !event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
      event.preventDefault();
      const { names: list } = latest.current;
      const from = list.indexOf(name);
      const to = from + (event.key === "ArrowUp" ? -1 : 1);
      if (from < 0 || to < 0 || to >= list.length) return;
      latest.current.onOrder(moveTo(list, from, to));
    },
  });

  return { lifted, heading };
}
