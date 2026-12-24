// @vitest-environment happy-dom
import { createElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { CHAT_ERROR_CLEAR_MS, errorWaitsForFix, isNoAiRefusal, refusalConnects, refusalFoundAi, useChatErrorClear } from "./chat-error";

function Harness({ error, clear }: { error: string | null; clear: () => void }) {
  useChatErrorClear(error, clear);
  return null;
}

describe("useChatErrorClear", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("clears a chat error once, after the shared delay", () => {
    const clear = vi.fn();
    act(() => { root.render(createElement(Harness, { error: "no images", clear })); });
    act(() => { vi.advanceTimersByTime(CHAT_ERROR_CLEAR_MS - 1); });
    expect(clear).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(clear).toHaveBeenCalledOnce();
  });

  it("restarts the delay when a new error replaces the current one", () => {
    const clear = vi.fn();
    act(() => { root.render(createElement(Harness, { error: "first", clear })); });
    act(() => { vi.advanceTimersByTime(CHAT_ERROR_CLEAR_MS - 1); });
    act(() => { root.render(createElement(Harness, { error: "second", clear })); });
    act(() => { vi.advanceTimersByTime(CHAT_ERROR_CLEAR_MS - 1); });
    expect(clear).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(clear).toHaveBeenCalledOnce();
  });

  it("keeps a send the server turned down for a setting until it is fixed or closed", () => {
    const clear = vi.fn();
    act(() => { root.render(createElement(Harness, { error: 'provider instance "gw" is unavailable: pick another model in settings', clear })); });
    act(() => { vi.advanceTimersByTime(CHAT_ERROR_CLEAR_MS * 10); });
    expect(clear).not.toHaveBeenCalled();
    expect(errorWaitsForFix("Your plan includes 3 bots")).toBe(true);
    expect(errorWaitsForFix("Connect an AI first")).toBe(false);
    expect(errorWaitsForFix("no images")).toBe(false);
  });

  it("does not clear after the error is already gone", () => {
    const clear = vi.fn();
    act(() => { root.render(createElement(Harness, { error: "first", clear })); });
    act(() => { root.render(createElement(Harness, { error: null, clear })); });
    act(() => { vi.advanceTimersByTime(CHAT_ERROR_CLEAR_MS); });
    expect(clear).not.toHaveBeenCalled();
  });

  it("stays quiet when there is no error", () => {
    const clear = vi.fn();
    act(() => { root.render(createElement(Harness, { error: null, clear })); });
    act(() => { vi.advanceTimersByTime(CHAT_ERROR_CLEAR_MS); });
    expect(clear).not.toHaveBeenCalled();
  });
});

describe("a send no AI could take", () => {
  it("offers to connect one only when no AI was found and the person can connect it", () => {
    const none = new ApiError("Connect an AI first, so bots can answer.", 409, { code: "no_ai", connect: true });
    const found = new ApiError("Claude is on this computer", 409, { code: "no_ai", found: { instanceId: "claude", name: "Claude" } });
    const member = new ApiError("The owner needs to connect an AI", 409, { code: "no_ai" });
    expect([none, found, member].map(isNoAiRefusal)).toEqual([true, true, true]);
    expect(refusalConnects(none)).toBe(true);
    expect(refusalConnects(found)).toBe(false);
    expect(refusalConnects(member)).toBe(false);
    expect(refusalFoundAi(found)).toEqual({ instanceId: "claude", name: "Claude" });
  });
});
