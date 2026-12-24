import { describe, expect, it } from "vitest";

import { ROUTINE_AGAIN_MESSAGES, routineAgainRequest, type AgainOutcome } from "./routine-again.ts";
import type { RoutineRun } from "./routines.ts";

const run = { id: "run-1", routineId: "r-1", routineName: "Watch the deploy", status: "running" } as RoutineRun;
const now = Date.parse("2026-12-03T10:00:00Z");

describe("trigger action=again", () => {
  it("leaves other trigger requests alone and refuses outside a run or without good minutes", () => {
    const never = () => { throw new Error("not scheduled"); };
    expect(routineAgainRequest({ action: "note", note: "x" }, run, never, now)).toBeNull();
    expect(routineAgainRequest({ action: "again", in_minutes: 5 }, null, never, now)).toEqual({ status: 403, body: { error: ROUTINE_AGAIN_MESSAGES.notInRun } });
    for (const in_minutes of [0, 1.5, 1441, "10", undefined]) expect(routineAgainRequest({ action: "again", in_minutes }, run, never, now)?.status).toBe(400);
  });

  it("asks for the time in minutes from now and says when it runs", () => {
    const asked: number[] = [];
    const schedule = (_run: RoutineRun, at: number): AgainOutcome => { asked.push(at); return { kind: "set", run: { ...run, status: "queued", retryAt: at } }; };
    const answer = routineAgainRequest({ action: "again", in_minutes: 30 }, run, schedule, now)!;
    expect(asked).toEqual([now + 30 * 60_000]);
    expect(answer.status).toBe(201);
    expect(String(answer.body.text)).toContain("2026-12-03T10:30:00.000Z");
    expect(routineAgainRequest({ action: "again", in_minutes: 30 }, run, () => ({ kind: "refused", status: 429, error: "limit" }), now)).toEqual({ status: 429, body: { error: "limit" } });
  });
});
