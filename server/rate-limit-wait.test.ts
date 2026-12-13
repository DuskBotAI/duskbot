import { describe, expect, it } from "vitest";

import type { RuntimeEvent } from "../shared/runtime-events.ts";
import { EventBus } from "./harness/bus.ts";
import { makeFakeDriver } from "./testing/fake-driver.ts";
import { createRateLimitWaits, isRateLimitFailure, RATE_LIMIT_FIRST_WAIT_MS, RATE_LIMIT_MAX_WAIT_MS } from "./rate-limit-wait.ts";

const START = Date.parse("2026-12-05T10:00:00Z");
const MINUTE = 60_000;

const error = (message: string, extra: Partial<Extract<RuntimeEvent, { type: "runtime.error" }>> = {}): RuntimeEvent =>
  ({ eventId: "e", provider: "fake", threadId: "t1", createdAt: new Date(START).toISOString(), type: "runtime.error", message, ...extra }) as RuntimeEvent;
const completed = (ok: boolean): RuntimeEvent =>
  ({ eventId: "c", provider: "fake", threadId: "t1", createdAt: new Date(START).toISOString(), type: "turn.completed", ok, stopReason: null, cost: null }) as RuntimeEvent;

describe("a provider's rate limit", () => {
  it("reads as one in every engine's words, and never an account out of credit or a plan's usage limit", () => {
    for (const text of ["MiniMax hit a rate limit (HTTP 429; MiniMax says: \"rate limit exceeded\"). Wait a minute, then run it again.",
      "upstream HTTP 429: Too Many Requests", "API Error: 429 {\"type\":\"error\",\"error\":{\"type\":\"rate_limit_error\"}}", "Pi hit a rate limit."]) expect(isRateLimitFailure(text), text).toBe(true);
    for (const text of ["upstream HTTP 402: Payment Required", "upstream HTTP 429: insufficient balance", "You've hit your weekly limit · resets 3pm",
      "upstream HTTP 429: You exceeded your current quota (insufficient_quota)", "upstream HTTP 500: Internal Server Error", ""]) expect(isRateLimitFailure(text), text).toBe(false);
  });

  it("is waited out on its engine: a minute, then twice as long with each one in a row, up to the cap, from the start again once a turn works", () => {
    let now = START;
    const waits = createRateLimitWaits({ now: () => now });
    const seen: number[] = [];
    for (let refusal = 0; refusal < 7; refusal += 1) {
      const marked = waits.mark("minimax", error("upstream HTTP 429: Too Many Requests")) as Extract<RuntimeEvent, { type: "runtime.error" }>;
      expect(marked.limit).toBe("engine");
      seen.push(marked.limitResetsAt! - now);
      expect(waits.until("minimax")).toBe(marked.limitResetsAt);
      expect(waits.until("claude")).toBeNull();
      now = marked.limitResetsAt! + 1;
      expect(waits.until("minimax")).toBeNull();
    }
    expect(seen).toEqual([1, 2, 4, 8, 15, 15, 15].map((minutes) => minutes * MINUTE));
    expect(seen[0]).toBe(RATE_LIMIT_FIRST_WAIT_MS);
    expect(Math.max(...seen)).toBe(RATE_LIMIT_MAX_WAIT_MS);
    waits.mark("minimax", completed(false));
    expect((waits.mark("minimax", error("Too Many Requests")) as any).limitResetsAt - now).toBe(RATE_LIMIT_MAX_WAIT_MS);
    waits.mark("minimax", completed(true));
    expect((waits.mark("minimax", error("Too Many Requests")) as any).limitResetsAt - now).toBe(RATE_LIMIT_FIRST_WAIT_MS);
  });

  it("honours the wait the provider names, whether the driver read its Retry-After or the words carry it, and holds the engine for it", () => {
    const waits = createRateLimitWaits({ now: () => START });
    expect(waits.mark("or", error("upstream HTTP 429: Rate limit reached", { limit: "engine", limitResetsAt: START + 90_000 }))).toMatchObject({ limit: "engine", limitResetsAt: START + 90_000 });
    expect(waits.until("or")).toBe(START + 90_000);
    expect(waits.mark("groq", error("429 Too Many Requests. Please try again in 20s."))).toMatchObject({ limit: "engine", limitResetsAt: START + 20_000 });
    expect(waits.mark("pi", error("HTTP 429 retry-after: 7"))).toMatchObject({ limit: "engine", limitResetsAt: START + 7_000 });
    expect(waits.until("pi")).toBe(START + 7_000);
  });

  it("counts the refusals of one wait as one: three bots meeting the limit together wait a minute, not 1, 2 and 4", () => {
    let now = START;
    const waits = createRateLimitWaits({ now: () => now });
    const resets = [0, 5_000, 20_000].map((after) => { now = START + after; return (waits.mark("minimax", error("HTTP 429 Too Many Requests")) as any).limitResetsAt; });
    expect(resets).toEqual([START + MINUTE, START + MINUTE, START + MINUTE]);
    now = START + MINUTE + 1;
    expect((waits.mark("minimax", error("HTTP 429 Too Many Requests")) as any).limitResetsAt).toBe(now + 2 * MINUTE);
    now += 30_000;
    expect((waits.mark("minimax", error("HTTP 429 retry-after: 300")) as any).limitResetsAt, "a longer wait named within one stretch extends it").toBe(now + 300_000);
  });

  it("lets the person's own message try at once, a refusal of it counting as the next in the row, and keeps one stretch for notices", () => {
    let now = START;
    const waits = createRateLimitWaits({ now: () => now });
    expect(waits.stretchEnd("minimax")).toBeNull();
    waits.mark("minimax", error("HTTP 429 Too Many Requests"));
    expect(waits.stretchEnd("minimax")).toBe(START + MINUTE + 60 * MINUTE);
    now += 10_000;
    waits.release("minimax");
    expect(waits.until("minimax")).toBeNull();
    expect((waits.mark("minimax", error("HTTP 429 Too Many Requests")) as any).limitResetsAt).toBe(now + 2 * MINUTE);
    waits.mark("minimax", completed(true));
    expect(waits.stretchEnd("minimax")).toBeNull();
  });

  it("waits a turn out until the engine is free, and lets it go no further once it is no longer wanted", async () => {
    let now = START;
    const slept: number[] = [];
    const waits = createRateLimitWaits({ now: () => now, sleep: async (ms) => { slept.push(ms); now += ms; } });
    expect(await waits.waitOut("minimax", () => true)).toBe(true);
    expect(slept).toEqual([]);
    waits.mark("minimax", error("HTTP 429 retry-after: 3"));
    expect(await waits.waitOut("minimax", () => true)).toBe(true);
    expect(slept).toEqual([1_000, 1_000, 1_000]);
    waits.mark("minimax", error("HTTP 429 retry-after: 3"));
    let wanted = 2;
    expect(await waits.waitOut("minimax", () => wanted-- > 0)).toBe(false);
  });

  it("leaves alone what is not its to time: 402, a usage limit, a tool's own failure, a sign-in, a model's limit, any other error", () => {
    const waits = createRateLimitWaits({ now: () => START });
    const untouched = [
      error("upstream HTTP 402: Payment Required"),
      error("This Claude account has reached its usage limit", { limit: "engine" }),
      error("The GitHub tool hit a rate limit (HTTP 429)", { partial: true }),
      error("HTTP 429 Too Many Requests", { setup: true }),
      error("HTTP 429 Too Many Requests", { limit: "model" }),
      error("upstream HTTP 500: Internal Server Error"),
      completed(false),
    ];
    for (const event of untouched) expect(waits.mark("minimax", event)).toBe(event);
    expect(waits.mark(undefined, error("HTTP 429"))).toEqual(error("HTTP 429"));
    expect(waits.until("minimax")).toBeNull();
  });

  it("reaches every listener of the bus, for any engine's adapter, with the limit facts", async () => {
    const fake = makeFakeDriver();
    await fake.driver.create({ instanceId: "minimax", displayName: undefined, environment: {}, enabled: true, config: {} });
    const { instance, emit } = fake.created.get("minimax")!;
    const waits = createRateLimitWaits({ now: () => START });
    const gated: RuntimeEvent[] = [];
    const bus = new EventBus(async () => {}, (event) => { gated.push(event); return false; }, { mark: (id, event) => waits.mark(id, event) });
    bus.attach([instance]);
    const seen: RuntimeEvent[] = [];
    bus.subscribe((event) => seen.push(event));
    emit(error("MiniMax hit a rate limit (HTTP 429). Wait a minute, then run it again."));
    const expected = { type: "runtime.error", providerInstanceId: "minimax", limit: "engine", limitResetsAt: START + MINUTE };
    expect(gated).toEqual([expect.objectContaining(expected)]);
    expect(seen).toEqual([expect.objectContaining(expected)]);
    expect(waits.until("minimax")).toBe(START + MINUTE);
    await bus.flush();
  });
});
