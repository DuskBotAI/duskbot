import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runtimeFrameAction } from "@/state/store";
import type { RuntimeEvent } from "../../shared/runtime-events";
import { CANCEL_TOOL_REPEAT_MS, forgetCancelToolPresses, sendCancelTool } from "./cancel-tool";
import { forgetStops } from "./stop-turn";

const frame = (type: string, turnId: string, threadId = "thread-1") =>
  ({ eventId: `e-${Math.random()}`, provider: "fake", threadId, turnId, createdAt: "", type, ok: true }) as unknown as RuntimeEvent;

const bodies = (api: ReturnType<typeof vi.fn>) => api.mock.calls.map(([path, init]) => [path, JSON.parse(String(init?.body ?? "null"))]);

beforeEach(() => {
  vi.useFakeTimers();
  forgetStops();
  forgetCancelToolPresses();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("sendCancelTool", () => {
  it("names the live turn and the tool item", () => {
    const api = vi.fn().mockResolvedValue({ ok: true, outcome: "cancelled" });
    runtimeFrameAction(frame("turn.started", "turn-1"));
    sendCancelTool(api, { botId: "bot-1", threadId: "thread-1", itemId: "call_wait" }, vi.fn());
    expect(bodies(api)).toEqual([["/api/bots/bot-1/cancel-tool", { threadId: "thread-1", itemId: "call_wait", turnId: "turn-1" }]]);
  });

  it("debounces a repeat press on the same tool", () => {
    const api = vi.fn().mockResolvedValue({ ok: true, outcome: "cancelled" });
    runtimeFrameAction(frame("turn.started", "turn-1"));
    const request = { botId: "bot-1", threadId: "thread-1", itemId: "call_wait" };
    sendCancelTool(api, request, vi.fn());
    vi.advanceTimersByTime(CANCEL_TOOL_REPEAT_MS - 1);
    sendCancelTool(api, request, vi.fn());
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("takes a later deliberate cancel on the same tool", () => {
    const api = vi.fn().mockResolvedValue({ ok: true, outcome: "cancelled" });
    runtimeFrameAction(frame("turn.started", "turn-1"));
    const request = { botId: "bot-1", threadId: "thread-1", itemId: "call_wait" };
    sendCancelTool(api, request, vi.fn());
    vi.advanceTimersByTime(CANCEL_TOOL_REPEAT_MS);
    sendCancelTool(api, request, vi.fn());
    expect(api).toHaveBeenCalledTimes(2);
  });
});
