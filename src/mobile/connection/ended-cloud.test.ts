import { describe, expect, it } from "vitest";
import type { MobileConnectionRecord } from "../../../shared/mobile-link";
import type { MobileCloud } from "../account/account-client";
import { pausedOf } from "./PausedPlace";
import { mergePlaces, savedCloud } from "./places";

const KEPT = Date.UTC(2027, 0, 19, 9);
const OLD = "https://d0a1b2c3d4e5f6a7b8c9d.dusk.bot";
const LIVE = "https://d2a1b2c3d4e5f6a7b8c9f.dusk.bot";
const record = (over: Partial<MobileConnectionRecord> = {}): MobileConnectionRecord => ({ id: "a", environmentId: "env-a", label: "My Cloud", transport: "https", origin: OLD,
  via: [{ kind: "https", url: OLD }], sessionRef: "token.a", capabilities: {} as MobileConnectionRecord["capabilities"], addedAt: 1, lastUsedAt: 1, ...over });
const cloud = (id: string, over: Partial<MobileCloud> = {}): MobileCloud => ({ id, name: "My Cloud", status: "ready", origin: LIVE, primary: true, asleep: false, ...over });
const archived = (id: string, over: Partial<MobileCloud> = {}) => cloud(id, { status: "ended", origin: null, deleteAfter: KEPT, ...over });
const owner = (id: string) => ({ id, email: `${id}@example.test` });

describe("a saved place whose cloud's plan ended and was archived, its address gone from the list", () => {
  it("is paused by the cloud id it was saved with, in whichever signed-in account lists it", () => {
    const saved = record({ cloudId: "c-old", account: owner("acct-b") });
    const lists = [{ accountId: "acct-a", clouds: [cloud("c-live")] }, { accountId: "acct-b", clouds: [archived("c-old")] }];
    expect(pausedOf(saved, lists)).toEqual({ kind: "ended", deleteAt: KEPT });
  });

  it("is paused when the account in use owns it, for a record saved before cloud ids were kept", () => {
    expect(pausedOf(record({ account: owner("acct-a") }), [{ accountId: "acct-a", clouds: [archived("c-old")] }])).toEqual({ kind: "ended", deleteAt: KEPT });
  });

  it("is paused when another account signed in on the phone owns it, while the one in use has a running cloud", () => {
    const lists = [{ accountId: "acct-in-use", clouds: [cloud("c-live")] }, { accountId: "acct-b", clouds: [archived("c-old")] }];
    expect(pausedOf(record({ account: owner("acct-b") }), lists)).toEqual({ kind: "ended", deleteAt: KEPT });
    expect(pausedOf(record(), lists)).toEqual({ kind: "ended", deleteAt: KEPT });
  });

  it("still matches by address, as before, when the list gives it", () => {
    expect(pausedOf(record(), [{ clouds: [archived("c-old", { origin: OLD })] }])).toEqual({ kind: "ended", deleteAt: KEPT });
  });

  it("picks the owner's cloud named as the place when the owner has more than one ended", () => {
    const lists = [{ accountId: "acct-b", clouds: [archived("c-1", { name: "Lab", deleteAfter: KEPT + 1 }), archived("c-2")] }];
    expect(savedCloud(record({ account: owner("acct-b") }), lists)?.id).toBe("c-2");
  });

  it("is never paused for a place the list says runs, by id or by address, so a cloud bought back opens", () => {
    expect(pausedOf(record({ cloudId: "c-old" }), [{ clouds: [cloud("c-old", { origin: OLD })] }])).toBeNull();
    expect(pausedOf(record(), [{ clouds: [cloud("c-old", { origin: OLD }), archived("c-other")] }])).toBeNull();
  });

  it("is not guessed for a computer, for an owner who isn't signed in here, or for a saved id the lists don't have", () => {
    const lists = [{ accountId: "acct-a", clouds: [archived("c-old")] }];
    expect(pausedOf(record({ origin: "https://192.168.1.4:5331", via: [] }), lists)).toBeNull();
    expect(pausedOf(record({ account: owner("acct-gone") }), lists)).toBeNull();
    expect(pausedOf(record({ cloudId: "c-deleted" }), lists)).toBeNull();
  });

  it("is not guessed when a team cloud of one of the accounts is at its address", () => {
    expect(pausedOf(record(), [{ accountId: "acct-a", clouds: [archived("c-old")], teams: [{ origin: OLD }] }])).toBeNull();
  });
});

describe("Settings' row for it", () => {
  it("reads paused, never not connected, for the account in use's cloud and another account's", () => {
    const places = mergePlaces({
      records: [record({ id: "live", origin: LIVE, via: [{ kind: "https", url: LIVE }], label: "Work" }), record({ id: "mine", account: owner("acct-a") }),
        record({ id: "theirs", origin: "https://d1a1b2c3d4e5f6a7b8c9e.dusk.bot", via: [], account: owner("acct-b") })],
      activeId: "live", connected: true, accountId: "acct-a",
      account: { clouds: [cloud("c-live"), archived("c-mine")], teams: [], computers: [] },
      others: [{ accountId: "acct-b", places: { clouds: [archived("c-theirs")], teams: [], computers: [] } }],
    });
    expect(places.map((place) => [place.name, place.status, place.kind])).toEqual([["Work", "online", "cloud"], ["My Cloud", "paused", "cloud"], ["My Cloud", "paused", "cloud"]]);
  });
});
