import { describe, expect, it } from "vitest";
import { ARTIFACT_ID, accessRole, type ArtifactState, type ShareLevel } from "./artifacts.ts";

const owner = "acc_owner";
const art = (state: ArtifactState, level: ShareLevel, linkRole: "view" | "comment" = "view") => ({
  ownerId: owner,
  state,
  share: { level, linkRole, pinnedVersion: null },
});

describe("accessRole", () => {
  const states: ArtifactState[] = ["active", "trashed", "under_review", "taken_down"];
  const levels: ShareLevel[] = ["private", "invited", "link", "public"];

  it("keeps the owner as owner in every state and share level", () => {
    for (const s of states) for (const l of levels) expect(accessRole(art(s, l), { accountId: owner })).toBe("owner");
  });

  it("gives nobody else access to trashed or taken-down artifacts", () => {
    for (const s of ["trashed", "taken_down"] as const)
      for (const l of levels) {
        expect(accessRole(art(s, l), { accountId: "x", memberRole: "editor" })).toBe("none");
        expect(accessRole(art(s, l), { accountId: "x" })).toBe("none");
        expect(accessRole(art(s, l), { accountId: null })).toBe("none");
      }
  });

  it("gives members their role, also under review", () => {
    for (const s of ["active", "under_review"] as const)
      for (const l of levels)
        for (const r of ["viewer", "commenter", "editor"] as const)
          expect(accessRole(art(s, l), { accountId: "m", memberRole: r })).toBe(r);
  });

  it("ignores a member role without a signed-in account", () => {
    expect(accessRole(art("active", "private"), { accountId: null, memberRole: "editor" })).toBe("none");
  });

  it("hides under-review artifacts from non-members", () => {
    for (const l of levels) {
      expect(accessRole(art("under_review", l), { accountId: "s" })).toBe("none");
      expect(accessRole(art("under_review", l), { accountId: null })).toBe("none");
    }
  });

  it("gives strangers nothing on private and invited shares", () => {
    for (const l of ["private", "invited"] as const) {
      expect(accessRole(art("active", l), { accountId: "s" })).toBe("none");
      expect(accessRole(art("active", l), { accountId: null })).toBe("none");
    }
  });

  it("gives viewer only on link and public, even to a signed-in viewer of an old comment link", () => {
    for (const l of ["link", "public"] as const) {
      expect(accessRole(art("active", l), { accountId: "s" })).toBe("viewer");
      expect(accessRole(art("active", l), { accountId: null })).toBe("viewer");
      expect(accessRole(art("active", l, "comment"), { accountId: "s" })).toBe("viewer");
      expect(accessRole(art("active", l, "comment"), { accountId: null })).toBe("viewer");
    }
  });
});

describe("ARTIFACT_ID", () => {
  it("accepts a plus 21 base36 characters only", () => {
    expect(ARTIFACT_ID.test("a" + "0123456789abcdefghijk")).toBe(true);
    expect(ARTIFACT_ID.test("a" + "0123456789abcdefghij")).toBe(false);
    expect(ARTIFACT_ID.test("b" + "0123456789abcdefghijk")).toBe(false);
    expect(ARTIFACT_ID.test("a" + "0123456789ABCDEFGHIJK")).toBe(false);
  });
});
