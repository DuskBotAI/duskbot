import { describe, expect, it } from "vitest";

import { nearSameLine, repeatedBubble } from "./repeat-bubbles.ts";

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const bot = (text: string, at: number) => ({ role: "bot" as const, kind: "text" as const, text, at });
const person = (text: string, at: number) => ({ role: "user" as const, kind: "text" as const, text, at });

describe("repeatedBubble", () => {
  it("drops the same words the bot said moments ago when nobody wrote since", () => {
    expect(repeatedBubble([person("book it", T0), bot("On it, booking now.", T0 + MIN)], "On it — booking now", T0 + 2 * MIN)).toBe(true);
    expect(repeatedBubble([person("hi", T0), bot("Done: the table is booked for 8pm.", T0), { role: "bot", kind: "activity", text: "", at: T0 + MIN }], "Done: the table is booked for 8pm.", T0 + 3 * MIN)).toBe(true);
  });

  it("keeps it when the person wrote after it, when it is older than ten minutes, or when it differs", () => {
    expect(repeatedBubble([bot("The total is 42.", T0), person("what was the total again?", T0 + MIN)], "The total is 42.", T0 + 2 * MIN)).toBe(false);
    expect(repeatedBubble([bot("On it.", T0)], "On it.", T0 + 11 * MIN)).toBe(false);
    expect(repeatedBubble([bot("On it.", T0)], "Done.", T0 + MIN)).toBe(false);
    expect(repeatedBubble([], "On it.", T0)).toBe(false);
  });

  it("keeps a room member's words when another member said the same", () => {
    const from = (botId: string) => ({ botId, name: botId, color: "green" });
    const path = [person("morning all", T0), { ...bot("Morning!", T0 + MIN), from: from("ada") }];
    expect(repeatedBubble(path, "Morning!", T0 + 2 * MIN, "basil")).toBe(false);
    expect(repeatedBubble(path, "Morning!", T0 + 2 * MIN, "ada")).toBe(true);
  });

  it("drops a status line restated in other words later in the same turn", () => {
    const path = [person("is friday ok with scout?", T0), { ...bot("On it, I will check with Scout now.", T0 + 1_000), turnId: "t1" }];
    expect(repeatedBubble(path, "On it, checking with Scout now.", T0 + 5_000, undefined, "t1")).toBe(true);
    expect(repeatedBubble(path, "On it, checking with Scout now.", T0 + 5_000, undefined, "t2")).toBe(false);
    expect(repeatedBubble(path, "On it, checking with Scout now.", T0 + 5_000)).toBe(false);
    expect(repeatedBubble(path, "Scout says Friday works.", T0 + 9_000, undefined, "t1")).toBe(false);
  });
});

describe("nearSameLine", () => {
  it("matches the same short line in other words", () => {
    expect(nearSameLine("On it, I will check with Scout now.", "On it, checking with Scout now.")).toBe(true);
    expect(nearSameLine("Asking Pepper to draft the post now.", "Asking Pepper to draft the post.")).toBe(true);
  });

  it("keeps lines that differ in a number, a negation or their point, and very short ones", () => {
    expect(nearSameLine("Scout says Friday works for the launch.", "Scout says Friday doesn't work for the launch.")).toBe(false);
    expect(nearSameLine("Found 3 flights to Lisbon on Friday.", "Found 4 flights to Lisbon on Friday.")).toBe(false);
    expect(nearSameLine("I'll check with Scout now.", "Scout says Friday works.")).toBe(false);
    expect(nearSameLine("On it.", "On it now.")).toBe(false);
  });
});
