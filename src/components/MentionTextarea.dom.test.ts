// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, createElement, createRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { MentionTextarea } from "./MentionTextarea";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it("draws its words in the field's own type and padding, so the caret stays at the end of the text", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  document.head.appendChild(document.createElement("style")).textContent =
    ".dock { font-size: 14px; line-height: 20px; padding: 4px 2px } .wide { font-size: 15px; line-height: 24px; padding: 4px }";
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  const show = (className: string) => act(async () => {
    root.render(createElement(MentionTextarea, { inputRef, peers: [], className, value: "asdasdasdasjashdjas", onChange: () => {} }));
  });
  const mirror = () => document.querySelector<HTMLElement>(".mention-editor-mirror")!.style;
  await show("dock");
  expect([mirror().fontSize, mirror().lineHeight, mirror().paddingLeft]).toEqual(["14px", "20px", "2px"]);
  await show("wide");
  expect([mirror().fontSize, mirror().lineHeight, mirror().paddingLeft], "and follows the field when its classes change").toEqual(["15px", "24px", "4px"]);
  act(() => root.unmount());
});

it("sits over the field where the wrapper pads it, so the typed words start where the placeholder and the caret do", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const offsetLeft = vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) { return this.tagName === "TEXTAREA" ? 6 : 0; });
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  await act(async () => {
    root.render(createElement(MentionTextarea, { inputRef, peers: [], wrapperClassName: "px-1.5", value: "hey", onChange: () => {} }));
  });
  const mirror = document.querySelector<HTMLElement>(".mention-editor-mirror")!.style;
  expect([mirror.left, mirror.right]).toEqual(["6px", "auto"]);
  offsetLeft.mockRestore();
  act(() => root.unmount());
});

it("takes each typed key without rewriting the field's text child (each rewrite restyles the whole chat)", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  const show = (value: string) => act(async () => {
    root.render(createElement(MentionTextarea, { inputRef, peers: [], value, onChange: () => {} }));
  });
  await show("");
  const field = inputRef.current!;
  const rewrites: MutationRecord[] = [];
  const watch = new MutationObserver((records) => rewrites.push(...records));
  watch.observe(field, { childList: true, characterData: true, subtree: true });
  for (const value of ["h", "he", "hey", "hey there", ""]) {
    await show(value);
    expect(field.value).toBe(value);
  }
  await Promise.resolve();
  expect(rewrites.length).toBe(0);
  watch.disconnect();
  act(() => root.unmount());
});

it("draws its words at the field's own size under the phone's text zoom, not zoomed a second time", () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../styles.css"), "utf8");
  const mirror = /\.mention-editor-mirror\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(mirror).toMatch(/(^|[^-])text-size-adjust:\s*none/);
  expect(mirror).toMatch(/-webkit-text-size-adjust:\s*none/);
});

it("shows text another program writes through the field's value setter, and hands each typed change over once", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  const changes: string[] = [];
  function Field() {
    const [value, setValue] = useState("");
    return createElement(MentionTextarea, { inputRef, peers: [], value, onChange: (event) => { changes.push(event.target.value); setValue(event.target.value); } });
  }
  await act(async () => root.render(createElement(Field)));
  const field = inputRef.current!;
  const mirror = () => document.querySelector(".mention-editor-mirror")!.textContent;
  const typed = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  await act(async () => { typed.call(field, "hi"); field.dispatchEvent(new Event("input", { bubbles: true })); });
  expect(changes).toEqual(["hi"]);
  await act(async () => { field.value = "hi from dictation"; field.dispatchEvent(new Event("input", { bubbles: true })); });
  expect(changes).toEqual(["hi", "hi from dictation"]);
  expect(mirror()).toBe("hi from dictation\n");
  act(() => root.unmount());
});

