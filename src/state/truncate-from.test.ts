import { describe, expect, it } from "vitest";

import { initialState, reducer, visibleMessages, type AppState, type Message } from "./store";

const root: Message = { id: "root", role: "bot", kind: "text", text: "Ready", at: 1, parentId: null };
const question: Message = { id: "q1", role: "user", kind: "text", text: "first try", at: 2, parentId: root.id };
const answer: Message = { id: "a1", role: "bot", kind: "text", text: "old answer", at: 3, parentId: question.id };
const bot = {
  id: "bot",
  threadId: "thread",
  name: "Scout",
  title: "",
  description: "",
  notifications: false,
  unread: false,
  color: "green" as const,
  modelSelection: { instanceId: "fake", model: "fixture" },
  messages: [root, question, answer],
  activeLeafId: answer.id,
};

const conversation = (): AppState => ({
  ...initialState,
  bots: [bot],
});

describe("truncateFrom", () => {
  it("hides this message and everything after it", () => {
    const start = conversation();
    const truncated = reducer(start, {
      type: "truncateFrom", botId: bot.id, threadId: bot.threadId, messageId: question.id,
    });
    expect(visibleMessages(truncated.bots[0]!).map((message) => message.id)).toEqual([root.id]);
    expect(truncated.bots[0]?.activeLeafId).toBe(root.id);
    expect(truncated.bots[0]?.messages).toEqual(start.bots[0]?.messages);

    const cleared = reducer({
      ...start,
      bots: [{ ...start.bots[0]!, pinnedMessageId: answer.id }],
    }, { type: "truncateFrom", botId: bot.id, threadId: bot.threadId, messageId: question.id });
    expect(cleared.bots[0]?.pinnedMessageId).toBe("");

    const first = reducer(start, {
      type: "truncateFrom", botId: bot.id, threadId: bot.threadId, messageId: root.id,
    });
    expect(first).toBe(start);
    expect(visibleMessages({ messages: bot.messages, activeLeafId: null }).map((message) => message.id)).toEqual([root.id, question.id, answer.id]);
  });
});
