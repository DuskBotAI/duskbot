// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/state/api", async (importOriginal) => ({ ...await importOriginal<typeof import("@/state/api")>(), api }));

const { FEEDBACK_HISTORY_KEY, FEEDBACK_HISTORY_MAX, readFeedbackHistory, rememberSentFeedback } = await import("./feedback-history");
const { sendFeedback } = await import("./feedback-sheet");
const { ApiError } = await import("@/state/api");
const { FeedbackHistoryRows } = await import("@/components/FeedbackHistory");
const { SentFeedbackPage } = await import("@/mobile/sheets/SentFeedbackPage");

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  api.mockReset();
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("sent feedback", () => {
  it("starts empty and ignores anything in storage that is not a sent message", () => {
    expect(readFeedbackHistory()).toEqual([]);
    localStorage.setItem(FEEDBACK_HISTORY_KEY, "not json");
    expect(readFeedbackHistory()).toEqual([]);
    localStorage.setItem(FEEDBACK_HISTORY_KEY, JSON.stringify([{ id: "a", text: "hi", at: 5, images: 0 }, { id: 3 }, null, "x"]));
    expect(readFeedbackHistory()).toEqual([{ id: "a", text: "hi", at: 5, images: 0 }]);
  });

  it("keeps the newest first, once per message, and only the latest fifty", () => {
    rememberSentFeedback({ id: "one", text: "first", at: 1_000, images: 0 });
    rememberSentFeedback({ id: "two", text: "second", at: 2_000, images: 2 });
    rememberSentFeedback({ id: "two", text: "second", at: 2_000, images: 2 });
    expect(readFeedbackHistory().map((entry) => entry.id)).toEqual(["two", "one"]);
    for (let i = 0; i < FEEDBACK_HISTORY_MAX + 5; i++) rememberSentFeedback({ id: `n${i}`, text: "more", at: 3_000 + i, images: 0 });
    const kept = readFeedbackHistory();
    expect(kept).toHaveLength(FEEDBACK_HISTORY_MAX);
    expect(kept[0]!.id).toBe(`n${FEEDBACK_HISTORY_MAX + 4}`);
  });

  it("remembers what Give feedback sent, with secrets taken out as they were for the team, and nothing that failed", async () => {
    vi.setSystemTime(new Date(2026, 11, 3, 14, 5));
    api.mockResolvedValueOnce({ id: "fb_1" });
    await sendFeedback("the sidebar jumps\nkey sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789", [], { email: "me@example.test" });
    const [sent] = readFeedbackHistory();
    expect(sent).toMatchObject({ id: "fb_1", at: new Date(2026, 11, 3, 14, 5).getTime(), images: 0 });
    expect(sent!.text).toContain("the sidebar jumps\n");
    expect(sent!.text).not.toContain("abcdefghijklmnopqrstuvwxyz0123456789");

    api.mockRejectedValueOnce(new ApiError("Write what happened.", 400, {}));
    await expect(sendFeedback("too much", [], { email: "me@example.test" })).rejects.toThrow();
    expect(readFeedbackHistory()).toHaveLength(1);
    vi.useRealTimers();
  });

  it("shows each message with when it went and how many pictures it had, in Settings and on the phone", () => {
    rememberSentFeedback({ id: "one", text: "first\nline two", at: new Date(2026, 10, 30, 9, 41).getTime(), images: 0 });
    rememberSentFeedback({ id: "two", text: "second", at: new Date(2026, 11, 2, 18, 3).getTime(), images: 2 });
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    flushSync(() => root.render(createElement(FeedbackHistoryRows, { entries: readFeedbackHistory() })));
    const rows = [...host.querySelectorAll("[data-feedback-history-entry]")];
    expect(rows.map((row) => row.querySelector("p")!.textContent)).toEqual(["second", "first\nline two"]);
    expect(rows[0]!.querySelector("time")!.textContent).toMatch(/Dec 2, 2026.*6:03.*· 2 images$/);
    expect(rows[1]!.querySelector("time")!.textContent).not.toContain("image");

    flushSync(() => root.render(createElement(SentFeedbackPage, { onClose: () => {} })));
    expect([...document.querySelectorAll("[data-feedback-history-entry] p")].map((p) => p.textContent)).toEqual(["second", "first\nline two"]);
    flushSync(() => root.unmount());
  });
});
