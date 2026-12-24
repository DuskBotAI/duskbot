// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DocumentMeta } from "../../../shared/documents";

const docs: DocumentMeta[] = [
  { id: "d_spec", title: "X engagement hub: build spec + builder prompt", kind: "markdown", bytes: 19, createdAt: 3, updatedAt: 3, version: 1, by: "bot" } as DocumentMeta,
  { id: "d_list", title: "Q4 outreach list", kind: "sheet", bytes: 40, rows: 2, columns: 2, createdAt: 1, updatedAt: 1, version: 1, by: "bot" } as DocumentMeta,
];

vi.mock("@/state/store", () => ({ useStore: () => ({ dispatch: vi.fn() }), visibleMessages: () => [] }));
vi.mock("@/state/api", () => ({
  ApiError: class extends Error {},
  api: async (path: string) => (path.endsWith("/documents") ? { documents: docs } : {}),
}));

const { FilesPage } = await import("./FilesSection");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => { root = createRoot(host); root.render(createElement(FilesPage, { bot: { id: "b1", name: "Moss" } as never, onOpen: vi.fn() })); });
  await act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
  return host;
}
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

const menu = () => document.body.querySelector<HTMLElement>("[data-files-row-menu]");
const rowButton = (host: HTMLElement, id: string) => host.querySelector<HTMLButtonElement>(`[data-files-row="${id}"] > button`)!;
const rightClick = (el: Element) => flushSync(() => el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));

describe("a file row's menu", () => {
  it("shows no ⋯ on any row", async () => {
    const host = await mount();
    expect(host.querySelectorAll("[data-files-row]")).toHaveLength(2);
    expect(host.querySelector('[aria-label^="More for"]')).toBeNull();
    expect(host.querySelectorAll("[data-files-row] button")).toHaveLength(2);
  });

  it("opens on a right click outside the card, in the page's top layer, with Rename, Download and Delete", async () => {
    const host = await mount();
    rightClick(rowButton(host, "d_list"));
    const sheet = menu();
    expect(sheet).not.toBeNull();
    expect(host.contains(sheet)).toBe(false);
    expect(sheet!.parentElement).toBe(document.body);
    expect(sheet!.style.position).toBe("fixed");
    expect([...sheet!.querySelectorAll("[role=menuitem]")].map((item) => item.textContent)).toEqual(["Rename", "Download", "Delete"]);
    expect(rowButton(host, "d_list").getAttribute("aria-expanded")).toBe("true");
  });

  it("opens from the keyboard with Shift+F10 or the menu key, and Escape closes it back onto the row", async () => {
    const host = await mount();
    const row = rowButton(host, "d_spec");
    flushSync(() => row.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true })));
    expect(menu()).not.toBeNull();
    flushSync(() => menu()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(row);
    flushSync(() => row.dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true })));
    expect(row.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps the row's full-name tooltip away while its menu is open", async () => {
    const host = await mount();
    const title = host.querySelector<HTMLElement>('[data-files-row="d_spec"] [data-tip-clipped]')!;
    expect(title.dataset.tipClipped).toBe("X engagement hub: build spec + builder prompt");
    expect(rowButton(host, "d_spec").hasAttribute("title")).toBe(false);
    rightClick(rowButton(host, "d_spec"));
    expect(title.dataset.tipClipped).toBe("");
  });

  it("Rename from the menu turns the row into its name field", async () => {
    const host = await mount();
    rightClick(rowButton(host, "d_spec"));
    flushSync(() => menu()!.querySelector<HTMLButtonElement>("[data-menu-key=rename]")!.click());
    expect(host.querySelector<HTMLInputElement>('[data-files-row="rename"] input')!.value).toBe("X engagement hub: build spec + builder prompt");
  });
});
