// @vitest-environment happy-dom
import { act, createElement, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyItem } from "@/components/message-menu";
import { CopyButton, MessageActions } from "@/components/MessageActions";
import { t } from "@/lib/i18n";
import { copyMessage, pressMessageCopy } from "@/lib/message-copy";
import { HOLD_MS } from "./ContextMenu";
import { MessageHold } from "./MessageHold";
import type { MenuBridge, NativeMenuEvent } from "./native-menu";
import { PlatformContext, webPlatform, type MobilePlatform } from "./platform";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MARKDOWN = "**Buy** milk 🥛\n\n- oat\n- whole";
const LINK = "https://example.com/list?a=1&b=two#three";

let host: HTMLDivElement;
let root: Root;
let written: Record<string, Blob>[];
let plain: string[];
let settleWrite: (() => void) | null;

function clipboard(mode: "allowed" | "denied" | "plain-only" | "waiting") {
  const deny = async () => { throw new DOMException("denied", "NotAllowedError"); };
  const wait = () => new Promise<void>((resolve) => { settleWrite = resolve; });
  vi.stubGlobal("ClipboardItem", class { constructor(readonly items: Record<string, Blob>) {} });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      write: mode === "allowed" ? async ([item]: { items: Record<string, Blob> }[]) => { written.push(item!.items); } : mode === "waiting" ? wait : deny,
      writeText: mode === "denied" ? deny : async (text: string) => { plain.push(text); },
    },
  });
}

beforeEach(() => {
  written = [];
  plain = [];
  settleWrite = null;
  host = document.createElement("div");
  host.className = "dusk-mobile";
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => { for (const close of document.querySelectorAll<HTMLButtonElement>(".ui-toast:not([data-exit-ghost]) .ui-toast-close")) close.click(); });
  act(() => root.unmount());
  document.body.innerHTML = "";
  delete (navigator as { clipboard?: unknown }).clipboard;
  vi.unstubAllGlobals();
});

async function mount({ platform = webPlatform(), room = false }: { platform?: MobilePlatform; room?: boolean } = {}) {
  const chat = createRef<HTMLDivElement>();
  await act(async () => root.render(createElement(PlatformContext, { value: platform },
    createElement("div", { ref: chat, "data-mobile-chat": "" },
      createElement("div", { "data-message-row": "", className: "items-start" },
        createElement("div", { "data-chat-bubble": "" }, createElement("span", { "data-words": "" }, "Buy milk"), createElement("a", { href: LINK }, "the list")),
        room
          ? createElement(MessageActions, { side: "bot", children: createElement(CopyButton, { text: MARKDOWN }) })
          : createElement(MessageActions, { side: "bot", menu: copyItem(MARKDOWN) }))),
    createElement(MessageHold, { rootRef: chat }))));
}

const pause = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

function touch(target: string) {
  const event = new Event("touchstart", { bubbles: true });
  Object.defineProperty(event, "touches", { value: [{ clientX: 20, clientY: 20 }] });
  host.querySelector(target)!.dispatchEvent(event);
}

const heldItem = (label: string) => [...document.querySelectorAll<HTMLButtonElement>(".dusk-mobile-overlay [role='menuitem']")].find((item) => item.textContent === label);

async function holdAndPick(target: string, label: string) {
  touch(target);
  await pause(HOLD_MS + 60);
  const item = heldItem(label);
  expect(item).toBeDefined();
  await act(async () => item!.click());
  await pause(60);
}

const shown = () => [...document.querySelectorAll<HTMLElement>(".ui-toast:not([data-exit-ghost])")].map((toast) => ({ role: toast.getAttribute("role"), text: toast.querySelector("[data-toast-text]")!.textContent }));
const COPIED = [{ role: "status", text: t("mobile.viewer.copied") }];
const REFUSED = [{ role: "alert", text: t("common.copyFailed") }];

async function expectFormatted() {
  expect(written).toHaveLength(1);
  expect(await written[0]!["text/plain"]!.text()).toBe("Buy milk 🥛\n\n• oat\n• whole");
  expect(await written[0]!["text/html"]!.text()).toMatch(/^<p><strong>Buy<\/strong> milk 🥛<\/p>\s*<ul>\s*<li>oat<\/li>/);
}

