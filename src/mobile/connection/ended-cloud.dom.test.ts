// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MobileConnectionRecord } from "../../../shared/mobile-link";
import type { AccountPlaces, MobileCloud } from "../account/account-client";

const account = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("../account/AccountGate", () => ({ useMobileAccount: () => account.current }));
const { usePausedPlace } = await import("./PausedPlace");
const { cloudOwner } = await import("./ConnectionGate");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const KEPT = Date.UTC(2027, 0, 19, 9);
const OLD = "https://d0a1b2c3d4e5f6a7b8c9d.dusk.bot";
const LIVE = "https://d2a1b2c3d4e5f6a7b8c9f.dusk.bot";
const saved: MobileConnectionRecord = { id: "a", environmentId: "env-a", label: "My Cloud", transport: "https", origin: OLD, via: [{ kind: "https", url: OLD }],
  sessionRef: "token.a", capabilities: {} as MobileConnectionRecord["capabilities"], account: { id: "acct-b", email: "b@example.test" }, addedAt: 1, lastUsedAt: 1 };
const cloud = (id: string, over: Partial<MobileCloud> = {}): MobileCloud => ({ id, name: "My Cloud", status: "ready", origin: LIVE, primary: true, asleep: false, ...over });
const places = (clouds: MobileCloud[]): AccountPlaces => ({ clouds, teams: [], computers: [] });
let lists: Record<string, AccountPlaces>;
const client = () => ({
  account: { id: "acct-a", email: "a@example.test" },
  accounts: [{ id: "acct-a", email: "a@example.test" }, { id: "acct-b", email: "b@example.test" }],
  places: vi.fn(async (id?: string) => lists[id ?? "acct-a"] ?? null),
});

let host: HTMLDivElement, root: Root | null = null;
const seen: unknown[] = [];
function Probe({ record, attempt }: { record: MobileConnectionRecord | null; attempt: number }) { seen.push(usePausedPlace(record, attempt)); return null; }
const render = (record: MobileConnectionRecord | null, attempt = 1) => act(async () => { root!.render(createElement(Probe, { record, attempt })); });
beforeEach(() => {
  host = document.createElement("div"); root = createRoot(host); seen.length = 0;
  lists = { "acct-a": places([cloud("c-live")]), "acct-b": places([cloud("c-old", { status: "ended", origin: null, deleteAfter: KEPT })]) };
  account.current = client();
});
afterEach(async () => { await act(async () => root?.unmount()); root = null; });

describe("the place on screen that didn't answer", () => {
  it("is still being asked about, then paused, when the phone's other account owns the archived cloud", async () => {
    await render(saved);
    expect(seen[0]).toBeUndefined();
    expect(seen.at(-1)).toEqual({ kind: "ended", deleteAt: KEPT });
    expect((account.current as ReturnType<typeof client>).places.mock.calls.map(([id]) => id).sort()).toEqual(["acct-a", "acct-b"]);
  });

  it("stops reading paused once the cloud is bought back at its address, asked again on the next attempt", async () => {
    await render(saved, 1);
    expect(seen.at(-1)).toEqual({ kind: "ended", deleteAt: KEPT });
    lists["acct-b"] = places([cloud("c-old", { origin: OLD })]);
    await render(saved, 2);
    expect(seen.at(-1)).toBeNull();
    expect(seen.slice(seen.indexOf(seen.find((value) => value && typeof value === "object")!))).not.toContain(undefined);
  });

  it("is plainly not paused with nobody signed in", async () => {
    account.current = null;
    await render(saved);
    expect(seen.every((value) => value === null)).toBe(true);
  });
});

describe("the gate learning which cloud a saved place is", () => {
  it("names the owning account and its cloud id while the list still gives the address, the saved account asked first", async () => {
    lists["acct-b"] = places([cloud("c-old", { origin: OLD })]);
    const accounts = client();
    expect(await cloudOwner(accounts, saved)).toEqual({ owner: { id: "acct-b", email: "b@example.test" }, cloudId: "c-old" });
    expect(accounts.places.mock.calls[0]?.[0]).toBe("acct-b");
  });
});
