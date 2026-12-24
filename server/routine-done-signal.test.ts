import { describe, expect, it } from "vitest";

import { createRoutineDoneSignal } from "./routine-done-signal.ts";

describe("routine_done signal", () => {
  it("counts a run once when it finishes in this process", () => {
    const settled = createRoutineDoneSignal(1_000);
    expect(settled({ id: "a", status: "running", createdAt: 1_100 })).toBe(false);
    expect(settled({ id: "a", status: "completed", createdAt: 1_100, finishedAt: 1_200 })).toBe(true);
    expect(settled({ id: "a", status: "completed", createdAt: 1_100, finishedAt: 1_200 })).toBe(false);
  });

  it("does not count again a run a previous process already finished, when it is saved after a restart", () => {
    const first = createRoutineDoneSignal(1_000);
    const run = { id: "b", status: "failed", createdAt: 1_100, finishedAt: 1_200 };
    expect(first(run)).toBe(true);
    const next = createRoutineDoneSignal(5_000);
    expect(next({ ...run })).toBe(false);
    expect(next({ id: "b", status: "failed", createdAt: 1_100 })).toBe(false);
  });

  it("counts a run the restart itself settles, such as one marked missed at boot", () => {
    const next = createRoutineDoneSignal(5_000);
    expect(next({ id: "c", status: "missed", createdAt: 1_100, finishedAt: 5_010 })).toBe(true);
  });
});
