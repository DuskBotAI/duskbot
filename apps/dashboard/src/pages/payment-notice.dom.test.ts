// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import type { Selection, Subscription } from "../data/contracts";
import { fixtureCatalog } from "../data/fixtures";
import { PaymentNotice } from "./payment-notice";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const state = vi.hoisted(() => ({ cloud: {} as Record<string, unknown> }));
vi.mock("../data/cloud", () => ({ useCloud: () => state.cloud }));
vi.mock("../data/session", () => ({ useSession: () => ({ toast: () => {} }) }));

const selection: Selection = { license: "personal", members: 1, desktop: "shared-m", size: null, region: "eu-central", interval: "month" };
const unpaid: Subscription = { id: "sub", bundle: "pro", selection, status: "past_due", amountUsd: 50, currentPeriodEnd: 1, cancelAt: null, fixBy: new Date(2027, 0, 11, 12).getTime(), trialUnpaid: true };
let root: Root | null = null;
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; });

async function render(subscription: Subscription | null, checkout = vi.fn(async () => true)) {
  const updateCard = vi.fn(async () => {});
  state.cloud = { catalog: fixtureCatalog, billing: { subscription }, clouds: [{ name: "Night shift" }], updateCard, checkout };
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root!.render(createElement(PaymentNotice)));
  return { updateCard, checkout };
}
const press = () => act(async () => { document.querySelector("button")!.click(); });

test("a trial paused early says so and starts the same plan at a new checkout, never the old card page", async () => {
  const { updateCard, checkout } = await render({ ...unpaid, trialHold: { since: 5 } });
  expect(document.querySelector("h2")?.textContent).toBe("your free trial is paused. nothing was lost. you weren't charged.");
  expect(document.body.textContent).toContain("your bots, chats and files are safe until 11 Jan 2027.");
  expect(document.body.textContent).not.toMatch(/trial ended|upgrade|update card/);
  await press();
  expect(checkout).toHaveBeenCalledWith({ source: "dash_billing", kind: "plan", selection, bundle: "pro" });
  expect(updateCard).not.toHaveBeenCalled();
});

test("a checkout that didn't open says so and can be pressed again", async () => {
  await render({ ...unpaid, trialHold: { since: 5 } }, vi.fn(async () => false));
  await press();
  expect(document.querySelector("[role=alert]")?.textContent).toBe("checkout didn't open. try again.");
  expect(document.querySelector("button")?.disabled).toBe(false);
});

test("an unpaid trial and a failed payment read as before, and nothing shows for someone with no plan of their own", async () => {
  const { updateCard } = await render(unpaid);
  expect(document.querySelector("p")?.textContent).toBe("your trial ended. upgrade to keep using Night shift. its data is deleted on 11 Jan 2027.");
  await press();
  expect(updateCard).toHaveBeenCalledOnce();
  await act(async () => root?.unmount()); document.body.innerHTML = "";
  await render(null);
  expect(document.querySelector("[data-payment-notice]")).toBeNull();
});
