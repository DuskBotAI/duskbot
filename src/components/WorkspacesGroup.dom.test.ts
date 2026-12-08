// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";

vi.mock("@/state/store", async (original) => ({
  ...await original<typeof import("@/state/store")>(),
  useStore: () => ({ state: { bots: [], config: {} }, dispatch: vi.fn() }),
}));
vi.mock("@/lib/places", async (original) => ({ ...await original<typeof import("@/lib/places")>(), usePlaces: () => ({ places: [] }) }));
const shown = vi.hoisted(() => ({ current: null as null | { local: boolean; name: string; origin?: string } }));
vi.mock("./DesktopWorkspaceSwitcher", () => ({ useWorkspacePlace: () => ({ current: shown.current, error: "" }),
  openServerMenu: (bridge: { menu: () => Promise<void> }) => bridge.menu() }));
vi.mock("@/lib/vps-cloud-move", () => ({ useVpsCloudMove: () => ({ view: null }) }));
vi.mock("./CloudMoveSettings", () => ({ CloudMoveRow: () => null }));
import { WorkspacesGroup } from "./WorkspacesSettings";

afterEach(() => { shown.current = null; vi.unstubAllGlobals(); delete (window as { duskDesktop?: unknown }).duskDesktop; document.body.replaceChildren(); });

async function addRow(desktop: unknown) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setLocale("en");
  (window as { duskDesktop?: unknown }).duskDesktop = desktop;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const onAdd = vi.fn();
  await act(async () => root.render(createElement(WorkspacesGroup, { onAdd })));
  const row = host.querySelector<HTMLElement>('[data-settings-open="add-workspace"]');
  if (row) await act(async () => row.click());
  await act(async () => root.unmount());
  return { shown: Boolean(row), onAdd };
}

it("offers adding a cloud or a server of one's own on this computer's own page, as before", async () => {
  const { shown, onAdd } = await addRow({ app: { version: "1", ownPage: true }, workspaces: {} });
  expect(shown).toBe(true);
  expect(onAdd).toHaveBeenCalledTimes(1);
});

it("leaves the row out entirely in a dusk cloud or server window and in a remote client", async () => {
  expect((await addRow({ app: { version: "1", ownPage: false }, workspaces: {} })).shown).toBe(false);
  expect((await addRow({ app: { version: "1", ownPage: true }, remoteClient: { active: true } })).shown).toBe(false);
});

async function serverWindow(open: (id: string) => Promise<void>, menu: () => Promise<void>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setLocale("en");
  shown.current = { local: false, name: "780546b093412098ca", origin: "https://own.example" };
  (window as { duskDesktop?: unknown }).duskDesktop = { platform: "win32", app: { version: "1", ownPage: false }, workspaces: { open, menu } };
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  await act(async () => root.render(createElement(WorkspacesGroup, { onAdd: vi.fn() })));
  return { host, root };
}

it("lists This computer in a server's window beside the server it shows, and switches back to it on a click", async () => {
  const open = vi.fn(async () => {}), menu = vi.fn(async () => {});
  const { host, root } = await serverWindow(open, menu);
  const rows = [...host.querySelectorAll<HTMLElement>("[data-workspace]")];
  expect(rows.map((row) => row.getAttribute("data-workspace"))).toEqual(["computer", "server"]);
  expect(rows[0]!.textContent).toContain("This computer");
  expect(rows[1]!.querySelector("[data-workspace-current]"), "the server stays marked as the one on screen").not.toBeNull();
  await act(async () => rows[0]!.querySelector("button")!.click());
  expect(open).toHaveBeenCalledWith("local");
  expect(menu).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

it("falls back to the Server menu, which always lists This computer, on an app whose pages can't open it directly", async () => {
  const open = vi.fn(async () => { throw new Error("workspaces:open is only available in this app's window"); }), menu = vi.fn(async () => {});
  const { host, root } = await serverWindow(open, menu);
  await act(async () => host.querySelector<HTMLElement>('[data-workspace="computer"] button')!.click());
  expect(menu).toHaveBeenCalledTimes(1);
  expect(host.textContent).not.toContain("Could not");
  await act(async () => root.unmount());
});
