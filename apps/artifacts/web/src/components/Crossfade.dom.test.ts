// @vitest-environment happy-dom
import { act, createElement, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Crossfade } from "./Crossfade";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const log: string[] = [];
function View({ name }: { name: string }) {
  useEffect(() => {
    log.push(`mount ${name}`);
    return () => { log.push(`unmount ${name}`); };
  }, [name]);
  return createElement("div", { "data-view": name }, name);
}

let root: Root | null = null;
let setStage!: (next: { k: string; pending: boolean; kind: "view" | "placeholder" }) => void;

function Harness() {
  const [stage, update] = useState<{ k: string; pending: boolean; kind: "view" | "placeholder" }>({
    k: "head",
    pending: false,
    kind: "view",
  });
  setStage = update;
  const child = stage.kind === "placeholder"
    ? createElement("div", { "data-placeholder": "" })
    : createElement(View, { name: stage.k });
  return createElement(Crossfade, { k: stage.k, pending: stage.pending, children: child });
}

const originalMatchMedia = window.matchMedia;
const mount = async () => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root!.render(createElement(Harness)); });
};
const go = (next: { k: string; pending: boolean; kind: "view" | "placeholder" }) => act(async () => { setStage(next); });
const wait = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
const box = () => document.querySelector("[data-crossfade]")!;

beforeEach(() => {
  vi.useFakeTimers();
  log.length = 0;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockReturnValue({ matches: false }),
  });
});

afterEach(async () => {
  await act(async () => { root?.unmount(); });
  root = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
  Object.defineProperty(window, "matchMedia", { configurable: true, value: originalMatchMedia });
});

describe("Crossfade", () => {
  it("keeps the previous content mounted while a new key is pending, then crossfades once ready", async () => {
    await mount();
    expect(box().getAttribute("data-crossfade")).toBe("shown");
    expect(box().querySelector("[data-view]")?.getAttribute("data-view")).toBe("head");

    await go({ k: "v2", pending: true, kind: "placeholder" });
    expect(box().getAttribute("data-crossfade")).toBe("shown");
    expect(box().querySelector("[data-placeholder]")).toBeNull();
    expect(box().querySelector("[data-view]")?.getAttribute("data-view")).toBe("head");
    expect(log).toEqual(["mount head"]);

    await go({ k: "v2", pending: false, kind: "view" });
    expect(box().getAttribute("data-crossfade")).toBe("leaving");
    expect(box().querySelector("[data-view]")?.getAttribute("data-view")).toBe("head");

    await wait(120);
    expect(box().getAttribute("data-crossfade")).toBe("shown");
    expect(box().querySelector("[data-view]")?.getAttribute("data-view")).toBe("v2");
    expect(log).toEqual(["mount head", "unmount head", "mount v2"]);
  });

  it("never unmounts when switching back from a pending key", async () => {
    await mount();
    await go({ k: "v2", pending: true, kind: "placeholder" });
    await go({ k: "head", pending: false, kind: "view" });

    expect(box().getAttribute("data-crossfade")).toBe("shown");
    expect(box().querySelector("[data-view]")?.getAttribute("data-view")).toBe("head");
    expect(log).toEqual(["mount head"]);
  });
});
