// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ArtifactsPanelBridge, ArtifactsPanelEvent } from "../../../electron/cloud-account.mjs";

const { ArtifactPanel, coveredBy, fixMessage } = await import("./ArtifactPanel");
const { StoreContext } = await import("@/state/store");
const { CHAT_MIN, artifactPanelState, clampPanelWidth, closePanel, mayOpenByItself, panelFits, panelMaxWidth, resetArtifactPanelForTests, showInPanel } = await import("./panel-state");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = "a0123456789abcdefghijk";
let root: Root | null = null;
let emit: (event: ArtifactsPanelEvent) => void = () => {};
const dispatch = vi.fn();

function fakeBridge(result: object = { opened: true, panel: true }) {
  const bridge = {
    open: vi.fn(async () => result),
    place: vi.fn(async () => {}),
    hide: vi.fn(async () => {}),
    focus: vi.fn(async () => {}),
    onEvent: vi.fn((callback: (event: ArtifactsPanelEvent) => void) => { emit = callback; return () => {}; }),
  };
  return bridge as typeof bridge & ArtifactsPanelBridge;
}

function mount(bridge: ArtifactsPanelBridge | null) {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => {
    root = createRoot(host);
    root.render(createElement(StoreContext.Provider, { value: { state: {}, dispatch } as never }, createElement(ArtifactPanel, { bridge })));
  });
  return host;
}
const flush = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });

beforeEach(() => { resetArtifactPanelForTests(); dispatch.mockClear(); document.documentElement.dataset.scheme = "dark"; });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

