import { describe, expect, it } from "vitest";
import { healStuckWork, stuckWorkLine } from "./stuck-work.ts";

const view = {
  bots: () => [{ id: "375580f7-aaaa", busy: true, dispatch: false, room: false, threads: [{ id: "bea82d11-bbbb", activity: "working", watched: false }] }],
  rooms: () => [] as string[], runs: () => [{ id: "run-12345678x", botId: "375580f7-aaaa" }], vpsThreads: () => 1,
};

describe("a home's stuck work", () => {
  it("says what held it in ids and codes only", () => {
    expect(stuckWorkLine(view)).toBe("[cloud power] stuck work: bots 375580f7(busy task:bea82d11:working:unwatched); rooms none; runs run-1234:375580f7; vps threads 1; restarting the home to clear it");
  });

  it("restarts the home after logging, and still restarts when the summary itself fails", () => {
    const lines: string[] = [];
    let restarts = 0;
    healStuckWork({ ...view, log: (line) => lines.push(line), restart: () => { restarts++; } });
    healStuckWork({ ...view, bots: () => { throw new Error("store closed"); }, log: (line) => lines.push(line), restart: () => { restarts++; } });
    expect(restarts).toBe(2);
    expect(lines[1]).toMatch(/could not say what held it \(store closed\)/);
  });
});
