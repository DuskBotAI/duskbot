import { describe, expect, it, vi } from "vitest";

import { computerPanelTabs, panelTakesSignIn, readComputerPanelView, resolveComputerPanelView, writeComputerPanelView } from "./computer-panel-view";

describe("computer panel view persistence", () => {
  it("restores the browser for the same bot after the expanded workspace closes", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    writeComputerPanelView("sprout", "browser", storage);

    expect(readComputerPanelView("sprout", storage)).toBe("browser");
    expect(readComputerPanelView("another-bot", storage)).toBe("computer");
  });

  it("falls back safely for stale values or blocked storage", () => {
    expect(readComputerPanelView("sprout", { getItem: () => "unknown" })).toBe("computer");
    expect(readComputerPanelView("sprout", { getItem: () => { throw new Error("blocked"); } })).toBe("computer");

    const setItem = vi.fn(() => { throw new Error("blocked"); });
    expect(() => writeComputerPanelView("sprout", "browser", { setItem })).not.toThrow();
  });

  it("remembers a bot's routines tab without changing another bot's view", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    writeComputerPanelView("scout", "routines", storage);
    expect(readComputerPanelView("scout", storage)).toBe("routines");
    expect(readComputerPanelView("other", storage)).toBe("computer");
  });

  it("reads a stored Data or Android tab from before they were removed as the screen", () => {
    for (const stale of ["data", "android"]) expect(readComputerPanelView("scout", { getItem: () => stale })).toBe("computer");
  });
});

describe("computer panel view availability", () => {
  it("drops the tabs the current mode does not render", () => {
    expect(resolveComputerPanelView("routines", {})).toBe("computer");
    expect(resolveComputerPanelView("files", {})).toBe("computer");
  });

  it("keeps a view whose trigger is on the row", () => {
    for (const view of ["computer", "browser"] as const) {
      expect(resolveComputerPanelView(view, { browser: true })).toBe(view);
    }
  });

  it("keeps Simple to Screen, with Browser only when the bot's browser is asked for", () => {
    expect(computerPanelTabs({})).toEqual(["computer"]);
    expect(computerPanelTabs({ browser: true })).toEqual(["computer", "browser"]);
    expect(resolveComputerPanelView("browser", {})).toBe("computer");
  });
});

describe("which panel answers a Take over", () => {
  it("leaves a page in the built-in browser to the Computer tab's browser when the panel sits inline", () => {
    expect(panelTakesSignIn("browser", { fullscreen: false, inline: true })).toBe(false);
    expect(panelTakesSignIn("computer", { fullscreen: false, inline: true })).toBe(true);
  });

  it("lets the side panel take both, and the full-screen view neither", () => {
    expect(panelTakesSignIn("browser", { fullscreen: false, inline: false })).toBe(true);
    expect(panelTakesSignIn("browser", { fullscreen: true, inline: false })).toBe(false);
  });
});
