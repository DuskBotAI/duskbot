import { describe, expect, it } from "vitest";
import { placeExistsHere, settleArrivedPlaces } from "./arrived-places.ts";
import { cloudHomeOffersPlace } from "./cloud-home.ts";
import { Store } from "./store.ts";
import type { Surface } from "./surface.ts";

const server = { desktopApp: false, restoredNow: false, platform: "linux" as const };

describe("places bots bring from another computer", () => {
  it("knows which servers never have the person's own computer", () => {
    expect(placeExistsHere("local", server)).toBe(false);
    expect(placeExistsHere("local", { ...server, desktopApp: true })).toBe(true);
    expect(placeExistsHere("local", { ...server, platform: "darwin" })).toBe(true);
    expect(placeExistsHere("local", { ...server, platform: "darwin", restoredNow: true })).toBe(false);
    expect((["cloud", "vm", "browser"] as Surface[]).every((place) => placeExistsHere(place, server))).toBe(true);
    expect(placeExistsHere("vm", { ...server, cloudOffers: cloudHomeOffersPlace })).toBe(false);
  });

  it("moves only bots and conversations set to a missing place to Auto, once", () => {
    const store = new Store(() => ({ instanceId: "claude", model: "opus" }));
    const local = store.createBot({ name: "Own computer" }), cloud = store.createBot({ name: "Cloud" }), off = store.createBot({ name: "Off" });
    store.patchBot(local.id, { computer: "local" });
    store.patchBot(cloud.id, { computer: "cloud" });
    store.patchBot(off.id, { computer: "off" });
    store.patchTask(cloud.id, cloud.threadId, { surface: "local", surfaceSource: "user" });
    const exists = (place: Surface) => placeExistsHere(place, server);

    expect(settleArrivedPlaces(store, exists).sort()).toEqual([local.id, cloud.id].sort());
    expect(store.bot(local.id)?.computer).toBeUndefined();
    expect(store.bot(cloud.id)?.computer).toBe("cloud");
    expect(store.bot(off.id)?.computer).toBe("off");
    expect(store.taskByThread(cloud.id, cloud.threadId)?.surface).toBeUndefined();
    expect(settleArrivedPlaces(store, exists)).toEqual([]);
  });
});
