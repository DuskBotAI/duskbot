// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MobileOpenTarget } from "../../shared/mobile-link";
import { MobileApp } from "./MobileApp";
import { PlatformContext, webPlatform } from "./platform";
import { ActiveConnection } from "./connection/active";
import { TranscriptShelfScope } from "@/state/transcript-scope";

const prefetch = vi.hoisted(() => vi.fn());
vi.mock("@/state/push-prefetch", async (actual) => ({ ...await actual<typeof import("@/state/push-prefetch")>(), prefetchChat: prefetch }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class QuietEventSource { onopen = null; onerror = null; onmessage = null; close() {} }
let host: HTMLDivElement, root: Root;

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key), clear: () => stored.clear() });
  vi.stubGlobal("EventSource", QuietEventSource);
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  prefetch.mockReset();
});
afterEach(() => { host.remove(); vi.unstubAllGlobals(); });

it("listens for pushes the running phone app hears once, reads their chat ahead, and stops listening when it closes", async () => {
  const listeners: Array<(target: MobileOpenTarget) => void> = [];
  const stop = vi.fn();
  const onPushReceived = vi.fn((listener: (target: MobileOpenTarget) => void) => { listeners.push(listener); return stop; });
  const platform = { ...webPlatform(), onPushReceived };
  const draw = () => root.render(createElement(PlatformContext, { value: platform },
    createElement(ActiveConnection, { value: "place-push" }, createElement(TranscriptShelfScope, { value: "place-push" }, createElement(MobileApp)))));
  await act(async () => draw());
  await act(async () => draw());
  expect(onPushReceived).toHaveBeenCalledTimes(1);

  act(() => listeners[0]!({ threadId: "two-task", botId: "two" }));
  expect(prefetch).toHaveBeenCalledWith("two-task");
  act(() => listeners[0]!({ botId: "two" }));
  expect(prefetch).toHaveBeenCalledTimes(1);

  act(() => root.unmount());
  expect(stop).toHaveBeenCalledTimes(1);
});
