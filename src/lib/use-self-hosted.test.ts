// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { EnvironmentDescriptor } from "./session";

let root: Root | null;
let seen: (boolean | null)[];
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers(); seen = []; root = null;
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => {
  act(() => root?.unmount()); vi.useRealTimers(); vi.unstubAllGlobals();
});
const descriptor = (capabilities = {}) => ({ environmentId: "fixture", label: "Fixture server", version: "1", platform: "linux", capabilities: { remoteSessions: true, selfUpdate: "operator", ...capabilities } }) as EnvironmentDescriptor;
async function mount() {
  const { useSelfHosted } = await import("./use-self-hosted");
  function Probe() { seen.push(useSelfHosted()); return null; }
  root = createRoot(document.createElement("div"));
  await act(async () => root!.render(createElement(Probe)));
}
it("detects operator hosting without confusing desktop or managed cloud", async () => {
  const { isSelfHosted } = await import("./use-self-hosted");
  expect(isSelfHosted(descriptor())).toBe(true);
  expect(isSelfHosted(descriptor({ cloudHome: true }))).toBe(false);
  expect(isSelfHosted(descriptor({ cloudHome: true, cloudTeam: true }))).toBe(false);
  expect(isSelfHosted(descriptor({ selfUpdate: "desktop-managed" }))).toBe(false);
  expect(isSelfHosted(null)).toBe(false);
});
it("shares a resolved descriptor across mounted consumers", async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify(descriptor())));
  vi.stubGlobal("fetch", fetch);
  await mount();
  expect(seen).toEqual([null, true]);
  act(() => root?.unmount()); await mount();
  expect(seen.at(-1)).toBe(true); expect(fetch).toHaveBeenCalledOnce();
});
it("keeps detection pending after an outage, retries, and cancels retries when unused", async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValue(new Response(JSON.stringify(descriptor({ cloudHome: true }))));
  vi.stubGlobal("fetch", fetch);
  await mount(); expect(seen).toEqual([null]);
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
  expect(seen.at(-1)).toBe(false); expect(fetch).toHaveBeenCalledTimes(2);
  act(() => root?.unmount()); root = null;
  await vi.advanceTimersByTimeAsync(30_000); expect(fetch).toHaveBeenCalledTimes(2);
});
it("stops scheduling retries after the last consumer leaves", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 }));
  vi.stubGlobal("fetch", fetch); await mount();
  act(() => root?.unmount()); root = null;
  await vi.advanceTimersByTimeAsync(30_000); expect(fetch).toHaveBeenCalledOnce();
});
