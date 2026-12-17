import { describe, expect, it } from "vitest";
import { PHONE_SEND_FLOW, SEND_FLIGHT_MS, sendRowsEase } from "@/hooks/use-arrival-flow";
import { INK, flightFrames, followShift, type FlightInput } from "./web-send-flight";

const linear = (t: number) => t;
const base: FlightInput = {
  from: { x: 40, y: 700, w: 120, h: 40 },
  to: { x: 250, y: 500, w: 110, h: 40 },
  bubbleText: { at: { x: 14, y: 8 }, anchor: { x: 0, y: 0 } },
  fieldText: { at: { x: 0, y: 0 }, anchor: { x: 0, y: 0 }, from: { x: 54, y: 708 } },
  grow: 1,
  radii: [20, 20, 6, 20],
  ink: { start: 0.1, share: 0.2 },
  ease: linear,
  steps: 10,
};

type Matrix = { tx: number; ty: number; sx: number; sy: number };
const parse = (transform: unknown): Matrix => {
  const match = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+), ([-\d.]+)\)/.exec(String(transform));
  if (!match) throw new Error(`no transform in ${String(transform)}`);
  return { tx: Number(match[1]), ty: Number(match[2]), sx: Number(match[3]), sy: Number(match[4]) };
};

/** Where a child's travelling point lands on screen, given the ground's frame and its own (both origin 0 0). */
function onScreen(input: FlightInput, i: number, frames: ReturnType<typeof flightFrames>, which: "bubbleInk" | "fieldInk") {
  const g = parse(frames.ground[i]!.transform);
  const c = parse(frames[which][i]!.transform);
  const text = which === "bubbleInk" ? input.bubbleText : input.fieldText;
  const local = { x: text.at.x + c.tx + text.anchor.x * c.sx, y: text.at.y + c.ty + text.anchor.y * c.sy };
  return { x: input.to.x + g.tx + g.sx * local.x, y: input.to.y + g.ty + g.sy * local.y, scale: g.sx * c.sx };
}

describe("flightFrames", () => {
  it("draws the field's words where they sat on the first frame, whole, at their own size", () => {
    const frames = flightFrames(base);
    const start = onScreen(base, 0, frames, "fieldInk");
    expect(start.x).toBeCloseTo(54);
    expect(start.y).toBeCloseTo(708);
    expect(start.scale).toBeCloseTo(1);
    expect(frames.fieldInk[0]!.opacity).toBe(1);
    expect(frames.bubbleInk[0]!.opacity).toBe(0);
  });

  it("starts the ground as the pill around the words and ends it as the bubble", () => {
    const frames = flightFrames(base);
    const first = parse(frames.ground[0]!.transform);
    expect(base.to.x + first.tx).toBeCloseTo(40);
    expect(base.to.y + first.ty).toBeCloseTo(700);
    expect(first.sx * base.to.w).toBeCloseTo(120);
    expect(parse(frames.ground.at(-1)!.transform)).toEqual({ tx: 0, ty: 0, sx: 1, sy: 1 });
    const [horizontal, vertical] = String(frames.ground[0]!.borderRadius).split(" / ").map((side) => side.split(" ").map(parseFloat));
    // a pill: every corner half the ground's height, drawn through the ground's scale
    for (const r of horizontal!) expect(r * first.sx).toBeCloseTo(20);
    for (const r of vertical!) expect(r * first.sy).toBeCloseTo(20);
  });

  it("lands the bubble's words on their own place, whole, with the field's gone", () => {
    const frames = flightFrames(base);
    const end = onScreen(base, 10, frames, "bubbleInk");
    expect(end.x).toBeCloseTo(264);
    expect(end.y).toBeCloseTo(508);
    expect(end.scale).toBeCloseTo(1);
    expect(frames.bubbleInk.at(-1)!.opacity).toBe(1);
    expect(frames.fieldInk.at(-1)!.opacity).toBe(0);
  });

  it("moves both inks along one path, so their sum never drops while they cross", () => {
    const frames = flightFrames(base);
    for (let i = 0; i <= 10; i++) {
      const a = onScreen(base, i, frames, "fieldInk");
      const b = onScreen(base, i, frames, "bubbleInk");
      expect(a.x).toBeCloseTo(b.x);
      expect(a.y).toBeCloseTo(b.y);
      expect(Number(frames.fieldInk[i]!.opacity) + Number(frames.bubbleInk[i]!.opacity)).toBeCloseTo(1);
    }
  });

  it("grows the words from the field's size to the bubble's", () => {
    const input = { ...base, grow: 17 / 15 };
    const frames = flightFrames(input);
    expect(onScreen(input, 0, frames, "fieldInk").scale).toBeCloseTo(1);
    expect(onScreen(input, 0, frames, "bubbleInk").scale).toBeCloseTo(15 / 17);
    expect(onScreen(input, 10, frames, "fieldInk").scale).toBeCloseTo(17 / 15);
    expect(onScreen(input, 10, frames, "bubbleInk").scale).toBeCloseTo(1);
  });

  it("keeps a tall ground's corners at the bubble's own radius, not an oval", () => {
    const tall = { ...base, from: { x: 40, y: 500, w: 300, h: 200 }, to: { x: 60, y: 200, w: 300, h: 260 } };
    const frames = flightFrames(tall);
    const first = parse(frames.ground[0]!.transform);
    const radius = Number(/^([\d.]+)px/.exec(String(frames.ground[0]!.borderRadius))![1]) * first.sx;
    expect(radius).toBeCloseTo(20);
  });
});

describe("the flight following its bubble", () => {
  it("adds nothing for a bubble that only rides the column's glide home, at any frame: the glide runs on the list's clock", () => {
    const to = { x: 250, y: 500 };
    for (const ms of [50, 150, 190, 250, 400, 600]) {
      // the column is drawn where its own spring has it now, the bubble with it
      const glide = 60 * (1 - sendRowsEase(ms / PHONE_SEND_FLOW.duration));
      const shift = followShift({ left: to.x, top: to.y + glide }, to, ms / SEND_FLIGHT_MS, glide, 0);
      expect(Math.abs(shift.top), `${ms}ms`).toBeLessThan(0.01);
      expect(shift.left).toBe(0);
    }
  });

  it("follows a bubble that really moved (a row arriving under it), weighed by the flight's progress", () => {
    const to = { x: 250, y: 500 };
    expect(followShift({ left: 250, top: 480 }, to, 1, 0, 0).top).toBeCloseTo(-20, 5);
    expect(followShift({ left: 250, top: 480 }, to, 0, 0, 0).top).toBeCloseTo(0, 5);
  });

  it("swaps the inks on the native flight's own clock, 25ms in for 62.5ms, whatever the flight's length", () => {
    expect(INK.start * SEND_FLIGHT_MS).toBeCloseTo(25, 5);
    expect(INK.share * SEND_FLIGHT_MS).toBeCloseTo(62.5, 5);
  });
});
