import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { CardSlider } from "../../../shared/chat-card";
import { usePrefersReducedMotion } from "../mascot-clock";

const SLOP = 4;
/** Closer than this to the finger, the handle stops catching up and is simply under it. */
const CAUGHT = 1;
const STIFFNESS = 0.16;
const DAMPING = 0.72;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function snapToStep({ min, max, step }: CardSlider, value: number): number {
  const places = Math.min(6, Math.max(0, -Math.floor(Math.log10(step))));
  return clamp(Number((Math.round(value / step) * step).toFixed(places)), min, max);
}

/** One slider under the hand. The handle's place (0 to 1) lives in the element's `--at`: under the finger it is exact,
 * and a small spring only brings it to a tapped spot or home to its step. A touch moves it by as far as the finger
 * goes, so nothing leaps to a thumb that lands beside it, and a scroll that starts on it stays a scroll.
 * `inset` is the part of the width the handle itself takes. */
export function useSlide(slider: CardSlider, value: number, onChange: (value: number) => void, { inset = 0 }: { inset?: number } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { min, max } = slider;
  const place = (at: number) => (at - min) / (max - min);
  const motion = useRef({ pos: place(value), velocity: 0, target: place(value), frame: 0, last: 0 });
  const drag = useRef<{ id: number; x: number; y: number; from: number; pos: number; touch: boolean; held: boolean; caught: boolean } | null>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  const width = () => Math.max(1, (ref.current?.clientWidth ?? 1) - inset);
  const paint = useCallback(() => ref.current?.style.setProperty("--at", motion.current.pos.toFixed(5)), []);
  const stop = () => { cancelAnimationFrame(motion.current.frame); motion.current.frame = 0; };

  const settle = useCallback((target: number) => {
    const m = motion.current;
    m.target = target;
    if (reduced || typeof requestAnimationFrame === "undefined") { m.pos = target; m.velocity = 0; paint(); return; }
    if (m.frame) return;
    m.last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(2.5, Math.max(0.1, (now - m.last) / 16.67)), span = width();
      m.last = now;
      m.velocity += (m.target - m.pos) * STIFFNESS * dt;
      m.velocity *= DAMPING ** dt;
      m.pos = clamp(m.pos + m.velocity * dt, 0, 1);
      const left = Math.abs(m.target - m.pos) * span;
      if (drag.current?.held && left < CAUGHT) { drag.current.caught = true; m.pos = m.target; m.velocity = 0; m.frame = 0; }
      else if (left < 0.02 && Math.abs(m.velocity) * span < 0.02) { m.pos = m.target; m.velocity = 0; m.frame = 0; }
      else m.frame = requestAnimationFrame(step);
      paint();
    };
    m.frame = requestAnimationFrame(step);
  }, [paint, reduced]);

  useLayoutEffect(paint, [paint]);
  useEffect(() => { if (!drag.current?.held) settle(place(value)); }, [value, min, max, settle]);
  useEffect(() => stop, []);

  const report = (pos: number) => {
    const next = snapToStep(slider, min + clamp(pos, 0, 1) * (max - min));
    if (next !== latest.current.value) latest.current.onChange(next);
    return next;
  };
  const rtl = () => (ref.current && getComputedStyle(ref.current).direction === "rtl" ? -1 : 1);
  const pressed = (x: number) => {
    const box = ref.current!.getBoundingClientRect();
    // a scaled ancestor changes the box, not the layout width
    const scale = box.width / (ref.current!.offsetWidth || box.width);
    const along = (rtl() === 1 ? x - box.left : box.right - x) / scale;
    return clamp((along - inset / 2) / width(), 0, 1);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || drag.current) return;
    const touch = event.pointerType !== "mouse";
    const at = pressed(event.clientX), pos = motion.current.pos;
    const onHandle = Math.abs(at - pos) * width() < Math.max(14, inset / 2 + 4);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: touch || onHandle ? pos : at, pos: at, touch, held: false, caught: touch || onHandle };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.pressed = "";
    if (!touch && !onHandle) { drag.current.held = true; report(at); settle(at); }
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    if (!d.held) {
      if (Math.abs(event.clientX - d.x) < SLOP) return;
      d.held = true;
      d.x = event.clientX;
      stop();
      d.from = motion.current.pos;
      event.currentTarget.dataset.held = "";
    }
    const pos = clamp(d.from + ((event.clientX - d.x) * rtl()) / width(), 0, 1);
    if (d.caught) { stop(); motion.current.pos = pos; motion.current.velocity = 0; paint(); }
    else settle(pos);
    report(pos);
  };
  const release = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.pressed;
    delete event.currentTarget.dataset.held;
    const home = d.held || cancelled ? latest.current.value : report(d.pos);
    settle(place(home));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const ahead = rtl() === 1 ? "ArrowRight" : "ArrowLeft", back = rtl() === 1 ? "ArrowLeft" : "ArrowRight";
    const now = latest.current.value, leap = Math.max(slider.step, (max - min) / 10);
    const next = event.key === ahead || event.key === "ArrowUp" ? now + slider.step : event.key === back || event.key === "ArrowDown" ? now - slider.step
      : event.key === "PageUp" ? now + leap : event.key === "PageDown" ? now - leap : event.key === "Home" ? min : event.key === "End" ? max : null;
    if (next === null) return;
    event.preventDefault();
    const to = event.key === "Home" || event.key === "End" ? next : snapToStep(slider, next);
    if (to !== now) latest.current.onChange(to);
  };

  return {
    ref,
    role: "slider" as const,
    tabIndex: 0,
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuenow": value,
    onPointerDown, onPointerMove, onKeyDown,
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => release(event, false),
    onPointerCancel: (event: PointerEvent<HTMLDivElement>) => release(event, true),
  };
}
