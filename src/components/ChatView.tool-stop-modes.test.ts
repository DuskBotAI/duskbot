// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppState, Bot, InstanceInfo, Message } from "@/state/store";
import { TOOL_CANCELLED } from "../../shared/tool-cancel";

vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "other" }, localComputer: { available: false } }, ready: true }),
  useCaptionChrome: () => ({}),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/cloud-guest", () => ({ useCanWriteIn: () => true, useReactor: () => "user" }));
vi.mock("./ModelPicker", () => ({ ModelPicker: () => null }));

const { ChatView } = await import("./ChatView");
const { BotEditorStore, initialState } = await import("@/state/store");

const at = Date.now() - 20_000;
const asked: Message = { id: "ask", at, role: "user", kind: "text", text: "Run the nightly build and tell me when it passes" };
const call = (fields: Partial<NonNullable<Message["tool"]>>): Message => ({
  id: "wait", parentId: "ask", at: at + 1_000, role: "bot", kind: "activity", turnId: "turn-1",
  tool: { name: "browser_agent_browser_wait_ms", input: JSON.stringify({ ms: 90_000 }), itemId: "call_wait", ...fields },
});
const reply: Message = { id: "reply", parentId: "wait", at: at + 12_000, role: "bot", kind: "text", text: "That step was stopped, so I checked another way.", turnId: "turn-1", turnTerminal: true };

const running: Message[] = [asked, call({})];
const stopped: Message[] = [asked, call({ ok: false, ms: 9_300, output: JSON.stringify({ ok: false, result: TOOL_CANCELLED }, null, 2) }), reply];

function mount(messages: Message[], advanced: boolean) {
  const busy = messages.at(-1)!.id === "wait";
  const bot: Bot = {
    id: "juniper", threadId: "juniper-thread", name: "Juniper", title: "", description: "", color: "red",
    notifications: true, unread: false, busy, turnStartedAt: busy ? at + 500 : undefined, messages, activeLeafId: messages.at(-1)!.id,
    modelSelection: { instanceId: "api", model: "m" },
    tasks: [{ threadId: "juniper-thread", title: "Thread", createdAt: 1, busy, activity: busy ? "working" : "idle", turnStartedAt: busy ? at + 500 : null, modelSelection: { instanceId: "api", model: "m" }, approvalMode: "full" }],
  } as Bot;
  const state: AppState = {
    ...initialState,
    connected: true,
    selectedId: bot.id,
    bots: [bot],
    instances: [{ instanceId: "api", driverKind: "openai-compat", displayName: "API", snapshot: { state: "available" }, capabilities: { cancelActiveTool: true } } as InstanceInfo],
    config: { features: { advancedMode: advanced } } as unknown as AppState["config"],
  };
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const value = { state, dispatch: vi.fn(), flushBotPatches: async () => null, refreshInstances: async () => {}, refreshModels: async () => {} };
  flushSync(() => root.render(createElement(BotEditorStore, { value, children: createElement(ChatView, { bot }) })));
  const log = container.querySelector<HTMLElement>("[role=log]")!;
  return { log, unmount: () => { root.unmount(); container.remove(); } };
}

const steps = (log: HTMLElement) => ({
  rows: log.querySelectorAll("[data-testid=tool-activity]").length,
  stop: log.querySelectorAll("[data-testid=tool-cancel]").length,
  turnLine: log.querySelectorAll("[data-advanced-turn]").length,
  text: log.textContent ?? "",
});

afterEach(() => vi.unstubAllGlobals());

describe("stopping one step, by mode", () => {
  it("shows no step row, stop control, Worked for line or Stopped row in normal mode, running or stopped", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    for (const messages of [running, stopped]) {
      const { log, unmount } = mount(messages, false);
      try {
        const shown = steps(log);
        expect(shown).toMatchObject({ rows: 0, stop: 0, turnLine: 0 });
        for (const words of ["Worked for", "Working for", "View trace", "Stopped", "Used the browser", "Tool cancelled"]) {
          expect(shown.text).not.toContain(words);
        }
        expect(shown.text).toContain("Run the nightly build");
      } finally { unmount(); }
    }
  });

  it("offers Stop this step only on advanced mode's running tool row, and reads the stopped call as Stopped", () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const live = mount(running, true);
    try {
      const shown = steps(live.log);
      expect(shown).toMatchObject({ rows: 1, stop: 1, turnLine: 1 });
      const stop = live.log.querySelector("[data-testid=tool-cancel]")!;
      expect(stop.getAttribute("aria-label")).toBe("Stop this step");
      expect(stop.closest("[data-testid=tool-activity]")?.getAttribute("data-state")).toBe("running");
    } finally { live.unmount(); }
    const done = mount(stopped, true);
    try {
      expect(steps(done.log)).toMatchObject({ stop: 0, turnLine: 1 });
      flushSync(() => done.log.querySelector<HTMLButtonElement>(".adv-turn-head")!.click());
      const shown = steps(done.log);
      expect(shown).toMatchObject({ rows: 1, stop: 0 });
      expect(shown.text).toContain("Stopped");
      expect(shown.text).not.toContain("Failed");
    } finally { done.unmount(); }
  });
});
