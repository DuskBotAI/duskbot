import { describe, expect, it, vi } from "vitest";
import { handleBack } from "./platform";
import { backLayerCount, closesOnBack, closeTopSheet, layerBackGesture, subscribeBackLayers } from "./back-layers";

describe("Android's back", () => {
  it("goes to the newest layer only, and to an older one only when it declines", () => {
    const app = vi.fn(() => true);
    const fullScreen = vi.fn(() => true);
    expect(handleBack([app, fullScreen])).toBe(true);
    expect(fullScreen).toHaveBeenCalledOnce();
    expect(app).not.toHaveBeenCalled();

    const firstStep = vi.fn(() => false);
    expect(handleBack([app, firstStep])).toBe(true);
    expect(app).toHaveBeenCalledOnce();
  });

  it("hears when a layer that closes on back opens and goes, so the first screen can hand back to the system", () => {
    const heard = vi.fn();
    const stop = subscribeBackLayers(heard);
    const close = closesOnBack(() => {});
    expect(backLayerCount()).toBe(1);
    close();
    expect(backLayerCount()).toBe(0);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it("is taken by nobody on the first screen, so the app goes to the background", () => {
    expect(handleBack([() => false])).toBe(false);
    expect(handleBack([])).toBe(false);
  });

  it("asks the page pushed deeper first when two open together, and a later layer before both", () => {
    const closed: string[] = [];
    const open = [
      closesOnBack(() => closed.push("inner"), { depth: 2 }),
      closesOnBack(() => closed.push("outer"), { depth: 1 }),
      closesOnBack(() => closed.push("menu")),
    ];
    for (const leave of [open[2], open[0], open[1]]) { closeTopSheet(); leave(); }
    expect(closed).toEqual(["menu", "inner", "outer"]);
  });

  it("gives the whole gesture to the layer on top as it starts", () => {
    const under = vi.fn(() => true);
    const top = vi.fn(() => true);
    const leaveUnder = closesOnBack(() => {}, { gesture: under });
    const leaveTop = closesOnBack(() => {}, { gesture: top });
    expect(layerBackGesture({ phase: "start", progress: 0 })).toBe(true);
    leaveTop();
    expect(layerBackGesture({ phase: "commit" })).toBe(true);
    expect(top).toHaveBeenCalledTimes(2);
    expect(under).not.toHaveBeenCalled();
    leaveUnder();
  });

  it("leaves the commit to the app when the top layer draws no gesture", () => {
    const under = vi.fn(() => true);
    const leaves = [closesOnBack(() => {}, { gesture: under }), closesOnBack(() => {})];
    expect(layerBackGesture({ phase: "start", progress: 0 })).toBe(false);
    expect(layerBackGesture({ phase: "commit" })).toBe(false);
    expect(under).not.toHaveBeenCalled();
    for (const leave of leaves) leave();
  });
});
