import { describe, expect, it } from "vitest";
import { emptyCheckFields, privacyDisclosure } from "../../shared/check-extract.ts";
import { CheckExtractionStore } from "./store.ts";

describe("CheckExtractionStore", () => {
  it("holds opaque ids scoped to bot+thread with TTL", () => {
    let now = 1_000;
    const store = new CheckExtractionStore({ ttlMs: 100, now: () => now });
    const row = store.put({
      botId: "bot-a",
      threadId: "thread-a",
      fields: emptyCheckFields(),
      confidence: {},
      source_image: "checks/a.png",
      ocr: { ran: false, reason: "ocr_off" },
      privacy: privacyDisclosure("cloud", "workersai")!,
    });
    expect(store.peek({ id: row.id, botId: "bot-a", threadId: "thread-a" })?.id).toBe(row.id);
    expect(store.peek({ id: row.id, botId: "bot-b", threadId: "thread-a" })).toBeNull();
    expect(store.peek({ id: row.id, botId: "bot-a", threadId: "thread-b" })).toBeNull();
    now = 1_200;
    expect(store.peek({ id: row.id, botId: "bot-a", threadId: "thread-a" })).toBeNull();
  });
});
