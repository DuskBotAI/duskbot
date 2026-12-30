// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { homeRowLabel } from "./HomeScreen";

describe("a home row read by a screen reader", () => {
  it("says an unread chat is unread and still reads its newest line", () => {
    expect(homeRowLabel("Nova", { unread: true, waiting: false, at: 0, preview: "the lease is signed" })).toBe("Nova, unread, the lease is signed");
  });

  it("leaves a read row to read its own text", () => {
    expect(homeRowLabel("Nova", { unread: false, waiting: false, at: 0, preview: "hi" })).toBeUndefined();
  });
});
