// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { setSendFlyer } from "@/lib/composer-words";
import { distanceToEnd, forgetFlightPlan, planSendFlight } from "./flight-plan";

afterEach(() => {
  setSendFlyer(null);
  vi.useRealTimers();
});

it("plans the next words afresh after a send, the same words as the last included", () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame"] });
  const plan = vi.fn();
  setSendFlyer({ fly: async () => null, shift: vi.fn(), end: vi.fn(), plan, drop: vi.fn() });
  planSendFlight("ok");
  vi.runAllTimers();
  expect(plan).toHaveBeenCalledTimes(1);
  planSendFlight("ok");
  vi.runAllTimers();
  expect(plan, "the same words unsent are not planned twice").toHaveBeenCalledTimes(1);
  forgetFlightPlan();
  planSendFlight("ok");
  vi.runAllTimers();
  expect(plan).toHaveBeenCalledTimes(2);
});

const sized = (el: HTMLElement, scrollHeight: number, clientHeight: number, scrollTop = 0) => {
  Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => scrollHeight });
  Object.defineProperty(el, "clientHeight", { configurable: true, get: () => clientHeight });
  el.scrollTop = scrollTop;
};

it("reads a list too short to scroll as at its end, whatever the chat's frame around it overflows by", () => {
  // the chat's frame runs 34px past the screen; the list inside it holds two rows and scrolls nowhere
  const frame = document.createElement("div"), scroller = document.createElement("div"), log = document.createElement("div");
  scroller.className = "glass-scroller";
  log.setAttribute("role", "log");
  frame.append(scroller); scroller.append(log); document.body.append(frame);
  sized(frame, 812, 778);
  sized(scroller, 778, 778);
  expect(distanceToEnd(log)).toBe(0);
  sized(scroller, 1400, 778, 300);
  expect(distanceToEnd(log), "a long list scrolled up still counts").toBe(322);
  frame.remove();
});
