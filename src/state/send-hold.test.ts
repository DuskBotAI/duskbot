import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterSendMotion, holdUpdatesFor, releaseSendHold, resetSendHold } from "./send-hold";

describe("updates while a send moves", () => {
  beforeEach(() => { vi.useFakeTimers(); resetSendHold(); });
  afterEach(() => { resetSendHold(); vi.useRealTimers(); });

  it("run at once when no send is moving", () => {
    const run = vi.fn();
    afterSendMotion(run);
    expect(run).toHaveBeenCalledOnce();
  });

  it("wait for the move to land, then run in the order they came, together", () => {
    const order: string[] = [];
    holdUpdatesFor(300);
    afterSendMotion(() => order.push("echo"));
    afterSendMotion(() => order.push("working"));
    vi.advanceTimersByTime(299);
    expect(order).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(order).toEqual(["echo", "working"]);
  });

  it("all run at once when a fresh snapshot is on its way", () => {
    const run = vi.fn();
    holdUpdatesFor(300);
    afterSendMotion(run);
    releaseSendHold();
    expect(run).toHaveBeenCalledOnce();
  });

  it("a held update that throws does not keep the rest from running", () => {
    const after = vi.fn();
    holdUpdatesFor(50);
    afterSendMotion(() => { throw new Error("bad frame"); });
    afterSendMotion(after);
    const microtasks = vi.spyOn(globalThis, "queueMicrotask").mockImplementation(() => {});
    vi.advanceTimersByTime(50);
    microtasks.mockRestore();
    expect(after).toHaveBeenCalledOnce();
  });
});
