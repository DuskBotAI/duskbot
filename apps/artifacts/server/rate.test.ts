import { describe, expect, it } from "vitest";
import { createLimiter, RATE_LIMITS, type RateStore } from "./rate.ts";

const HOUR = 3_600_000;

function memoryStore() {
  const counts = new Map<string, { n: number; endsAt: Date }>();
  const store: RateStore = async (id, windowEndsAt) => {
    const window = counts.get(id) ?? { n: 0, endsAt: windowEndsAt };
    window.n++;
    counts.set(id, window);
    return window.n;
  };
  return { store, counts };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe("rate limits", () => {
  it("counts a fixed window, and the next window starts afresh", () => {
    const clock = { now: 10 * HOUR + 5 };
    const limiter = createLimiter(() => clock.now);
    for (let i = 0; i < RATE_LIMITS.lookups.max; i++) expect(limiter.hit("lookups", "acct_1")).toBe(true);
    expect(limiter.hit("lookups", "acct_1")).toBe(false);
    expect(limiter.hit("lookups", "acct_2")).toBe(true);
    clock.now = 11 * HOUR;
    expect(limiter.hit("lookups", "acct_1")).toBe(true);
  });

  it("keeps its counts in the store, so a new process refuses what the last one counted", async () => {
    const clock = { now: 10 * HOUR + 5 };
    const { store, counts } = memoryStore();
    const before = createLimiter(() => clock.now, store);
    for (let i = 0; i < RATE_LIMITS.lookups.max; i++) before.hit("lookups", "acct_1");
    await settle();
    expect([...counts.entries()]).toEqual([[`lookups|acct_1|${10 * HOUR}`, { n: RATE_LIMITS.lookups.max, endsAt: new Date(11 * HOUR) }]]);
    const after = createLimiter(() => clock.now, store);
    expect(after.hit("lookups", "acct_1")).toBe(true);
    await settle();
    expect(after.hit("lookups", "acct_1")).toBe(false);
    expect(after.hit("lookups", "acct_2")).toBe(true);
  });

  it("still limits from memory, and logs, while the store fails", async () => {
    const lines: string[] = [];
    const limiter = createLimiter(() => 5, async () => { throw new Error("down"); }, line => lines.push(line));
    for (let i = 0; i < RATE_LIMITS.signIns.max; i++) expect(limiter.hit("signIns", "ip")).toBe(true);
    expect(limiter.hit("signIns", "ip")).toBe(false);
    await settle();
    expect(lines[0]).toBe("rate: counting a hit in the store failed (down)");
  });
});
