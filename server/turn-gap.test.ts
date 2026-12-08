import { describe, expect, it } from "vitest";
import { MID_CHAT_NOTE } from "./turn-clock.ts";
import { askedElsewhereAt, gapWords, GREETING_GAP_MS, greetingFits, personClock, previousPersonMessageAt, QUIET_GAP_MS, quietGapNote, withoutStaleGreeting, withoutStaleGreetingIn } from "./turn-gap.ts";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

describe("previousPersonMessageAt", () => {
  it("finds the person's last text before the current message, ignoring the bot, activity rows and the current one", () => {
    const messages = [
      { id: "a", role: "user" as const, kind: "text" as const, at: 1_000 },
      { id: "b", role: "bot" as const, kind: "text" as const, at: 5_000 },
      { id: "c", role: "user" as const, kind: "activity" as const, at: 6_000 },
      { id: "d", role: "user" as const, kind: "text" as const, at: 3_000 },
      { id: "now", role: "user" as const, kind: "text" as const, at: 9_000 },
    ];
    expect(previousPersonMessageAt(messages, "now")).toBe(3_000);
  });

  it("is null on the person's first message", () => {
    expect(previousPersonMessageAt([{ id: "now", role: "user", kind: "text", at: 1 }], "now")).toBeNull();
  });
});

describe("gapWords", () => {
  it("rounds down the way a person says it", () => {
    expect(gapWords(6 * HOUR + 59 * 60_000)).toBe("6 hours");
    expect(gapWords(DAY)).toBe("1 day");
    expect(gapWords(3 * DAY + 20 * HOUR)).toBe("3 days");
    expect(gapWords(16 * DAY)).toBe("2 weeks");
    expect(gapWords(95 * DAY)).toBe("3 months");
  });
});

describe("quietGapNote", () => {
  const now = Date.parse("2026-11-13T10:00:00Z");
  it("says nothing inside one sitting or on a first message", () => {
    expect(quietGapNote(now - QUIET_GAP_MS + 1, now)).toBe("");
    expect(quietGapNote(null, now)).toBe("");
  });

  it("names the gap and that older plans may be stale once the chat sat quiet", () => {
    const note = quietGapNote(now - 3 * DAY, now);
    expect(note).toContain("previous message in this chat was 3 days ago");
    expect(note).toContain("may be out of date");
    expect(note.startsWith(" ")).toBe(true);
  });
});

describe("personClock", () => {
  const now = Date.parse("2026-11-18T09:30:00Z");
  const HOUR = 60 * 60_000;
  const greets = (clock: string) => clock.includes("Wednesday afternoon, 2026-11-18 15:00") && !clock.includes(MID_CHAT_NOTE);
  const quiet = (clock: string) => !/morning|afternoon|evening|night/.test(clock) && clock.includes(MID_CHAT_NOTE);

  it("names the part of the day on a chat's first message and after a long quiet", () => {
    expect(greets(personClock(now, "Asia/Kolkata", null))).toBe(true);
    expect(greets(personClock(now, "Asia/Kolkata", now - GREETING_GAP_MS))).toBe(true);
    expect(greets(personClock(now, "Asia/Kolkata", now - 3 * 24 * HOUR))).toBe(true);
  });

  it("keeps the time but drops the greeting hint mid-conversation", () => {
    for (const clock of [personClock(now, "Asia/Kolkata", now - 2 * 60_000), personClock(now, "Asia/Kolkata", now - GREETING_GAP_MS + 1), personClock(now, "Asia/Kolkata", undefined)]) {
      expect(quiet(clock)).toBe(true);
      expect(clock).toContain("Wednesday, 2026-11-18 15:00 Asia/Kolkata");
    }
  });

  it("a new chat right after the person wrote to the bot in another one is no new day: no greeting there either", () => {
    const tasks = [{ threadId: "older", askedAt: now - 20 * 60_000 }, { threadId: "new", askedAt: now }, { threadId: "silent" }];
    expect(askedElsewhereAt(tasks, "new")).toBe(now - 20 * 60_000);
    expect(quiet(personClock(now, "Asia/Kolkata", null, askedElsewhereAt(tasks, "new")))).toBe(true);
    expect(greets(personClock(now, "Asia/Kolkata", null, now - GREETING_GAP_MS))).toBe(true);
    expect(quiet(personClock(now, "Asia/Kolkata", now - 3 * DAY, now - 60_000)), "a long-quiet chat reopened mid-session elsewhere").toBe(true);
    expect(personClock(now, "Asia/Kolkata", now - 3 * DAY, now - 60_000)).toContain("previous message in this chat was 3 days ago");
    expect(askedElsewhereAt(undefined, "new")).toBeNull();
  });

  it("allows a greeting from four hours of quiet on", () => {
    expect(greetingFits(null, now)).toBe(true);
    expect(greetingFits(now - GREETING_GAP_MS + 1, now)).toBe(false);
    expect(greetingFits(now - GREETING_GAP_MS, now)).toBe(true);
  });
});

