import { describe, expect, it } from "vitest";
import { TURN_QUIET_MS, turnQuietMs } from "./turn-end";

describe("turnQuietMs", () => {
  it("lets a question go at once", () => {
    expect(turnQuietMs("What's the weather tomorrow?")).toBe(TURN_QUIET_MS.asked);
    expect(turnQuietMs("Stop!")).toBe(TURN_QUIET_MS.asked);
    expect(turnQuietMs("¿Qué hora es?")).toBe(TURN_QUIET_MS.asked);
  });

  it("gives a finished sentence a short beat", () => {
    expect(turnQuietMs("Book a table for two.")).toBe(TURN_QUIET_MS.sentence);
    expect(turnQuietMs('He said "fine."')).toBe(TURN_QUIET_MS.sentence);
  });

  it("waits out a breath when the words have no ending", () => {
    expect(turnQuietMs("remind me to call mom tomorrow")).toBe(TURN_QUIET_MS.open);
    expect(turnQuietMs("I was thinking...")).toBe(TURN_QUIET_MS.open);
  });

  it("waits longest after a trailing and or um, punctuated or not", () => {
    expect(turnQuietMs("book a table for two and")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("So, um.")).toBe(TURN_QUIET_MS.unfinished);
  });

  it("waits longest after a sentence that announces more is coming", () => {
    expect(turnQuietMs("I want to workshop an idea.")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("I want to workshop an idea")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("I wanna brainstorm something.")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("Okay, so here's the plan.")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("I have three ideas.")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("The thing I keep coming back to is this:")).toBe(TURN_QUIET_MS.unfinished);
    expect(turnQuietMs("Here's what I need: book a table for two at eight tonight.")).toBe(TURN_QUIET_MS.sentence);
    expect(turnQuietMs("I have three ideas. Which one is best?")).toBe(TURN_QUIET_MS.asked);
  });

  it("gives someone thinking out loud a longer beat between sentences, but answers their question at once", () => {
    const musing = "So the onboarding could start with a short demo of a bot doing real work, and then the sign in comes after people have seen it.";
    expect(turnQuietMs(musing)).toBe(TURN_QUIET_MS.thinking);
    expect(turnQuietMs(musing.replace(/\.$/, ""))).toBe(TURN_QUIET_MS.thinking);
    expect(turnQuietMs(`${musing} Does that make sense?`)).toBe(TURN_QUIET_MS.asked);
  });
});
