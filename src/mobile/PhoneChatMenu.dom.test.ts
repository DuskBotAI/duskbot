// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bot } from "@/state/store";

const find = vi.fn();
vi.mock("@/components/ChatView", () => ({ ChatView: () => null }));
vi.mock("@/components/GroupView", () => ({ GroupView: () => null }));
vi.mock("@/components/ChatMoreMenu", () => ({ useChatMoreItems: () => ({ items: [{ key: "find", label: "Find", onSelect: find }] }) }));
vi.mock("./connection/ConnectionProblem", () => ({ ConnectionPill: () => null, useLiveConnection: () => ({ notice: null, trying: false, retry() {} }) }));
vi.mock("./platform", async (importOriginal) => ({ ...await importOriginal<typeof import("./platform")>(), usePlatform: () => ({}) }));
vi.mock("@/state/store", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/state/store")>(),
  useStore: () => ({ state: { computerControl: {} }, dispatch: () => {} }),
}));

const { ChatScreen } = await import("./ChatScreen");

const bot = { id: "nova", name: "Nova", color: "green", busy: false } as unknown as Bot;
let root: Root | null = null;
afterEach(() => { if (root) flushSync(() => root!.unmount()); root = null; document.body.innerHTML = ""; });

/** pointer-events inherits, so the nearest element that sets it decides whether a tap lands or goes through */
const takesTaps = (element: Element) => element.closest(".pointer-events-auto, .pointer-events-none")?.classList.contains("pointer-events-auto");

describe("the chat menu in the phone's top bar", () => {
  it("takes its own taps inside a bar that lets them through, and stops once it closes", () => {
    root = createRoot(document.body.appendChild(document.createElement("div")));
    flushSync(() => root!.render(createElement(ChatScreen, { bot, members: [], onBack() {}, onProfile() {}, onComputer() {} })));
    expect(takesTaps(document.querySelector("nav")!)).toBe(false);
    const trigger = document.querySelector("[data-phone-chat-more]")!.closest("button")!;
    expect(takesTaps(trigger)).toBe(true);
    flushSync(() => trigger.click());
    const item = document.querySelector<HTMLElement>("nav [role=menuitem]")!;
    expect(takesTaps(item)).toBe(true);
    flushSync(() => item.click());
    expect(find).toHaveBeenCalledOnce();
    expect(takesTaps(item)).toBe(false);
  });
});