function stubZoomedComputedStyle(metrics: { zoom: number; fontSize: string; lineHeight: string }) {
  const realGetComputedStyle = globalThis.getComputedStyle;
  const stub = vi.fn((element: Element, pseudoElt?: string | null) => {
    const computed = realGetComputedStyle(element, pseudoElt);
    const read = (property: string): string | null => {
      if (element.tagName === "TEXTAREA") {
        if (property === "font-size") return metrics.fontSize;
        if (property === "line-height") return metrics.lineHeight;
        return null;
      }
      if (element instanceof HTMLElement && element.classList.contains("mention-editor-mirror")) {
        if (property !== "font-size" && property !== "line-height") return null;
        const inline = element.style.getPropertyValue(property);
        const px = Number.parseFloat(inline);
        if (!Number.isFinite(px)) return inline || null;
        return `${Math.round(px * metrics.zoom * 1000) / 1000}px`;
      }
      return null;
    };
    return new Proxy(computed, {
      get(target, prop) {
        if (prop === "getPropertyValue") return (name: string) => read(name) ?? target.getPropertyValue(name);
        if (prop === "fontSize") return read("font-size") ?? target.fontSize;
        if (prop === "lineHeight") return read("line-height") ?? target.lineHeight;
        const value = Reflect.get(target, prop, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  });
  vi.stubGlobal("getComputedStyle", stub);
  return stub;
}

it("undoes WebView text zoom on the mirror so it matches the field without rewriting it on scroll", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  // Android WebView's setTextZoom scales inline font-size and line-height even under text-size-adjust: none.
  stubZoomedComputedStyle({ zoom: 1.3, fontSize: "20.8px", lineHeight: "31.2px" });
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  await act(async () => {
    root.render(createElement(MentionTextarea, { inputRef, peers: [], value: "hello", onChange: () => {} }));
  });
  const input = inputRef.current!;
  const mirror = document.querySelector<HTMLElement>(".mention-editor-mirror")!;
  expect([mirror.style.fontSize, mirror.style.lineHeight]).toEqual(["16px", "24px"]);
  const mirrorStyle = getComputedStyle(mirror);
  expect([mirrorStyle.getPropertyValue("font-size"), mirrorStyle.getPropertyValue("line-height")]).toEqual(["20.8px", "31.2px"]);

  const setProperty = vi.spyOn(mirror.style, "setProperty");
  await act(async () => {
    input.dispatchEvent(new Event("scroll"));
  });
  const rewritten = setProperty.mock.calls.map(([property]) => property);
  expect(rewritten).not.toContain("font-size");
  expect(rewritten).not.toContain("line-height");
  setProperty.mockRestore();
  await act(async () => root.unmount());
});

it("copies non-numeric lengths like normal line-height onto the mirror without NaN", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  stubZoomedComputedStyle({ zoom: 1.3, fontSize: "20.8px", lineHeight: "normal" });
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  await act(async () => {
    root.render(createElement(MentionTextarea, { inputRef, peers: [], value: "hello", onChange: () => {} }));
  });
  const mirror = document.querySelector<HTMLElement>(".mention-editor-mirror")!;
  expect([mirror.style.fontSize, mirror.style.lineHeight]).toEqual(["16px", "normal"]);
  await act(async () => root.unmount());
});

it("re-syncs the field height and mirror size on dusk:text-scale, and stops listening on unmount", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const metrics = { zoom: 1.3, fontSize: "20.8px", lineHeight: "31.2px" };
  const computedSpy = stubZoomedComputedStyle(metrics);
  const scrollHeight = vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockReturnValue(500);
  const removeListener = vi.spyOn(window, "removeEventListener");
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  await act(async () => {
    root.render(createElement(MentionTextarea, { inputRef, peers: [], value: "hello", onChange: () => {} }));
  });
  const input = inputRef.current!;
  const mirror = document.querySelector<HTMLElement>(".mention-editor-mirror")!;
  expect(input.style.height).toBe("187.2px");
  expect([mirror.style.fontSize, mirror.style.lineHeight]).toEqual(["16px", "24px"]);

  metrics.zoom = 1.5;
  metrics.fontSize = "27px";
  metrics.lineHeight = "40.5px";
  await act(async () => {
    window.dispatchEvent(new Event("dusk:text-scale"));
  });
  expect(input.style.height).toBe("243px");
  expect([mirror.style.fontSize, mirror.style.lineHeight]).toEqual(["18px", "27px"]);
  const mirrorStyle = getComputedStyle(mirror);
  expect([mirrorStyle.getPropertyValue("font-size"), mirrorStyle.getPropertyValue("line-height")]).toEqual(["27px", "40.5px"]);

  await act(async () => root.unmount());
  expect(inputRef.current).toBeNull();
  expect(removeListener).toHaveBeenCalledWith("dusk:text-scale", expect.any(Function));
  computedSpy.mockClear();
  await act(async () => {
    window.dispatchEvent(new Event("dusk:text-scale"));
  });
  expect(computedSpy).not.toHaveBeenCalled();
  removeListener.mockRestore();
  scrollHeight.mockRestore();
});

it("disables CSS transitions on the mirror so global reduced-motion durations cannot animate copied metrics", () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../styles.css"), "utf8");
  const mirror = /\.mention-editor-mirror\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(mirror).toMatch(/transition(?:-property)?:\s*none/);
});

