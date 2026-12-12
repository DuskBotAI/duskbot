export type MotionPick = "a" | "b" | "c";

export type MotionSpeed = {
  pick: MotionPick;
  /** every duration is this many times its own */
  scale: number;
  /** extra damping on top of the slower spring; above 1 no spring goes past its rest */
  damping: number;
  /** the entering curve every ease-out takes; null keeps each place's own */
  easeOut: readonly [number, number, number, number] | null;
  /** the curve a morph on screen (a slot collapsing) takes; null keeps each place's own */
  easeInOut: readonly [number, number, number, number] | null;
};

export const MOTION_SPEEDS: Record<MotionPick, MotionSpeed> = {
  a: { pick: "a", scale: 1, damping: 1, easeOut: null, easeInOut: null },
  b: { pick: "b", scale: 1.4, damping: 1.08, easeOut: [0.25, 0.85, 0.3, 1], easeInOut: [0.45, 0.05, 0.25, 1] },
  c: { pick: "c", scale: 1.8, damping: 1.15, easeOut: [0.3, 0.8, 0.25, 1], easeInOut: [0.4, 0.05, 0.2, 1] },
};

export const MOTION: MotionSpeed = MOTION_SPEEDS.b;

type Bezier = readonly [number, number, number, number];
type Spring = { stiffness: number; damping: number; mass?: number };

export function pacedMs(ms: number, speed: MotionSpeed = MOTION): number {
  return Math.round(ms * speed.scale);
}

export function pacedSeconds(seconds: number, speed: MotionSpeed = MOTION): number {
  return speed.scale === 1 ? seconds : Math.round(seconds * speed.scale * 1000) / 1000;
}

/** The same spring played `scale` times slower at the same damping ratio, then damped by `damping`, never past critical
 * once softened. */
export function pacedSpring<T extends Spring>(spring: T, speed: MotionSpeed = MOTION): T {
  if (speed.scale === 1 && speed.damping === 1) return spring;
  const mass = spring.mass ?? 1;
  const stiffness = spring.stiffness / (speed.scale * speed.scale);
  const critical = 2 * Math.sqrt(stiffness * mass);
  return { ...spring, stiffness: Math.round(stiffness * 100) / 100, damping: Math.round(Math.max(critical, (spring.damping / speed.scale) * speed.damping) * 100) / 100 };
}

export function pacedOut<T extends Bezier>(own: T, speed: MotionSpeed = MOTION): Bezier {
  return speed.easeOut ?? own;
}

export function pacedInOut<T extends Bezier>(own: T, speed: MotionSpeed = MOTION): Bezier {
  return speed.easeInOut ?? own;
}

export const cssBezier = (curve: Bezier): string => `cubic-bezier(${curve.join(", ")})`;

/** The CSS custom properties a pick sets on the root: the stylesheets read --motion-scale for durations and
 * --motion-ease-out / --motion-ease-in-out ahead of their own curves. */
export function motionCssVars(speed: MotionSpeed = MOTION): Record<string, string> {
  const vars: Record<string, string> = { "--motion-scale": String(speed.scale) };
  if (speed.easeOut) vars["--motion-ease-out"] = cssBezier(speed.easeOut);
  if (speed.easeInOut) vars["--motion-ease-in-out"] = cssBezier(speed.easeInOut);
  return vars;
}

export function applyMotionSpeed(root: HTMLElement, speed: MotionSpeed = MOTION): void {
  if (speed.pick === "a") return;
  for (const [name, value] of Object.entries(motionCssVars(speed))) root.style.setProperty(name, value);
}

export interface SpringTiming { duration: number; easing: string }

/** every spring springTiming has drawn, by its linear() easing, and the bezier closest to it once something asked */
const springs = new Map<string, { at: (seconds: number) => number; end: number; bezier?: Bezier }>();
let linearEasing: boolean | undefined;

/** A spring from rest at 0 to rest at 1 (mass 1) as a WAAPI duration and linear() easing, so it runs off the main thread
 * and a glide cut short can be read back from the computed transform. An engine that cannot parse linear() (Safari before
 * 17.2, an Android WebView before 113), where animate() would throw on it, gets the cubic-bezier closest to the spring. */
export function springTiming(stiffness: number, damping: number, velocity = 0): SpringTiming {
  const { at, end } = springCurve(stiffness, damping, velocity);
  return curveTiming(at, end);
}

