// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { errorsForBot } from "./ConsoleDrawer";

let mounts = 0;
vi.mock("./PreviewFrame", async () => {
  const { useEffect } = await import("react");
  return {
    PreviewFrame: () => {
      useEffect(() => { mounts++; }, []);
      return null;
    },
  };
});
const { FRAME_LEFT_EVENT, PreviewWell } = await import("./PreviewWell");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("an app that leaves its frame", () => {
  let root: Root | null = null;
  afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

  it("shows a card with Reload, which starts the app again", () => {
    const host = document.createElement("div");
    document.body.append(host);
    act(() => { root = createRoot(host); root.render(createElement(PreviewWell, { source: "<p>hi</p>", format: "html", title: "Tips", theme: "light", user: null })); });
    const before = mounts;
    act(() => { window.dispatchEvent(new Event(FRAME_LEFT_EVENT)); });
    expect(host.querySelector("[data-preview-state]")?.getAttribute("data-preview-state")).toBe("left");
    expect(host.querySelector("[role=alert] h2")?.textContent).toBe("This app tried to leave the page");
    const buttons = [...host.querySelectorAll("[role=alert] button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Reload"]);
    act(() => (buttons[0] as HTMLButtonElement).click());
    expect(host.querySelector("[data-preview-state]")?.getAttribute("data-preview-state")).toBe("loading");
    expect(mounts).toBe(before + 1);
  });
});

describe("the errors sent to the bot", () => {
  it("keeps each message once and leaves out line numbers in the wrapped page", () => {
    const text = errorsForBot("Chart", 3, [
      { message: "Uncaught ReferenceError: SalesChart is not defined", line: 333, at: 1 },
      { message: "Uncaught ReferenceError: SalesChart is not defined", line: 333, at: 2 },
      { message: "TypeError: rows is undefined", at: 3 },
    ]);
    expect(text).toBe("\"Chart\" v3 shows these errors in its preview:\n- Uncaught ReferenceError: SalesChart is not defined\n- TypeError: rows is undefined");
    expect(text).not.toContain("line");
  });
});
