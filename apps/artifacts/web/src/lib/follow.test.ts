import { describe, expect, it } from "vitest";

import { headBehind, pinFor, viewedVersion } from "./follow";

describe("following the latest version", () => {
  it("stays on the latest when the head moves and nothing was picked", () => {
    expect(viewedVersion(null, 61)).toEqual({ viewing: 61, atHead: true });
    expect(viewedVersion(null, 62)).toEqual({ viewing: 62, atHead: true });
  });

  it("keeps an older version the person picked, even as new saves land", () => {
    const pinned = pinFor(40, 61);
    expect(pinned).toBe(40);
    expect(viewedVersion(pinned, 61)).toEqual({ viewing: 40, atHead: false });
    expect(viewedVersion(pinned, 75)).toEqual({ viewing: 40, atHead: false });
  });

  it("treats picking the latest as following it", () => {
    expect(pinFor(61, 61)).toBeNull();
    expect(pinFor(70, 61)).toBeNull();
    expect(viewedVersion(pinFor(61, 61), 62)).toEqual({ viewing: 62, atHead: true });
  });

  it("never shows a pin past the head", () => {
    expect(viewedVersion(90, 61)).toEqual({ viewing: 61, atHead: true });
  });

  it("notices a version list that is ahead of the loaded head", () => {
    expect(headBehind(112, [{ n: 113 }, { n: 112 }])).toBe(true);
    expect(headBehind(112, [{ n: 112 }])).toBe(false);
    expect(headBehind(1, [])).toBe(false);
  });
});
