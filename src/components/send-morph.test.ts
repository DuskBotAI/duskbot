import { describe, expect, it } from "vitest";
import { morphFrames } from "./send-morph";

const linear = (t: number) => t;
const base = {
  from: { x: 30, y: 700, w: 330, h: 40 },
  to: { x: 200, y: 500, w: 160, h: 40 },
  textFrom: { x: 42, y: 710 },
  children: [{ x: 12, y: 10 }],
  textScale: 1,
  radii: [20, 20, 6, 20] as const,
  ground: { from: "rgba(0, 0, 0, 0)", to: "rgb(22, 163, 74)" },
  ink: { from: "rgb(20, 20, 20)", to: "rgb(255, 255, 255)" },
  glide: 0,
  glideEase: linear,
  ease: linear,
  easeAcross: linear,
  steps: 10,
};

const translate = (transform: unknown) => {
  const match = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+), ([-\d.]+)\)/.exec(String(transform));
  return match ? match.slice(1).map(Number) : [];
};

describe("the send morph", () => {
  it("starts with the words exactly where they sat in the field, at their own size", () => {
    const { bubble, children } = morphFrames(base);
    const [bx, by, sx, sy] = translate(bubble[0]!.transform);
    const [kx, ky, ks] = translate(children[0]![0]!.transform);
    // the child's screen corner: the bubble's corner plus its scaled local place
    expect(base.to.x + bx! + sx! * (base.children[0]!.x + kx!)).toBeCloseTo(base.textFrom.x, 3);
    expect(base.to.y + by! + sy! * (base.children[0]!.y + ky!)).toBeCloseTo(base.textFrom.y, 3);
    expect(sx! * ks!).toBeCloseTo(1, 5);
  });

  it("ends as the bubble at rest, with nothing left over", () => {
    const { bubble, children } = morphFrames(base);
    expect(translate(bubble.at(-1)!.transform)).toEqual([0, 0, 1, 1]);
    expect(translate(children[0]!.at(-1)!.transform)).toEqual([0, 0, 1, 1]);
    expect(bubble.at(-1)!.backgroundColor).toBe("rgba(22, 163, 74, 1)");
    expect(children[0]!.at(-1)!.color).toBe("rgba(255, 255, 255, 1)");
  });

  it("takes the column's glide out, so the bubble's path on screen is its own", () => {
    const still = translate(morphFrames(base).bubble[0]!.transform);
    const gliding = translate(morphFrames({ ...base, glide: 50 }).bubble[0]!.transform);
    expect(gliding[1]! - still[1]!).toBeCloseTo(-50, 5);
  });

  it("takes the glide out on the list's own clock, not the words': at every frame the column is where its spring has it", () => {
    // the words ease in slowly while the list is nearly home already, as a send's rise and rows springs do at 150ms
    const slow = (t: number) => t * t, quick = (t: number) => Math.sqrt(t);
    const still = morphFrames({ ...base, ease: slow }).bubble;
    const gliding = morphFrames({ ...base, glide: 60, ease: slow, glideEase: quick }).bubble;
    for (const i of [2, 4, 6, 8]) {
      const t = i / base.steps;
      expect(translate(gliding[i]!.transform)[1]! - translate(still[i]!.transform)[1]!, `frame ${i}`).toBeCloseTo(-60 * (1 - quick(t)), 2);
    }
    expect(translate(gliding.at(-1)!.transform)).toEqual([0, 0, 1, 1]);
  });

  it("keeps its corners round, not stretched, while the ground is scaled", () => {
    const { bubble } = morphFrames(base);
    const [, , sx, sy] = translate(bubble[0]!.transform);
    const radius = String(bubble[0]!.borderRadius);
    const [across, down] = radius.split(" / ").map((part) => part.split(" ").map(parseFloat));
    // the pill's corner, half its height, undone by each axis's scale
    expect(across![0]! * sx!).toBeCloseTo(20, 2);
    expect(down![0]! * sy!).toBeCloseTo(20, 2);
  });
});
