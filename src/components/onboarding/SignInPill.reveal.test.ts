// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import { CONNECT_LEAVE_MS } from "./ConnectMotion";
import { ConnectPanel, revealIfCovered, type ConnectFlowHandle } from "./SignInPill";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const box = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 200, width: 200, height: bottom - top, x: 0, y: top, toJSON: () => ({}) });

afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });

it("scrolls a sign-in step into view when it opens below the window or under the bar over it, and leaves a shown one alone", () => {
  const step = document.createElement("div");
  const inner = document.createElement("input");
  const bar = document.createElement("div");
  step.append(inner);
  document.body.append(step, bar);
  const scroll = vi.fn();
  step.scrollIntoView = scroll;
  Object.defineProperty(window, "innerHeight", { value: 577, configurable: true });

  step.getBoundingClientRect = () => box(600, 660);
  revealIfCovered(step);
  expect(scroll).toHaveBeenCalledTimes(1);

  step.getBoundingClientRect = () => box(480, 540);
  document.elementFromPoint = () => bar;
  revealIfCovered(step);
  expect(scroll).toHaveBeenCalledTimes(2);

  step.getBoundingClientRect = () => box(200, 260);
  document.elementFromPoint = () => inner;
  revealIfCovered(step);
  expect(scroll).toHaveBeenCalledTimes(2);
});

it("looks again once the panel has grown to a new step's height: a short screen could not scroll to its buttons before", async () => {
  vi.useFakeTimers();
  const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(box(480, 540));
  const bar = document.createElement("div");
  document.elementFromPoint = () => bar;
  Object.defineProperty(window, "innerHeight", { value: 577, configurable: true });
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const flow = { state: { stage: "waiting", since: Date.now(), kind: "browser", flowId: "f", link: "https://example.com", code: null, opened: true }, cancel: () => {}, openAgain: async () => {} } as unknown as ConnectFlowHandle;
  await act(async () => { root.render(createElement(ConnectPanel, { flow, name: "Claude", driverKind: "claudeAgent" })); });
  expect(scroll).toHaveBeenCalledTimes(1);
  await act(async () => { vi.advanceTimersByTime(CONNECT_LEAVE_MS + 60); });
  expect(scroll).toHaveBeenCalledTimes(2);
  await act(async () => root.unmount());
  vi.useRealTimers();
});
