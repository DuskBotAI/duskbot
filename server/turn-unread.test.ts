import { describe, expect, it } from "vitest";
import { failedTurnTool } from "../shared/failed-turn.ts";
import { turnEndsUnread, turnShows } from "./turn-unread.ts";

const turn = { shows: true, routineReportThread: null, ranInItsChat: false, quietInItsChat: false, internal: false, reviewAnswer: false, passedQuietly: false };
const ask = { role: "user", kind: "text", at: 1, text: "Watch my inbox" };
const bot = (text: string, at = 3) => ({ role: "bot", kind: "text", at, text });

describe("turnShows", () => {
  it("counts a turn whose last text the chat hides as showing what came before it", () => {
    expect(turnShows([ask, bot("Archived 3 newsletters."), bot("NOTHING NEW", 4)], 2, "NOTHING NEW")).toBe(true);
  });

  it("counts a turn that only added rows the chat hides as showing nothing", () => {
    const digest = { role: "bot", kind: "digest", at: 5, text: "[digest] · reply: NOTHING NEW" };
    const step = { role: "bot", kind: "activity", at: 4, tool: { name: "Bash" } };
    expect(turnShows([ask, step, bot("**(pass)**"), digest], 2, "(pass)")).toBe(false);
    expect(turnShows([ask, bot("Earlier reply", 0.5), bot("NOTHING NEW")], 2, "NOTHING NEW")).toBe(false);
  });

  it("counts a failure card, an attachment, or any other card", () => {
    expect(turnShows([ask, { role: "bot", kind: "activity", at: 3, tool: failedTurnTool("the engine crashed") }], 2, "")).toBe(true);
    expect(turnShows([ask, { role: "bot", kind: "text", at: 3, text: "", attachments: [{}] }], 2, "")).toBe(true);
    expect(turnShows([ask, { role: "bot", kind: "options", at: 3 }], 2, "")).toBe(true);
  });

  it("reads the rows after the person's last message when the start is unknown, and the reply when no row landed", () => {
    expect(turnShows([bot("NOTHING NEW", 0), ask, bot("Done.")], undefined, "Done.")).toBe(true);
    expect(turnShows([ask], 2, "Done.")).toBe(true);
    expect(turnShows([ask], 2, "NOTHING NEW")).toBe(false);
  });
});

describe("turnEndsUnread", () => {
  it("marks a chat unread only when the turn shows something new", () => {
    expect(turnEndsUnread(turn)).toBe(true);
    expect(turnEndsUnread({ ...turn, shows: false })).toBe(false);
    expect(turnEndsUnread({ ...turn, routineReportThread: "t1", ranInItsChat: true })).toBe(true);
  });

  it("keeps the earlier rules: quiet runs, internal turns and runs reported elsewhere", () => {
    expect(turnEndsUnread({ ...turn, passedQuietly: true })).toBe(false);
    expect(turnEndsUnread({ ...turn, internal: true })).toBe(false);
    expect(turnEndsUnread({ ...turn, internal: true, reviewAnswer: true })).toBe(true);
    expect(turnEndsUnread({ ...turn, routineReportThread: "t1", ranInItsChat: true, quietInItsChat: true })).toBe(false);
    expect(turnEndsUnread({ ...turn, routineReportThread: "t2", ranInItsChat: false })).toBe(false);
  });
});
