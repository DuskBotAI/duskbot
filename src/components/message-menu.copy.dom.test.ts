// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { MESSAGE_ROW, MessageActions } from "./MessageActions";
import { copyItem } from "./message-menu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FIRST = "**Buy** milk 🥛\n\n- oat\n- whole";
const SECOND = "Call *home*";

let host: HTMLDivElement;
let root: Root;
let written: string[];
let settleWrites: (() => void)[];

function clipboard(mode: "allowed" | "denied" | "waiting") {
  const deny = async () => { throw new DOMException("denied", "NotAllowedError"); };
  vi.stubGlobal("ClipboardItem", class { constructor(readonly items: Record<string, Blob>) {} });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      write: mode === "denied" ? deny : async ([item]: { items: Record<string, Blob> }[]) => {
        if (mode === "waiting") await new Promise<void>((resolve) => settleWrites.push(resolve));
        written.push(await item!.items["text/plain"]!.text());
      },
      writeText: deny,
    },
  });
}

const pause = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });

async function render(texts: string[]) {
  await act(async () => root.render(texts.map((text) =>
    createElement("div", { key: text, [MESSAGE_ROW]: "" }, createElement(MessageActions, { side: "bot", forceOpen: true, menu: copyItem(text) })))));
}

async function copyFromMenu(row = 0) {
  const bar = host.querySelectorAll<HTMLElement>("[data-testid='message-actions']")[row]!;
  await act(async () => bar.querySelector<HTMLButtonElement>("[aria-haspopup='menu']")!.click());
  await act(async () => bar.querySelector<HTMLButtonElement>("[role='menuitem']")!.click());
  await pause();
}

const toasts = () => [...document.querySelectorAll<HTMLElement>(".ui-toast:not([data-exit-ghost])")];
const shown = () => toasts().map((toast) => ({ role: toast.getAttribute("role"), text: toast.querySelector("[data-toast-text]")!.textContent }));
const dismiss = () => act(async () => { for (const toast of toasts()) toast.querySelector<HTMLButtonElement>(".ui-toast-close")!.click(); });
const COPIED = [{ role: "status", text: t("mobile.viewer.copied") }];
const REFUSED = [{ role: "alert", text: t("common.copyFailed") }];

beforeEach(() => {
  written = [];
  settleWrites = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await dismiss();
  await act(async () => root.unmount());
  host.remove();
  delete (navigator as { clipboard?: unknown }).clipboard;
  vi.unstubAllGlobals();
});

describe("copying from a message's menu", () => {
  it("copies the words, closes the menu and says so until dismissed", async () => {
    clipboard("allowed");
    await render([FIRST]);
    await copyFromMenu();
    expect(written).toEqual(["Buy milk 🥛\n\n• oat\n• whole"]);
    expect(host.querySelector("[role='menu']")).toBeNull();
    expect(shown()).toEqual(COPIED);
    await dismiss();
    expect(shown()).toEqual([]);
  });

  it("says a refused copy failed", async () => {
    clipboard("denied");
    await render([FIRST]);
    await copyFromMenu();
    expect(shown()).toEqual(REFUSED);
  });

  it("waits for the clipboard, and still answers once the message has left the chat", async () => {
    clipboard("waiting");
    await render([FIRST]);
    await copyFromMenu();
    expect(shown()).toEqual([]);
    await render([]);
    settleWrites[0]!();
    await pause();
    expect(shown()).toEqual(COPIED);
  });

  it("shows only the latest result when another message is copied", async () => {
    clipboard("denied");
    await render([FIRST, SECOND]);
    await copyFromMenu(0);
    clipboard("allowed");
    await copyFromMenu(1);
    expect(written).toEqual(["Call home"]);
    expect(shown()).toEqual(COPIED);
  });
});
