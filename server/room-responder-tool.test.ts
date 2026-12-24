import { describe, expect, it } from "vitest";

import { roomResponderFromTool, roomSectionFromTool } from "./room-responder-tool.ts";

const members = ["chief", "ada"];

describe("manage_room set_responder auto", () => {
  it("uses the room-routing decider when it is set up, with the Chief to fall back on", () => {
    expect(roomResponderFromTool("auto", members, { decider: true, quickModel: false, fallbackBotId: "chief" }))
      .toEqual({ responder: { kind: "auto", fallbackBotId: "chief" } });
  });

  it("routes on the Chief's own quick model when no decider is set up", () => {
    expect(roomResponderFromTool("auto", members, { decider: false, quickModel: true, fallbackBotId: "chief" }))
      .toEqual({ responder: { kind: "auto", by: "dusk", fallbackBotId: "chief" } });
  });

  it("refuses auto only when nothing can pick, and never names a fallback outside the room", () => {
    expect(roomResponderFromTool("auto", members, { decider: false, quickModel: false, fallbackBotId: "chief" })).toHaveProperty("error");
    expect(roomResponderFromTool("auto", ["ada"], { decider: false, quickModel: true, fallbackBotId: "chief" })).toHaveProperty("error");
    expect(roomResponderFromTool("auto", ["ada"], { decider: true, quickModel: false, fallbackBotId: "chief" })).toEqual({ responder: { kind: "auto" } });
  });

  it("keeps the other words", () => {
    const auto = { decider: false, quickModel: false, fallbackBotId: "chief" };
    expect(roomResponderFromTool("ada", members, auto)).toEqual({ responder: { kind: "member", botId: "ada" } });
    expect(roomResponderFromTool("mentions", members, auto)).toEqual({ responder: { kind: "mentions" } });
    expect(roomResponderFromTool("someone", members, auto)).toHaveProperty("error");
  });
});

describe("manage_room move_section", () => {
  const sections = ["Research", "Launch Team"];

  it("takes an existing section by its name in any case, and General for none", () => {
    expect(roomSectionFromTool("launch team", sections)).toEqual({ section: "Launch Team" });
    expect(roomSectionFromTool(" Research ", sections)).toEqual({ section: "Research" });
    expect(roomSectionFromTool("General", sections)).toEqual({ section: undefined });
    expect(roomSectionFromTool("", sections)).toEqual({ section: undefined });
  });

  it("never makes a section", () => {
    expect(roomSectionFromTool("New team", sections)).toMatchObject({ error: expect.stringContaining("propose_team_setup") });
    expect(roomSectionFromTool(undefined, sections)).toHaveProperty("error");
  });
});
