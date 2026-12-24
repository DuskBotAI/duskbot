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
let failRevert = false;
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  reverts.length = 0;
  failRevert = false;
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
      if (failRevert) return reply(409, { error: "memory changed since this change" });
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

it("shows how full the main notes are, the newest changes with Undo on the ones that can be undone, and undoing refreshes the notes", async () => {
  await act(async () => root.render(createElement(MemoryPage, { bot, derived: {} as never })));
  await settle();
  expect(host.querySelector("[data-memory-capacity]")?.textContent).toBe("Main notes 1% full");
  const rows = [...host.querySelectorAll("[data-memory-journal-row]")];
  expect(rows.map((row) => row.getAttribute("data-memory-journal-row"))).toEqual(["e1", "e0"]);
  expect(rows[0]?.textContent).toContain("Scout added 1 line to MEMORY.md");
  expect(rows[1]?.textContent).toContain("You removed 1 line from MEMORY.md");
  expect(rows[0]?.querySelector("[data-memory-journal-undo]")?.getAttribute("aria-label")).toBe("Undo: Scout added 1 line to MEMORY.md");
  expect(rows[1]?.querySelector("[data-memory-journal-undo]")).toBeNull();
  expect(host.textContent).not.toContain("too old to revert");
  expect(host.textContent).toContain("Ada likes durian");
  const undo = host.querySelector<HTMLButtonElement>("[data-memory-journal-undo='e1']")!;
  await act(async () => { undo.click(); undo.click(); });
  await settle();
  expect(reverts).toEqual(["e1"]);
  expect(host.textContent).not.toContain("Ada likes durian");
  expect(host.querySelector("[data-memory-journal-row='e2']")?.textContent).toContain("undo");
});

it("leaves out the daily turn logs and shows nothing when no note has changed", async () => {
  journal = [{
    id: "log1", at: Date.now(), botId: "scout", path: "memory/log/2026-11-29.md", actor: "bot", via: "turn",
    kind: "created", beforeHash: null, afterHash: "x", diff: "", added: 1, removed: 0, canRevert: true,
  }];
  await act(async () => root.render(createElement(MemoryPage, { bot, derived: {} as never })));
  await settle();
  expect(host.querySelector("[data-sheet-group='memory-journal']")).toBeNull();
  expect(host.textContent).not.toContain("Recent changes");
});

it("says plainly that an undo failed and keeps the server's words out of the panel", async () => {
  failRevert = true;
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await act(async () => root.render(createElement(MemoryPage, { bot, derived: {} as never })));
  await settle();
  await act(async () => host.querySelector<HTMLButtonElement>("[data-memory-journal-undo='e1']")!.click());
  await settle();
  expect(host.querySelector("[role='alert']")?.textContent).toBe("Couldn't undo that change.");
  expect(host.textContent).not.toContain("memory changed since");
  expect(host.textContent).toContain("Ada likes durian");
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

it("offers no Undo to someone who can only view the bot", async () => {
  await act(async () => root.render(createElement(MemoryPage, { bot: { ...bot, yourAccess: "view" } as Bot, derived: {} as never })));
  await settle();
  expect(host.querySelector("[data-memory-journal-row='e1']")).toBeTruthy();
  expect(host.querySelector("[data-memory-journal-undo]")).toBeNull();
});
