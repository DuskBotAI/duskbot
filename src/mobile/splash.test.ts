import { afterEach, beforeEach, expect, it, vi } from "vitest";

const plugins = vi.hoisted(() => ({ hide: vi.fn(async () => {}), native: true }));
// the plugins' own folder: the root of the repo does not depend on them
vi.mock("../../apps/mobile/node_modules/@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => plugins.native } }));
vi.mock("../../apps/mobile/node_modules/@capacitor/splash-screen", () => ({ SplashScreen: { hide: plugins.hide } }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  plugins.hide.mockClear();
  plugins.native = true;
});
afterEach(() => vi.useRealTimers());

it("the splash is hidden by the safety timer when the app never paints", async () => {
  await import("../../apps/mobile/src/splash");
  await vi.advanceTimersByTimeAsync(2999);
  expect(plugins.hide).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(plugins.hide).toHaveBeenCalledTimes(1);
});

it("hideSplash hides it at once, and a browser has no splash to hide", async () => {
  const { hideSplash } = await import("../../apps/mobile/src/splash");
  hideSplash();
  expect(plugins.hide).toHaveBeenCalledTimes(1);
  plugins.native = false;
  hideSplash();
  expect(plugins.hide).toHaveBeenCalledTimes(1);
});
