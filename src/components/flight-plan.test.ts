// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { setSendFlyer } from "@/lib/composer-words";
import { forgetFlightPlan, planSendFlight } from "./flight-plan";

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