it("keeps mirror font metrics stable across remounts, typing and paste when computed lengths lag during a transition", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const realGetComputedStyle = globalThis.getComputedStyle;
  let settledFontSize = "16px";
  let settledLineHeight = "24px";
  vi.stubGlobal("getComputedStyle", vi.fn((element: Element, pseudoElt?: string | null) => {
    const computed = realGetComputedStyle(element, pseudoElt);
    const read = (property: string): string | null => {
      if (element.tagName === "TEXTAREA") {
        if (property === "font-size") return "14px";
        if (property === "line-height") return "20px";
        return null;
      }
      if (element instanceof HTMLElement && element.classList.contains("mention-editor-mirror")) {
        if (property === "font-size") return settledFontSize;
        if (property === "line-height") return settledLineHeight;
      }
      return null;
    };
    return new Proxy(computed, {
      get(target, prop) {
        if (prop === "getPropertyValue") return (name: string) => read(name) ?? target.getPropertyValue(name);
        if (prop === "fontSize") return read("font-size") ?? target.fontSize;
        if (prop === "lineHeight") return read("line-height") ?? target.lineHeight;
        const value = Reflect.get(target, prop, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  }));
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  const inputRef = createRef<HTMLTextAreaElement>();
  const renderStep = async (key: string, value: string) => {
    await act(async () => {
      root.render(createElement(MentionTextarea, { key, inputRef, peers: [], value, onChange: () => {} }));
    });
    const mirror = document.querySelector<HTMLElement>(".mention-editor-mirror")!;
    // Simulate a 0.01ms CSS transition finishing between keystrokes.
    settledFontSize = mirror.style.fontSize || settledFontSize;
    settledLineHeight = mirror.style.lineHeight || settledLineHeight;
    expect([mirror.style.fontSize, mirror.style.lineHeight]).toEqual(["14px", "20px"]);
  };

  await renderStep("bot-1", "");
  for (const typed of ["ы", "ыв", "ыва", "ывап", "ывапр", "ывапро"]) await renderStep("bot-1", typed);
  await renderStep("bot-1", "ывапро pasted short");
  await renderStep("bot-1", "ывапро pasted short\nline 2\nline 3");
  await renderStep("bot-1", "");
  // Remount for a switched bot (fresh mirror starts at inherited 16px / 24px).
  settledFontSize = "16px";
  settledLineHeight = "24px";
  await renderStep("bot-2", "");
  for (const typed of ["а", "ак", "аки"]) await renderStep("bot-2", typed);
  await act(async () => root.unmount());
});
