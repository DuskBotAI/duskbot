import { describe, expect, it, vi } from "vitest";
import type { ContextAction } from "./ContextMenu";
import { rowSwipes, SWIPE_ARM, swipeRowAction, swipeRowOffset } from "./HomeRowSwipe";

const action = (key: string): ContextAction => ({ key, label: key, onSelect: vi.fn() });
const both = rowSwipes([action("pin"), action("unread"), action("profile")]);

describe("swiping a chat on Home", () => {
  it("marks it read or unread to the right and pins it to the left", () => {
    expect(swipeRowAction(SWIPE_ARM, SWIPE_ARM, both)?.key).toBe("unread");
    expect(swipeRowAction(-SWIPE_ARM, SWIPE_ARM, both)?.key).toBe("pin");
    expect(rowSwipes([action("read")]).right?.key).toBe("read");
  });

  it("does nothing on a short pull, or once the finger pulls back", () => {
    expect(swipeRowAction(SWIPE_ARM - 1, SWIPE_ARM - 1, both)).toBeUndefined();
    expect(swipeRowAction(110, 130, both)).toBeUndefined();
    expect(swipeRowAction(125, 130, both)?.key).toBe("unread");
  });

  it("follows the finger until it arms, then resists, and barely gives where there is no action", () => {
    expect(swipeRowOffset(50, both)).toBe(50);
    expect(swipeRowOffset(-50, both)).toBe(-50);
    const past = swipeRowOffset(SWIPE_ARM + 60, both);
    expect(past).toBeGreaterThan(SWIPE_ARM);
    expect(past).toBeLessThan(SWIPE_ARM + 60);
    expect(swipeRowOffset(200, rowSwipes([action("profile")]))).toBeLessThan(24);
  });
});
