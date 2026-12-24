import { describe, expect, it, vi } from "vitest";

import { nudgeModelLists } from "./model-lists-fresh";

describe("nudgeModelLists", () => {
  it("asks in the background, at most once per 30 seconds", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true });
    const t0 = 1_000_000_000;
    nudgeModelLists(t0, send);
    nudgeModelLists(t0 + 29_999, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("/api/instances/refresh-models", { method: "POST", body: "{}", background: true });
    nudgeModelLists(t0 + 30_000, send);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("never throws when the server is unreachable", async () => {
    const send = vi.fn().mockRejectedValue(new Error("offline"));
    expect(() => nudgeModelLists(2_000_000_000, send)).not.toThrow();
    await Promise.resolve();
  });
});
