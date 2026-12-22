import { expect, test, vi } from "vitest";
import { reloadForStaleChunk, watchStaleChunks } from "../lib/stale-chunk";

const memory = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }; };

// preview's admin showed "failed to fetch dynamically imported module" to a tab left open across a deploy
test("a chunk gone after a deploy reloads the page once, then lets the error show", () => {
  const storage = memory();
  let reloads = 0;
  const gone = new TypeError("Failed to fetch dynamically imported module: https://preview.dusk.bot/dashboard/assets/AdminApp-old.js");
  expect(reloadForStaleChunk(gone, storage, () => reloads++, 1_000_000, 1)).toBe(true);
  expect(reloadForStaleChunk(gone, storage, () => reloads++, 1_010_000, 2)).toBe(false);
  expect(reloadForStaleChunk(gone, storage, () => reloads++, 1_040_000, 3)).toBe(true);
  expect(reloads).toBe(2);
  expect(reloadForStaleChunk(new Error("something else"), storage, () => reloads++, 2_000_000, 4)).toBe(false);
});

test("safari's, firefox's and vite's css wording count, and a second failure in the page that is reloading waits for it", () => {
  for (const message of ["Importing a module script failed.", "error loading dynamically imported module: https://dusk.bot/dashboard/assets/Billing-x.js", "Unable to preload CSS for /dashboard/assets/Billing-x.css"]) {
    const storage = memory();
    let reloads = 0;
    expect(reloadForStaleChunk(new TypeError(message), storage, () => reloads++, 1_000_000, 7)).toBe(true);
    expect(reloadForStaleChunk(new TypeError(message), storage, () => reloads++, 1_000_050, 7)).toBe(true);
    expect(reloads).toBe(1);
  }
});

// prod: "Importing a module script failed." from the motion features chunk and the apps prefetch, which no page catches
test("an unhandled stale chunk rejection reloads and never reaches the error reporter; any other rejection does", () => {
  const listeners: Array<(event: unknown) => void> = [];
  const target = { addEventListener: (_name: string, fn: (event: unknown) => void) => void listeners.push(fn) };
  const storage = memory();
  const reload = vi.fn();
  watchStaleChunks(target as never, (error) => reloadForStaleChunk(error, storage, reload, 1_000_000, 9));
  const reported = vi.fn();
  target.addEventListener("unhandledrejection", reported);
  const fire = (reason: unknown) => {
    let stopped = false;
    const event = { reason, preventDefault: vi.fn(), stopImmediatePropagation: () => { stopped = true; } };
    for (const fn of listeners) { if (stopped) break; fn(event); }
  };
  fire(new TypeError("Importing a module script failed."));
  fire(new TypeError("Failed to fetch dynamically imported module: https://dusk.bot/dashboard/assets/connectors-x.js"));
  expect(reload).toHaveBeenCalledTimes(1);
  expect(reported).not.toHaveBeenCalled();
  fire(new TypeError("x is not a function"));
  expect(reported).toHaveBeenCalledTimes(1);
});
