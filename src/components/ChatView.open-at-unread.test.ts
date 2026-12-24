// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Action, AppState, Bot, InstanceInfo, Message } from "@/state/store";

const renders = vi.hoisted(() => ({ botText: 0 }));
vi.mock("./ChatMarkdown", async (importOriginal) => ({
  ...await importOriginal<typeof import("./ChatMarkdown")>(),
  ChatMarkdown: ({ text }: { text: string }) => {
    renders.botText++;
    return createElement("p", null, text);
  },
}));
vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "other" }, localComputer: { available: false } }, ready: true }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/cloud-guest", () => ({ useCanWriteIn: () => true, useReactor: () => "user" }));
vi.mock("./ModelPicker", () => ({ ModelPicker: () => null }));

const { ChatView } = await import("./ChatView");
const { BotEditorStore, initialState, reducer } = await import("@/state/store");

const at = (minute: number) => new Date(2026, 9, 8, 9, minute).getTime();
const line = (id: string, role: Message["role"], minute: number, parentId?: string): Message =>
  ({ id, role, kind: "text", text: `${id} text`, at: at(minute), parentId });
const read = [line("u1", "user", 1), line("b2", "bot", 2, "u1"), line("u3", "user", 3, "b2")];
const away = [line("b4", "bot", 4, "u3"), line("b5", "bot", 5, "b4")];

const profile = (id: string, messages: Message[], unread: boolean): Bot => ({
  id, threadId: `${id}-thread`, name: id, title: "", description: "", color: "green",
  notifications: true, unread, busy: false, messages, activeLeafId: messages.at(-1)?.id,
  modelSelection: { instanceId: "test", model: "m" },
  tasks: [{ threadId: `${id}-thread`, title: "Thread", createdAt: 1, busy: false, activity: "idle", unread, modelSelection: { instanceId: "test", model: "m" }, approvalMode: "ask" }],
});

let state: AppState;
const dispatched: Action[] = [];
const dispatch = (action: Action) => { dispatched.push(action); };
let root: Root;
async function draw() {
  const value = { state, dispatch, flushBotPatches: async () => null, refreshInstances: async () => {}, refreshModels: async () => {} };
  const children = createElement(ChatView, { bot: state.bots.find((bot) => bot.id === state.selectedId)! });
  flushSync(() => root.render(createElement(BotEditorStore, { value, children })));
  await vi.advanceTimersByTimeAsync(0);
}
async function apply(action: Action) {
  renders.botText = 0;
  state = reducer(state, action);
  await draw();
  return renders.botText;
}
const divider = () => document.querySelector<HTMLElement>('[role="separator"][data-unread-divider]');

let lineAt = 500;
const scroller = () => document.querySelector<HTMLElement>(".glass-scroller")!;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date(2026, 9, 8, 10, 0));
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const isScroller = (el: Element) => el.classList.contains("glass-scroller");
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get() { return isScroller(this) ? 2000 : 0; } });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get() { return isScroller(this) ? 600 : 0; } });
  const rect = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute("data-unread-divider")) {
      const top = lineAt - (this.closest<HTMLElement>(".glass-scroller")?.scrollTop ?? 0);
      return { top, bottom: top + 16, left: 0, right: 400, width: 400, height: 16, x: 0, y: top, toJSON() {} } as DOMRect;
    }
    return rect.call(this);
  });
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  state = {
    ...initialState,
    connected: true,
    selectedId: "scout",
    bots: [
      profile("pepper", [...read, ...away], true),
      profile("basil", [...read.map((m) => ({ ...m, id: `x${m.id}`, parentId: m.parentId && `x${m.parentId}` })), line("xb4", "bot", 4, "xu3")], true),
      profile("scout", [line("s1", "user", 1)], false),
    ],
    instances: [{ instanceId: "test", driverKind: "codex", displayName: "Test", snapshot: { state: "available" } } as InstanceInfo],
  };
  await draw();
});
afterAll(() => {
  root.unmount();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("a chat opened with unread messages", () => {
  it("starts at the New line, clear of the top bar, when the unread part is taller than the chat", async () => {
    lineAt = 500;
    scroller().style.setProperty("--glass-top", "60px");
    scroller().style.scrollPaddingTop = "60px";
    await apply({ type: "select", id: "pepper" });
    expect(divider()).not.toBeNull();
    expect(scroller().scrollTop).toBe(428);
    await vi.advanceTimersByTimeAsync(0);
    expect(scroller().scrollTop).toBe(428);
  });

  it("keeps its place when more arrives while the person reads", async () => {
    await apply({ type: "messageAdded", threadId: "pepper-thread", message: line("b6", "bot", 6, "b5") });
    expect(scroller().scrollTop).toBe(428);
  });

  it("opens at the newest message when every unread one fits on screen", async () => {
    lineAt = 1700;
    await apply({ type: "select", id: "basil" });
    expect(divider()).not.toBeNull();
    expect(scroller().scrollTop).toBe(2000);
  });
});
