// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InstanceInfo, ModelSelection } from "@/state/store";
import { simpleModelMenu } from "@/lib/simple-model-menu";
import { SimpleModelMenu, type SimpleModelMenuProps } from "./SimpleModelMenu";

const engine = (instanceId: string, driverKind: string, options: Array<{ id: string; label: string }>): InstanceInfo => ({
  instanceId, driverKind, displayName: instanceId, access: "subscription",
  snapshot: { state: "available", authenticated: true },
  models: { default: options[0]!.id, options },
});
const claude = engine("claude", "claudeAgent", [{ id: "sonnet-5", label: "Claude Sonnet 5" }, { id: "opus-5", label: "Claude Opus 5" }]);
const codex = engine("codex", "codex", [{ id: "gpt-5.5", label: "GPT-5.5" }, { id: "gpt-5.4", label: "GPT-5.4" }]);
const sonnet: ModelSelection = { instanceId: "claude", model: "sonnet-5" };

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { flushSync(() => root.unmount()); host.remove(); });

function render({ order, query = "", instances = [claude, codex], ...overrides }: Partial<SimpleModelMenuProps> & { order?: string[]; instances?: InstanceInfo[] } = {}) {
  const menu = simpleModelMenu({ instances, listed: instances, selection: sonnet, bot: { name: "Pepper", selection: sonnet },
    query, expanded: new Set(), probing: new Set(), loading: false, searchAll: true, ...(order ? { order } : {}) });
  const props: SimpleModelMenuProps = {
    menu, query, bot: { name: "Pepper", color: "blue" }, botModel: { label: "Sonnet 5", title: "" }, idPrefix: "m",
    onQuery: vi.fn(), onPick: vi.fn(), onPickCurrent: vi.fn(), onFollowBot: vi.fn(), onToggle: vi.fn(), onSetUp: vi.fn(), onCheckAgain: vi.fn(),
    ...overrides,
  };
  flushSync(() => root.render(createElement(SimpleModelMenu, props)));
  return props;
}

const groups = () => [...host.querySelectorAll<HTMLElement>("[data-simple-provider]")].map((group) => group.dataset.simpleProvider);
const group = (id: string) => host.querySelector<HTMLElement>(`[data-simple-provider="${id}"]`)!;
const heading = (id: string) => group(id).querySelector<HTMLElement>("[draggable]");

function fakeTransfer() {
  const data = new Map<string, string>();
  return {
    effectAllowed: "", dropEffect: "",
    get types() { return [...data.keys()]; },
    setData: (type: string, value: string) => { data.set(type, value); },
    getData: (type: string) => data.get(type) ?? "",
  };
}

function drag(type: string, target: HTMLElement, transfer: ReturnType<typeof fakeTransfer>, clientY = 0) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { dataTransfer: transfer, clientY });
  flushSync(() => target.dispatchEvent(event));
  return event;
}

describe("reordering AIs in the picker", () => {
  it("drags an AI's heading above another, marking where it lands", () => {
    const onReorder = vi.fn();
    render({ onReorder });
    expect(groups()).toEqual(["claude", "codex"]);
    expect(heading("codex")!.title).toBe("Drag to reorder");
    const transfer = fakeTransfer();
    drag("dragstart", heading("codex")!, transfer);
    expect(group("codex").hasAttribute("data-ai-dragging")).toBe(true);
    const over = drag("dragover", group("claude"), transfer, -1);
    expect(over.defaultPrevented).toBe(true);
    expect(group("claude").dataset.aiDrop).toBe("before");
    drag("drop", group("claude"), transfer, -1);
    expect(onReorder).toHaveBeenCalledWith(["codex", "claude"]);
    expect(host.querySelector("[data-ai-drop], [data-ai-dragging]")).toBeNull();
    expect(host.querySelector("#m-ai-order")!.textContent).toBe("OpenAI moved to position 1 of 2");
  });

  it("puts nothing back when the drop lands where the AI already is", () => {
    const onReorder = vi.fn();
    render({ onReorder });
    const transfer = fakeTransfer();
    drag("dragstart", heading("codex")!, transfer);
    drag("dragend", heading("codex")!, transfer);
    expect(host.querySelector("[data-ai-dragging]")).toBeNull();
    drag("dragstart", heading("claude")!, transfer);
    drag("drop", group("codex"), transfer, -1);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it("moves an AI with Alt+Up and Alt+Down from any of its rows, keeping the focus on that row", async () => {
    const onReorder = vi.fn();
    render({ onReorder });
    const row = group("codex").querySelector<HTMLElement>("[data-menu-row]")!;
    expect(row.getAttribute("aria-keyshortcuts")).toBe("Alt+ArrowUp Alt+ArrowDown");
    row.focus();
    const up = new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true, bubbles: true, cancelable: true });
    flushSync(() => row.dispatchEvent(up));
    expect(up.defaultPrevented).toBe(true);
    expect(onReorder).toHaveBeenLastCalledWith(["codex", "claude"]);
    render({ onReorder, order: ["codex", "claude"] });
    expect(groups()).toEqual(["codex", "claude"]);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(row);
    flushSync(() => row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true, cancelable: true })));
    expect(onReorder).toHaveBeenLastCalledWith(["claude", "codex"]);
    onReorder.mockClear();
    flushSync(() => row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true, bubbles: true, cancelable: true })));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it("offers no reordering while searching, with one AI, or where the picker can't", () => {
    render({ onReorder: vi.fn(), query: "gpt" });
    expect(host.querySelector("[draggable]")).toBeNull();
    render({ onReorder: vi.fn(), instances: [claude] });
    expect(host.querySelector("[draggable]")).toBeNull();
    render();
    expect(host.querySelector("[draggable], [aria-keyshortcuts]")).toBeNull();
  });
});
