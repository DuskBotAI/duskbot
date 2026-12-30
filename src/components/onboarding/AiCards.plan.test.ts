// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import { noteConnectedAis } from "@/lib/ai-connected-before";
import type { InstanceInfo } from "@/state/store";
import type { ConnectState } from "./connect-flow";

const f = vi.hoisted(() => ({ instances: [] as InstanceInfo[], state: { stage: "idle" } as ConnectState, start: vi.fn(), cancel: vi.fn() }));
vi.mock("@/state/store", () => ({ api: async () => ({ instances: f.instances }), useStore: () => ({ state: { instances: f.instances }, dispatch: vi.fn() }) }));
vi.mock("@/components/EngineSetup", () => ({ EngineSetup: () => null }));
vi.mock("./SignInPill", () => ({
  ConnectPanel: () => null,
  revealIfCovered: () => {},
  useConnectFlow: () => ({ state: f.state, target: null, start: f.start, cancel: f.cancel, retry: vi.fn(), openAgain: vi.fn(), submit: vi.fn() }),
}));
const { AiCards } = await import("./AiCards");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const ai = (instanceId: string, driverKind: string, authenticated = false): InstanceInfo => ({
  instanceId, driverKind, displayName: instanceId, authentication: { method: "browser" },
  snapshot: { state: "available", authenticated }, models: { default: "m", options: [] },
} as unknown as InstanceInfo);
const LINE = "Needs a paid Claude plan. No plan? Google's Antigravity is free.";
let host: HTMLDivElement, root: Root;

beforeEach(() => {
  setLocale("en");
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value) });
  f.instances = [ai("codex", "codex"), ai("claude", "claudeAgent"), ai("antigravity", "antigravityAgent")];
  f.state = { stage: "waiting" } as ConnectState;
  f.start.mockReset();
  f.cancel.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const show = (props = {}) => act(async () => { root.render(createElement(AiCards, { tested: null, ...props })); });
const press = (id: string) => act(async () => { host.querySelector<HTMLElement>(`[data-funnel-ai=${id}]`)!.click(); });
/** The line on screen; one folding away is already out of reach. */
const line = () => [...host.querySelectorAll("[data-connect-plan]")].find((one) => !one.closest("[data-leaving]"))?.textContent ?? null;

it("says Claude needs a paid plan beside its sign-in, and one tap goes to the free AI instead", async () => {
  await show();
  expect(line()).toBeNull();
  await press("claude");
  expect(line()).toBe(LINE);
  f.cancel.mockReset();
  await act(async () => { host.querySelector<HTMLElement>("[data-connect-plan] button")!.click(); });
  expect(f.cancel).toHaveBeenCalled();
  expect(f.start).toHaveBeenLastCalledWith({ tile: "antigravity", candidates: ["antigravity"] });
  expect(host.querySelector("[data-funnel-ai-connect]")!.getAttribute("data-funnel-ai-connect")).toBe("antigravity");
  expect(line()).toBeNull();
});

it("leaves it out for any other AI, and once the sign-in is through", async () => {
  await show();
  await press("chatgpt");
  expect(line()).toBeNull();
  await press("claude");
  for (const stage of ["confirming", "connected"] as const) {
    f.state = { stage } as ConnectState;
    await show();
    expect(line(), stage).toBeNull();
  }
});

it("names the free AI only where it can still be connected", async () => {
  f.instances = [ai("claude", "claudeAgent"), ai("antigravity", "antigravityAgent", true)];
  await show();
  await press("claude");
  expect(line()).toBe("Needs a paid Claude plan.");
});

it("does not tell someone who has had Claude here, or uses it on their computer", async () => {
  await show({ suggested: ["claude"] });
  await press("claude");
  expect(line()).toBeNull();
  await act(async () => root.unmount());
  noteConnectedAis([ai("claude", "claudeAgent", true)]);
  root = createRoot(host);
  await show();
  await press("claude");
  expect(line()).toBeNull();
});
