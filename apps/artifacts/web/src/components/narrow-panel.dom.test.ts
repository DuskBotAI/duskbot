// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { ConsoleDrawer } from "./ConsoleDrawer";
import { DOC_EDITOR_CSS } from "./DocEditorStyles";
import { menuPlace } from "./DocEditorToolbar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the doc toolbar in a narrow panel", () => {
  it("opens its menus inside the window, even from a button past its right edge", () => {
    expect(menuPlace({ left: 360, right: 392, bottom: 40 }, 384, "end")).toMatchObject({ right: 8, top: 46 });
    expect(menuPlace({ left: 300, right: 340, bottom: 40 }, 384, "end")).toMatchObject({ right: 44 });
    expect(menuPlace({ left: 300, right: 420, bottom: 40 }, 384, "start")).toMatchObject({ left: 176 });
    expect(menuPlace({ left: 0, right: 100, bottom: 40 }, 384, "start")).toMatchObject({ left: 8 });
  });

  it("moves underline and strikethrough into More formatting below 480px", () => {
    expect(DOC_EDITOR_CSS.replace(/\s+/g, " ")).toContain("@media (max-width: 479px) { .de-dock .de-t0 { display: none; } .de-m0 { display: flex; } }");
  });
});

describe("the error drawer", () => {
  it("lists what went wrong without the frame's line numbers", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(createElement(ConsoleDrawer, { errors: [{ message: "TypeError: x is undefined", line: 328, at: 1 }], title: "Tips", version: 2, onClear: () => {} })));
    act(() => host.querySelector<HTMLButtonElement>("button[aria-expanded]")!.click());
    expect(host.textContent).toContain("TypeError: x is undefined");
    expect(host.textContent).not.toMatch(/line 328/);
    act(() => root.unmount());
  });
});
