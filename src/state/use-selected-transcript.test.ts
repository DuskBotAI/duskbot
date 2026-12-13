import { expect, it } from "vitest";

import { bulkRetryDelay, recentFirst } from "./use-selected-transcript";

it("backs off after a failed bulk read instead of asking again every three seconds", () => {
  expect([1, 2, 3, 4, 5, 9].map(bulkRetryDelay)).toEqual([3_000, 6_000, 12_000, 24_000, 30_000, 30_000]);
});
it("reads unread chats in the background before the more recent ones", () => {
  const owner = (id: string, at: number, unread = false) => ({ id, threadId: id, unread, messages: [{ id: `${id}-m`, role: "bot", kind: "text", text: "", at }] });
  const state = { bots: [owner("old-unread", 1, true), owner("newest", 9), owner("middle", 5)], groups: [] } as unknown as Parameters<typeof recentFirst>[0];
  expect(recentFirst(state, ["newest", "middle", "old-unread"])).toEqual(["old-unread", "newest", "middle"]);
});
