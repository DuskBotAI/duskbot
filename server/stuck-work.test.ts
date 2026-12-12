import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CLOUD_STUCK_WORK_MS, createCloudPower } from "./cloud-power.ts";
import { HEAL_EVERY_MS, healStuckWork, STUCK_RUN_FAILED, stuckWorkLimitMs, stuckWorkLine, workProgress } from "./stuck-work.ts";

const START = 1_800_000_000_000;
const dirs: string[] = [];
const closers: Array<() => void> = [];
afterEach(() => { for (const close of closers.splice(0)) close(); for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const tempDir = () => { const dir = mkdtempSync(join(tmpdir(), "dusk-stuck-work-")); dirs.push(dir); return dir; };

const held = {
  bots: () => [{ id: "375580f7-aaaa", busy: true, dispatch: false, room: false, threads: [{ id: "bea82d11-bbbb", activity: "working", watched: false }] }],
  rooms: () => [] as string[],
  runs: () => [{ id: "run-12345678x", botId: "375580f7-aaaa", status: "running" }, { id: "run-queued-9", botId: "e7e0d4aa", status: "queued" }, { id: "run-done-000", botId: "x", status: "completed" }],
  vpsThreads: () => 1,
};

function view(dataDir: string, now: () => number, failRunning: (message: string) => number = () => 0) {
  const lines: string[] = [], failed: string[] = [];
  let restarts = 0;
  const v = { ...held, dataDir, now, log: (line: string) => lines.push(line), restart: () => { restarts++; },
    failRunning: (message: string) => { failed.push(message); return failRunning(message); } };
  return { v, lines, failed, restarts: () => restarts };
}

describe("a home's stuck work", () => {
  it("says what held it in ids and codes only, running and queued runs included", () => {
    expect(stuckWorkLine(held)).toBe("[cloud power] stuck work: bots 375580f7(busy task:bea82d11:working:unwatched); rooms none; runs run-1234:375580f7:running, run-queu:e7e0d4aa:queued; vps threads 1");
  });

  it("fails running routine runs for good, then restarts, at most once per HEAL_EVERY_MS across restarts", () => {
    const dataDir = tempDir();
    let at = START;
    const first = view(dataDir, () => at, () => 2);
    expect(healStuckWork(first.v)).toBe("restarted");
    expect(first.failed).toEqual([STUCK_RUN_FAILED]);
    expect(first.restarts()).toBe(1);
    expect(JSON.parse(readFileSync(join(dataDir, "stuck-work-heal.json"), "utf8"))).toEqual({ at: START });
    // the restarted server, wedged again soon after: logged only
    at += HEAL_EVERY_MS - 60_000;
    const again = view(dataDir, () => at);
    expect(healStuckWork(again.v)).toBe("held");
    expect(again.restarts()).toBe(0);
    expect(again.failed).toEqual([]);
    expect(again.lines.at(-1)).toMatch(/not restarting, the home restarted for stuck work/);
    at += 120_000;
    expect(healStuckWork(view(dataDir, () => at).v)).toBe("restarted");
  });

  it("does not restart when the running runs could not be settled: they would start again and could send twice", () => {
    const s = view(tempDir(), () => START, () => { throw new Error("disk full"); });
    expect(healStuckWork(s.v)).toBe("held");
    expect(s.restarts()).toBe(0);
    expect(s.lines.at(-1)).toMatch(/could not settle running routine runs/);
  });

  it("waits past the server's own stall limits when they were raised", () => {
    expect(stuckWorkLimitMs(2 * 3_600_000, 30 * 60_000)).toBe(CLOUD_STUCK_WORK_MS);
    expect(stuckWorkLimitMs(5 * 3_600_000, 30 * 60_000)).toBe(5.5 * 3_600_000);
    expect(stuckWorkLimitMs(60_000, 4 * 3_600_000)).toBe(4.5 * 3_600_000);
  });
});

describe("the home's work progress, as the server wires it", () => {
  function wired() {
    let clock = START, waiting = false;
    const moved = workProgress({ waitingOnPerson: () => waiting, now: () => clock });
    const healed: string[][] = [];
    const state = { turn: false };
    const power = createCloudPower({ dataDir: tempDir(), now: () => clock, broadcast: () => {}, onStuckWork: (codes) => healed.push(codes), probes: {
      turn: () => state.turn, run: () => false, liveCall: () => false, computer: () => false, maintenance: () => false, nextDueAt: () => null, progressAt: moved.progressAt,
    } });
    closers.push(() => power.close());
    const pass = (ms: number) => { for (let left = ms; left > 0; left -= 5_000) { clock += Math.min(5_000, left); power.tick(); } };
    return { power, state, healed, pass, moved, wait: (on: boolean) => { waiting = on; } };
  }

  it("never heals a turn waiting four hours on a person's answer, and does once it goes quiet after the answer", () => {
    const h = wired();
    h.state.turn = true; h.moved.note(); h.wait(true);
    h.pass(4 * 3_600_000);
    expect(h.power.report().busy).toContain("turn");
    expect(h.healed).toEqual([]);
    h.wait(false); h.moved.note();
    h.pass(CLOUD_STUCK_WORK_MS + 5_000);
    expect(h.healed).toEqual([["turn"]]);
  });

  it("keeps a turn whose engine keeps talking busy", () => {
    const h = wired();
    h.state.turn = true;
    for (let n = 0; n < 6; n++) { h.moved.note(); h.pass(3_600_000); }
    expect(h.healed).toEqual([]);
  });
});
