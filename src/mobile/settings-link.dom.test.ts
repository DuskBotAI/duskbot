// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MobileApp } from "./MobileApp";
import { PlatformContext, webPlatform } from "./platform";
import { ActiveConnection } from "./connection/active";
import { TranscriptShelfScope } from "@/state/transcript-scope";
import type { Bot, Message } from "@/state/store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class QuietEventSource { onopen = null; onerror = null; onmessage = null; close() {} }
const moss = { id: "moss", threadId: "moss-thread", name: "Moss", title: "", description: "", color: "green", notifications: true, unread: false,
  modelSelection: { instanceId: "claude", model: "sonnet" }, messages: [], transcriptLoaded: false, tasks: [{ threadId: "moss-thread", title: "Moss", createdAt: 1 }] } as unknown as Bot;
const now = Date.now();
const failed = [
  { id: "m1", role: "user", kind: "text", text: "hi Moss", at: now - 2 },
  { id: "m2", role: "bot", kind: "activity", at: now - 1, turnTerminal: true, tool: { name: "notice: Moss didn't hear back from Claude.", ok: true, rescue: { botId: "moss", instanceId: "claude", ai: "Claude", over: true } } },
] as unknown as Message[];
const claude = { instanceId: "claude", driverKind: "claudeAgent", displayName: "Claude", models: { default: "sonnet", options: [{ id: "sonnet", label: "Sonnet" }] }, snapshot: { state: "available", authenticated: true } };
const boot = { chat: { bots: [{ ...moss, transcriptLoaded: undefined, messages: failed }], groups: [], loadedThreads: [moss.threadId], cursor: "c-1" }, instances: { instances: [claude] }, config: {}, routines: { routines: [], runs: [] }, notifications: { notifications: [] }, webhooks: { webhooks: [] } };
let host: HTMLDivElement, root: Root;

beforeEach(async () => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key), clear: () => stored.clear() });
  vi.stubGlobal("EventSource", QuietEventSource);
  vi.stubGlobal("fetch", vi.fn((path: string) => String(path).startsWith("/api/boot?") ? Promise.resolve(new Response(JSON.stringify(boot))) : new Promise<Response>(() => {})));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root.render(createElement(PlatformContext, { value: webPlatform() },
      createElement(ActiveConnection, { value: "place" }, createElement(TranscriptShelfScope, { value: "place" }, createElement(MobileApp)))));
  });
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const button = (label: string) => [...document.querySelectorAll("button")].find((el) => el.textContent?.trim() === label);
const chooseModel = () => document.querySelector('[data-phone-pushed-page][aria-label="Choose model"]');
const panel = () => document.querySelector(".mobile-panel-sheet");
const escape = () => act(async () => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });

it("opens Choose model from Switch AI on a failed reply, each time it is tapped", async () => {
  const row = await vi.waitFor(() => { const found = host.querySelector<HTMLElement>("[data-home-scroll] .mobile-row"); expect(found).not.toBeNull(); return found!; });
  await act(async () => row.click());
  await vi.waitFor(() => expect(button("Switch AI")).toBeTruthy(), { timeout: 3_000 });
  for (let time = 0; time < 2; time += 1) {
    await act(async () => button("Switch AI")!.click());
    await vi.waitFor(() => expect(chooseModel()).not.toBeNull(), { timeout: 3_000 });
    await vi.waitFor(async () => { await escape(); expect(panel()).toBeNull(); }, { timeout: 4_000, interval: 100 });
  }
});
