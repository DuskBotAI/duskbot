import { mkdtempSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SPILL_MAX_AGE_MS, startSpillReaper, spillReaper } from "./mcp-gate.ts";

const dirs: string[] = [];
afterEach(() => {
  clearInterval(spillReaper);
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function ageFile(path: string, secondsAgo: number): void {
  const now = 1_700_000_000_000;
  const mtime = now - secondsAgo * 1000;
  utimesSync(path, mtime / 1000, mtime / 1000);
}

describe("spill directory background reaper", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sweeps immediately on start and re-sweeps on its interval", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-spill-reaper-"));
    dirs.push(dir);

    const oldFile = join(dir, "old-result.json");
    const newFile = join(dir, "new-result.json");
    writeFileSync(oldFile, "{}");
    writeFileSync(newFile, "{}");
    ageFile(oldFile, 25 * 60 * 60); // older than SPILL_MAX_AGE_MS (24 h)
    ageFile(newFile, 1); // fresh

    startSpillReaper(dir, 50);

    vi.advanceTimersByTime(100);

    expect(readdirSync(dir)).not.toContain("old-result.json");
    expect(readdirSync(dir)).toContain("new-result.json");

    // A second old file must be removed by the recurring interval sweep.
    const secondOld = join(dir, "second-old-result.json");
    writeFileSync(secondOld, "{}");
    ageFile(secondOld, 25 * 60 * 60);

    vi.advanceTimersByTime(100);

    expect(readdirSync(dir)).not.toContain("second-old-result.json");
    expect(statSync(join(dir, "new-result.json")).isFile()).toBe(true);
  });
});
