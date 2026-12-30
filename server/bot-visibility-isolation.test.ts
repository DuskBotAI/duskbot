import { describe, expect, it } from "vitest";

import { accessOf, memberLevel, viewerSees } from "./bot-visibility.ts";

const ALICE = "alice@example.test";
const BOB = "bob@example.test";

/** Two bots whose visibility must be evaluated independently: one open to everyone, one restricted to Alice only. */
const openBot = { id: "bot-open", visibility: "everyone" };
const restrictedBot = { id: "bot-restricted", visibility: { people: [ALICE] } };

describe("cross-bot visibility isolation", () => {
  it("treats the same viewer differently on two bots with different visibility", () => {
    // Alice: sees both (open bot is everyone; restricted bot lists her).
    expect(viewerSees({ kind: "member", email: ALICE }, openBot.visibility)).toBe(true);
    expect(viewerSees({ kind: "member", email: ALICE }, restrictedBot.visibility)).toBe(true);
    // Bob: sees the open bot, but not the restricted one (not on its people list).
    expect(viewerSees({ kind: "member", email: BOB }, openBot.visibility)).toBe(true);
    expect(viewerSees({ kind: "member", email: BOB }, restrictedBot.visibility)).toBe(false);
  });

  it("gives the same viewer a different access level on each bot", () => {
    // Open bot is everyone-chat; restricted bot lists only Alice.
    expect(memberLevel(openBot, ALICE)).toBe("chat");
    expect(memberLevel(openBot, BOB)).toBe("chat");
    expect(memberLevel(restrictedBot, ALICE)).toBe("chat");
    // Bob is not on the restricted bot's people list: no access at all.
    expect(memberLevel(restrictedBot, BOB)).toBe("none");
  });

  it("keeps each bot's access independent of the other", () => {
    expect(accessOf(openBot)).toEqual({ everyone: "chat", people: {} });
    expect(accessOf(restrictedBot)).toEqual({ everyone: "none", people: { [ALICE]: "chat" } });
    // Restricting bot B must not change bot A's access.
    expect(accessOf(openBot).everyone).toBe("chat");
    expect(accessOf(restrictedBot).everyone).toBe("none");
  });
});
