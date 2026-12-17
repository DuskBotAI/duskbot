import { describe, expect, it } from "vitest";

import { failedTurnCause } from "../shared/failed-turn.ts";
import { isErrorRef } from "../shared/failure-plan.ts";
import { failedTurnRow } from "./failed-turn-row.ts";

describe("a failed reply's row", () => {
  it("carries a reference code, logged with its kind and the real cause", () => {
    const lines: string[] = [];
    const tool = failedTurnRow("API Error: 429 {\"type\":\"rate_limit_error\"}", {}, (line) => lines.push(line));
    expect(isErrorRef(tool.errorRef)).toBe(true);
    expect(tool.reason).toBe("rate_limit");
    expect(lines).toEqual([`failed reply ${tool.errorRef}: busy (rate_limit) API Error: 429 {"type":"rate_limit_error"}`]);
  });

  it("keeps a reason it was given, and reads none into a place or a stopped run", () => {
    const quiet = () => {};
    expect(failedTurnRow("took too long", { reason: "timeout" }, quiet).reason).toBe("timeout");
    expect(failedTurnRow("stopped: the same step did nothing three times", { blocker: { kind: "loop" } }, quiet).reason).toBeUndefined();
    expect(failedTurnRow("You've hit your usage limit", { limitResetsAt: Date.now() + 60_000 }, quiet).reason).toBe("usage_limit");
  });

  it("never logs the bot's system prompt an engine echoed back", () => {
    const lines: string[] = [];
    const tool = failedTurnRow("bad request: You are Kai, a personal bot in dusk bot. secret rules follow", {}, (line) => lines.push(line));
    expect(lines[0]).not.toContain("secret rules");
    expect(failedTurnCause(tool.name)).not.toContain("secret rules");
  });

  it("never logs an email address or a key the provider's words carry", () => {
    const lines: string[] = [];
    failedTurnRow("You've hit your weekly limit · resets for ada.lovelace@example.test, key sk-ant-api03-abcdefghijklmnopqrstuvwx", {}, (line) => lines.push(line));
    expect(lines[0]).not.toContain("ada.lovelace@example.test");
    expect(lines[0]).not.toContain("abcdefghijklmnopqrstuvwx");
    expect(lines[0]).toContain("[email]");
  });

  it("carries Google's verify page in its own field, and never logs a link's query", () => {
    const lines: string[] = [];
    const cause = `Please verify your account: https://accounts.google.com/signin/continue?sarp=1&authuser=ada%40example.test ${"x".repeat(700)}`;
    const tool = failedTurnRow(cause, { accountCheck: { url: "https://accounts.google.com/signin/continue" } }, (line) => lines.push(line));
    expect(tool).toMatchObject({ reason: "account_check", verifyUrl: "https://accounts.google.com/signin/continue" });
    expect(lines[0]).not.toContain("authuser");
    expect(lines[0]).not.toContain("sarp=1");
    expect(lines[0]).toContain("https://accounts.google.com/signin/continue");
  });
});
