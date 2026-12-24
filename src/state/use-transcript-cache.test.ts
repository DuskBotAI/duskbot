// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { ConfigStatus } from "./config-status";
import { cacheEntry, createTranscriptCache } from "./transcript-cache";
import { initialState, type Action, type AppState, type Bot, type Message } from "./store";
import { useTranscriptCache } from "./use-transcript-cache";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const line = (id: string): Message => ({ id, role: "bot", kind: "text", text: id, at: 1 });
const bot: Bot = { id: "one", threadId: "one-thread", name: "one", title: "", description: "", color: "green", notifications: true, unread: false,
  modelSelection: { instanceId: "fake", model: "fake" }, messages: [], transcriptLoaded: false };

it("fills a fresh snapshot's chats from the shelf only once the workspace is known to be the person's own", async () => {
  const entry = cacheEntry("one-thread", [line("a")], false, "a", 1);
  const cache = createTranscriptCache({ read: async () => [entry], readList: async () => undefined, readOne: async () => undefined, write: async () => {} });
  const dispatch = vi.fn<(action: Action) => void>();
  function Probe({ state }: { state: AppState }) { useTranscriptCache(state, dispatch, cache); return null; }
  const root = createRoot(document.createElement("div"));
  const fresh: AppState = { ...initialState, hydrated: true, source: "fresh", bots: [bot] };
  const filled = () => dispatch.mock.calls.some(([action]) => action.type === "transcriptsCached");

  await act(async () => root.render(createElement(Probe, { state: fresh })));
  await act(async () => { await cache.loaded; });
  expect(filled()).toBe(false);
  await act(async () => root.render(createElement(Probe, { state: { ...fresh, config: { team: { id: "t", name: "Team" } } as ConfigStatus } })));
  expect(filled()).toBe(false);
  await act(async () => root.render(createElement(Probe, { state: { ...fresh, config: {} as ConfigStatus } })));
  expect(filled()).toBe(true);
  act(() => root.unmount());
});
