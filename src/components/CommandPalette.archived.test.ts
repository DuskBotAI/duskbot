// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot } from "@/state/store";
import "@/testing/quiet-canceled-animations";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), api: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return {
    ...original,
    api: fixture.api,
    useStore: () => ({ state: { ...original.initialState, bots: [shown, hidden, dusk], groups: [] }, dispatch: fixture.dispatch }),
  };
});

import { CommandPalette, openCommandPalette } from "./CommandPalette";

const base = { title: "", description: "", color: "blue", notifications: false, unread: false, busy: false, messages: [], section: "", modelSelection: { instanceId: "claude", model: "fake" } };
const shown = { ...base, id: "nova", threadId: "nova-thread", name: "Nova" } as Bot;
const hidden = { ...base, id: "basil", threadId: "basil-thread", name: "Basil", hidden: true } as Bot;
const dusk = { ...base, id: "dusk", threadId: "dusk-thread", name: "Chief", defaultBot: {}, sidebarHidden: true, chiefOfStaff: true } as Bot;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fixture.api.mockImplementation(async (path: string) => (path.startsWith("/api/bots/") ? { bot: { ...hidden, hidden: false } } : { hits: [] }));
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

function search(value: string) {
  flushSync(() => root.render(createElement(CommandPalette)));
  flushSync(() => openCommandPalette());
  const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  flushSync(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
}

describe("Command palette and archived bots", () => {
  it("finds a hidden bot by name and brings it back with one pick", async () => {
    const input = search("bas");
    const row = [...document.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes("Basil"));
    expect(row?.textContent).toContain("Archived. Pick it to bring it back.");
    flushSync(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    await vi.waitFor(() => expect(fixture.dispatch).toHaveBeenCalledWith({ type: "botPatched", bot: { ...hidden, hidden: false } }));
    expect(fixture.api).toHaveBeenCalledWith("/api/bots/basil", { method: "PATCH", body: JSON.stringify({ hidden: false }) });
  });

  it("finds a Dusk taken off the sidebar as the bot it is, and opens it without putting it back", async () => {
    const input = search("chi");
    const row = [...document.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes("Chief"));
    expect(row?.textContent).not.toContain("Archived");
    flushSync(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    await vi.waitFor(() => expect(fixture.dispatch).toHaveBeenCalledWith({ type: "select", id: "dusk" }));
    expect(fixture.api).not.toHaveBeenCalledWith("/api/bots/dusk", expect.anything());
  });

  it("still finds a Dusk taken off the sidebar when the sidebar is on screen, where it has no row", async () => {
    const sidebar = document.createElement("div");
    sidebar.dataset.sidebarRoot = "";
    sidebar.innerHTML = '<div data-sidebar-bot-row="someone-else"></div>';
    document.body.append(sidebar);
    try {
      const input = search("chi");
      const row = [...document.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes("Chief"));
      expect(row?.textContent).not.toContain("Archived");
      flushSync(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
      await vi.waitFor(() => expect(fixture.dispatch).toHaveBeenCalledWith({ type: "select", id: "dusk" }));
      expect(fixture.api).not.toHaveBeenCalledWith("/api/bots/dusk", expect.anything());
    } finally {
      sidebar.remove();
    }
  });

  it("lists no hidden bots before anything is typed", () => {
    flushSync(() => root.render(createElement(CommandPalette)));
    flushSync(() => openCommandPalette());
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain("Basil");
  });
});
