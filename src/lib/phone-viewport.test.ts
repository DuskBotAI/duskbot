import { describe, expect, it } from "vitest";

import { keyboardInset, pageSlid } from "./phone-viewport";

describe("keyboardInset", () => {
  it("is the height the keyboard covers", () => {
    expect(keyboardInset(844, { height: 508, scale: 1 })).toBe(336);
  });

  it("ignores pinch zoom, which shrinks the visual viewport without a keyboard", () => {
    expect(keyboardInset(844, { height: 422, scale: 2 })).toBe(0);
  });

  it("ignores browser chrome sliding in and out", () => {
    expect(keyboardInset(844, { height: 790, scale: 1 })).toBe(0);
  });
});

describe("pageSlid", () => {
  it("puts back a page iOS left slid up after the keyboard closed", () => {
    expect(pageSlid(0, 120, 0)).toBe(true);
  });

  it("puts back a page slid while the keyboard is open", () => {
    expect(pageSlid(336, 0, 40)).toBe(true);
    expect(pageSlid(336, 0, 0)).toBe(false);
  });

  it("leaves a pinch-zoomed view's panning alone", () => {
    expect(pageSlid(0, 0, 200)).toBe(false);
  });
});
