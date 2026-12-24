import { describe, expect, it } from "vitest";

import { accessOf, levelFor } from "../components/ShareDialog";
import { ApiError, route } from "./api";
import { fetchToken, liveDenial, tokenBackoff, TokenSuperseded } from "./live";
import { loadFailure } from "./load-state";
import { lineDiff } from "./diff";
import { ago, initials } from "./format";
import { parse } from "./router";

describe("routes", () => {
  it("reads the app's pages from the path", () => {
    expect(parse("/")).toEqual({ name: "list" });
    expect(parse("/a/aabcdefghij0123456789k")).toEqual({ name: "artifact", id: "aabcdefghij0123456789k" });
    expect(parse("/p/aabcdefghij0123456789k/")).toEqual({ name: "bare", id: "aabcdefghij0123456789k" });
    expect(parse("/auth/error", "?reason=expired")).toEqual({ name: "auth", reason: "expired", next: "/" });
    expect(parse("/auth/error", "?reason=unavailable&next=%2Fa%2Fa123456789012345678901")).toEqual({ name: "auth", reason: "unavailable", next: "/a/a123456789012345678901" });
    expect(parse("/auth/error", "?reason=expired&next=https%3A%2F%2Fevil.example")).toEqual({ name: "auth", reason: "expired", next: "/" });
    expect(parse("/a/not-an-id")).toEqual({ name: "missing" });
    expect(parse("/a/A0000000000000000000000")).toEqual({ name: "missing" });
  });
  it("fills route templates and escapes what goes in", () => {
    expect(route("/v1/artifacts/:id/members/:memberId", { id: "a1", memberId: "x/y" })).toBe("/v1/artifacts/a1/members/x%2Fy");
  });
});

describe("general access", () => {
  it("is restricted unless it's a link or public", () => {
    expect(accessOf({ level: "private", linkRole: "view", pinnedVersion: null })).toBe("restricted");
    expect(accessOf({ level: "invited", linkRole: "view", pinnedVersion: null })).toBe("restricted");
    expect(accessOf({ level: "public", linkRole: "view", pinnedVersion: null })).toBe("public");
  });
  it("turns restricted into invited only when someone is invited", () => {
    expect(levelFor("restricted", 0)).toBe("private");
    expect(levelFor("restricted", 2)).toBe("invited");
    expect(levelFor("link", 0)).toBe("link");
  });
});

describe("the conflict diff", () => {
  it("keeps shared lines and marks what each side has alone", () => {
    expect(lineDiff("a\nb\nc", "a\nB\nc")).toEqual([
      { kind: "same", text: "a" }, { kind: "del", text: "b" }, { kind: "add", text: "B" }, { kind: "same", text: "c" },
    ]);
  });
});

describe("formatting", () => {
  it("says how long ago in the short words the list uses", () => {
    const now = 1_000_000_000_000;
    expect(ago(now - 20_000, now)).toBe("just now");
    expect(ago(now - 3 * 60_000, now)).toBe("3m ago");
    expect(ago(now - 5 * 3600_000, now)).toBe("5h ago");
    expect(ago(now - 2 * 86_400_000, now)).toBe("2d ago");
  });
  it("makes initials from names and emails", () => {
    expect(initials("Maya Rossi")).toBe("MR");
    expect(initials("tom@example.test")).toBe("T");
    expect(initials("ana.lima@example.test")).toBe("AL");
  });
});

describe("an artifact that didn't load", () => {
  it("names the reason the server gave", () => {
    expect(loadFailure(new ApiError(403, { error: "under_review" }))).toBe("review");
    expect(loadFailure(new ApiError(410, { error: "taken_down" }))).toBe("removed");
    expect(loadFailure(new ApiError(404, { error: "not_found" }))).toBe("missing");
    expect(loadFailure(new ApiError(401, { error: "unauthorized" }))).toBe("signin");
  });
  it("reads anything else as didn't load", () => {
    expect(loadFailure(new ApiError(403, { error: "forbidden" }))).toBe("failed");
    expect(loadFailure(new ApiError(429, { error: "rate_limited" }))).toBe("failed");
    expect(loadFailure(new ApiError(502, null))).toBe("failed");
    expect(loadFailure(new TypeError("Failed to fetch"))).toBe("failed");
  });
});

describe("the live token", () => {
  const noWait = async () => {};
  it("retries busy and unreachable answers until a token comes", async () => {
    const answers: unknown[] = [new ApiError(429, {}), new ApiError(503, {}), new TypeError("Failed to fetch"), "tok"];
    const waits: number[] = [];
    const token = await fetchToken(async () => { const a = answers.shift(); if (typeof a === "string") return a; throw a; }, () => true, async (ms) => { waits.push(ms); });
    expect(token).toBe("tok");
    expect(waits).toHaveLength(3);
  });
  it("stops at a real refusal", async () => {
    for (const status of [401, 403, 404]) {
      let calls = 0;
      await expect(fetchToken(async () => { calls++; throw new ApiError(status, {}); }, () => true, noWait)).rejects.toMatchObject({ status });
      expect(calls).toBe(1);
    }
  });
  it("gives way to a newer attempt", async () => {
    let live = true;
    await expect(fetchToken(async () => { live = false; throw new ApiError(500, {}); }, () => live, noWait)).rejects.toBeInstanceOf(TokenSuperseded);
  });
  it("backs off up to 15 seconds", () => {
    expect(tokenBackoff(0, () => 0.5)).toBe(500);
    expect(tokenBackoff(3, () => 0.5)).toBe(4000);
    expect(tokenBackoff(20, () => 1)).toBe(18_750);
    expect(tokenBackoff(20, () => 0.5)).toBe(15_000);
  });
  it("maps the server's refusals through one table", () => {
    expect(liveDenial("permission-denied")).toBe("access");
    expect(liveDenial("forbidden")).toBe("access");
    expect(liveDenial("room_full")).toBe("busy");
    expect(liveDenial("room-full")).toBe("busy");
    expect(liveDenial("something new")).toBe("busy");
    expect(liveDenial("toString")).toBe("busy");
  });
});
