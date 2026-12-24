import { describe, expect, it } from "vitest";

import { CONTROL_REFUSALS, ownerControlRefusal, type ControlTurn } from "./owner-control.ts";

const ownersLine: ControlTurn = {
  owned: true, team: false, cloudHome: false, cloudOwners: false, room: false, chatApp: false, guest: false, botApi: false,
  outsideDriven: false, fenced: false, handedOn: false, personStarted: true, routineRun: null, readOutside: false,
  writesInstructions: false,
};
const turn = (over: Partial<ControlTurn>): ControlTurn => ({ ...ownersLine, ...over });

describe("who may change dusk through a bot", () => {
  it("lets the owner's own line in a one-to-one chat through, and the owner's scheduled, startup and by-hand runs", () => {
    expect(ownerControlRefusal(ownersLine)).toBeNull();
    for (const triggerSource of ["schedule", "startup", "manual"] as const) {
      expect(ownerControlRefusal(turn({ personStarted: false, routineRun: { triggerSource } })), triggerSource).toBeNull();
    }
    expect(ownerControlRefusal(turn({ cloudHome: true, cloudOwners: true }))).toBeNull();
  });

  it("refuses webhook, API and app-event runs, guests, Team Cloud members, chat apps, rooms and work another bot handed on", () => {
    expect(ownerControlRefusal(turn({ personStarted: false, routineRun: { triggerSource: "webhook" } }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ personStarted: false, routineRun: { triggerSource: "api" } }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ outsideDriven: true }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ guest: true }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ botApi: true }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ fenced: true }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ cloudHome: true, cloudOwners: false }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ team: true }))).toBe(CONTROL_REFUSALS.team);
    expect(ownerControlRefusal(turn({ chatApp: true }))).toBe(CONTROL_REFUSALS.chatApp);
    expect(ownerControlRefusal(turn({ room: true }))).toBe(CONTROL_REFUSALS.room);
    expect(ownerControlRefusal(turn({ handedOn: true }))).toBe(CONTROL_REFUSALS.handedOn);
    expect(ownerControlRefusal(turn({ personStarted: false }))).toBe(CONTROL_REFUSALS.notOwner);
    expect(ownerControlRefusal(turn({ owned: false }))).toBe(CONTROL_REFUSALS.notOwned);
  });

  it("after a page, mail or app result, holds only a change that writes standing instructions, even in the owner's own run", () => {
    expect(ownerControlRefusal(turn({ readOutside: true, writesInstructions: true }))).toBe(CONTROL_REFUSALS.readOutside);
    expect(ownerControlRefusal(turn({ personStarted: false, routineRun: { triggerSource: "schedule" }, readOutside: true, writesInstructions: true }))).toBe(CONTROL_REFUSALS.readOutside);
  });

  it("lets every other change through after the owner's turn read a page, mail or app result", () => {
    expect(ownerControlRefusal(turn({ readOutside: true }))).toBeNull();
    expect(ownerControlRefusal(turn({ personStarted: false, routineRun: { triggerSource: "schedule" }, readOutside: true }))).toBeNull();
    expect(ownerControlRefusal(turn({ readOutside: true, writesInstructions: true, room: true }))).toBe(CONTROL_REFUSALS.room);
  });
});
