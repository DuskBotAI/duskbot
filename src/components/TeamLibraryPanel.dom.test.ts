// @vitest-environment happy-dom
import { act, createElement, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const opened = vi.hoisted(() => ({ connectApps: 0 }));
vi.mock("@/state/store", async (original) => {
  const store = await original<typeof import("@/state/store")>();
  return { ...store, api: async () => ({ organization: null, packages: [] }), useStore: () => ({ state: store.initialState, dispatch: vi.fn() }) };
});
vi.mock("./ReadyBotGallery", () => ({ ReadyBotGallery: () => null }));
vi.mock("./TeamLibraryPanelOrg", () => ({ OrgLibraryTab: () => null }));
vi.mock("./connect-apps/open", () => ({ openConnectApps: () => { opened.connectApps += 1; } }));

import { TeamLibraryPanel } from "./TeamLibraryPanel";
import { markTemplatesHandoff, takeConnectAppsReturn } from "./SidebarTemplates";
import { glassPopupTopInset } from "@/lib/glass-popup";

let root: Root;
const sheet = () => document.querySelector<HTMLElement>(".templates-sheet")!;
const scrim = () => document.querySelector<HTMLElement>(".templates-scrim")!;
const backToConnectApps = () => sheet().querySelector<HTMLButtonElement>('header button[aria-label="Connect apps"]');

async function open(fromConnectApps: boolean) {
  if (fromConnectApps) markTemplatesHandoff();
  const onClose = vi.fn();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(createElement(TeamLibraryPanel, { onClose, onImported: vi.fn(), returnFocusRef: createRef<HTMLButtonElement>() })); });
  return onClose;
}

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  opened.connectApps = 0;
});

describe("Templates opened from Connect apps", () => {
  // the frame's height (Connect apps' 702px against Templates' own 700px) is measured in a real browser: happy-dom drops a
  // min() height
  it("is that window's next page: its place, the page sliding in, and an arrow back that slides Connect apps back in", async () => {
    const onClose = await open(true);
    expect(scrim().style.paddingTop).toBe("0px");
    expect(sheet().getAttribute("data-wipe-in")).toBe("push");
    await act(async () => backToConnectApps()!.click());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opened.connectApps).toBe(1);
    expect(takeConnectAppsReturn()).toBe(true);
  });

  it("slides its page in once: a page swapped in after the slide (a preview, back to the list) stays still", async () => {
    await open(true);
    const page = sheet().querySelector("header")!;
    const end = (target: Element, animationName: string) => act(async () => { target.dispatchEvent(new AnimationEvent("animationend", { bubbles: true, animationName })); });
    await end(page.querySelector("h2")!, "overlay-fade-in");
    expect(sheet().getAttribute("data-wipe-in"), "an animation inside a page is not the slide").toBe("push");
    await end(page, "window-page-push-in");
    expect(sheet().hasAttribute("data-wipe-in")).toBe(false);
    expect(scrim().style.paddingTop, "still in Connect apps' place").toBe("0px");
    expect(backToConnectApps()).not.toBeNull();
  });

  it("opened from anywhere else keeps its own place, has no arrow back and plays no page slide", async () => {
    await open(false);
    expect(scrim().style.paddingTop).toBe(`${glassPopupTopInset()}px`);
    expect(sheet().hasAttribute("data-wipe-in")).toBe(false);
    expect(backToConnectApps()).toBeNull();
  });
});
