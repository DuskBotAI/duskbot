// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PaymentLine } from "./SettingsSheet";

let root: Root;
let host: HTMLDivElement;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const payment = { name: "Night shift", fixBy: Date.UTC(2026, 11, 21, 12) };

it("says the cloud is stopped and until when its data is kept, with its one action only where the dashboard may be linked", () => {
  const onUpdate = vi.fn();
  act(() => root.render(createElement(PaymentLine, { payment, onUpdate })));
  expect(host.querySelector("[role=status]")!.textContent).toBe("Your payment didn't go through. Update your card to get Night shift back. Its data is kept until Dec 21, 2026.");
  act(() => host.querySelector("button")!.click());
  expect(onUpdate).toHaveBeenCalledOnce();
  act(() => root.render(createElement(PaymentLine, { payment: { ...payment, trial: true }, onUpdate })));
  expect(host.querySelector("[role=status]")!.textContent).toBe("Your trial ended. Upgrade to keep using Night shift. Its data is deleted on Dec 21, 2026.");
  expect(host.querySelector("button")!.textContent).toBe("Upgrade");
  act(() => root.render(createElement(PaymentLine, { payment, onUpdate: null })));
  expect(host.querySelector("[data-payment-notice]")).not.toBeNull();
  expect(host.querySelector("button")).toBeNull();
});

it("a trial paused early is said as that, and starts its plan only where the dashboard may be linked", () => {
  const onUpdate = vi.fn(), held = { ...payment, trial: true as const, trialHold: { since: 5 } };
  act(() => root.render(createElement(PaymentLine, { payment: held, onUpdate })));
  expect(host.querySelector("[role=status]")!.textContent).toBe("Your free trial is paused. Nothing was lost. You weren't charged.");
  act(() => host.querySelector("button")!.click());
  expect(onUpdate).toHaveBeenCalledOnce();
  act(() => root.render(createElement(PaymentLine, { payment: held, onUpdate: null })));
  expect(host.querySelector("button")).toBeNull();
  expect(host.textContent).not.toMatch(/\bplan\b|upgrade|card/i);
});
