import { describe, expect, it } from "vitest";
import { lanePool, runLanes, uiLanes } from "./ui-lanes.ts";

const tick = () => new Promise((done) => setTimeout(done, 1));

describe("ui lanes", () => {
  it("reads DUSK_UI_LANES and falls back to a count of at least one", () => {
    expect(uiLanes({ DUSK_UI_LANES: "3" })).toBe(3);
    expect(uiLanes({ DUSK_UI_LANES: "0" })).toBeGreaterThanOrEqual(1);
    expect(uiLanes({})).toBeLessThanOrEqual(4);
  });

  it("hands every item out once, in order, never two at a time to one lane", async () => {
    const busy = new Set<string>();
    const done: number[] = [];
    await runLanes(Array.from({ length: 9 }, (_, i) => i), ["a", "b", "c"], async (lane, item, index) => {
      expect(busy.has(lane)).toBe(false);
      expect(item).toBe(index);
      busy.add(lane);
      await tick();
      busy.delete(lane);
      done.push(item);
    });
    expect(done.sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("stops taking work after an error and throws it once every lane is idle", async () => {
    const started: number[] = [];
    await expect(runLanes([0, 1, 2, 3, 4, 5], ["a", "b"], async (_lane, item) => {
      started.push(item);
      await tick();
      if (item === 1) throw new Error("boom");
    })).rejects.toThrow("boom");
    expect(started.length).toBeLessThan(6);
  });

  it("lends each lane to one taker at a time, first asked first served", async () => {
    const pool = lanePool(["a"]);
    const first = await pool.take();
    const order: string[] = [];
    const second = pool.take().then((lane) => { order.push("second"); return lane; });
    const third = pool.take().then((lane) => { order.push("third"); return lane; });
    pool.give(first);
    pool.give(await second);
    expect(await third).toBe("a");
    expect(order).toEqual(["second", "third"]);
  });
});
