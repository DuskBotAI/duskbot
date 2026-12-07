// @vitest-environment happy-dom
// The screen drawn at a scale its own box does not have: page zoom and a transform on the frame both do it.
import { describe, expect, it } from "vitest";
import { alignScreenInput, drawnScale, intoScreen } from "./screen-input";

function screenAt(box: { left: number; top: number; width: number; height: number }, layout: { width: number; height: number }) {
  const host = document.createElement("div");
  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({ ...box, right: box.left + box.width, bottom: box.top + box.height, x: box.left, y: box.top, toJSON: () => box }) as DOMRect;
  Object.defineProperty(canvas, "clientWidth", { value: layout.width });
  Object.defineProperty(canvas, "clientHeight", { value: layout.height });
  host.append(canvas);
  document.body.append(host);
  return { host, canvas };
}

describe("the screen's drawn scale", () => {
  it("is one for a box drawn at its own size", () => {
    const { canvas } = screenAt({ left: 20, top: 300, width: 390, height: 244 }, { width: 390, height: 244 });
    expect(drawnScale(canvas)).toEqual({ x: 1, y: 1 });
  });

  it("is three quarters for a frame drawn at three quarters", () => {
    const { canvas } = screenAt({ left: 68.75, top: 418.59375, width: 292.5, height: 183 }, { width: 390, height: 244 });
    expect(drawnScale(canvas).x).toBe(0.75);
    expect(drawnScale(canvas).y).toBe(0.75);
    expect(intoScreen(141.875, 68.75, 0.75)).toBe(166.25);
  });
});

describe("input on a scaled screen", () => {
  it("moves a tap out to where the picture is drawn, not where its box is", () => {
    const { host, canvas } = screenAt({ left: 68.75, top: 418.59375, width: 292.5, height: 183 }, { width: 390, height: 244 });
    alignScreenInput(host);
    const down = new MouseEvent("mousedown", { clientX: 141.875, clientY: 555.703125, bubbles: true, cancelable: true });
    canvas.dispatchEvent(down);
    expect(down.clientX).toBe(166.25);
    expect(down.clientY).toBeCloseTo(601.40625);
  });

  it("moves every touch of a stroke, so a drag stays on what it grabbed", () => {
    const { host, canvas } = screenAt({ left: 68.75, top: 418.59375, width: 292.5, height: 183 }, { width: 390, height: 244 });
    alignScreenInput(host);
    const first = { clientX: 141.875, clientY: 555.703125 };
    const second = { clientX: 176.875, clientY: 590.703125 };
    const stroke = Object.assign(new Event("touchmove", { bubbles: true, cancelable: true }), { changedTouches: [first, second] });
    canvas.dispatchEvent(stroke);
    expect(first.clientX).toBeCloseTo(166.25);
    expect(first.clientY).toBeCloseTo(601.40625);
    expect(second.clientX).toBeCloseTo(212.9167, 3);
    expect(second.clientY).toBeCloseTo(648.0729, 3);
  });

  it("leaves a tap alone on a screen drawn at its own size", () => {
    const { host, canvas } = screenAt({ left: 20, top: 20, width: 390, height: 244 }, { width: 390, height: 244 });
    alignScreenInput(host);
    const down = new MouseEvent("mousedown", { clientX: 100, clientY: 120, bubbles: true, cancelable: true });
    canvas.dispatchEvent(down);
    expect([down.clientX, down.clientY]).toEqual([100, 120]);
  });

  it("adds its listeners once for a screen that reconnects", () => {
    const { host, canvas } = screenAt({ left: 0, top: 0, width: 195, height: 122 }, { width: 390, height: 244 });
    alignScreenInput(host);
    alignScreenInput(host);
    const down = new MouseEvent("mousedown", { clientX: 100, clientY: 50, bubbles: true, cancelable: true });
    canvas.dispatchEvent(down);
    expect(down.clientX).toBe(200);
  });
});
