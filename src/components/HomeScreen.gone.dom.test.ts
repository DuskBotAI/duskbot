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
const gone = { screen: "gone" } as HomeView;
const bridge = { state: vi.fn(async () => gone), onState: vi.fn(() => () => {}), retry: vi.fn(async () => gone), signIn: vi.fn(async () => {}), repair: vi.fn(async () => {}) } satisfies HomeBridge;
async function mount() {
  root = createRoot(host);
  await act(async () => { root!.render(createElement(HomeScreen, { bridge })); });
  await settle();
}
beforeEach(() => { setLocale("en"); host = document.createElement("div"); document.body.append(host); });
afterEach(async () => { await act(async () => root?.unmount()); root = null; host.remove(); });

it("a deleted Cloud's screen opens this computer in one click, never a dead end", async () => {
  const open = vi.fn(async () => {}), menu = vi.fn(async () => {});
  Object.assign(window, { duskDesktop: { platform: "darwin", workspaces: { open, menu } } });
  await mount();
  const button = host.querySelector<HTMLButtonElement>("[data-home-open-local]")!;
  expect(button.textContent).toBe("Open this Mac");
  await act(async () => { button.click(); });
  await settle();
  expect(open).toHaveBeenCalledWith("local");
  expect(menu).not.toHaveBeenCalled();
});

it("an app that can't open this computer directly shows its list of places instead", async () => {
  const open = vi.fn(async () => { throw new Error("unavailable"); }), menu = vi.fn(async () => {});
  Object.assign(window, { duskDesktop: { platform: "win32", workspaces: { open, menu } } });
  await mount();
  await act(async () => { host.querySelector<HTMLButtonElement>("[data-home-open-local]")!.click(); });
  await settle();
  expect(menu).toHaveBeenCalled();
});
