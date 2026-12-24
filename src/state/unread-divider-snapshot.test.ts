import { describe, expect, it } from "vitest";
import { initialState, reducer, type AppState, type Bot, type Message } from "./store";

const line = (id: string, role: Message["role"] = "bot"): Message => ({ id, role, kind: "text", text: id, at: 1 });
const messages = [line("you", "user"), line("first-unread"), line("newest")];
const pepper = (lastReadMessageId: string): Bot => ({
  id: "pepper", threadId: "t", name: "Pepper", title: "", description: "", color: "green", notifications: true, unread: false, busy: false,
  messages, activeLeafId: "newest", transcriptStale: true, modelSelection: { instanceId: "i", model: "m" },
  tasks: [{ threadId: "t", title: "Thread", createdAt: 1, busy: false, activity: "idle", unread: false, lastReadMessageId, modelSelection: { instanceId: "i", model: "m" }, approvalMode: "ask" }],
} as Bot);
const snapshot = (state: AppState) => reducer(state, { type: "transcriptSnapshot", threadId: "t", messages, hasMore: false, generation: 0, heldAtStart: [] });

describe("a fresh transcript under a drawn New line", () => {
  it("keeps the line where it was drawn, though opening the chat moved the read cursor past it", () => {
    const state: AppState = { ...initialState, bots: [pepper("newest")], selectedId: "pepper", unreadDivider: { threadId: "t", messageId: "first-unread" } };
    expect(snapshot(state).unreadDivider).toEqual({ threadId: "t", messageId: "first-unread" });
  });

  it("finds the line afresh when the drawn one is no longer in the transcript", () => {
    const state: AppState = { ...initialState, bots: [pepper("you")], selectedId: "pepper", unreadDivider: { threadId: "t", messageId: "gone" } };
    expect(snapshot(state).unreadDivider).toEqual({ threadId: "t", messageId: "first-unread" });
  });
});
