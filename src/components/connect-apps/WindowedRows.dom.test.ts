// @vitest-environment happy-dom
import { act, createElement, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ROW_PITCH, WindowedRows } from "./WindowedRows";

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

const items = Array.from({ length: 300 }, (_, index) => ({ id: `app${index}` }));

/** The list 650px wide, scrolled `rows` rows down, with the grid drawing `tracks` (what its container query resolved to). */
async function mount(rows: number, tracks: string) {
  const scroller = document.body.appendChild(document.createElement("div"));
  const ref = createRef<HTMLElement>();
  (ref as { current: HTMLElement | null }).current = scroller;
  Object.defineProperty(scroller, "clientHeight", { value: 660 });
  scroller.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 650, height: 660 });
  const host = scroller.appendChild(document.createElement("div"));
  const style = window.getComputedStyle;
  vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
    const computed = style(element, pseudo);
    if (!(element as HTMLElement).classList.contains("grid")) return computed;
    return new Proxy(computed, { get: (target, key) => key === "gridTemplateColumns" ? tracks : Reflect.get(target, key) });
  });
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(650);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("ca-window") ? DOMRect.fromRect({ x: 0, y: -rows * ROW_PITCH, width: 650, height: 1 }) : DOMRect.fromRect();
  });
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(WindowedRows<{ id: string }>, { items, scroller: ref, render: (item) => createElement("div", { key: item.id, "data-row": item.id }) }));
  });
  width.mockRestore();
  const grid = document.querySelector<HTMLElement>(".ca-window > .grid")!;
  return { first: grid.querySelector<HTMLElement>("[data-row]")?.dataset.row, offset: grid.style.transform };
}

describe("a windowed list drawn in the columns its grid really has", () => {
  it("lays out one column when the grid is one column wide, even where 576px would mean two", async () => {
    // a 20px browser font: the 36rem query switches at 720px, so a 650px list is still one column
    const drawn = await mount(50, "650px");
    expect(drawn.first, "the row at the drawn window's top is the 46th app, not the 92nd").toBe("app46");
    expect(drawn.offset).toBe(`translateY(${46 * ROW_PITCH}px)`);
  });

  it("lays out two columns when the grid has two tracks", async () => {
    const drawn = await mount(50, "321px 321px");
    expect(drawn.first).toBe("app92");
    expect(drawn.offset).toBe(`translateY(${46 * ROW_PITCH}px)`);
  });
});
