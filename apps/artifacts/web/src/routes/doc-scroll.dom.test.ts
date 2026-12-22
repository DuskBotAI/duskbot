// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ArtifactMeta } from "../lib/contract";

const ID = "a" + "d".repeat(21);
const artifact: ArtifactMeta = {
  id: ID, title: "Launch brief", kind: "doc", format: "pm", state: "active", head: 1,
  share: { level: "private", linkRole: "view", pinnedVersion: null }, role: "owner", owner: { name: "Olive" },
  createdBy: { kind: "bot", botName: "Scout" }, createdAt: 1, updatedAt: 1, viewCount: 0, url: `/a/${ID}`,
};

vi.mock("../lib/client", () => ({
  api: {
    get: async () => ({ artifact, content: "# Launch brief\n" }),
    versions: async () => ({ versions: [{ n: 1, via: "bot", author: { name: "Scout", bot: "Scout" }, at: 1 }] }),
    version: async () => ({ content: "# Launch brief\n" }),
  },
}));
vi.mock("../seams", () => ({
  DocEditor: () => createElement("div", { "data-doc-editor": "" }),
  PreviewFrame: () => null,
  usePresence: () => [],
}));

const { ArtifactPage } = await import("./Editor");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { history.replaceState(null, "", `/a/${ID}`); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("a doc at its latest version", () => {
  it("sits in its own scrolling box, so a long doc scrolls in the panel and the full view", async () => {
    await act(async () => { root.render(createElement(ArtifactPage, { id: ID })); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    const editor = host.querySelector("[data-doc-editor]");
    expect(editor).not.toBeNull();
    const box = editor!.parentElement!;
    expect(box.classList.contains("overflow-y-auto")).toBe(true);
    expect(box.classList.contains("h-full")).toBe(true);
  });
});
