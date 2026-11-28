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
const bot = { id: "scout", threadId: "t1", name: "Scout", title: "", description: "", notifications: true, color: "green", unread: false, messages: [],
  modelSelection: { instanceId: "x", model: "x" } } as unknown as Bot;

const capacity = {
  lines: 2, bytes: 40, maxLines: 200, maxBytes: 24_576, loadedLines: 2, loadedBytes: 40, truncated: false, hash: "h",
};
const files: Record<string, string> = {};
let journal: Array<Record<string, unknown>> = [];
const reverts: string[] = [];
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  reverts.length = 0;
  files["MEMORY.md"] = "# Memory\n- Ada likes durian\n";
  journal = [{
    id: "e1", at: Date.now() - 60_000, botId: "scout", path: "MEMORY.md", actor: "bot", via: "task",
    kind: "edited", beforeHash: "a", afterHash: "b", diff: "", added: 1, removed: 0, canRevert: true,
  }, {
    id: "e0", at: Date.now() - 120_000, botId: "scout", path: "MEMORY.md", actor: "person", via: "ui",
    kind: "edited", beforeHash: null, afterHash: "a", diff: "", added: 0, removed: 1, canRevert: false,
    revertUnavailableReason: "This change is too old to revert.",
  }];
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://x");
    const method = init?.method ?? "GET";
    if (url.pathname.endsWith("/memory/journal") && method === "GET") return reply(200, { entries: journal });
    const match = url.pathname.match(/\/memory\/journal\/([^/]+)\/revert$/);
    if (match && method === "POST") {
      reverts.push(match[1]!);
      journal = [{
        id: "e2", at: Date.now(), botId: "scout", path: "MEMORY.md", actor: "person", via: "revert",
        kind: "edited", beforeHash: "b", afterHash: "a", diff: "", added: 0, removed: 1, canRevert: true,
      }, ...journal.filter((row) => row.id !== match[1])];
      files["MEMORY.md"] = "# Memory\n";
      return reply(200, {
        ok: true, path: "MEMORY.md", text: files["MEMORY.md"], hash: "ha", exists: true,
        overview: { index: { ...capacity, lines: 1, bytes: 10, loadedLines: 1, loadedBytes: 10 } },
      });
    }
    if (url.pathname.endsWith("/memory")) {
      const text = files["MEMORY.md"] ?? "";
      const lines = text.split("\n").filter(Boolean).length;
      const index = { ...capacity, lines, bytes: text.length, loadedLines: lines, loadedBytes: text.length, hash: `h:${text}` };
      return reply(200, {
        index, topics: [], logs: [],
        notes: [{ path: "MEMORY.md", text, hash: index.hash, exists: true }],
      });
    }
    const body = init?.body ? JSON.parse(String(init.body)) as { path: string; text: string } : null;
    const path = body?.path ?? url.searchParams.get("path") ?? "MEMORY.md";
    if (method === "PUT" && body) files[path] = body.text;
    const text = files[path] ?? "";
    return reply(200, { path, text, hash: `h:${text}`, exists: path in files, overview: { index: capacity } });
  }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0)); });

it("shows capacity, journal newest first, Undo on revertible rows, and undoing refreshes notes", async () => {
  await act(async () => root.render(createElement(MemoryPage, { bot, derived: {} as never })));
  await settle();
  expect(host.querySelector("[data-memory-capacity]")?.textContent).toContain("2 of 200 lines");
  const rows = [...host.querySelectorAll("[data-memory-journal-row]")];
  expect(rows.map((row) => row.getAttribute("data-memory-journal-row"))).toEqual(["e1", "e0"]);
  expect(rows[0]?.textContent).toContain("Scout added 1 line to MEMORY.md");
  expect(rows[0]?.querySelector("[data-memory-journal-undo]")).toBeTruthy();
  expect(rows[1]?.textContent).toContain("too old to revert");
  expect(rows[1]?.querySelector("[data-memory-journal-undo]")).toBeNull();
  expect(host.textContent).toContain("Ada likes durian");
  await act(async () => host.querySelector<HTMLButtonElement>("[data-memory-journal-undo='e1']")!.click());
  await settle();
  expect(reverts).toEqual(["e1"]);
  expect(host.textContent).not.toContain("Ada likes durian");
  expect(host.querySelector("[data-memory-capacity]")?.textContent).toContain("1 of 200 lines");
  expect(host.querySelector("[data-memory-journal-row='e2']")?.textContent).toContain("undo");
});
