import { describe, expect, it } from "vitest";
import { asksAboutChat, withoutTurnHints, chatMessageCount, HABIT_REMINDER, HABIT_REMINDER_AFTER, habitReminder, QUICK_QUESTION_HINT, VENT_HINT, venting } from "./habit-reminder.ts";
import { turnClockLine, withTurnClock } from "./turn-clock.ts";
import { withoutTurnClock } from "./testing/turn-clock-text.ts";

const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ role: index % 2 ? "bot" as const : "user" as const, kind: "text" as const }));

describe("habit reminder", () => {
  it("counts only text messages, not activity or digest rows", () => {
    expect(chatMessageCount([...rows(3), { kind: "activity" as const }, { kind: "digest" as const }])).toBe(3);
  });

  it("rides only once the chat reaches 20 messages", () => {
    expect(HABIT_REMINDER_AFTER).toBe(20);
    expect(habitReminder(chatMessageCount(rows(19)))).toBe("");
    expect(habitReminder(chatMessageCount(rows(20)))).toBe(` ${HABIT_REMINDER}`);
    expect(habitReminder(400)).toBe(` ${HABIT_REMINDER}`);
  });

  it("never asks for a time-of-day greeting: it rides only long chats, where one is out of place", () => {
    expect(HABIT_REMINDER).not.toMatch(/\bgreet for\b/);
    expect(HABIT_REMINDER).toContain("no time-of-day greeting in an ongoing chat");
  });

  it("is one fixed short line on the clock line, which the clock-stripping helper still removes whole", () => {
    expect(HABIT_REMINDER).not.toMatch(/\n|\u2014/);
    expect(Math.ceil(Buffer.byteLength(HABIT_REMINDER) / 4)).toBeLessThanOrEqual(60);
    const clock = turnClockLine(Date.UTC(2026, 10, 11, 16, 0), "Asia/Kolkata") + habitReminder(25);
    expect(withoutTurnClock(withTurnClock(clock, "hi guys"))).toBe("hi guys");
  });

  it("adds the venting hint only to a message that is a feeling with no ask in it", () => {
    for (const text of ["ugh mondays. my inbox is a disaster and i have 3 meetings before lunch", "so tired of this week", "honestly feeling burnt out"]) {
      expect(venting(text), text).toBe(true);
    }
    for (const text of ["ugh, can you clear my inbox?", "remind me at 5, long day", "what's on my calendar", "thanks!", ""]) {
      expect(venting(text), text).toBe(false);
    }
    expect(habitReminder(3, "ugh mondays")).toBe(` ${VENT_HINT}`);
    expect(habitReminder(25, "ugh mondays")).toBe(` ${HABIT_REMINDER} ${VENT_HINT}`);
    expect(VENT_HINT).not.toMatch(/\n|\u2014/);
  });

  it("adds the quick-answer hint to a status question and never to a request", () => {
    for (const text of ["yeah so like ur done with doing more orders right", "did you post it?", "so how many orders are left", "hey are we good on the invoices"]) {
      expect(asksAboutChat(text), text).toBe(true);
    }
    for (const text of ["can you post it?", "post the next batch", "Run order batch 3 and post what is ready.", "please check the site, is it up?", "thanks!", "keep going", "", "is it done?\nalso send the report"]) {
      expect(asksAboutChat(text), text).toBe(false);
    }
    expect(habitReminder(3, "did you post it?")).toBe(` ${QUICK_QUESTION_HINT}`);
    expect(habitReminder(25, "post it")).toBe(` ${HABIT_REMINDER}`);
    expect(QUICK_QUESTION_HINT).not.toMatch(/\n|\u2014/);
  });

  it("drops the hints from a turn's text when it replays later, keeping the clock line and the person's words", () => {
    const clock = turnClockLine(Date.UTC(2026, 10, 11, 16, 0), "Asia/Kolkata") + habitReminder(25, "did you post it?");
    const replayed = withoutTurnHints(withTurnClock(clock, "did you post it?"));
    expect(replayed).toBe(withTurnClock(turnClockLine(Date.UTC(2026, 10, 11, 16, 0), "Asia/Kolkata"), "did you post it?"));
    expect(withoutTurnHints("plain words")).toBe("plain words");
  });
});
