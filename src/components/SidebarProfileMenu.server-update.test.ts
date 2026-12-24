import { createElement, type EffectCallback } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ServerUpdateCheck } from "@/lib/server-update";

// React's hooks are replayed by hand.
const f = vi.hoisted(() => ({ values: [] as unknown[], index: 0, effects: [] as EffectCallback[], check: null as unknown }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => { const index = f.index++; if (!(index in f.values)) f.values[index] = initial; return [f.values[index], (next: unknown) => { f.values[index] = next; }]; },
  useEffect: (effect: EffectCallback) => { f.effects.push(effect); },
}));
vi.mock("@/state/store", () => ({ api: vi.fn(async () => f.check), useStore: () => ({ state: { config: {} }, dispatch: vi.fn() }) }));
import { api } from "@/state/store";
import { useServerUpdateItem } from "./SidebarProfileMenu";

// The server the window shows, on 0.1.116 from npm, while 0.1.127 is out.
const npmServer: ServerUpdateCheck = {
  current: "0.1.116", install: "npm", latest: "0.1.127", available: true, command: "duskbot update", restart: true,
};
let entry: ReturnType<typeof useServerUpdateItem>;
function render() {
  f.index = 0; f.effects = [];
  renderToStaticMarkup(createElement(() => { entry = useServerUpdateItem(true); return null; }));
}
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
async function checkedRow(page: object) {
  f.values = [];
  vi.stubGlobal("window", page);
  render();
  for (const effect of f.effects) effect();
  await flush();
  render();
  entry!.item.onSelect?.();
  await flush();
  render();
  return { label: entry!.item.label, subtitle: entry!.item.subtitle, attention: entry!.item.attention };
}

beforeEach(() => { f.check = npmServer; });
afterEach(() => vi.unstubAllGlobals());

it("in the app on another server, says the update is that server's, for whoever runs it", async () => {
  const workspaces = { state: vi.fn(async () => ({ local: false, name: "Office Mac", origin: "https://bots.example.test" })) };
  expect(await checkedRow({ duskDesktop: { app: { version: "0.1.127", ownPage: false }, workspaces }, location: { host: "bots.example.test" } })).toEqual({
    label: "Office Mac can update to 0.1.127",
    subtitle: "Whoever runs that server updates it with: duskbot update, then restarts it",
    attention: true,
  });
});

it("names the server by its address until the app says its saved name", async () => {
  const workspaces = { state: vi.fn(() => new Promise(() => {})) };
  expect((await checkedRow({ duskDesktop: { app: { version: "0.1.127", ownPage: false }, workspaces }, location: { host: "bots.example.test" } })).label)
    .toBe("bots.example.test can update to 0.1.127");
});

it("keeps today's row in a browser on that server and in the app on this computer", async () => {
  const today = {
    label: "Version 0.1.127 available (release notes)",
    subtitle: "Update with: duskbot update, then restart the app",
    attention: true,
  };
  expect(await checkedRow({ location: { host: "bots.example.test" } })).toEqual(today);
  expect(await checkedRow({ duskDesktop: { app: { version: "0.1.127", ownPage: true } }, location: { host: "127.0.0.1:8799" } })).toEqual(today);
});


it("sends Update now and the idle update preference to the linked workspace", async () => {
  const compose = { supported: true, automatic: false, phase: "idle" as const };
  f.check = { install: "docker", current: "0.2.22", latest: "0.2.23", available: true, compose };
  const row = await checkedRow({ location: { host: "office.example.test" }, duskDesktop: { app: { ownPage: false }, workspaces: { state: async () => ({ local: false, name: "Office" }) } } });
  expect(row.label).toBe("Update Office to 0.2.23");
  f.check = { ...compose, automatic: true };
  entry!.toggleAutomatic!();
  await flush();
  render();
  expect(api).toHaveBeenCalledWith("/api/updates/automatic", expect.objectContaining({ method: "POST", body: '{"enabled":true}' }));
  f.check = { ...compose, phase: "updating" };
  entry!.item.onSelect?.();
  await flush();
  render();
  expect(api).toHaveBeenCalledWith("/api/updates/apply", expect.objectContaining({ method: "POST" }));
  expect(entry!.pending).toBe(true);
});

// a mac on 0.2.32 outside 0.2.33's staged rollout: its server sees 0.2.33 on dusk.bot, its own updater holds it back
const heldDesktop: ServerUpdateCheck = { current: "0.2.32", install: "desktop", latest: "0.2.33", available: true, releaseUrl: "https://dusk.bot/download" };

it("in a mac app that installs its own updates, checks through that updater and never points at the download page", async () => {
  f.check = heldDesktop;
  vi.mocked(api).mockClear();
  const appUpdate = { state: vi.fn(async () => ({ ready: null, available: null, manual: null, mode: "self" })), download: vi.fn(async () => null), onState: () => () => {}, restart: vi.fn() };
  const row = await checkedRow({ duskDesktop: { app: { version: "0.2.32", ownPage: true }, appUpdate }, location: { host: "127.0.0.1:8799" } });
  expect(appUpdate.download).toHaveBeenCalledOnce();
  expect(api).not.toHaveBeenCalledWith("/api/updates/check", expect.anything());
  expect(row.label).toBe("You're up to date");
  expect(row.subtitle ?? "").not.toMatch(/dusk\.bot/);
});

it("leaves a found update to the app's own updater rather than a download link", async () => {
  f.check = heldDesktop;
  const appUpdate = { state: vi.fn(async () => ({ ready: "0.2.33", available: "0.2.33", manual: null, mode: "self" })), download: vi.fn(async () => "0.2.33"), onState: () => () => {}, restart: vi.fn() };
  const row = await checkedRow({ duskDesktop: { app: { version: "0.2.32", ownPage: true }, appUpdate }, location: { host: "127.0.0.1:8799" } });
  expect(row).toEqual({ label: "Check for updates", subtitle: undefined, attention: false });
});

it("keeps the server's download link where the app can't install its own update (a .deb)", async () => {
  f.check = heldDesktop;
  const appUpdate = { state: vi.fn(async () => ({ ready: null, mode: "notice" })), download: vi.fn(async () => null), onState: () => () => {}, restart: vi.fn() };
  const row = await checkedRow({ duskDesktop: { app: { version: "0.2.32", ownPage: true }, appUpdate }, location: { host: "127.0.0.1:8799" } });
  expect(appUpdate.download).not.toHaveBeenCalled();
  expect(row.subtitle).toBe("Download it from dusk.bot/download");
});
