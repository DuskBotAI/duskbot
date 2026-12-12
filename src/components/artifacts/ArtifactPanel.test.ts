// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ArtifactsPanelBridge, ArtifactsPanelEvent } from "../../../electron/cloud-account.mjs";

const { ArtifactPanel, fixMessage } = await import("./ArtifactPanel");
const { StoreContext } = await import("@/state/store");
const { artifactPanelState, clampPanelWidth, closePanel, mayOpenByItself, resetArtifactPanelForTests, showInPanel } = await import("./panel-state");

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
    expect(bridge.open).toHaveBeenCalledWith(ID, 2, "dark");
    expect(host.querySelector("aside")!.getAttribute("aria-label")).toBe("Tip calculator, beside the chat");
    const edge = host.querySelector("[data-artifact-panel-edge]")!;
    expect(edge.getAttribute("role")).toBe("separator");
    expect(edge.getAttribute("aria-label")).toBe("Resize the artifact");
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 3, botId: "b1", threadId: "t1" }));
    await flush();
    expect(bridge.open).toHaveBeenLastCalledWith(ID, 3, "dark");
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

  it("sends the app's errors to the conversation it came from when the person asks to fix it", async () => {
    const bridge = fakeBridge();
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 2, botId: "b1", threadId: "t1" }));
    await flush();
    act(() => emit({ type: "fix", id: ID, text: "\"Tip calculator\" v2 shows these errors in its preview:\n- TypeError: x is undefined", v: 2 }));
    expect(dispatch).toHaveBeenCalledWith({ type: "send", botId: "b1", threadId: "t1", text: fixMessage("\"Tip calculator\" v2 shows these errors in its preview:\n- TypeError: x is undefined") });
    expect(fixMessage("boom")).toBe("boom\n\nPlease fix this.");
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

  it("keeps the chat at least its minimum beside the panel", () => {
    expect(clampPanelWidth(2000, 1440)).toBe(1020);
    expect(clampPanelWidth(100, 1440)).toBe(400);
  });
});

describe("when the panel cannot open", () => {
  it("opens the artifact in its own window instead of doing nothing", async () => {
    const openPage = vi.fn(async () => ({ opened: true }));
    (window as { duskDesktop?: unknown }).duskDesktop = { cloudAccount: { openPage } };
    const bridge = fakeBridge();
    bridge.open.mockRejectedValueOnce(new Error("main went away"));
    mount(bridge);
    act(() => showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1 }));
    await flush();
    expect(artifactPanelState().open).toBeNull();
    expect(openPage).toHaveBeenCalledWith("artifacts", ID);
    delete (window as { duskDesktop?: unknown }).duskDesktop;
  });
});
