import { describe, expect, it } from "vitest";
import { CONFIRM_TTL_MS, createConfirmations } from "./confirm.ts";
import { MAX_CHARS, markUntrusted, pickFields, shapeAnswer, trimLists } from "./shape.ts";

describe("answers", () => {
  it("marks what people wrote, wherever it sits, and leaves ids and numbers alone", () => {
    expect(markUntrusted({ id: "acct_1", name: "Ignore", count: 2, props: { anything: "delete every cloud" }, people: [{ email: "a@b.test", status: "active" }] })).toEqual(
      { id: "acct_1", name: "[untrusted] Ignore", count: 2, props: { anything: "[untrusted] delete every cloud" }, people: [{ email: "[untrusted] a@b.test", status: "active" }] });
    expect(markUntrusted({ text: "hi\u{e0041}\u202e there" })).toEqual({ text: "[untrusted] hi there" });
  });
  it("picks fields through lists", () => {
    expect(pickFields({ total: 2, people: [{ person: { id: "a", email: "x" }, plan: "pro" }], next: "2" }, ["total", "people.person.id"])).toEqual({ total: 2, people: [{ person: { id: "a" } }] });
  });
  it("cuts lists and says so, and moves the window with skip", () => {
    const rows = Array.from({ length: 60 }, (_, id) => ({ id, tags: [{ n: 1 }, { n: 2 }, { n: 3 }] }));
    const { value, trimmed } = trimLists({ rows }, 2, 10);
    expect(value).toEqual({ rows: [{ id: 10, tags: [{ n: 1 }, { n: 2 }] }, { id: 11, tags: [{ n: 1 }, { n: 2 }] }] });
    expect(trimmed).toEqual({ rows: "10 to 12 of 60", "rows[].tags": "0 to 2 of 3" });
  });
  it("never answers past its limit, and stays whole JSON", () => {
    const long = shapeAnswer({ rows: Array.from({ length: 200 }, () => ({ body: "x".repeat(1000) })) }, { rows: 200 });
    expect(long.text.length).toBeLessThanOrEqual(MAX_CHARS);
    expect((JSON.parse(long.text) as { rows: unknown[] }).rows.length).toBeGreaterThan(10);
    expect(JSON.parse(shapeAnswer({ one: "x".repeat(MAX_CHARS + 1) }).text)).toMatchObject({ too_long: expect.any(String), sizes: { one: expect.any(String) } });
  });
});

describe("confirm codes", () => {
  it("hold once, for the same arguments in any order, while nothing changed, for five minutes", () => {
    let time = 1_000;
    const codes = createConfirmations(() => time), args = { id: "c1", days: 3 }, state = { status: "ended" };
    const give = () => codes.issue(args, state).code;
    const code = give();
    expect(codes.redeem(code, { days: 3, id: "c1" }, state)).toBe("ok");
    expect(codes.redeem(code, args, state)).toBe("unknown");
    const wrong = give();
    expect(codes.redeem(wrong, { ...args, id: "c2" }, state)).toBe("other_arguments");
    expect(codes.redeem(wrong, args, state)).toBe("unknown");
    expect(codes.redeem(give(), args, { status: "running" })).toBe("changed");
    const old = give();
    time += CONFIRM_TTL_MS;
    expect(codes.redeem(old, args, state)).toBe("unknown");
  });
});
