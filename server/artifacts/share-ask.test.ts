import { describe, expect, it } from "vitest";
import { asksForShare, personShareAsk, shareRefusal } from "./share-ask.ts";

const ID = "a0123456789abcdefghijk";
const ask = (text: string | null, level: "private" | "link" | "public" = "public", more: { inThread?: boolean; title?: string } = {}) =>
  shareRefusal({ ask: text, level, artifactId: ID, title: more.title ?? "Trip plan", inThread: more.inThread ?? true });

describe("share_artifact's gate", () => {
  it("lets the person's own ask open or close sharing", () => {
    for (const text of ["pls make artifact public", "share it with a link", "publish the report", "can anyone open it? make it so", "hazlo público"]) expect(asksForShare(text, "open"), text).toBe(true);
    for (const text of ["make it private again", "stop sharing it", "unshare the plan", "don't share it anymore", "only me should see it"]) expect(asksForShare(text, "close"), text).toBe(true);
    expect(ask("pls make artifact public")).toBeNull();
    expect(ask("make it private again", "private")).toBeNull();
    expect(ask("share it with a link", "link")).toBeNull();
  });

  it("refuses a turn that isn't the person's, and an ask that says something else or the opposite", () => {
    expect(ask(null)).toMatch(/only when the person asks/);
    expect(ask("summarize this page for me")).toMatch(/doesn't ask for that/);
    expect(ask("don't make it public")).toMatch(/doesn't ask for that/);
    expect(ask("make it private, not public")).toMatch(/doesn't ask for that/);
    expect(ask("make it public", "private")).toMatch(/doesn't ask for that/);
  });

  it("takes the person's line only from a turn that is provably theirs, and on a Cloud home only the owner's", () => {
    const user = { kind: "user" as const, request: "make it public" };
    expect(personShareAsk({ origin: user, outsideDriven: false, notOwner: false })).toBe("make it public");
    expect(personShareAsk({ origin: { kind: "outside" }, outsideDriven: false, notOwner: false })).toBeNull();
    expect(personShareAsk({ origin: user, outsideDriven: true, notOwner: false })).toBeNull();
    expect(personShareAsk({ origin: user, outsideDriven: false, notOwner: true })).toBeNull();
  });

  it("changes only an artifact in this chat, or one the person names by id, link or title", () => {
    expect(ask("make it public", "public", { inThread: false })).toMatch(/isn't in this chat/);
    expect(ask(`make https://artifacts.dusk.bot/a/${ID} public`, "public", { inThread: false })).toBeNull();
    expect(ask("make my trip plan public", "public", { inThread: false })).toBeNull();
    expect(ask("make my trip plan public", "public", { inThread: false, title: "Budget" })).toMatch(/isn't in this chat/);
  });
});
