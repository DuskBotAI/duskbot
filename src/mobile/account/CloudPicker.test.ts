import { describe, expect, it } from "vitest";
import { autoPickCloud, linkedHere } from "./CloudPicker";
import type { MobileCloud } from "./account-client";

const cloud = (id: string, origin: string, status = "ready"): MobileCloud => ({ id, name: id, status, origin, primary: false, asleep: false });
const mine = cloud("mine", "https://mine.dusk.bot");

describe("the clouds step", () => {
  it("opens the only cloud on its own for a phone that links nothing yet", () => {
    expect(autoPickCloud([mine], [])).toBe(mine);
  });

  it("never re-links the cloud this phone already has (adding a second server)", () => {
    const records = [{ origin: "https://mine.dusk.bot" }];
    expect(linkedHere(mine, records)).toBe(true);
    expect(autoPickCloud([mine], records)).toBeNull();
  });

  it("asks rather than picks once anything is linked, even a different place", () => {
    expect(autoPickCloud([mine], [{ origin: "https://vps.example.org" }])).toBeNull();
  });

  it("knows a cloud linked through one of its routes", () => {
    expect(linkedHere(mine, [{ origin: "http://10.0.0.2:8810", via: [{ kind: "https", url: "https://mine.dusk.bot" }] } as never])).toBe(true);
  });
});

describe("why a computer could not be opened", () => {
  // a Mac that is on but has phone access off read "isn't running right now" while the list called it Online
  it("says an online computer with no phone access is on, not that it isn't running", async () => {
    const en = (await import("../../locales/en.json")).default as Record<string, string>;
    const outcomes: Exclude<import("./account-client").ComputerPairResult["outcome"], "paired">[] = ["asleep", "unreachable", "unavailable", "limited", "signed-out", "failed"];
    for (const outcome of outcomes) expect(en[`mobile.clouds.err.${outcome}`], outcome).toBeTruthy();
    expect(en["mobile.clouds.err.unreachable"]).not.toMatch(/isn't running/);
  });

  // also returned when phone access is on but the relay was slow, and for a self-hosted server with no app
  it("tells no one with phone access on, or no app at all, to turn phone access on", async () => {
    const en = (await import("../../locales/en.json")).default as Record<string, string>;
    expect(en["mobile.clouds.err.unreachable"]).not.toMatch(/phone access/i);
  });
});
