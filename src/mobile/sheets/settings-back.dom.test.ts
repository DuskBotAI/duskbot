// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { PlatformContext, webPlatform } from "../platform";
import { closeTopSheet } from "../Sheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/state/store", () => ({
  useStore: () => ({
    state: { connected: true, notifications: [], bots: [], config: { profile: { name: "Karol" } } },
    dispatch: vi.fn(),
  }),
}));

vi.mock("../account/AccountGate", () => ({
  useMobileAccount: () => null,
}));

vi.mock("../consent/AiConsent", () => ({
  useAiConsent: () => null,
}));

import { SettingsSheet } from "./SettingsSheet";

let host: HTMLDivElement;
let root: Root;
let fetchSpy: ReturnType<typeof vi.spyOn>;

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
const pageTitled = (title: string) => document.querySelector(`section[aria-label="${title}"]`);

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
});

afterEach(() => {
  fetchSpy.mockRestore();
  act(() => root.unmount());
  host.remove();
});

const show = (sheet: { kind: "settings"; page?: string }, open: boolean, onClose: () => void) => act(async () => {
  root.render(createElement(PlatformContext, { value: { ...webPlatform(), native: false, kind: "web" } },
    createElement("div", { className: "dusk-mobile" },
      createElement(SettingsSheet, { sheet, open, onClose, onOpenSheet: vi.fn(), onOpenChat: vi.fn() }))));
});
const openLanguage = async () => {
  const row = [...document.querySelectorAll("button")].find((button) => button.textContent?.includes(t("mobile.settings.language")));
  await act(async () => { row!.click(); });
  await settle();
};

describe.each(["web", "android"])("Back in Settings (%s)", (app) => {
  beforeEach(() => { document.documentElement.dataset.mobileApp = app; });
  afterEach(() => { delete document.documentElement.dataset.mobileApp; });

  it("steps back from a page to the list, and only then closes Settings", async () => {
    const onClose = vi.fn();
    await show({ kind: "settings" }, true, onClose);
    await settle();
    await openLanguage();
    expect(pageTitled(t("mobile.settings.language"))).not.toBeNull();

    await act(async () => { expect(closeTopSheet()).toBe(true); });
    await settle();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => { expect(closeTopSheet()).toBe(true); });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("steps back to the list from a page it was opened on", async () => {
    const onClose = vi.fn();
    await show({ kind: "settings", page: "textSize" }, true, onClose);
    await settle();
    await act(async () => { expect(closeTopSheet()).toBe(true); });
    expect(onClose).not.toHaveBeenCalled();
    await settle();
    await act(async () => { expect(closeTopSheet()).toBe(true); });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("Settings on Android", () => {
  beforeEach(() => { document.documentElement.dataset.mobileApp = "android"; });
  afterEach(() => { delete document.documentElement.dataset.mobileApp; });

  it("is a page with a back arrow, and so is each page inside it", async () => {
    const onClose = vi.fn();
    await show({ kind: "settings" }, true, onClose);
    await settle();
    await openLanguage();
    expect(document.querySelectorAll("[data-phone-pushed-page]")).toHaveLength(2);
    expect(document.querySelector(`[aria-label="${t("mobile.sheet.close")}"]`)).toBeNull();

    const back = pageTitled(t("mobile.settings.title"))!.querySelector<HTMLButtonElement>("[data-page-back]");
    await act(async () => { back!.click(); });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes together with the page open inside it", async () => {
    await show({ kind: "settings" }, true, vi.fn());
    await settle();
    await openLanguage();
    await show({ kind: "settings" }, false, vi.fn());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 900)); });
    expect(document.querySelector("[data-phone-pushed-page]")).toBeNull();
    expect(closeTopSheet()).toBe(false);
  });
});
