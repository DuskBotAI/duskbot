// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import { parseOwnClouds } from "../account/account-client";
import { PlatformContext, webPlatform, type MobilePlatform } from "../platform";
import { PausedPlace, pausedOf } from "./PausedPlace";

vi.mock("@/lib/account-dashboard", () => ({ accountDashboardUrl: async () => "https://dusk.bot/account" }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const ORIGIN = "https://dusk-u-1a2b3c4d5e6f.dusk.cloud";
const entry = (over: Record<string, unknown>) => ({ id: "c-home", name: "My Cloud", role: "owner", teamId: null, status: "ready", origin: ORIGIN, primary: true, ...over });
const DAY = new Date(2026, 11, 8, 9).getTime();
let host: HTMLDivElement, root: Root | null = null;
beforeEach(() => { setLocale("en"); host = document.createElement("div"); document.body.append(host); });
afterEach(async () => { await act(async () => root?.unmount()); root = null; host.remove(); });

async function render(platform: MobilePlatform, kind: "ended" | "payment" | "trial" | "hold") {
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(PlatformContext.Provider, { value: platform }, createElement(PausedPlace, { paused: { kind, deleteAt: DAY }, onRetry: () => {}, onRemove: () => {}, onAddPlace: () => {} })));
  });
}

describe("a saved place that is a paused cloud of the account in use", () => {
  it("reads an ended cloud's kept day, a failed payment's and an unpaid trial's", () => {
    expect(pausedOf({ origin: ORIGIN, label: "My Cloud" }, [{ clouds: parseOwnClouds([entry({ status: "ended", deleteAfter: DAY })]) }])).toEqual({ kind: "ended", deleteAt: DAY });
    expect(pausedOf({ origin: ORIGIN, label: "My Cloud" }, [{ clouds: parseOwnClouds([entry({ status: "payment_problem", payment: { fixBy: DAY } })]) }])).toEqual({ kind: "payment", deleteAt: DAY });
    expect(pausedOf({ origin: ORIGIN, label: "My Cloud" }, [{ clouds: parseOwnClouds([entry({ status: "payment_problem", payment: { fixBy: DAY, trial: true } })]) }])?.kind).toBe("trial");
  });

  it("is none for a cloud that runs or sleeps, or that is another place", () => {
    for (const status of ["ready", "stopped", "setting_up"]) expect(pausedOf({ origin: ORIGIN, label: "My Cloud" }, [{ clouds: parseOwnClouds([entry({ status })]) }]), status).toBeNull();
    expect(pausedOf({ origin: "https://other.dusk.cloud", label: "My Cloud" }, [{ clouds: parseOwnClouds([entry({ status: "ended" })]) }])).toBeNull();
  });

  it("the web app says it is paused with its date and offers to buy it back on the account page", async () => {
    const openExternal = vi.fn(async () => {});
    await render({ ...webPlatform(), native: false, openExternal }, "ended");
    expect(host.querySelector("h1")?.textContent).toBe("Your cloud is paused");
    expect(host.querySelector("p")?.textContent).toBe("Your bots and their chats are kept until December 8. Buy it back before then and everything is where you left it.");
    await act(async () => { host.querySelector<HTMLElement>("[data-paused-buy]")!.click(); });
    expect(openExternal).toHaveBeenCalledWith("https://dusk.bot/account");
  });

  it("the store apps say only that it is paused and until when, with nothing to buy", async () => {
    for (const kind of ["ended", "payment", "trial"] as const) {
      await render({ ...webPlatform(), native: true }, kind);
      expect(host.querySelector("[data-paused-buy]"), kind).toBeNull();
      expect(host.querySelector("p")?.textContent, kind).toBe("Your bots and their chats are kept until December 8.");
      expect(host.textContent ?? "", kind).not.toMatch(/buy|upgrade|card/i);
      await act(async () => root?.unmount());
    }
  });

  it("a trial paused early says so with nothing charged; the web app starts its plan, the store apps never mention one", async () => {
    expect(pausedOf({ origin: ORIGIN, label: "My Cloud" }, [{ clouds: parseOwnClouds([entry({ status: "payment_problem", payment: { fixBy: DAY, trial: true, trialHold: { since: 5 } } })]) }])).toEqual({ kind: "hold", deleteAt: DAY });
    const openExternal = vi.fn(async () => {});
    await render({ ...webPlatform(), native: false, openExternal }, "hold");
    expect(host.querySelector("h1")?.textContent).toBe("Your free trial is paused. Nothing was lost. You weren't charged.");
    expect(host.querySelector("[data-paused-buy]")?.textContent).toBe("Start my plan");
    await act(async () => { host.querySelector<HTMLElement>("[data-paused-buy]")!.click(); });
    expect(openExternal).toHaveBeenCalledWith("https://dusk.bot/account");
    await act(async () => root?.unmount());
    await render({ ...webPlatform(), native: true }, "hold");
    expect(host.querySelector("[data-paused-buy]")).toBeNull();
    expect(host.textContent).toMatch(/Your bots, chats and files are safe until December 8\b/);
    expect(host.textContent).not.toMatch(/\bplan\b|buy|upgrade|card|subscri/i);
    expect([...host.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([expect.stringMatching(/^mailto:/)]);
  });
});
