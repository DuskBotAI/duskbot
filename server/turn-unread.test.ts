import { describe, expect, it } from "vitest";
import { turnEndsUnread } from "./turn-unread.ts";

const turn = { reply: "Booked the table for 8.", routineReportThread: null, ranInItsChat: false, quietInItsChat: false, internal: false, reviewAnswer: false, passedQuietly: false };

describe("turnEndsUnread", () => {
  it("marks a chat unread when its turn says something new", () => {
    expect(turnEndsUnread(turn)).toBe(true);
    expect(turnEndsUnread({ ...turn, routineReportThread: "t1", ranInItsChat: true })).toBe(true);
  });

  it("leaves it read when the only reply is one the chat hides", () => {
    expect(turnEndsUnread({ ...turn, reply: "NOTHING NEW" })).toBe(false);
    expect(turnEndsUnread({ ...turn, reply: "**(pass)**" })).toBe(false);
    expect(turnEndsUnread({ ...turn, reply: "Nothing new here, but I archived 3 newsletters." })).toBe(true);
  });

  it("keeps the earlier rules: quiet runs, internal turns and runs reported elsewhere", () => {
    expect(turnEndsUnread({ ...turn, passedQuietly: true })).toBe(false);
    expect(turnEndsUnread({ ...turn, internal: true })).toBe(false);
    expect(turnEndsUnread({ ...turn, internal: true, reviewAnswer: true })).toBe(true);
    expect(turnEndsUnread({ ...turn, routineReportThread: "t1", ranInItsChat: true, quietInItsChat: true })).toBe(false);
    expect(turnEndsUnread({ ...turn, routineReportThread: "t2", ranInItsChat: false })).toBe(false);
  });
});
