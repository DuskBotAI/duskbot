// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RailState } from "../../electron/cloud-rail.mjs";
import { setLocale } from "@/lib/i18n";
import { refreshPlaces } from "@/lib/places";
import { noteCloudAnswered, noteCloudWaking, resetCloudPowerForTests } from "@/lib/cloud-power";

const store = vi.hoisted(() => ({ state: {} as Record<string, unknown>, dispatch: (() => {}) as (action: unknown) => void }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/state/store")>(),
  useStore: () => ({ state: store.state, dispatch: store.dispatch }),
  api: vi.fn(async () => ({ hits: [] })),
}));
const { SidebarPlaceButton, placeKind, switchPlaceCommand } = await import("./SidebarPlaceButton");
const { RECONNECTING_AFTER_MS } = await import("./LiveConnectionStrip");
const { CommandPalette } = await import("./CommandPalette");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
type Current = { local: boolean; name: string; origin?: string; home?: boolean; role?: string };
let current: Current;
let rail: RailState;
const workspaces = { state: vi.fn(async () => current), menu: vi.fn(async (): Promise<void> => {}), places: vi.fn(async () => rail), onChanged: vi.fn(() => () => {}) };
let host: HTMLDivElement, root: Root | null = null;

async function mount(element = createElement(SidebarPlaceButton)) {
  root = createRoot(host);
  await act(async () => { await refreshPlaces(); root!.render(element); });
  await act(async () => { await Promise.resolve(); });
}
const button = () => host.querySelector<HTMLButtonElement>("[data-sidebar-place] button");

beforeEach(() => {
  setLocale("en");
  current = { local: true, name: "This computer" };
  rail = { places: [], add: { cloud: false, link: false, address: false } };
  store.state = { config: {}, hydrated: true, connected: true, bots: [], groups: [], selectedId: null };
  Object.assign(window, { duskDesktop: { workspaces } });
  vi.clearAllMocks();
  try { localStorage.removeItem("dusk-place-dot-seen"); } catch { /* no storage */ }
  host = document.createElement("div"); document.body.append(host);
});
afterEach(async () => { await act(async () => root?.unmount()); root = null; host.remove(); document.body.innerHTML = ""; });

it("names what the place on screen is: this computer, a Cloud (My Cloud, a team's, home) or a server connected by hand", () => {
  expect(placeKind({ local: true })).toBe("computer");
  expect(placeKind(null, { cloudHome: true })).toBe("cloud");
  expect(placeKind({ local: false }, { cloudHome: true })).toBe("cloud");
  expect(placeKind({ local: false, role: "member" })).toBe("cloud");
  expect(placeKind({ local: false }, { team: true })).toBe("cloud");
  expect(placeKind({ local: false, home: true })).toBe("cloud");
  expect(placeKind({ local: false })).toBe("server");
});

it("one round button like search and +: the place's icon, an online dot, and its name and status for a screen reader", async () => {
  await mount();
  const control = button()!;
  expect(control.className).toContain("rounded-full");
  expect(control.className).toContain("size-10");
  expect(control.getAttribute("aria-haspopup")).toBe("menu");
  expect(control.getAttribute("aria-label")).toBe("Switch server: This computer · Online");
  expect(control.querySelector("[data-icon-name]")?.getAttribute("data-icon-name")).toBe("laptop");
  expect(control.querySelector("[data-place-dot]")?.className).toContain("bg-success");
});

it("a click opens main's native list of places, the one switch every place shares; the page never reads the list", async () => {
  await mount();
  await act(async () => { button()!.click(); await Promise.resolve(); });
  expect(workspaces.menu).toHaveBeenCalledTimes(1);
  expect(workspaces.places.mock.calls.length, "only the rail's own check, never to draw a list here").toBeLessThanOrEqual(1);
  expect(host.querySelectorAll("[role=menuitem]")).toHaveLength(0);
});

it("a server connected by hand shows the server icon and its address in the tooltip", async () => {
  current = { local: false, name: "Office", origin: "https://office.example.test" };
  await mount();
  expect(button()!.getAttribute("data-place-kind")).toBe("server");
  expect(button()!.querySelector("[data-icon-name]")?.getAttribute("data-icon-name")).toBe("server");
  expect(button()!.title).toBe("Office · Online · https://office.example.test");
});

it("offline once the network has been gone past a blip and the live stream with it, said in words as well as the dot", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  store.state = { ...store.state, connected: false };
  await mount();
  await act(async () => { window.dispatchEvent(new Event("offline")); });
  expect(button()!.getAttribute("data-place-status")).toBe("online");
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS); });
  expect(button()!.getAttribute("data-place-status")).toBe("offline");
  expect(button()!.getAttribute("aria-label")).toBe("Switch server: This computer · Offline");
  expect(button()!.querySelector("[data-place-dot]")?.className).toContain("bg-danger");
  await act(async () => { window.dispatchEvent(new Event("online")); });
  expect(button()!.getAttribute("data-place-status")).toBe("reconnecting");
  expect(button()!.getAttribute("aria-label")).toBe("Switch server: This computer · Reconnecting");
  expect(button()!.querySelector("[data-place-dot]")?.className).toContain("bg-ink-tertiary");
  store.state = { ...store.state, connected: true };
  await act(async () => { root!.render(createElement(SidebarPlaceButton)); });
  expect(button()!.getAttribute("data-place-status")).toBe("online");
  vi.useRealTimers();
});

