import { describe, expect, it } from "vitest";

import { rememberStart, type SessionPreloads } from "./claude-preload.ts";

describe("the launches a Claude driver remembers", () => {
  it("keeps the latest thousand threads, a relaunched thread counting as latest", () => {
    const starts = new Map<string, SessionPreloads>();
    const started = (sessionId: string): SessionPreloads => ({ sessionId, browser: true, computer: false });
    for (let i = 0; i < 1_000; i++) rememberStart(starts, `t${i}`, started(`s${i}`));
    rememberStart(starts, "t0", started("s0-again"));
    rememberStart(starts, "t-new", started("s-new"));
    expect(starts.size).toBe(1_000);
    expect(starts.has("t1")).toBe(false);
    expect(starts.get("t0")?.sessionId).toBe("s0-again");
    expect(starts.get("t-new")?.sessionId).toBe("s-new");
  });
});
