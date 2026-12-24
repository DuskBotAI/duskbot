// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/state/api";
import { FeedbackPage, feedbackPlatform } from "./FeedbackPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement, root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const from = { origin: "https://preview.dusk.bot", email: "dana@qa.dusk.test", platform: feedbackPlatform("ios") };
const q = <T extends Element>(selector: string) => document.querySelector<T>(selector);

function type(text: string) {
  const field = q<HTMLTextAreaElement>("[data-feedback-text]")!;
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  act(() => { set.call(field, text); field.dispatchEvent(new Event("input", { bubbles: true })); });
}

describe("the phone's Give feedback page", () => {
  it("sends the words with the phone's account service and says it went", async () => {
    const send = vi.fn(async () => ({ id: "dr-abcdefghjk" }));
    const onDone = vi.fn();
    act(() => root.render(createElement(FeedbackPage, { from, onDone, send })));
    expect(q<HTMLButtonElement>("[data-feedback-send]")!.disabled).toBe(true);
    type("  The share sheet is great  ");
    await act(async () => { q<HTMLButtonElement>("[data-feedback-send]")!.click(); });
    expect(send).toHaveBeenCalledWith("The share sheet is great", [], from);
    expect(q("[data-feedback-sent]")?.textContent).toBe("Sent. Thanks for telling us.");
    act(() => q<HTMLButtonElement>("[data-feedback-done]")!.click());
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("keeps the words and says why when it didn't send", async () => {
    const send = vi.fn(async () => { throw new ApiError("status 404", 404, {}); });
    act(() => root.render(createElement(FeedbackPage, { from, onDone: () => {}, send })));
    type("Broken");
    await act(async () => { q<HTMLButtonElement>("[data-feedback-send]")!.click(); });
    expect(q('[role="alert"]')?.textContent).toContain("too old to take feedback");
    expect(q<HTMLTextAreaElement>("[data-feedback-text]")!.value).toBe("Broken");
  });

  it("keeps what was typed when Back closes it, and brings it back on reopening", async () => {
    const onDone = vi.fn();
    act(() => root.render(createElement(FeedbackPage, { from, onDone, send: vi.fn(async () => ({ id: "dr-abcdefghjk" })) })));
    type("Half a thought");
    act(() => root.render(createElement("div")));
    act(() => root.render(createElement(FeedbackPage, { from, onDone, send: vi.fn(async () => ({ id: "dr-abcdefghjk" })) })));
    expect(q<HTMLTextAreaElement>("[data-feedback-text]")!.value).toBe("Half a thought");
    await act(async () => { q<HTMLButtonElement>("[data-feedback-send]")!.click(); });
    act(() => root.render(createElement("div")));
    act(() => root.render(createElement(FeedbackPage, { from, onDone, send: vi.fn(async () => ({ id: "dr-abcdefghjk" })) })));
    expect(q<HTMLTextAreaElement>("[data-feedback-text]")!.value).toBe("");
  });
});