it("a live stream that is up reads online even while the browser says the network is gone", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await mount();
  await act(async () => { window.dispatchEvent(new Event("offline")); });
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS * 2); });
  expect(button()!.getAttribute("data-place-status")).toBe("online");
  await act(async () => { window.dispatchEvent(new Event("online")); });
  vi.useRealTimers();
});

it("a Cloud waking reads as waking, never offline, while its live stream is down; online once it answers", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  current = { local: false, name: "My Cloud", origin: "https://home.example.test", home: true };
  store.state = { ...store.state, connected: false };
  await mount();
  act(() => noteCloudWaking());
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS * 5); });
  expect(button()!.getAttribute("data-place-status")).toBe("waking");
  expect(button()!.getAttribute("aria-label")).toBe("Switch server: My Cloud · Waking…");
  expect(button()!.querySelector("[data-place-dot]")?.className).toContain("bg-ink-tertiary");
  act(() => noteCloudAnswered());
  expect(button()!.getAttribute("data-place-status")).toBe("online");
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS); });
  expect(button()!.getAttribute("data-place-status")).toBe("reconnecting");
  store.state = { ...store.state, connected: true };
  await act(async () => { root!.render(createElement(SidebarPlaceButton)); });
  expect(button()!.getAttribute("data-place-status")).toBe("online");
  resetCloudPowerForTests();
  vi.useRealTimers();
});

it("says so when main can't open the list", async () => {
  workspaces.menu.mockRejectedValueOnce(new Error("no"));
  await mount();
  await act(async () => { button()!.click(); await Promise.resolve(); });
  await act(async () => { await Promise.resolve(); });
  expect(host.querySelector("[role=alert]")?.textContent).toBe("Could not open the server list. Try the server menu.");
});

it("My Cloud as home with nothing else still shows the place button, a cloud, which opens the list; nothing in a browser", async () => {
  current = { local: false, name: "My Cloud", home: true };
  await mount();
  const control = button()!;
  expect(control.getAttribute("data-place-kind")).toBe("cloud");
  expect(control.innerHTML).toContain("cloud");
  await act(async () => control.click());
  expect(workspaces.menu).toHaveBeenCalledTimes(1);
  await act(async () => root?.unmount());
  Object.assign(window, { duskDesktop: undefined });
  await mount();
  expect(host.querySelector("[data-sidebar-place]")).toBeNull();
  expect(switchPlaceCommand()).toBeNull();
});

it("this computer shows the laptop, a cloud window the cloud", async () => {
  await mount();
  expect(button()!.getAttribute("data-place-kind")).toBe("computer");
  await act(async () => root?.unmount());
  current = { local: false, name: "My Cloud" };
  store.state = { ...store.state, config: { cloudHome: true } };
  await mount();
  expect(button()!.getAttribute("data-place-kind")).toBe("cloud");
});

it("⌘K finds it as switch place, or by typing workspace, and opens the same native list", async () => {
  await mount(createElement(CommandPalette));
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true })); });
  const input = host.querySelector<HTMLInputElement>("input")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { setter.call(input, "workspace"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  const row = [...host.querySelectorAll("button")].find((entry) => entry.textContent?.includes("Switch place"));
  expect(row).toBeTruthy();
  await act(async () => { row!.click(); await Promise.resolve(); });
  expect(workspaces.menu).toHaveBeenCalledTimes(1);
});

it("the green dot goes once the list of places has been opened, and stays gone; a red one still shows", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await mount();
  expect(button()!.querySelector("[data-place-dot]")).not.toBeNull();
  await act(async () => { button()!.click(); await Promise.resolve(); });
  expect(button()!.querySelector("[data-place-dot]")).toBeNull();
  store.state = { ...store.state, connected: false };
  await act(async () => { root!.render(createElement(SidebarPlaceButton)); });
  await act(async () => { window.dispatchEvent(new Event("offline")); });
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS); });
  expect(button()!.querySelector("[data-place-dot]")?.className).toContain("bg-danger");
  await act(async () => { window.dispatchEvent(new Event("online")); });
  store.state = { ...store.state, connected: true };
  vi.useRealTimers();
  await act(async () => root?.unmount()); root = null;
  await mount();
  const storage = (() => { try { return typeof localStorage?.getItem === "function"; } catch { return false; } })();
  if (storage) expect(button()!.querySelector("[data-place-dot]")).toBeNull();
});

it("Show me how opens the app's own place menu: its rows carry the tip's source, and closing the menu ends the tip", async () => {
  const dispatch = vi.fn();
  store.dispatch = dispatch;
  store.state = { ...store.state, cloudHowTo: true };
  const menuRows = vi.fn(async () => [{ id: "workspace-local", type: "radio" as const, label: "This computer", checked: true, kind: "computer" as const }]);
  Object.assign(window, { duskDesktop: { workspaces: { ...workspaces, menuRows, menuPick: vi.fn(async () => {}) } } });
  await mount();
  expect(menuRows).toHaveBeenCalledWith({ from: "howto" });
  expect(dispatch).not.toHaveBeenCalled();
  const trigger = host.querySelector<HTMLButtonElement>('[data-tour="server-switcher"]')!;
  await act(async () => { trigger.click(); });
  await act(async () => { await Promise.resolve(); });
  expect(workspaces.menu).not.toHaveBeenCalled();
  await act(async () => { trigger.click(); });
  await act(async () => { await Promise.resolve(); });
  expect(dispatch).toHaveBeenCalledWith({ type: "cloudHowTo", open: false });
  store.dispatch = () => {};
});
