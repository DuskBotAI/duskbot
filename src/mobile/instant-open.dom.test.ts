// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MobileApp } from "./MobileApp";
import { PlatformContext, webPlatform, type MobilePlatform } from "./platform";
import { ActiveConnection } from "./connection/active";
import { rememberOpenChat } from "./open-chat-restore";
import { TranscriptShelfScope } from "@/state/transcript-scope";
import { cacheEntry, preloadSavedStart } from "@/state/transcript-cache";
import type { Bot, Message } from "@/state/store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FixtureEventSource {
  static current: FixtureEventSource;
  onopen = null;
  onerror = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  constructor() { FixtureEventSource.current = this; }
  close() {}
  send(frame: object) { this.onmessage?.({ data: JSON.stringify(frame) }); }
}
const line = (id: string, role: Message["role"], text: string, at: number) => ({ id, role, kind: "text", text, at }) as Message;
const botNamed = (id: string, name: string): Bot => ({ id, threadId: `${id}-thread`, name, title: "", description: "", color: "green", notifications: true, unread: false,
  modelSelection: { instanceId: "fake", model: "fake" }, messages: [], transcriptLoaded: false, tasks: [{ threadId: `${id}-thread`, title: name, createdAt: 1 }] } as unknown as Bot);
const nova = botNamed("nova", "Nova"), moss = botNamed("moss", "Moss");
const transcripts = {
  [nova.threadId]: cacheEntry(nova.threadId, [line("n1", "user", "hi Nova", 1), line("n2", "bot", "Nova's last reply", 2)], false, "n2", 2),
  [moss.threadId]: cacheEntry(moss.threadId, [line("m1", "user", "hi Moss", 1), line("m2", "bot", "Moss's last reply", 2)], false, "m2", 2),
};
let host: HTMLDivElement, root: Root, stored: Map<string, string>, place = 0;
let requests: Array<{ path: string; answer: (response: Response) => void }>;

beforeEach(() => {
  stored = new Map();
  requests = [];
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key), clear: () => stored.clear() });
  vi.stubGlobal("EventSource", FixtureEventSource);
  // every request waits: what is drawn comes from the device alone
  vi.stubGlobal("fetch", vi.fn((path: string) => new Promise<Response>((answer) => requests.push({ path: String(path), answer }))));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** A launch on `id`, whose device holds Nova and Moss, the chat `kept` left open. */
async function launch(id: string, kept: string | null, platform: Partial<MobilePlatform> = {}, saved = transcripts) {
  if (kept) rememberOpenChat(kept, id);
  await preloadSavedStart(id, (list) => (kept && list.bots.some((bot) => bot.id === kept) ? kept : list.bots[0]!.id), {
    read: async () => Object.values(saved), readList: async () => ({ bots: [nova, moss], groups: [], sections: [], savedAt: 2 }),
    readOne: async (threadId) => saved[threadId], write: async () => {},
  })!.started;
  await act(async () => {
    root.render(createElement(PlatformContext, { value: { ...webPlatform(), ...platform } },
      createElement(ActiveConnection, { value: id }, createElement(TranscriptShelfScope, { value: id }, createElement(MobileApp)))));
  });
}
const shown = () => [...host.querySelectorAll("[data-mid]")].map((row) => row.getAttribute("data-mid"));
const listRows = () => host.querySelectorAll("[data-flip-key]").length;
const nextPlace = () => `place-${++place}`;

async function replyTo(path: string, body: object, status = 200) {
  const matches = requests.filter((request) => request.path.startsWith(path));
  expect(matches.length, path).toBeGreaterThan(0);
  await act(async () => { for (const request of matches) request.answer(Response.json(body, { status })); });
}

it("reopens the chat left open, with its last message, before any answer", async () => {
  await launch(nextPlace(), "moss");
  expect(shown()).toContain("m2");
});

it("keeps a saved failure when the AI list arrives and dismisses it after a model switch", async () => {
  const at = Date.now();
  const messages: Message[] = [
    line("saved-ask", "user", "hi Nova", at - 1),
    { id: "saved-failure", parentId: "saved-ask", role: "bot", kind: "activity", at, tool: { name: "error: The reply timed out.", ok: false, reason: "timeout" } },
  ];
  await launch(nextPlace(), nova.id, {}, { ...transcripts, [nova.threadId]: cacheEntry(nova.threadId, messages, false, "saved-failure", at) });
  const cardText = () => host.querySelector("[data-failed-reply]:not([aria-hidden=true])")?.textContent;
  expect(shown()).toContain("saved-ask");
  expect(cardText()).toBeUndefined();

  const bot = { ...nova, transcriptLoaded: true, messages, activeLeafId: "saved-failure" };
  await replyTo("/api/boot?", {}, 404);
  await replyTo("/api/bots?", { bots: [bot], groups: [], loadedThreads: [bot.threadId], cursor: "c-1" });
  expect(cardText()).toBeUndefined();

  await replyTo("/api/instances", { instances: [{
    instanceId: "fake", driverKind: "claudeAgent", displayName: "Claude",
    snapshot: { state: "available", authenticated: true }, models: { default: "fake", options: [] },
  }] });
  expect(cardText()).toContain("Bot failed to respond");

  await act(async () => FixtureEventSource.current.send({ kind: "bot", bot: { ...bot, modelSelection: { ...bot.modelSelection, model: "other" } } }));
  expect(cardText()).toBeUndefined();
  expect(shown()).toContain("saved-ask");
});

it("never draws the chat left open when a notification tap opened the app, and opens the tapped chat", async () => {
  let deliver: ((action: { actionId: string; data: Record<string, unknown> }) => void) | undefined;
  await launch(nextPlace(), "moss", {
    launchOpens: () => true,
    onPhoneAction: (listener) => { deliver = listener; return () => {}; },
  });
  expect(shown()).not.toContain("m2");
  await act(async () => deliver?.({ actionId: "tap", data: { kind: "done", botId: "nova", threadId: nova.threadId, id: "n-1" } }));
  expect(shown()).toContain("n2");
  expect(shown()).not.toContain("m2");
});

it("closes a chat it reopened from the device once the server says it is gone", async () => {
  await launch(nextPlace(), "moss");
  expect(shown()).toContain("m2");
  const sent = { ...nova, transcriptLoaded: undefined, messages: [line("n1", "user", "hi Nova", 1), line("n2", "bot", "Nova's last reply", 2)] };
  await replyTo("/api/boot?", { chat: { bots: [sent], groups: [], loadedThreads: [nova.threadId], cursor: "c-1" }, instances: { instances: [] }, config: {}, routines: { routines: [], runs: [] }, notifications: { notifications: [] }, webhooks: { webhooks: [] } });
  expect(stored.get("dusk.mobile.openChat") ?? null, "the chat is no longer kept").toBeNull();
  // the page slides back to the list
  await vi.waitFor(() => expect(shown()).not.toContain("m2"), { timeout: 3_000 });
  expect(stored.get("dusk.mobile.openChat") ?? null).toBeNull();
});

it("opens on the list, not on a chat kept for a place it has been unpaired from and paired again as a new one", async () => {
  rememberOpenChat("moss", "place-before-sign-out");
  await launch(nextPlace(), null);
  expect(shown()).toEqual([]);
  expect(listRows()).toBeGreaterThan(0);
});
