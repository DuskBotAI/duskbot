import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Routine, RoutineSchedule, RoutineStripEntry } from "../../../shared/routines";
import { MausAvatar } from "../../components/Avatar";
import { Minus, Plus } from "../../icons";
import { botOf } from "../shop-lab-data";
import { clock } from "./data";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function BotMark({ botId, size = 18 }: { botId: string; size?: number }) {
  const bot = botOf(botId);
  return <MausAvatar color={bot.color} bodyId={bot.body} size={size} animated={false} trackPointer={false} />;
}

export const botStyle = (botId: string): CSSProperties => ({ "--bot": botId ? `var(--identity-${botOf(botId).color})` : "var(--color-ink-tertiary)" } as CSSProperties);

/** A value that settles on the per-frame spring; `set` jumps, `to` springs, carrying a starting velocity per frame. */
export function useSpring(initial: number) {
  const [value, setValue] = useState(initial);
  const state = useRef({ pos: initial, vel: 0, target: initial, frame: 0, last: 0 });
  const step = useCallback((now: number) => {
    const spring = state.current;
    const dt = Math.min(2.5, (now - (spring.last || now - 16.67)) / 16.67);
    spring.last = now;
    spring.vel += (spring.target - spring.pos) * 0.16 * dt;
    spring.vel *= 0.72 ** dt;
    spring.pos += spring.vel * dt;
    if (Math.abs(spring.target - spring.pos) < 0.02 && Math.abs(spring.vel) < 0.02) {
      spring.pos = spring.target;
      spring.frame = 0;
      setValue(spring.pos);
      return;
    }
    setValue(spring.pos);
    spring.frame = requestAnimationFrame(step);
  }, []);
  const set = useCallback((next: number) => {
    const spring = state.current;
    cancelAnimationFrame(spring.frame);
    Object.assign(spring, { pos: next, vel: 0, target: next, frame: 0 });
    setValue(next);
  }, []);
  const to = useCallback((target: number, velocity = 0) => {
    const spring = state.current;
    if (reducedMotion()) { set(target); return; }
    spring.target = target;
    spring.vel = velocity;
    if (!spring.frame) { spring.last = 0; spring.frame = requestAnimationFrame(step); }
  }, [set, step]);
  useEffect(() => () => cancelAnimationFrame(state.current.frame), []);
  return [value, set, to] as const;
}

/** Text that changes in place: the old words blur out, the new ones settle in, and the box eases to the new width. */
export function Swap({ text, mode = "blur", still = false }: { text: string; mode?: "blur" | "roll"; still?: boolean }) {
  const [shown, setShown] = useState(text);
  const [old, setOld] = useState<{ text: string; key: number } | null>(null);
  const [width, setWidth] = useState<number>();
  const measure = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { setWidth(measure.current?.offsetWidth); }, [text]);
  // a width taken before the web font arrives is the fallback face's and clips the real text
  useEffect(() => {
    const node = measure.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.offsetWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (text === shown) return;
    if (still) { setShown(text); return; }
    setOld({ text: shown, key: Date.now() });
    setShown(text);
    const timer = setTimeout(() => setOld(null), 380);
    return () => clearTimeout(timer);
  }, [text, shown, still]);
  return (
    <span className="lab-swap" data-mode={mode} style={{ width }}>
      <span ref={measure} className="lab-swap-measure" aria-hidden="true">{text}</span>
      {old && <span key={old.key} className="lab-swap-old" aria-hidden="true">{old.text}</span>}
      <span key={shown} className={old ? "lab-swap-new lab-swap-in" : "lab-swap-new"}>{shown}</span>
    </span>
  );
}

export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="lab-switch" data-on={on ? "" : undefined} onClick={() => onChange(!on)}>
      <span className="lab-switch-thumb" />
    </button>
  );
}

