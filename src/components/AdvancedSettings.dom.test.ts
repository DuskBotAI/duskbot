// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { ConfigStatus } from "@/state/store";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), api: vi.fn(), config: null as unknown }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, api: fixture.api, useStore: () => ({ state: { ...original.initialState, config: fixture.config }, dispatch: fixture.dispatch }) };
});

import { AdvancedSwitches } from "./AdvancedSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// a server from before the Advanced tab: its status has none of the tab's keys, and a save drops them without a word
const olderServer = { features: { skillAuthoring: true, showToolCalls: false, browser: true } } as unknown as ConfigStatus;

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks(); document.body.innerHTML = ""; });

const master = () => document.querySelector<HTMLButtonElement>('[data-advanced-switch="advancedMode"]')!;

it("says so when the place's server keeps the top switch off instead of leaving it off without a word", async () => {
  fixture.config = olderServer;
  fixture.api.mockResolvedValue(olderServer);
  await act(async () => { root.render(createElement(AdvancedSwitches)); });
  await act(async () => { master().click(); });

  expect(fixture.api).toHaveBeenCalledWith("/api/config", expect.objectContaining({ method: "PATCH" }));
  expect(master().getAttribute("aria-checked")).toBe("false");
  expect(document.querySelector("[role=alert]")?.textContent).toMatch(/older dusk bot/);
});

it("turns the top switch on with no message when the server keeps it", async () => {
  fixture.config = { features: { skillAuthoring: true, advancedMode: false } } as unknown as ConfigStatus;
  fixture.api.mockImplementation(async (_path: string, init: { body: string }) => {
    const { features } = JSON.parse(init.body) as { features: Record<string, boolean> };
    return { features: { skillAuthoring: true, ...features } };
  });
  await act(async () => { root.render(createElement(AdvancedSwitches)); });
  await act(async () => { master().click(); });

  expect(fixture.dispatch).toHaveBeenCalledWith({ type: "configStatus", config: expect.objectContaining({ features: expect.objectContaining({ advancedMode: true, advancedSteps: true }) }) });
  expect(document.querySelector("[role=alert]")).toBeNull();
});

it("the phone's Advanced page says the same on a place whose server is older", async () => {
  const { AdvancedPage } = await import("../mobile/sheets/AdvancedPage");
  fixture.config = olderServer;
  fixture.api.mockResolvedValue(olderServer);
  await act(async () => { root.render(createElement(AdvancedPage, { onClose: () => {} })); });
  await act(async () => { master().click(); });

  expect(master().getAttribute("aria-checked")).toBe("false");
  expect(document.querySelector("[role=alert]")?.textContent).toMatch(/older dusk bot/);
});

it("says on each switch that needs Every step that it does, on the desktop and the phone", async () => {
  fixture.config = { features: { advancedMode: false } } as unknown as ConfigStatus;
  const needing = ["advancedContext", "advancedStopStep", "advancedTrace", "acpPlanLines"];
  const hintOf = (key: string) => document.querySelector(`[data-advanced-switch="${key}"]`)!.closest("[data-setting-row], li, label, div")!.parentElement!.textContent ?? "";
  await act(async () => { root.render(createElement(AdvancedSwitches)); });
  for (const key of needing) expect(hintOf(key)).toContain("Needs Every step");
  for (const key of ["advancedSteps", "advancedCompactions", "advancedTurnTiming"]) expect(hintOf(key)).not.toContain("Needs Every step");
  const { AdvancedPage } = await import("../mobile/sheets/AdvancedPage");
  await act(async () => { root.render(createElement(AdvancedPage, { onClose: () => {} })); });
  expect(document.body.textContent?.match(/Needs Every step/g)).toHaveLength(needing.length);
});