/** Any curve from 0 to 1 over `end` seconds, `at` its progress at a time in seconds, timed as springTiming times a spring. */
export function curveTiming(at: (seconds: number) => number, end: number): SpringTiming {
  const steps = 48;
  const points = Array.from({ length: steps + 1 }, (_, i) => i === steps ? "1" : String(Math.round(at((end * i) / steps) * 10000) / 10000));
  const linear = `linear(${points.join(", ")})`;
  if (!springs.has(linear)) springs.set(linear, { at, end });
  return { duration: Math.round(end * 1000), easing: supportsLinearEasing() ? linear : cssBezier(springBezier(linear)) };
}

/** Whether this engine parses linear() easings: looked at once. Where nothing can say (tests, no CSS object) it does. */
export function supportsLinearEasing(): boolean {
  if (linearEasing === undefined) {
    const supports = typeof CSS === "undefined" ? undefined : CSS.supports?.bind(CSS);
    linearEasing = !supports || !supports("transition-timing-function", "ease") || supports("transition-timing-function", "linear(0, 1)");
  }
  return linearEasing;
}

/** Tests only: pretend the engine does or does not parse linear(); undefined looks again. */
export function setLinearEasingSupport(supported: boolean | undefined): void {
  linearEasing = supported;
}

/** An easing as four cubic-bezier numbers: a cubic-bezier() as written, a spring springTiming drew as the bezier closest
 * to it, anything else null. For a side that only takes a bezier (the native flight following the column). */
export function bezierOf(easing: string): number[] | null {
  const written = /cubic-bezier\(([^)]+)\)/.exec(easing)?.[1]?.split(",").map(Number);
  if (written?.length === 4 && written.every(Number.isFinite)) return written;
  return springs.has(easing) ? [...springBezier(easing)] : null;
}

function springBezier(linear: string): Bezier {
  const spring = springs.get(linear)!;
  spring.bezier ??= fitBezier((x) => spring.at(x * spring.end));
  return spring.bezier;
}

/** The cubic-bezier through (0,0) and (1,1) closest to `curve` (progress at share of the time), by a pattern search
 * from an ease-out: a few hundred evaluations, under a millisecond. x stays in [0, 1], y may pass 1 for an overshoot. */
export function fitBezier(curve: (x: number) => number): Bezier {
  const xs = Array.from({ length: 17 }, (_, i) => i / 16);
  const want = xs.map(curve);
  const cost = (b: number[]) => xs.reduce((sum, x, i) => sum + (bezierAt(b, x) - want[i]!) ** 2, 0);
  let best = [0.25, 1, 0.5, 1], score = cost(best);
  for (let step = 0.2; step > 0.004; step /= 2) {
    for (let moved = true; moved;) {
      moved = false;
      for (let k = 0; k < 4; k++) for (const sign of [-1, 1]) {
        const next = [...best];
        next[k] = Math.round((next[k]! + sign * step) * 1000) / 1000;
        if ((k === 0 || k === 2) && (next[k]! < 0 || next[k]! > 1)) continue;
        if (next[k]! < -0.5 || next[k]! > 2) continue;
        const c = cost(next);
        if (c < score - 1e-9) { best = next; score = c; moved = true; }
      }
    }
  }
  return best as unknown as Bezier;
}

/** y of the cubic-bezier (x1, y1, x2, y2) at x, found by bisection on its x. */
export function bezierAt(b: readonly number[], x: number): number {
  const along = (p1: number, p2: number, t: number) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    if (along(b[0]!, b[2]!, t) < x) lo = t; else hi = t;
  }
  return along(b[1]!, b[3]!, t);
}

/** The same spring as a function of time in seconds, and the time (s) its swing has died under 0.1% of the move.
 * `velocity` is how fast it already moves toward 1 as it starts, in moves per second. */
export function springCurve(stiffness: number, damping: number, velocity = 0): { at: (seconds: number) => number; end: number } {
  const w = Math.sqrt(stiffness);
  const z = Math.min(1, damping / (2 * w));
  const wd = w * Math.sqrt(1 - z * z);
  const at = (t: number) => z >= 1 ? 1 - (1 + (w - velocity) * t) * Math.exp(-w * t)
    : 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w - velocity) / wd) * Math.sin(wd * t));
  const lift = 1 + Math.abs(velocity) / w;
  const envelope = (t: number) => lift * (z >= 1 ? (1 + w * t) * Math.exp(-w * t) : Math.exp(-z * w * t) / Math.sqrt(1 - z * z));
  let end = 0.05;
  while (envelope(end) > 0.001 && end < 2) end += 0.005;
  return { at, end };
}
