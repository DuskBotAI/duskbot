// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Bot } from "@/state/store";

vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({ state: { ...original.initialState, config: {} }, dispatch: vi.fn() }) };
});

const { MemoryPage } = await import("./pages");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const scout = (busy: boolean) => ({ id: "scout", threadId: "t1", name: "Scout", title: "", description: "", notifications: true, color: "green",
  unread: false, messages: [], busy, modelSelection: { instanceId: "x", model: "x" } }) as unknown as Bot;
const memory = "# Memory\n- Ada likes durian\n- Ada runs on Sundays\n";
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
let failing = false;
let host: HTMLDivElement, root: Root;

beforeEach(() => {
  failing = false;
  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    if (failing) return reply(500, { error: "disk busy" });
    const url = new URL(input, "http://x");
    if (url.pathname.endsWith("/memory/journal")) return reply(200, { entries: [] });
    if (url.pathname.endsWith("/memory") && url.searchParams.has("notes")) {
      return reply(200, {
        index: { lines: 2, bytes: 40, maxLines: 200, maxBytes: 24_576, loadedLines: 2, loadedBytes: 40, truncated: false, hash: "h1" },
        topics: [], logs: [], notes: [{ path: "MEMORY.md", text: memory, hash: "h1", exists: true }],
      });
    }
    return reply(200, { path: "MEMORY.md", text: memory, hash: "h1", exists: true, overview: {} });
  }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; vi.unstubAllGlobals(); });

const render = async (busy: boolean) => {
  await act(async () => { root.render(createElement(MemoryPage, { bot: scout(busy), derived: {} as never })); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
};
const buttons = () => [...host.querySelectorAll("button")];

it("a failed re-read keeps the notes already shown and offers Try again", async () => {
  await render(false);
  expect(host.textContent).toContain("Ada likes durian");
  failing = true;
  await render(true);
  expect(host.textContent).toContain("Ada likes durian");
  const retry = buttons().find((button) => button.textContent === "Try again");
  expect(retry).toBeTruthy();
  failing = false;
  await act(async () => { retry!.click(); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  expect(buttons().some((button) => button.textContent === "Try again")).toBe(false);
});

it("a first read that fails says so with Try again", async () => {
  failing = true;
  await render(false);
  expect(host.textContent).toContain("Couldn't read the memory file just now.");
  expect(buttons().some((button) => button.textContent === "Try again")).toBe(true);
});
