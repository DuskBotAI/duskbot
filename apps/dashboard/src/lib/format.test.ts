import { describe, expect, it } from "vitest";
import { usd } from "./format";

describe("usd", () => {
  it("never shows a negative zero", () => {
    expect(usd(-0)).toBe("$0.00");
    expect(usd(-0.001)).toBe("$0.00");
  });
  it("puts the sign before the dollar", () => expect(usd(-5)).toBe("-$5.00"));
  it("keeps tiny amounts honest", () => expect(usd(0.004)).toBe("<$0.01"));
});

describe("nameFromEmail", () => {
  it("offers the first word of the address, without digits, separators or a +tag", async () => {
    const { nameFromEmail } = await import("./format");
    expect(nameFromEmail("siddharth.meena1209@gmail.com")).toBe("Siddharth");
    expect(nameFromEmail("jane_doe@x.test")).toBe("Jane");
    expect(nameFromEmail("1209.sam@x.test")).toBe("Sam");
    expect(nameFromEmail("bob+news@x.test")).toBe("Bob");
    expect(nameFromEmail("siddharthmeena1209@gmail.com")).toBe("Siddharthmeena");
    expect(nameFromEmail("1234@x.test")).toBe("");
    expect(nameFromEmail(null)).toBe("");
  });
});
