// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { ContextMenu } from "./ContextMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("lets taps through to the page as soon as the held menu starts to leave", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const anchor = new DOMRect(16, 200, 300, 64);
  const render = (open: boolean) => act(() => root.render(createElement(ContextMenu, { open, anchor, preview: "Quill", label: "Quill", actions: [{ key: "pin", label: "Pin", onSelect: () => {} }], onClose: () => {} })));
  const layer = () => document.querySelector(".dusk-mobile-overlay");
  render(true);
  expect(layer()!.classList.contains("pointer-events-none")).toBe(false);
  render(false);
  expect(layer()!.classList.contains("pointer-events-none")).toBe(true);
  act(() => root.unmount());
  host.remove();
});