describe("the artifact beside the chat", () => {
  it("draws nothing where this desktop has no panel", () => {
    const host = mount(null);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2 }));
    expect(host.innerHTML).toBe("");
  });

  it("asks main for the artifact at the card's version and in the app's theme, with a labelled room and resize edge", async () => {
    const bridge = fakeBridge();
    const host = mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2, botId: "b1", threadId: "t1" }));
    await flush();
    expect(bridge.open).toHaveBeenCalledWith(ID, 2, "dark", false);
    expect(host.querySelector("aside")!.getAttribute("aria-label")).toBe("Tip calculator, beside the chat");
    const edge = host.querySelector("[data-artifact-panel-edge]")!;
    expect(edge.getAttribute("role")).toBe("separator");
    expect(edge.getAttribute("aria-label")).toBe("Resize the artifact");
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 3, botId: "b1", threadId: "t1" }));
    await flush();
    expect(bridge.open).toHaveBeenLastCalledWith(ID, 3, "dark", false);
  });

  it("closes when the artifacts app says so, and a closed conversation waits for a click before opening again", async () => {
    const bridge = fakeBridge();
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1, threadId: "t1" }));
    await flush();
    act(() => emit({ type: "closed", id: ID }));
    expect(artifactPanelState().open).toBeNull();
    expect(mayOpenByItself("t1")).toBe(false);
    expect(mayOpenByItself("t2")).toBe(true);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1, threadId: "t1" }));
    expect(mayOpenByItself("t1")).toBe(true);
  });

  it("sends the app's errors to the conversation it came from, quoted as what the preview said", async () => {
    const bridge = fakeBridge();
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2, botId: "b1", threadId: "t1" }));
    await flush();
    act(() => emit({ type: "fix", id: ID, text: "\"Tip calculator\" v2 shows these errors in its preview:\n- TypeError: x is undefined (line 328)\n- Uncaught ReferenceError: y", v: 2 }));
    const text = "Please fix the errors in Tip calculator, version 2.\n\nIts preview reported:\n> TypeError: x is undefined\n> Uncaught ReferenceError: y";
    expect(dispatch).toHaveBeenCalledWith({ type: "send", botId: "b1", threadId: "t1", text });
    expect(fixMessage("boom", "Tip calculator")).toBe("Please fix the errors in Tip calculator.\n\nIts preview reported:\n> boom");
  });

  it("a load that fails shows a card with Try again, and tries again by itself once back online", async () => {
    const bridge = fakeBridge();
    const host = mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2 }));
    await flush();
    act(() => emit({ type: "failed", id: ID }));
    const card = host.querySelector('[role="alert"]')!;
    expect(card.textContent).toContain("This artifact didn't open");
    expect(bridge.place).toHaveBeenLastCalledWith(null);
    act(() => card.querySelector("button")!.click());
    await flush();
    expect(bridge.open).toHaveBeenLastCalledWith(ID, 2, "dark", true);
    act(() => emit({ type: "failed", id: ID }));
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await flush();
    expect(bridge.open).toHaveBeenCalledTimes(3);
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it("an artifacts app from before the panel gets a close bar of the app's own", async () => {
    const bridge = fakeBridge();
    const host = mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2, threadId: "t1" }));
    await flush();
    act(() => emit({ type: "legacy", id: ID }));
    const close = host.querySelector<HTMLButtonElement>("[data-artifact-panel-legacy] button")!;
    expect(close.getAttribute("aria-label")).toBe("Close");
    act(() => close.click());
    expect(artifactPanelState().open).toBeNull();
    expect(mayOpenByItself("t1")).toBe(false);
  });

  it("follows the app into dark or light, and closes when the person moves to another conversation", async () => {
    document.documentElement.dataset.scheme = "light";
    const bridge = fakeBridge();
    const host = document.createElement("div");
    document.body.append(host);
    const render = (threadId: string) => act(() => {
      root ??= createRoot(host);
      root.render(createElement(StoreContext.Provider, { value: { state: {}, dispatch } as never }, createElement(ArtifactPanel, { bridge, threadId })));
    });
    render("t1");
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2, threadId: "t1" }));
    await flush();
    expect(bridge.open).toHaveBeenLastCalledWith(ID, 2, "light", false);
    await act(async () => { document.documentElement.dataset.scheme = "dark"; await new Promise((resolve) => setTimeout(resolve, 0)); });
    await flush();
    expect(bridge.open).toHaveBeenLastCalledWith(ID, 2, "dark", false);
    render("t2");
    expect(artifactPanelState().open).toBeNull();
    expect(mayOpenByItself("t1")).toBe(true);
  });

  it("closes quietly when main opened it somewhere else, so the next new artifact still opens by itself", async () => {
    const bridge = fakeBridge({ opened: true });
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1, threadId: "t1" }));
    await flush();
    expect(artifactPanelState().open).toBeNull();
    expect(mayOpenByItself("t1")).toBe(true);
  });

  it("steps aside while a modal is open over the app", async () => {
    const bridge = fakeBridge();
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1 }));
    await flush();
    const modal = document.createElement("div");
    modal.setAttribute("aria-modal", "true");
    await act(async () => { document.body.append(modal); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(bridge.place).toHaveBeenLastCalledWith(null);
    act(() => closePanel());
  });

  it("moves the chat's Viewing mark to the version picked inside the panel", async () => {
    const bridge = fakeBridge();
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 3, threadId: "t1" }));
    await flush();
    act(() => emit({ type: "version", id: ID, v: 2 }));
    expect(artifactPanelState().open).toMatchObject({ id: ID, version: 2 });
    act(() => emit({ type: "version", id: "aanother0000000000000", v: 9 }));
    expect(artifactPanelState().open?.version).toBe(2);
  });

  it("drops the older-app close bar when a load is tried again", async () => {
    const bridge = fakeBridge();
    const host = mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1 }));
    await flush();
    act(() => emit({ type: "legacy", id: ID }));
    act(() => emit({ type: "failed", id: ID }));
    act(() => host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
    await flush();
    expect(host.querySelector("[data-artifact-panel-legacy]")).toBeNull();
  });

  it("keeps the chat its minimum beside the panel, counting the sidebar and every other fixed column", () => {
    expect(clampPanelWidth(2000, 860)).toBe(860);
    expect(clampPanelWidth(100, 860)).toBe(400);
    const row = document.createElement("div");
    row.style.display = "flex";
    const box = (width: number, grow = "0", extra: Partial<CSSStyleDeclaration> = {}) => {
      const el = document.createElement("div");
      el.style.flexGrow = grow;
      Object.assign(el.style, extra);
      el.getBoundingClientRect = () => ({ width, height: 800, left: 0, top: 0, right: width, bottom: 800, x: 0, y: 0, toJSON() {} }) as DOMRect;
      return el;
    };
    const wrapper = document.createElement("div");
    wrapper.style.display = "contents";
    const slot = box(600);
    slot.setAttribute("data-artifact-panel", "open");
    wrapper.append(box(288), box(500, "1"), slot, box(320), box(40, "0", { position: "absolute" }));
    row.append(wrapper);
    row.getBoundingClientRect = () => ({ width: 1600, height: 800, left: 0, top: 0, right: 1600, bottom: 800, x: 0, y: 0, toJSON() {} }) as DOMRect;
    document.body.append(row);
    expect(panelMaxWidth(slot)).toBe(1600 - 288 - 320 - CHAT_MIN);
    expect(panelFits(panelMaxWidth(slot))).toBe(true);
    expect(panelFits(399)).toBe(false);
  });

  it("steps aside for a menu that reaches into its room, not for one elsewhere", () => {
    const room = document.createElement("div");
    room.getBoundingClientRect = () => ({ left: 800, right: 1400, top: 0, bottom: 900, width: 600, height: 900, x: 800, y: 0, toJSON() {} }) as DOMRect;
    const menu = document.createElement("div");
    menu.className = "menu-surface";
    document.body.append(room, menu);
    menu.getBoundingClientRect = () => ({ left: 500, right: 816, top: 100, bottom: 400, width: 316, height: 300, x: 500, y: 100, toJSON() {} }) as DOMRect;
    expect(coveredBy(room)).toBe(true);
    menu.getBoundingClientRect = () => ({ left: 100, right: 400, top: 100, bottom: 400, width: 300, height: 300, x: 100, y: 100, toJSON() {} }) as DOMRect;
    expect(coveredBy(room)).toBe(false);
  });
});
