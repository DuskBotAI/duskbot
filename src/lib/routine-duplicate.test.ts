import { describe, expect, it } from "vitest";

import type { Routine } from "./routines";
import { duplicateRoutineInput } from "./routine-duplicate";

const now = 1_800_000_000_000;
const source: Routine = {
  id: "routine-1", name: "Morning summary", prompt: "Send me a summary of my inbox.", target: "bot", botId: "bot-a", runOn: "maus", enabled: true,
  schedule: { type: "daily", time: "09:00", weekdays: [1, 2, 3, 4, 5] }, durationMinutes: 30, nextRunAt: now + 3_600_000, createdAt: now - 86_400_000, updatedAt: now,
};

describe("what a duplicated routine is created with", () => {
  it("does the same work at the same time, under its name and copy, paused", () => {
    expect(duplicateRoutineInput(source)).toEqual({
      name: "Morning summary copy", prompt: "Send me a summary of my inbox.", target: "bot", botId: "bot-a", runOn: "maus", enabled: false,
      schedule: { type: "daily", time: "09:00", weekdays: [1, 2, 3, 4, 5] }, durationMinutes: 30,
    });
  });

  it("starts paused even when its source is on, so the two never run side by side", () => {
    expect(duplicateRoutineInput({ ...source, enabled: true }).enabled).toBe(false);
    expect(duplicateRoutineInput({ ...source, enabled: false, nextRunAt: null }).enabled).toBe(false);
  });

  it("carries every setting a person or bot gave it", () => {
    const set: Routine = {
      ...source,
      modelSelection: { instanceId: "claude", model: "claude-sonnet-5" },
      fallback: [],
      timeoutMinutes: 20,
      catchUpMinutes: 0,
      overlap: "queue",
      continuity: true,
      runOnStartup: true,
      checks: ["mail"],
      access: "read-and-draft",
      chain: { readFrom: ["routine-0"], handTo: { botId: "bot-b" } },
      attachments: [{ id: "file-1", kind: "file", name: "notes.md", path: "notes.md", size: 12 }],
      timing: "around",
    };
    expect(duplicateRoutineInput(set)).toMatchObject({
      modelSelection: { instanceId: "claude", model: "claude-sonnet-5" },
      fallback: [],
      timeoutMinutes: 20,
      catchUpMinutes: 0,
      overlap: "queue",
      continuity: true,
      runOnStartup: true,
      checks: ["mail"],
      access: "read-and-draft",
      chain: { readFrom: ["routine-0"], handTo: { botId: "bot-b" } },
      attachments: [{ id: "file-1", kind: "file", name: "notes.md", path: "notes.md", size: 12 }],
      timing: "around",
    });
    const script = { kind: "script" as const, url: "", command: "./check.sh", post: true as const };
    expect(duplicateRoutineInput({ ...source, checks: ["probe"], probe: script })).toMatchObject({ checks: ["probe"], probe: script });
    expect(duplicateRoutineInput({ ...source, deliver: "brief" }).deliver).toBe("brief");
  });

  it("keeps a room goal in its room", () => {
    expect(duplicateRoutineInput({ ...source, target: "room-goal", groupId: "group-1" })).toMatchObject({ target: "room-goal", groupId: "group-1" });
  });

  it("keeps every kind of schedule as it is", () => {
    const schedules: Routine["schedule"][] = [
      { type: "once", at: now + 60_000 },
      { type: "interval", everyMinutes: 30, anchorAt: now, weekdays: [1], window: { start: "09:00", end: "17:00" }, endsAt: now + 86_400_000 },
      { type: "cron", expression: "0 9 1 * *", timeZone: "UTC" } as Routine["schedule"],
      { type: "limit_reset", engine: "claude", repeat: "every_reset", at: null },
    ];
    for (const schedule of schedules) expect(duplicateRoutineInput({ ...source, schedule }).schedule).toEqual(schedule);
  });

  it("takes none of its source's runs, holds, warnings, usage, results chat or source chat", () => {
    const busy: Routine = {
      ...source,
      checkedAt: now, checkTrouble: "Gmail could not be read", wakeAt: now + 60_000, skippedRuns: 3, lastSkippedAt: now, failureStreak: 2,
      weekRuns: { ok: 4, total: 5 }, warning: "This path does not exist", heldFor: "no_engine", pausedFor: { by: "failures", error: "boom", at: now },
      ticks: [{ at: now, outcome: "quiet" }], strip: [{ at: now, outcome: "ok" }], sourceThreadId: "thread-s", resultsThreadId: "thread-r",
    };
    const copy = duplicateRoutineInput(busy) as unknown as Record<string, unknown>;
    for (const key of ["id", "nextRunAt", "createdAt", "updatedAt", "checkedAt", "checkTrouble", "wakeAt", "skippedRuns", "lastSkippedAt", "failureStreak",
      "weekRuns", "warning", "heldFor", "pausedFor", "ticks", "strip", "sourceThreadId", "resultsThreadId"]) expect(copy, key).not.toHaveProperty(key);
  });

  it("keeps the word copy when its source's name is as long as a name may be", () => {
    const name = duplicateRoutineInput({ ...source, name: "x".repeat(80) }).name;
    expect(name).toHaveLength(80);
    expect(name.endsWith(" copy")).toBe(true);
  });
});
