// @vitest-environment happy-dom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ environment: null as any, current: null as any, places: [] as any[] }));
vi.mock("@/state/store", () => ({ useStore: () => ({ state: { config: {} }, dispatch: vi.fn() }) }));
vi.mock("@/lib/use-self-hosted", () => ({ useServerEnvironment: () => f.environment }));
vi.mock("@/lib/places", () => ({ usePlaces: () => ({ places: f.places }), removePlace: vi.fn() }));
vi.mock("./DesktopWorkspaceSwitcher", () => ({ useWorkspacePlace: () => ({ current: f.current }) }));
vi.mock("@/lib/vps-cloud-move", () => ({ useVpsCloudMove: () => ({ view: null }) }));
vi.mock("./CloudMoveSettings", () => ({ CloudMoveRow: () => null }));
import { WorkspacesGroup } from "./WorkspacesSettings";
const render = () => renderToStaticMarkup(createElement(WorkspacesGroup, { onAdd: vi.fn() }));
afterEach(() => { delete window.duskDesktop; f.environment = null; f.current = null; f.places = []; });

it("names the browser's server from its descriptor and offers no desktop workspace actions", () => {
  f.environment = { label: "Research server", capabilities: { selfUpdate: "operator" } };
  const html = render();
  expect(html).toContain("Research server");
  expect(html).toContain('data-workspace="server"');
  expect(html).toContain("Your bots run on this server.");
  expect(html).not.toContain("This computer");
  expect(html).not.toContain("Click one to switch");
  expect(html).not.toContain('data-settings-open="add-workspace"');
});
it("uses the browser hostname while the descriptor is unavailable", () => {
  expect(render()).toContain(window.location.hostname);
  expect(render()).not.toContain("This computer");
});
it("recognizes managed cloud in a browser without offering desktop-only setup", () => {
  f.environment = { label: "Research cloud", capabilities: { cloudHome: true } };
  const html = render();
  expect(html).toContain('data-workspace="cloud"');
  expect(html).toContain("Research cloud");
  expect(html).not.toContain('data-settings-open="add-workspace"');
});
it("keeps desktop workspace labels, switching and adding available with their bridge", () => {
  window.duskDesktop = { workspaces: { add: vi.fn(), open: vi.fn() }, app: { ownPage: true } } as never;
  f.current = { local: true, name: "My workstation" };
  f.places = [{ id: "local", name: "My workstation", kind: "computer", opens: true, active: true }, { id: "server", name: "Research server", kind: "server", opens: true }];
  const html = render();
  expect(html).toContain("My workstation");
  expect(html).toContain("Research server");
  expect(html).toContain("Click one to switch");
  expect(html).toContain('data-settings-open="add-workspace"');
});
it("hides adding in desktop clients without that capability or on a remote workspace", () => {
  window.duskDesktop = { workspaces: { open: vi.fn() }, app: { ownPage: true } } as never;
  expect(render()).not.toContain('data-settings-open="add-workspace"');
  window.duskDesktop = { workspaces: { add: vi.fn() }, app: { ownPage: false } } as never;
  expect(render()).not.toContain('data-settings-open="add-workspace"');
});