export function Strip({ entries }: { entries: RoutineStripEntry[] }) {
  const words = { ok: "did something", quiet: "found nothing new", failed: "failed", missed: "didn't run", skipped: "held back" };
  return (
    <span className="lab-strip" role="img" aria-label={`Last ${entries.length} runs: ${entries.map((entry) => words[entry.outcome]).join(", ")}`}>
      {entries.map((entry, index) => <span key={index} className="lab-strip-mark" data-outcome={entry.outcome} />)}
    </span>
  );
}

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_LETTER = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/** When a routine runs: weekdays as toggles and a time in 15-minute steps, or how often for one that repeats. */
export function WhenEditor({ routine, onChange }: { routine: Routine; onChange: (schedule: RoutineSchedule) => void }) {
  const schedule = routine.schedule;
  if (routine.chain?.after?.length) return <p className="lab-when-note">Runs after the routine it follows, each time that one finds something.</p>;
  if (schedule.type === "daily") {
    const [hh, mm] = schedule.time.split(":").map(Number) as [number, number];
    const minutes = hh * 60 + mm;
    const shift = (by: number) => onChange({ ...schedule, time: clock((minutes + by + 1440) % 1440) });
    const toggle = (day: number) => {
      const has = schedule.weekdays.includes(day);
      if (has && schedule.weekdays.length === 1) return;
      onChange({ ...schedule, weekdays: has ? schedule.weekdays.filter((one) => one !== day) : [...schedule.weekdays, day].sort() });
    };
    return (
      <div className="lab-when">
        <div className="lab-days" role="group" aria-label="Days">
          {DAYS.map((day) => (
            <button key={day} type="button" className="lab-day" aria-pressed={schedule.weekdays.includes(day)} onClick={() => toggle(day)}>{DAY_LETTER[day]}</button>
          ))}
        </div>
        <div className="lab-stepper" role="group" aria-label="Time">
          <button type="button" className="lab-icon-button" aria-label="15 minutes earlier" onClick={() => shift(-15)}><Minus size={14} /></button>
          <span className="lab-stepper-value"><Swap text={schedule.time} mode="roll" /></span>
          <button type="button" className="lab-icon-button" aria-label="15 minutes later" onClick={() => shift(15)}><Plus size={14} /></button>
        </div>
      </div>
    );
  }
  if (schedule.type === "interval") {
    const hours = schedule.everyMinutes / 60;
    const set = (next: number) => onChange({ ...schedule, everyMinutes: Math.max(1, Math.min(24, next)) * 60 });
    return (
      <div className="lab-when">
        <div className="lab-stepper" role="group" aria-label="How often">
          <button type="button" className="lab-icon-button" aria-label="More often" onClick={() => set(hours - 1)}><Minus size={14} /></button>
          <span className="lab-stepper-value lab-stepper-wide"><Swap text={`Every ${hours} ${hours === 1 ? "hour" : "hours"}`} mode="roll" /></span>
          <button type="button" className="lab-icon-button" aria-label="Less often" onClick={() => set(hours + 1)}><Plus size={14} /></button>
        </div>
        {schedule.window && <span className="lab-when-note">{schedule.window.start} to {schedule.window.end}</span>}
      </div>
    );
  }
  return <p className="lab-when-note">On the 1st of each month at 17:00</p>;
}

/** A short line saying what just changed, in the product's words; it eases in and leaves after a few seconds. */
export function useAfterLine() {
  const [line, setLine] = useState<{ text: string; key: number; leaving: boolean } | null>(null);
  const timers = useRef<number[]>([]);
  const say = useCallback((text: string) => {
    timers.current.forEach(clearTimeout);
    setLine({ text, key: Date.now(), leaving: false });
    timers.current = [
      window.setTimeout(() => setLine((current) => (current ? { ...current, leaving: true } : null)), 3200),
      window.setTimeout(() => setLine(null), 3400),
    ];
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const view = line ? <p key={line.key} className="lab-after" data-leaving={line.leaving ? "" : undefined} role="status">{line.text}</p> : <p className="lab-after-slot" role="status" />;
  return [view, say] as const;
}

/** A small panel under its trigger that closes on Escape or a click outside. */
export function Popover({ anchor, onClose, children, label }: { anchor: { x: number; y?: number; bottom?: number }; onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) onClose(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const timer = setTimeout(() => addEventListener("pointerdown", down), 0);
    addEventListener("keydown", key);
    ref.current?.querySelector<HTMLElement>("button, input")?.focus();
    return () => { clearTimeout(timer); removeEventListener("pointerdown", down); removeEventListener("keydown", key); };
  }, [onClose]);
  return (
    <div ref={ref} className="lab-popover" role="dialog" aria-label={label} data-up={anchor.bottom === undefined ? undefined : ""} style={{ left: anchor.x, top: anchor.y, bottom: anchor.bottom }}>
      {children}
    </div>
  );
}
