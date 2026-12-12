// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ArtifactVersionMeta } from "./contract";
import { detectPanel, escapeClosesPanel, panelFixPath, readPanelHash } from "./panel";
import { markPanel } from "./panel-detect";

vi.mock("./toast", () => ({ toast: vi.fn() }));
const { VersionSwitcher } = await import("../components/VersionSwitcher");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("panel mode", () => {
  it("turns on for the desktop panel's user agent or panel=1, and nothing else", () => {
    expect(detectPanel("Mozilla/5.0 Chrome/140 Electron/39 DuskArtifactsPanel/1", "")).toBe(true);
    expect(detectPanel("Mozilla/5.0 Chrome/140", "?panel=1")).toBe(true);
    expect(detectPanel("Mozilla/5.0 Chrome/140", "?panel=0")).toBe(false);
    expect(detectPanel("Mozilla/5.0 DuskArtifactsPanel/2", "")).toBe(false);
  });

  it("marks the page for the desktop app only in panel mode", () => {
    const root = document.createElement("html");
    expect(markPanel(root, "Mozilla/5.0 Chrome/140", "")).toBe(false);
    expect(root.dataset.duskPanel).toBeUndefined();
    expect(markPanel(root, "Mozilla/5.0 Electron/39 DuskArtifactsPanel/1", "")).toBe(true);
    expect(root.dataset.duskPanel).toBe("1");
  });

  it("reads the version and theme from the hash, ignoring anything malformed", () => {
    expect(readPanelHash("#v=3&theme=dark")).toEqual({ v: 3, theme: "dark" });
    expect(readPanelHash("#theme=light")).toEqual({ v: null, theme: "light" });
    expect(readPanelHash("#v=0&theme=sepia")).toEqual({ v: null, theme: null });
    expect(readPanelHash("#v=2.5")).toEqual({ v: null, theme: null });
    expect(readPanelHash("")).toEqual({ v: null, theme: null });
  });

  it("puts the version and the encoded errors in the fix path", () => {
    const path = panelFixPath(4, "\"Chart\" v4 shows these errors:\n- x is not defined & more");
    expect(path.startsWith("/__panel/fix?v=4&text=")).toBe(true);
    const query = new URLSearchParams(path.split("?")[1]);
    expect(query.get("v")).toBe("4");
    expect(query.get("text")).toBe("\"Chart\" v4 shows these errors:\n- x is not defined & more");
    expect(new URLSearchParams(panelFixPath(1, "e".repeat(20_000)).split("?")[1]).get("text")!.length).toBe(6000);
  });
});

describe("Escape in the panel", () => {
  afterEach(() => { document.body.innerHTML = ""; });
  const press = (target: EventTarget, extra: Partial<KeyboardEvent> = {}) =>
    escapeClosesPanel({ key: "Escape", defaultPrevented: false, target, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...extra }, document);

  it("closes from the page", () => {
    expect(press(document.body)).toBe(true);
    expect(press(document.body, { key: "Enter" })).toBe(false);
    expect(press(document.body, { defaultPrevented: true })).toBe(false);
  });

  it("leaves fields and editors their own Escape", () => {
    document.body.innerHTML = `<input id="t"><div class="cm-editor"><div id="code" contenteditable="true"></div></div><div class="ProseMirror"><p id="doc">x</p></div>`;
    expect(press(document.getElementById("t")!)).toBe(false);
    expect(press(document.getElementById("code")!)).toBe(false);
    expect(press(document.getElementById("doc")!)).toBe(false);
  });

  it("waits while a dialog, menu or popover is open", () => {
    document.body.innerHTML = `<button aria-haspopup="menu" aria-expanded="true"></button>`;
    expect(press(document.body)).toBe(false);
    document.body.innerHTML = `<div role="dialog" aria-label="Versions"></div>`;
    expect(press(document.body)).toBe(false);
    document.body.innerHTML = `<button aria-expanded="true">1 error in the preview</button>`;
    expect(press(document.body)).toBe(true);
  });
});

describe("the version steps", () => {
  let root: Root | null = null;
  afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
  const versions: ArtifactVersionMeta[] = [3, 2, 1].map((n) => ({ n, via: "bot", author: { name: "Quill", bot: "Quill" }, bytes: 10, createdAt: Date.now() - n * 60_000 }));
  function mount(viewing: number) {
    const onView = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    act(() => { root = createRoot(host); root.render(createElement(VersionSwitcher, { versions, head: 3, viewing, onView, steps: true, compact: true })); });
    const button = (label: string) => host.querySelector<HTMLButtonElement>(`[aria-label='${label}']`)!;
    return { host, onView, button };
  }

  it("reads v2 of 3 and steps to the older and newer version", () => {
    const { host, onView, button } = mount(2);
    expect(host.querySelector("[data-version-label]")!.textContent).toContain("of 3");
    expect(host.querySelector("[data-version-label]")!.textContent).toContain("v2");
    act(() => button("Previous version").click());
    act(() => button("Next version").click());
    expect(onView.mock.calls).toEqual([[1], [3]]);
  });

  it("disables the step past either end", () => {
    const newest = mount(3);
    expect(newest.button("Next version").disabled).toBe(true);
    expect(newest.button("Previous version").disabled).toBe(false);
    act(() => root?.unmount());
    const oldest = mount(1);
    expect(oldest.button("Previous version").disabled).toBe(true);
  });
});