describe("withoutStaleGreeting", () => {
  const now = 10 * DAY;
  const recent = { previousAt: now - 20 * 60_000, now };
  it("drops a time-of-day greeting from a reply mid-conversation", () => {
    expect(withoutStaleGreeting("Good morning! The cheapest fare is on Friday.", recent)).toBe("The cheapest fare is on Friday.");
    expect(withoutStaleGreeting("Good evening, Sid. here's the list:\n- one", recent)).toBe("Here's the list:\n- one");
    expect(withoutStaleGreeting("Good afternoon everyone, done.", recent)).toBe("Done.");
    expect(withoutStaleGreeting("Morning, the build passed.", recent)).toBe("The build passed.");
  });

  it("keeps it on a new chat, after a long gap, when they greeted first, or when it is the whole reply", () => {
    expect(withoutStaleGreeting("Good morning! Here's today.", { previousAt: null, now })).toBe("Good morning! Here's today.");
    expect(withoutStaleGreeting("Good morning! Here's today.", { previousAt: now - GREETING_GAP_MS, now })).toBe("Good morning! Here's today.");
    expect(withoutStaleGreeting("Good morning! Here's today.", { ...recent, personText: "good morning, what's on today" })).toBe("Good morning! Here's today.");
    expect(withoutStaleGreeting("Good morning!", recent)).toBe("Good morning!");
  });

  it("leaves other openings and a goodnight alone", () => {
    for (const text of ["Good news, it shipped.", "Good night, talk tomorrow.", "Morning flights are cheaper.", "Evening plans: dinner at 8."]) {
      expect(withoutStaleGreeting(text, recent)).toBe(text);
    }
  });
});

describe("withoutStaleGreetingIn", () => {
  const path = [
    { id: "a", role: "user" as const, kind: "text" as const, at: 1_000, text: "find me flights" },
    { id: "b", role: "bot" as const, kind: "text" as const, at: 2_000, text: "Here are three." },
    { id: "c", role: "user" as const, kind: "text" as const, at: 60_000, text: "and hotels?" },
  ];
  it("strips it from the reply to a message sent minutes after the last one", () => {
    expect(withoutStaleGreetingIn(path, "c", "Good evening! Two hotels fit.")).toBe("Two hotels fit.");
  });
  it("keeps it on the first message and on a turn that answers no message of theirs", () => {
    expect(withoutStaleGreetingIn(path.slice(0, 1), "a", "Good morning! Three flights.")).toBe("Good morning! Three flights.");
    expect(withoutStaleGreetingIn(path, undefined, "Good morning! Your brief.")).toBe("Good morning! Your brief.");
    expect(withoutStaleGreetingIn(path, "b", "Good morning! Your brief.")).toBe("Good morning! Your brief.");
  });
});
