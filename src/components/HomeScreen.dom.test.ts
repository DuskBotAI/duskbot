// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HomeBridge, HomeView } from "../../electron/home-window.mjs";
import { setLocale } from "@/lib/i18n";
import { HomeScreen } from "./HomeScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root | null = null;
const settle = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
function bridgeOf(view: HomeView, remove?: HomeBridge["remove"]) {
  return { state: vi.fn(async () => view), onState: vi.fn(() => () => {}), retry: vi.fn(async () => view), signIn: vi.fn(async () => {}), repair: vi.fn(async () => {}),
    ...(remove ? { remove } : {}) } satisfies HomeBridge;
}
async function mount(bridge: HomeBridge, manage?: () => Promise<void>) {
  root = createRoot(host);
  await act(async () => { root!.render(createElement(HomeScreen, { bridge, ...(manage ? { manage } : {}) })); });
  await settle();
}
const click = async (selector: string) => { const element = host.querySelector<HTMLElement>(selector); expect(element, selector).toBeTruthy(); await act(async () => { element!.click(); }); await settle(); };
beforeEach(() => { setLocale("en"); host = document.createElement("div"); document.body.append(host); Object.assign(window, { duskDesktop: {} }); });
afterEach(async () => { await act(async () => root?.unmount()); root = null; host.remove(); });

it("an ended Cloud: Buy back on the Cloud page from an app without its own checkout, and Remove from list asked first in plain words; the Admin's no is said", async () => {
  const remove = vi.fn(async () => "refused" as const), manage = vi.fn(async () => {});
  await mount(bridgeOf({ screen: "ended", name: "My Cloud", deleteAt: Date.now() + 2 * 86_400_000, removable: true }, remove), manage);
  expect(host.querySelector("[data-home-screen]")?.getAttribute("data-home-screen")).toBe("ended");
  expect(host.querySelector("[role='status'] span"), "no spinner for a Cloud that isn't running").toBeNull();
  expect(host.querySelector("[data-home-paused]"), "paused on its own calm sheet").toBeTruthy();
  expect(host.querySelector("[data-home-action='buy']")?.textContent).toBe("Buy back my cloud");
  await click("[data-home-action='buy']");
  expect(manage).toHaveBeenCalledTimes(1);
  await click("[data-home-remove-ask]");
  expect(host.querySelector("[data-home-remove] [role='alertdialog'] p")?.textContent).toBe("Remove “My Cloud” from your list? You can buy a new cloud any time.");
  expect(remove, "nothing removed before the person says yes").not.toHaveBeenCalled();
  await click("[data-home-remove-confirm]");
  expect(remove).toHaveBeenCalledTimes(1);
  expect(host.querySelector("[data-home-remove] [role='alert']")?.textContent).toBe("It can't be removed right now: it is running again, or still has a plan.");
});

it("Buy back opens the app's own checkout for the plan it had and says where to finish; a plan the app can't sell goes to the Cloud page", async () => {
  const manage = vi.fn(async () => {});
  const opened = { ...bridgeOf({ screen: "ended", name: "My Cloud", deleteAt: Date.now() + 7 * 86_400_000, tier: "pro" }), buyBack: vi.fn(async () => "opened") };
  await mount(opened, manage);
  await click("[data-home-action='buy']");
  expect(opened.buyBack).toHaveBeenCalledTimes(1);
  expect(manage).not.toHaveBeenCalled();
  expect([...host.querySelectorAll("[role='status']")].map((node) => node.textContent)).toContain("Finish checking out in your browser. Your cloud comes back as soon as it's paid.");
  await act(async () => root?.unmount());
  const custom = { ...bridgeOf({ screen: "ended", name: "My Cloud" }), buyBack: vi.fn(async () => "unsupported") };
  await mount(custom, manage);
  await click("[data-home-action='buy']");
  expect(manage).toHaveBeenCalledTimes(1);
  await act(async () => root?.unmount());
  const refused = { ...bridgeOf({ screen: "ended", name: "My Cloud", tier: "pro" }), buyBack: vi.fn(async () => "conflict") };
  await mount(refused, manage);
  await click("[data-home-action='buy']");
  expect(host.querySelector("[role='alert']")?.textContent).toBe("Could not complete this cloud action. Check your connection and try again.");
});

