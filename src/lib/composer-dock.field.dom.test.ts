// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clampFieldHeight, FIELD_KEY, FIELD_MIN, fieldHeightForKey, fieldHeightMax, fieldHeightStyle } from "./composer-dock";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => { kept.set(key, value); },
    removeItem: (key: string) => { kept.delete(key); },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("how tall the message field may be dragged", () => {
  it("leaves the composer at most half the chat, whatever its other rows take", () => {
    expect(fieldHeightMax(800, 56)).toBe(344);
    expect(fieldHeightMax(801, 56.5)).toBe(344);
    expect(fieldHeightMax(60, 56)).toBe(FIELD_MIN);
  });

  it("keeps a height under the max, and lets one at a line or less size to its text again", () => {
    expect(clampFieldHeight(200, 344)).toBe(200);
    expect(clampFieldHeight(900, 344)).toBe(344);
    expect(clampFieldHeight(120.6, 344)).toBe(121);
    expect(clampFieldHeight(FIELD_MIN, 344)).toBeNull();
    expect(clampFieldHeight(-40, 344)).toBeNull();
    expect(clampFieldHeight(null, 344)).toBeNull();
    expect(clampFieldHeight(Number.NaN, 344)).toBeNull();
  });

  it("steps by the arrow keys, lets go with Home and fills with End", () => {
    expect(fieldHeightForKey("ArrowUp", 100, 344)).toBe(116);
    expect(fieldHeightForKey("ArrowDown", 100, 344)).toBe(84);
    expect(fieldHeightForKey("Home", 100, 344)).toBeNull();
    expect(fieldHeightForKey("End", 100, 344)).toBe(344);
    expect(fieldHeightForKey("Enter", 100, 344)).toBeUndefined();
  });

  it("sets nothing on a field that sizes to its text, and caps a dragged one at half the window", () => {
    expect(fieldHeightStyle(null)).toBeUndefined();
    expect(fieldHeightStyle(200)).toEqual({ minHeight: "min(200px, calc(50dvh - 72px))", maxHeight: "max(9rem, min(200px, calc(50dvh - 72px)))" });
  });
});

/** A fresh start of the app: the module reads what was kept, and a component sees it. */
async function started() {
  vi.resetModules();
  const dock = await import("./composer-dock");
  const { act, createElement } = await import("react");
  const { createRoot } = await import("react-dom/client");
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const seen: { height?: number | null } = {};
  const Probe = () => { seen.height = dock.useComposerFieldHeight(); return null; };
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Probe)));
  return { dock, seen, act, unmount: () => act(async () => root.unmount()) };
}

describe("the dragged height", () => {
  it("is kept for the next start once let go, and forgotten when the field goes back to its text", async () => {
    const first = await started();
    expect(first.seen.height).toBeNull();
    await first.act(async () => { first.dock.setComposerFieldHeight(180, 344); });
    expect(first.seen.height).toBe(180);
    expect(localStorage.getItem(FIELD_KEY), "not kept mid-drag").toBeNull();
    await first.act(async () => { first.dock.setComposerFieldHeight(200, 344, true); });
    expect(localStorage.getItem(FIELD_KEY)).toBe("200");
    await first.unmount();

    const next = await started();
    expect(next.seen.height).toBe(200);
    await next.act(async () => { next.dock.setComposerFieldHeight(null, 344, true); });
    expect(next.seen.height).toBeNull();
    expect(localStorage.getItem(FIELD_KEY)).toBeNull();
    await next.unmount();
  });

  it("starts sizing to its text when what was kept is not a height taller than a line", async () => {
    for (const kept of ["tall", String(FIELD_MIN), "-3"]) {
      localStorage.setItem(FIELD_KEY, kept);
      const run = await started();
      expect(run.seen.height, kept).toBeNull();
      await run.unmount();
    }
  });
});
