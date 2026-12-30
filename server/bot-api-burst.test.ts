import { describe, expect, it } from "vitest";

import { BOT_API_RATE_LIMIT, BotApiManager, hashBotApiKey } from "./bot-api.ts";

const MAX_ATTEMPTS = 200;

function harness() {
  const manager = new BotApiManager();
  manager.enable("b1");
  return manager;
}

describe("bot API burst and backpressure", () => {
  it("enforces the per-minute rate limit and a separate bot's key is unaffected", () => {
    const manager = harness();
    for (let i = 0; i < BOT_API_RATE_LIMIT; i += 1) expect(manager.admit("b1")).toBe(true);
    expect(manager.admit("b1")).toBe(false); // 11th in the same minute is refused
    expect(manager.admit("b2")).toBe(true); // another bot has its own minute
  });

  it("collapses repeated refusals of the same status into one burst row with repeats", () => {
    const manager = harness();
    const first = manager.recordRefused("b1", 401, "Invalid key");
    const second = manager.recordRefused("b1", 401, "Invalid key");
    expect(second).toBe(first); // same row, not a new one
    expect(first.repeats).toBe(2);
    const attempts = manager.listAttempts("b1");
    expect(attempts).toHaveLength(1);
    expect(attempts[0]!.repeats).toBe(2);
  });

  it("starts a new row when the refused status changes", () => {
    const manager = harness();
    manager.recordRefused("b1", 401, "Invalid key");
    const attempts = manager.listAttempts("b1");
    const firstId = attempts[0]!.id;
    manager.recordRefused("b1", 403, "Forbidden");
    const updated = manager.listAttempts("b1");
    expect(updated).toHaveLength(2);
    expect(updated[0]!.id).toBe(firstId);
    expect(updated[1]!.id).not.toBe(firstId);
  });

  it("evicts the oldest attempt once a bot passes MAX_ATTEMPTS", () => {
    const manager = harness();
    // Alternate statuses so each refusal creates a distinct row (same status collapses into repeats).
    for (let i = 0; i < MAX_ATTEMPTS + 150; i += 1) {
      manager.recordRefused("b1", i % 2 === 0 ? 401 : 403, `refusal ${i}`);
    }
    const attempts = manager.listAttempts("b1");
    expect(attempts.length).toBeLessThanOrEqual(MAX_ATTEMPTS);
    expect(attempts[attempts.length - 1]!.reason).toBe(`refusal ${MAX_ATTEMPTS + 149}`);
  });

  it("keeps the bot's key hashed and never returns it", () => {
    const manager = harness();
    const status = manager.status("b1");
    expect(status.keyHash).toBeUndefined();
    expect(hashBotApiKey("does-not-matter")).not.toBe(status.keyHash);
  });
});