it("a failed payment and a trial that ended unpaid are paused too, each with its own way back on the Cloud page", async () => {
  for (const [view, label] of [[{ screen: "payment", name: "My Cloud", deleteAt: Date.now() + 86_400_000 }, "Update card"],
    [{ screen: "payment", name: "My Cloud", trial: true, deleteAt: Date.now() + 86_400_000 }, "Upgrade"]] as const) {
    const manage = vi.fn(async () => {}), bridge = { ...bridgeOf(view as HomeView), buyBack: vi.fn(async () => "opened") };
    await mount(bridge, manage);
    expect(host.querySelector("[role='status']")?.textContent).toBe("Your cloud is paused");
    const action = host.querySelector<HTMLElement>("[data-home-action]");
    expect(action?.textContent).toBe(label);
    await click("[data-home-action]");
    expect(manage).toHaveBeenCalledTimes(1);
    expect(bridge.buyBack, "a new plan is never bought over one that still runs").not.toHaveBeenCalled();
    await act(async () => root?.unmount());
  }
});

it("remove from list shows only where the Admin says so and the app can; a Cloud that didn't answer offers Try again", async () => {
  await mount(bridgeOf({ screen: "ended", name: "Old" }), async () => {});
  expect(host.querySelector("[data-home-remove]"), "not removable: no such choice").toBeNull();
  await act(async () => root?.unmount());
  await mount(bridgeOf({ screen: "ended", name: "Old", removable: true }), async () => {});
  expect(host.querySelector("[data-home-remove]"), "an older app without the channel: no such choice").toBeNull();
  await act(async () => root?.unmount());
  const offline = bridgeOf({ screen: "offline", name: "Acme" });
  await mount(offline);
  expect(host.querySelector("[role='status'] span"), "no spinner going on for ever").toBeNull();
  const retried = offline.retry.mock.calls.length;
  await click("[data-home-action='retry']");
  expect(host.querySelector("[data-home-action='retry']")?.textContent).toBe("Try again");
  expect(offline.retry.mock.calls.length).toBe(retried + 1);
});

it("a checkout that wasn't finished continues where this app keeps its page, else on the Cloud page", async () => {
  const reopen = vi.fn(async () => false), manage = vi.fn(async () => {});
  Object.assign(window, { duskDesktop: { cloudAdd: { reopen } } });
  await mount(bridgeOf({ screen: "checkout", name: "Client B" }), manage);
  await click("[data-home-action='continue']");
  expect([reopen.mock.calls.length, manage.mock.calls.length]).toEqual([1, 1]);
  reopen.mockResolvedValue(true);
  await click("[data-home-action='continue']");
  expect([reopen.mock.calls.length, manage.mock.calls.length]).toEqual([2, 1]);
});

it("a trial paused early starts its plan on the Cloud page, says where to finish, and gives a person to write to", async () => {
  const held: HomeView = { screen: "payment", name: "My Cloud", trial: true, trialHold: { since: 1 }, deleteAt: Date.now() + 86_400_000 };
  const manage = vi.fn(async () => {}), bridge = { ...bridgeOf(held), buyBack: vi.fn(async () => "opened") };
  await mount(bridge, manage);
  expect([...host.querySelectorAll("button")].map((button) => button.textContent), "one way on").toEqual(["Start my plan"]);
  expect(host.querySelector("[data-home-answer]")?.getAttribute("data-home-answer")).toBe("closed");
  await click("[data-home-action='start']");
  expect(manage).toHaveBeenCalledTimes(1);
  expect(bridge.buyBack).not.toHaveBeenCalled();
  expect(host.querySelector("[data-home-answer='open'] [role='status']")?.textContent).toBe("Finish in your browser. Your cloud comes back by itself once the plan starts.");
  expect(host.querySelector("[data-trial-hold-help] a")?.getAttribute("href")).toBe("mailto:hello@dusk.bot?subject=My%20free%20trial%20is%20paused");
  let open = () => {};
  manage.mockImplementationOnce(() => new Promise<void>((done) => { open = done; }));
  await click("[data-home-action='start']");
  await click("[data-home-action='start']");
  expect(manage, "a second press while the page opens starts nothing").toHaveBeenCalledTimes(2);
  await act(async () => open());
  manage.mockRejectedValueOnce(new Error("offline"));
  await click("[data-home-action='start']");
  expect(host.querySelector("[data-home-answer='open'] [role='alert']")?.textContent).toBe("Could not complete this cloud action. Check your connection and try again.");
});

it("a paused trial that was paid for in another tab opens by itself when the window comes back to the front", async () => {
  const held: HomeView = { screen: "payment", name: "My Cloud", trial: true, trialHold: { since: 1 }, deleteAt: Date.now() + 86_400_000 };
  const bridge = bridgeOf(held);
  await mount(bridge, async () => {});
  bridge.retry.mockResolvedValue({ screen: "opening" });
  await act(async () => { window.dispatchEvent(new Event("focus")); });
  await settle();
  expect(host.querySelector("[data-home-screen]")?.getAttribute("data-home-screen")).toBe("opening");
  expect(host.querySelector("[data-trial-hold-help]")).toBeNull();
});
