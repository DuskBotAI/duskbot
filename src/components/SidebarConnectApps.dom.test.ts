// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { setSidebarAppsHidden, SIDEBAR_APPS_HIDDEN_KEY } from "@/lib/sidebar-preferences";
import { initialState } from "@/state/store";

const inventory = vi.hoisted(() => ({ services: {} as Record<string, { connected: boolean }> }));

vi.mock("@/state/store", async (original) => ({ ...await original<typeof import("@/state/store")>(), useStore: () => ({ state: initialState, dispatch: vi.fn() }) }));
vi.mock("@/lib/connected-apps", () => ({ preloadConnectedApps: async () => ({ services: inventory.services, authoritative: true }) }));
vi.mock("./bot-settings/useBotApps", () => ({ loadAppCards: async () => new Map([["github", { slug: "github", label: "GitHub", logo: null, domain: "github.com" }]]) }));

import { SidebarConnectApps } from "./SidebarConnectApps";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function pill(services: Record<string, { connected: boolean }>, circle = false) {
  inventory.services = services;
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(createElement(SidebarConnectApps, { circle })); });
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  const button = document.querySelector<HTMLButtonElement>('[data-sidebar-nav="apps"]')!;
  const seen = { label: circle ? button.getAttribute("aria-label") : button.firstElementChild!.textContent, faces: [...button.querySelectorAll("[data-app-face]")].map((face) => face.getAttribute("data-app-face")) };
  act(() => root.unmount());
  document.body.innerHTML = "";
  return seen;
}

it("always asks to connect apps, as grok's pill does, showing the featured apps not yet connected", async () => {
  expect(await pill({})).toEqual({ label: "Connect apps", faces: ["gmail", "notion", "slack"] });
  expect(await pill({ github: { connected: false } }), "an app that is only listed is not connected").toEqual({ label: "Connect apps", faces: ["gmail", "notion", "slack"] });
  expect(await pill({ github: { connected: true } })).toEqual({ label: "Connect apps", faces: ["gmail", "notion", "slack"] });
  expect((await pill({ gmail: { connected: true } })).faces, "a connected app gives its place to the next").toEqual(["notion", "slack", "figma"]);
  expect((await pill({ github: { connected: true } }, true)).label, "the footer's grid button keeps grok's name").toBe("Connect apps");
});

it("opens the Connect Apps window from the footer's grid button", async () => {
  const { connectAppsState, closeConnectApps } = await import("./connect-apps/open");
  closeConnectApps();
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(createElement(SidebarConnectApps, { circle: true })); });
  await act(async () => { document.querySelector<HTMLButtonElement>('[data-sidebar-nav="apps"]')!.click(); });
  expect(connectAppsState()).toMatchObject({ open: true, page: { kind: "home" } });
  act(() => { closeConnectApps(); root.unmount(); });
  document.body.innerHTML = "";
});

it.each([false, true])("hides and restores the Connect apps shortcut (circle: %s)", async (circle) => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  const container = document.createElement("div");
  const root = createRoot(container);
  const button = () => container.querySelector('[data-sidebar-nav="apps"]');
  try {
    await act(async () => { root.render(createElement(SidebarConnectApps, { circle })); });
    expect(button()).not.toBeNull();
    act(() => setSidebarAppsHidden(true));
    expect(button()).toBeNull();
    expect(localStorage.getItem(SIDEBAR_APPS_HIDDEN_KEY)).toBe("1");
    act(() => setSidebarAppsHidden(false));
    expect(button()).not.toBeNull();
    expect(localStorage.getItem(SIDEBAR_APPS_HIDDEN_KEY)).toBeNull();
  } finally {
    act(() => { root.unmount(); setSidebarAppsHidden(false); });
    vi.unstubAllGlobals();
  }
});