describe("copying from a held message", () => {
  it("copies the formatted message and says so once the menu is dismissed", async () => {
    clipboard("allowed");
    await mount();
    await holdAndPick("[data-words]", t("chat.copyMessage"));
    await expectFormatted();
    expect(shown()).toEqual(COPIED);
  });

  it("says a refused message copy failed", async () => {
    clipboard("denied");
    await mount();
    await holdAndPick("[data-words]", t("chat.copyMessage"));
    expect(shown()).toEqual(REFUSED);
  });

  it("falls back to clean text when only the formatted write is refused", async () => {
    clipboard("plain-only");
    await mount();
    await holdAndPick("[data-words]", t("chat.copyMessage"));
    expect(plain).toEqual(["Buy milk 🥛\n\n• oat\n• whole"]);
    expect(shown()).toEqual(COPIED);
  });

  it("waits for the clipboard before it says anything", async () => {
    clipboard("waiting");
    await mount();
    await holdAndPick("[data-words]", t("chat.copyMessage"));
    expect(settleWrite).not.toBeNull();
    expect(shown()).toEqual([]);
    await act(async () => settleWrite!());
    expect(shown()).toEqual(COPIED);
  });

  it("copies a held link's exact address and says so", async () => {
    clipboard("allowed");
    await mount();
    await holdAndPick("a", t("mobile.link.copy"));
    expect(plain).toEqual([LINK]);
    expect(shown()).toEqual(COPIED);
  });

  it("says a refused link copy failed", async () => {
    clipboard("denied");
    await mount();
    await holdAndPick("a", t("mobile.link.copy"));
    expect(shown()).toEqual(REFUSED);
  });

  it("reports a room message's copy from the hold, and leaves its own button to its glyph", async () => {
    clipboard("denied");
    await mount({ room: true });
    await act(async () => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("chat.copyMessage")}"]`)!.click());
    expect(shown()).toEqual([]);
    await pause(1300);
    await holdAndPick("[data-words]", t("chat.copyMessage"));
    expect(shown()).toEqual(REFUSED);
  });

  it("keeps the hold's report to its own press", async () => {
    clipboard("waiting");
    await mount({ room: true });
    await holdAndPick("[data-words]", t("chat.copyMessage"));
    clipboard("denied");
    await copyMessage("another message");
    expect(shown()).toEqual([]);
    await act(async () => settleWrite!());
    expect(shown()).toEqual(COPIED);
  });

  it("does not leave a report waiting when the pressed control copies nothing", async () => {
    clipboard("denied");
    const report = vi.fn();
    pressMessageCopy(document.createElement("button"), report);
    await copyMessage("another message");
    expect(report).not.toHaveBeenCalled();
  });

  it.each([
    ["[data-words]", "chat.copyMessage", "allowed"],
    ["[data-words]", "chat.copyMessage", "denied"],
    ["a", "mobile.link.copy", "allowed"],
    ["a", "mobile.link.copy", "denied"],
  ] as const)("the system menu reports %s %s when %s", async (target, label, mode) => {
    clipboard(mode);
    let emit: (event: NativeMenuEvent) => void = () => {};
    const arm = vi.fn<MenuBridge["arm"]>();
    const menu: MenuBridge = { arm, disarm: () => {}, resolve: () => {}, onEvent: (listener) => { emit = listener; return () => {}; } };
    await mount({ platform: { ...webPlatform(), menu } });
    touch(target);
    await pause(150);
    const { id, content } = arm.mock.lastCall![0];
    const key = content!.items.find((item) => item.title === t(label))!.key;
    await act(async () => { emit({ type: "open", id }); emit({ type: "close", id }); emit({ type: "select", id, key }); });
    await pause(60);
    expect(shown()).toEqual(mode === "allowed" ? COPIED : REFUSED);
    if (mode === "allowed" && target === "a") expect(plain).toEqual([LINK]);
    if (mode === "allowed" && target !== "a") await expectFormatted();
  });
});
