// @vitest-environment happy-dom
import { createElement } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorageReport } from "../../shared/storage-api";
import { setLocale } from "@/lib/i18n";

const GIB = 1024 ** 3;
const store = vi.hoisted(() => ({ bots: [] as Array<{ id: string; busy?: boolean }>, cloudHome: true, api: null as unknown as (path: string, init?: RequestInit) => Promise<unknown> }));
vi.mock("@/state/store", async original => ({ ...await original<typeof import("@/state/store")>(),
  api: (path: string, init?: RequestInit) => store.api(path, init),
  useStore: () => ({ state: { bots: store.bots, config: { cloudHome: store.cloudHome } }, dispatch: vi.fn() }) }));
vi.mock("./CloudRoomCard", () => ({ CloudRoomCard: () => createElement("div", { "data-room-stub": "" }) }));
vi.mock("./CloudUsageMeter", () => ({ CloudUsageCard: () => createElement("div", { "data-usage-stub": "" }) }));
import { SidebarCloudCards } from "./CloudDiskCard";

const full: StorageReport = { disk: { totalBytes: 40 * GIB, freeBytes: 2 * GIB, usedPercent: 95 }, system: null, almostFull: true,
  items: [{ kind: "cache", bytes: 3 * GIB, cleanable: true }], cleanableBytes: 3 * GIB };
const roomy: StorageReport = { ...full, disk: { totalBytes: 40 * GIB, freeBytes: 6 * GIB, usedPercent: 85 }, almostFull: false, cleanableBytes: 0, items: [] };
let container: HTMLDivElement, root: Root, report: StorageReport, calls: string[];

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setLocale("en");
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value), removeItem: (key: string) => saved.delete(key) });
  store.bots = [{ id: "chief" }];
  store.cloudHome = true;
  report = full; calls = [];
  store.api = async (path, init) => {
    calls.push(`${init?.method ?? "GET"} ${path}`);
    if (path === "/api/storage/clean") { report = roomy; return { freedBytes: 3 * GIB, storage: roomy }; }
    return report;
  };
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

const settle = async () => { for (let i = 0; i < 6; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); }); };
const show = async () => { await act(async () => { root.render(createElement(SidebarCloudCards)); }); await settle(); };
const card = () => document.querySelector("[data-cloud-disk-card]");
const button = (label: string) => [...document.querySelectorAll("button")].find(item => item.textContent === label);
const click = async (label: string) => { await act(async () => { button(label)!.click(); }); await settle(); };

describe("the disk card in the sidebar", () => {
  it("comes first when the cloud is almost full, and Free up space says what it freed", async () => {
    await show();
    expect(card()?.textContent).toBe("Your cloud is almost full38 GB of 40 GB used. dusk bot can clear 3 GB of caches and temporary files.Caches3 GBFree up spaceNot now");
    expect(document.querySelector("[data-room-stub]")).toBeNull();
    await click("Free up space");
    expect(calls).toContain("POST /api/storage/clean");
    expect(card()?.textContent).toBe("Freed 3 GB.Got it");
    await click("Got it");
    expect(card()).toBeNull();
    expect(document.querySelector("[data-room-stub]")).not.toBeNull();
  });

  it("keeps the other cards back mid-turn without showing itself", async () => {
    store.bots = [{ id: "chief", busy: true }];
    await show();
    expect(card()).toBeNull();
    expect(document.querySelector("[data-room-stub]")).toBeNull();
  });

  it("stays put after Not now, and the other cards come back", async () => {
    await show();
    await click("Not now");
    expect(card()).toBeNull();
    expect(document.querySelector("[data-usage-stub]")).not.toBeNull();
    await act(async () => { root.unmount(); }); root = createRoot(container);
    await show();
    expect(card()).toBeNull();
  });

  it("asks nothing off a dusk cloud, and shows nothing to a session without the admin scope", async () => {
    store.cloudHome = false;
    await show();
    expect(calls).toEqual([]);
    store.cloudHome = true;
    store.api = async () => { throw Object.assign(new Error("this session lacks the admin scope"), { status: 403 }); };
    await act(async () => { root.render(createElement(SidebarCloudCards)); }); await settle();
    expect(card()).toBeNull();
    expect(document.querySelector("[data-room-stub]")).not.toBeNull();
  });
});
