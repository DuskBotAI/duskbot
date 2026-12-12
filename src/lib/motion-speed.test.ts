import { afterEach, describe, expect, it, vi } from "vitest";
import { MOTION, MOTION_SPEEDS, bezierAt, bezierOf, motionCssVars, pacedInOut, pacedMs, pacedOut, pacedSeconds, pacedSpring, setLinearEasingSupport, springCurve, springTiming, supportsLinearEasing } from "./motion-speed";

const peak = ({ stiffness, damping }: { stiffness: number; damping: number }) => {
  let x = 0, v = 0, top = 0;
  for (let i = 0; i < 4000; i++) {
    v += (stiffness * (1 - x) - damping * v) / 1000;
    x += v / 1000;
    top = Math.max(top, x);
  }
  return top;
};

describe("motion speed", () => {
  it("ships the owner's pick, B", () => {
    expect(MOTION.pick).toBe("b");
    expect(motionCssVars()).toEqual({ "--motion-scale": "1.4", "--motion-ease-out": "cubic-bezier(0.25, 0.85, 0.3, 1)", "--motion-ease-in-out": "cubic-bezier(0.45, 0.05, 0.25, 1)" });
  });

  it("leaves every value its own at A", () => {
    const a = MOTION_SPEEDS.a;
    const spring = { stiffness: 600, damping: 54 };
    expect(pacedSpring(spring, a)).toBe(spring);
    expect(pacedMs(140, a)).toBe(140);
    expect(pacedSeconds(0.12, a)).toBe(0.12);
    expect(pacedOut([0.22, 1, 0.36, 1], a)).toEqual([0.22, 1, 0.36, 1]);
    expect(pacedInOut([0.645, 0.045, 0.355, 1], a)).toEqual([0.645, 0.045, 0.355, 1]);
    expect(motionCssVars(a)).toEqual({ "--motion-scale": "1" });
  });

  it("plays B and C slower, with no spring going past its rest", () => {
    for (const speed of [MOTION_SPEEDS.b, MOTION_SPEEDS.c]) {
      expect(pacedMs(200, speed)).toBe(Math.round(200 * speed.scale));
      for (const spring of [{ stiffness: 600, damping: 54 }, { stiffness: 420, damping: 32 }]) {
        const slow = pacedSpring(spring, speed);
        expect(slow.stiffness).toBeLessThan(spring.stiffness);
        expect(peak(slow)).toBeLessThanOrEqual(1.0005);
      }
    }
  });
});

describe("springTiming", () => {
  afterEach(() => { setLinearEasingSupport(undefined); vi.unstubAllGlobals(); });

  it("draws a spring as its settle time and a linear() of 49 points, from 0 to exactly 1", () => {
    setLinearEasingSupport(true);
    const { duration, easing } = springTiming(437, 41.8, 2.7);
    expect(duration).toBe(525);
    const points = /^linear\(([^)]+)\)$/.exec(easing)![1]!.split(", ").map(Number);
    expect(points).toHaveLength(49);
    expect(points[0]).toBe(0);
    expect(points.at(-1)).toBe(1);
    expect(points.slice(1, 5)).toEqual([0.046, 0.1149, 0.1956, 0.2802]);
    expect(springTiming(420, 32)).toEqual(springTiming(420, 32));
    expect(springTiming(420, 32).duration).toBe(465);
  });

  it("gives an engine that cannot parse linear() the cubic-bezier closest to the same spring, never an easing it throws on", () => {
    setLinearEasingSupport(false);
    for (const [k, c, v] of [[437, 41.8, 2.7], [420, 32, 0], [118, 17, 0]] as const) {
      const { duration, easing } = springTiming(k, c, v);
      const bezier = /^cubic-bezier\(([^)]+)\)$/.exec(easing)![1]!.split(", ").map(Number);
      expect(bezier).toHaveLength(4);
      expect(bezier[0]! >= 0 && bezier[0]! <= 1 && bezier[2]! >= 0 && bezier[2]! <= 1, "x inside 0 to 1, as CSS requires").toBe(true);
      const { at, end } = springCurve(k, c, v);
      expect(duration).toBe(Math.round(end * 1000));
      for (let i = 0; i <= 20; i++) expect(Math.abs(bezierAt(bezier, i / 20) - at((i / 20) * end)), `${k}/${c} at ${i / 20}`).toBeLessThan(0.06);
    }
  });

  it("looks for linear() once, and counts an engine it cannot ask as one that parses it", () => {
    vi.stubGlobal("CSS", { supports: (_p: string, value: string) => value !== "linear(0, 1)" });
    expect(supportsLinearEasing()).toBe(false);
    setLinearEasingSupport(undefined);
    vi.stubGlobal("CSS", { supports: () => true });
    expect(supportsLinearEasing()).toBe(true);
    setLinearEasingSupport(undefined);
    vi.stubGlobal("CSS", { supports: () => false });
    expect(supportsLinearEasing(), "a CSS that says no to everything says nothing").toBe(true);
  });

  it("reads any easing it drew back as a bezier, for a side that only takes one", () => {
    setLinearEasingSupport(true);
    expect(bezierOf("cubic-bezier(0.25, 0.85, 0.3, 1)")).toEqual([0.25, 0.85, 0.3, 1]);
    const spring = springTiming(437, 41.8, 2.7);
    const read = bezierOf(spring.easing)!;
    expect(read).toHaveLength(4);
    const { at, end } = springCurve(437, 41.8, 2.7);
    for (let i = 0; i <= 10; i++) expect(Math.abs(bezierAt(read, i / 10) - at((i / 10) * end))).toBeLessThan(0.05);
    expect(bezierOf("ease")).toBeNull();
  });
});
