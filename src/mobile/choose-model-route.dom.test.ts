// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MobileApp } from "./MobileApp";
import { PlatformContext, webPlatform } from "./platform";
import { ActiveConnection } from "./connection/active";
import { rememberOpenChat } from "./open-chat-restore";
import { consentKey } from "./consent/ai-consent";
import { closeTopSheet } from "./Sheet";
import { openBotSettings, openBotSettingsPage } from "@/components/bot-panel/panel-link";
import { pendingPanelModal } from "@/components/bot-panel/modals/panel-modal";
import { visibleNotificationThread } from "@/state/thread-navigation";
import { useStore, type AppState, type Bot, type Group, type Message } from "@/state/store";
import { TranscriptShelfScope } from "@/state/transcript-scope";
import { cacheEntry, preloadSavedStart } from "@/state/transcript-cache";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let store: ReturnType<typeof useStore>;
vi.mock("./MessageHold", () => ({ MessageHold: () => { store = useStore(); return null; } }));

class QuietEventSource { onopen = null; onerror = null; onmessage = null; close() {} }
const now = Date.now();
const failed = (id: string, botId?: string) => ({ id, role: "bot", kind: "activity", at: now, ...(botId ? { from: { botId, name: "Nova", color: "green" } } : {}),
  tool: { name: "error: Your credit balance is too low: insufficient credits", ok: false } }) as Message;
const ask = (id: string) => ({ id, role: "user", kind: "text", text: "hi", at: now - 1 }) as Message;
const botNamed = (id: string, name: string): Bot => ({ id, threadId: `${id}-thread`, name, title: "", description: "", color: "green", notifications: true, unread: false,
  modelSelection: { instanceId: "fake", model: `${id}-model` }, messages: [], transcriptLoaded: false, tasks: [{ threadId: `${id}-thread`, title: name, createdAt: 1 }] } as unknown as Bot);
const nova = { ...botNamed("nova", "Nova"), mainThreadId: "nova-thread", tasks: [{ threadId: "nova-thread", title: "Nova", createdAt: 2 }, { threadId: "nova-side", title: "Side plan", createdAt: 1 }] } as unknown as Bot, moss = botNamed("moss", "Moss");
const room = { id: "standup", threadId: "standup-thread", name: "Standup", memberIds: ["nova", "moss"], messages: [], transcriptLoaded: false, unread: false } as unknown as Group;
const saved = (threadId: string, messages: Message[]) => [threadId, cacheEntry(threadId, messages, false, messages.at(-1)!.id, now)] as const;
const transcripts = Object.fromEntries([
  saved(nova.threadId, [ask("n1")]),
  saved(moss.threadId, [ask("m1")]),
  saved(room.threadId, [ask("r1")]),
]);
const engine = { instanceId: "fake", driverKind: "claudeAgent", displayName: "Claude", snapshot: { state: "available", authenticated: true },
  models: { default: "moss-model", options: [{ id: "nova-model", label: "Nova model" }, { id: "moss-model", label: "Moss model" }] } };
const loaded = <T extends { threadId: string }>(owner: T): T => ({ ...owner, transcriptLoaded: undefined, messages: transcripts[owner.threadId]!.messages });
const boot = { chat: { bots: [loaded(nova), loaded(moss)], groups: [loaded(room)], loadedThreads: [nova.threadId, moss.threadId, room.threadId], cursor: "c-1" },
  instances: { instances: [engine] }, config: {}, routines: { routines: [], runs: [] }, notifications: { notifications: [] }, webhooks: { webhooks: [] } };
const sent: Array<{ method: string; path: string; body: Record<string, unknown> }> = [];
/** The server's answers to what the tests do: the session, and a conversation switched to or made. */
function answer(path: string, init?: RequestInit): Response | null {
  if (path.startsWith("/api/boot?")) return new Response(JSON.stringify(boot));
  if (path === "/api/auth/session") return new Response(JSON.stringify({ kind: "loopback" }));
  if (init?.method) sent.push({ method: init.method, path, body: JSON.parse(String(init.body ?? "{}")) });
  if (init?.method !== "POST" || !path.startsWith("/api/bots/nova/tasks")) return null;
  const made = path === "/api/bots/nova/tasks", threadId = made ? "nova-new" : path.split("/")[5]!.split("?")[0]!;
  const task = { threadId, title: "New thread", createdAt: 3 };
  return new Response(JSON.stringify({ ...(made ? { task } : {}), bot: { ...nova, threadId, tasks: [...nova.tasks!, ...(made ? [task] : [])], messages: [ask(`${threadId}-1`)] } }));
}
let root: Root, place = 0;

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value), removeItem: (key: string) => void stored.delete(key), clear: () => stored.clear() });
  vi.stubGlobal("EventSource", QuietEventSource);
  vi.stubGlobal("fetch", vi.fn((path: string, init?: RequestInit) => { const response = answer(String(path), init); return response ? Promise.resolve(response) : new Promise<Response>(() => {}); }));
  sent.length = 0;
  Object.assign(document.documentElement.dataset, { reducedMotion: "true", mobileApp: "android" });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ""; delete document.documentElement.dataset.reducedMotion; delete document.documentElement.dataset.mobileApp; vi.unstubAllGlobals(); });

async function launch(chat: string) {
  const id = `model-place-${++place}`;
  rememberOpenChat(chat, id);
  await preloadSavedStart(id, () => chat, {
    read: async () => Object.values(transcripts), readList: async () => ({ bots: [nova, moss], groups: [room], sections: [], savedAt: now }),
    readOne: async (threadId) => transcripts[threadId], write: async () => {},
  })!.started;
  const platform = webPlatform();
  await platform.prefs.set(consentKey(null, id), JSON.stringify({ answer: "allowed", at: now, providers: ["Claude"] }));
  await act(async () => root.render(createElement(PlatformContext, { value: platform },
    createElement(ActiveConnection, { value: id }, createElement(TranscriptShelfScope, { value: id }, createElement(MobileApp))))));
}
const state = (): AppState => store.state;
const picker = () => document.querySelector('[data-phone-pushed-page][aria-label="Choose model"]:not([data-leaving])');
const sheet = () => document.querySelector(".mobile-sheet-layer:not(.pointer-events-none) > .mobile-sheet")?.getAttribute("aria-label") ?? null;
const wait = (ms: number) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
const until = async (check: () => void) => {
  for (let tries = 0; ; tries++) {
    await wait(20);
    try { return check(); } catch (error) { if (tries > 250) throw error; }
  }
};
const press = async (label: string) => {
  const find = () => [...document.querySelectorAll<HTMLElement>("button, [role=menuitem]")].find((one) => one.textContent?.startsWith(label) || one.getAttribute("aria-label") === label);
  await until(() => expect(find(), `${label} in ${[...document.querySelectorAll("button")].map((one) => one.getAttribute("aria-label") ?? one.textContent)}`).toBeDefined());
  await act(async () => find()!.click());
};
const modelRow = () => document.querySelector('.mobile-sheet [data-tour="model"]');
const showTab = (tab: string) => act(async () => document.querySelector<HTMLElement>(`[data-panel-tab="${tab}"]`)!.click());
const back = () => act(async () => { closeTopSheet(); });

const failReply = async (threadId: string, message: Message) => {
  await until(() => expect(state().instances).toHaveLength(1));
  await act(async () => store.dispatch({ type: "messageAdded", threadId, message }));
};

it("opens the failed bot's Choose model from Switch AI, once, and again on the next tap", async () => {
  await launch("moss");
  await failReply(moss.threadId, failed("m2"));
  for (let round = 0; round < 2; round++) {
    await press("Switch AI");
    await until(() => expect(picker()).not.toBeNull());
    expect(sheet()).toBe("Moss");
    await back();
    await until(() => expect(picker()).toBeNull());
    expect(sheet()).toBe("Moss");
    await showTab("advanced");
    await until(() => expect(modelRow()).toBeNull());
    await showTab("details");
    await until(() => expect(modelRow()).not.toBeNull());
    await wait(600);
    expect(picker()).toBeNull();
    await back();
    await until(() => expect(sheet()).toBeNull());
    expect(state().settingsOpen).toBe(false);
  }
  await act(async () => store.dispatch({ type: "toggleComputer", open: true }));
  await until(() => expect(sheet()).toBe("Moss"));
  await showTab("details");
  await until(() => expect(modelRow()).not.toBeNull());
  await wait(600);
  expect(picker()).toBeNull();
});

it("opens the chat's own bot from the chat menu's Model", async () => {
  await launch("moss");
  await press("More");
  await press("Model");
  await until(() => expect(picker()).not.toBeNull());
  expect(sheet()).toBe("Moss");
});

it("opens the member that failed in a room, then leaves the room selected", async () => {
  await launch("standup");
  await failReply(room.threadId, failed("r2", "nova"));
  await press("Switch AI");
  await until(() => expect(picker()).not.toBeNull());
  expect(sheet()).toBe("Nova");
  await back();
  await back();
  await until(() => expect(sheet()).toBeNull());
  expect(state().selectedId).toBe("standup");
  expect(visibleNotificationThread(state())).toBe(room.threadId);
});

const chatOnScreen = () => document.querySelector("[data-glass-nav]")?.getAttribute("aria-label");
async function memberDetailsFromRoom() {
  await launch("standup");
  await failReply(room.threadId, failed("r2", "nova"));
  expect(chatOnScreen()).toContain("Standup");
  await press("Switch AI");
  await until(() => expect(picker()).not.toBeNull());
  await back();
  await until(() => expect(picker()).toBeNull());
}
const showsNova = (threadId: string) => until(() => {
  expect(sheet()).toBeNull();
  expect(chatOnScreen()).toContain("Nova");
  expect(state().selectedId).toBe("nova");
  expect(visibleNotificationThread(state())).toBe(threadId);
});

it.each([["another", "nova-side"], ["the current", "nova-thread"]])("opens %s conversation picked in a member's details, in place of the room", async (_which, threadId) => {
  await memberDetailsFromRoom();
  await act(async () => document.querySelector<HTMLElement>(`[data-conversation="${threadId}"] [data-conversation-open]`)!.click());
  await showsNova(threadId);
  await wait(600);
  await showsNova(threadId);
  expect(sent.filter((one) => one.method === "POST" && one.path.includes("/tasks")).map((one) => one.path.split("?")[0]))
    .toEqual(threadId === nova.threadId ? [] : [`/api/bots/nova/tasks/${threadId}`]);
});

it("opens the conversation made in a member's details, in place of the room", async () => {
  await memberDetailsFromRoom();
  await act(async () => openBotSettingsPage(store.dispatch, "nova", "threads"));
  await until(() => expect(document.querySelector("[data-conversations-new]")).not.toBeNull());
  await act(async () => document.querySelector<HTMLElement>("[data-conversations-new]")!.click());
  await showsNova("nova-new");
  await wait(600);
  await showsNova("nova-new");
});

it("saves the model picked for a room's member on that bot and its conversation, never on the room or another bot", async () => {
  await launch("standup");
  await failReply(room.threadId, failed("r2", "nova"));
  await press("Switch AI");
  await until(() => expect(picker()).not.toBeNull());
  const option = () => [...picker()!.querySelectorAll<HTMLElement>("[data-model-row] [data-menu-row]")].find((row) => row.textContent === "Moss model");
  await until(() => expect(option()).toBeDefined());
  await act(async () => option()!.click());
  const selection = { instanceId: "fake", model: "moss-model" };
  await until(() => expect(sent.filter((one) => one.method === "PATCH")).toEqual([
    { method: "PATCH", path: "/api/bots/nova/tasks/nova-thread", body: { modelSelection: selection, updateBotDefault: true } },
  ]));
  expect(state().bots.find((bot) => bot.id === "nova")!.tasks!.map((task) => task.modelSelection)).toEqual([selection, undefined]);
  await until(() => expect(picker()).toBeNull());
  await back();
  await until(() => expect(sheet()).toBeNull());
  expect(chatOnScreen()).toContain("Standup");
  expect(visibleNotificationThread(state())).toBe(room.threadId);
});

/** Plays every sheet's slides on a clock the test turns: the last run is the slide on screen, and `land` finishes it. */
async function withSheetClock(play: (runs: Array<{ onfinish: (() => void) | null }>, land: (run?: number) => Promise<void>) => Promise<void>) {
  const runs: Array<{ onfinish: (() => void) | null }> = [];
  const own = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
  Element.prototype.animate = function (this: Element) {
    const run = { onfinish: null as (() => void) | null, commitStyles() {}, cancel() {}, addEventListener() {}, finished: Promise.resolve() };
    if (this.classList.contains("mobile-sheet")) runs.push(run);
    return run as unknown as Animation;
  };
  const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, 390, 800));
  vi.stubGlobal("DOMMatrixReadOnly", class { m42 = 400; });
  try {
    delete document.documentElement.dataset.reducedMotion;
    await play(runs, (run = runs.length - 1) => act(async () => runs[run]!.onfinish!()));
  } finally {
    box.mockRestore();
    if (own) Object.defineProperty(Element.prototype, "animate", own);
    else delete (Element.prototype as { animate?: unknown }).animate;
  }
}

it("waits for the sheet to finish rising before the picker opens over it", () => withSheetClock(async (runs, land) => {
  await launch("standup");
  await failReply(room.threadId, failed("r2", "nova"));
  await press("Switch AI");
  await until(() => { expect(runs).toHaveLength(1); expect(modelRow()).not.toBeNull(); });
  await wait(600);
  expect(picker(), "nothing is pushed over a sheet still rising").toBeNull();
  await land();
  await until(() => expect(picker()).not.toBeNull());
  expect(sheet()).toBe("Nova");
}));

const openProfile = () => act(async () => document.querySelector<HTMLElement>('[data-glass="title"]')!.click());

it("never opens the picker of a sheet turned around or left while it was rising", () => withSheetClock(async (runs, land) => {
  await launch("moss");
  await failReply(moss.threadId, failed("m2"));
  await press("Switch AI");
  await until(() => { expect(runs).toHaveLength(1); expect(modelRow()).not.toBeNull(); });
  await back();
  expect(runs, "the rise turned into a fall").toHaveLength(2);
  await land(0);
  await wait(100);
  expect(picker(), "the rise cut short never counts as landed").toBeNull();
  await openProfile();
  expect(state().settingsOpen).toBe(true);
  expect(runs, "the fall turned into a rise").toHaveLength(3);
  await land();
  await until(() => expect(sheet()).toBe("Moss"));
  await wait(600);
  expect(picker(), "opened from the chat's name, not for its model").toBeNull();
  await back();
  await land();
  expect(document.querySelector(".mobile-sheet")).toBeNull();
  await openProfile();
  await until(() => expect(runs).toHaveLength(5));
  await land();
  await wait(600);
  expect(modelRow()).not.toBeNull();
  expect(picker()).toBeNull();
}));

const openFolder = (botId: string) => openBotSettings(store.dispatch, "access", { botId, page: "folder" });
const folderPage = () => document.querySelector('[data-phone-bot-page="folder"]');

it.each(["closed", "replaced"])("drops a folder link whose sheet was %s while rising, so another bot's Settings tab stays put", (how) => withSheetClock(async (runs, land) => {
  await launch("moss");
  await act(async () => openFolder("nova"));
  await until(() => { expect(runs).toHaveLength(1); expect(sheet()).toBe("Nova"); expect(pendingPanelModal()?.page).toBe("folder"); });
  if (how === "closed") {
    await back();
    await land();
    expect(document.querySelector(".mobile-sheet")).toBeNull();
    await openProfile();
    await until(() => expect(runs).toHaveLength(3));
  } else await act(async () => store.dispatch({ type: "toggleComputer", open: true, botId: "moss" }));
  await until(() => expect(sheet()).toBe("Moss"));
  await land();
  await showTab("advanced");
  await until(() => expect(document.querySelector('[data-panel-tabpanel="advanced"]')).not.toBeNull());
  await wait(600);
  expect(sheet()).toBe("Moss");
  expect(folderPage()).toBeNull();
}));

it("keeps a newer folder link followed while the first one's sheet is still leaving", () => withSheetClock(async (runs, land) => {
  await launch("moss");
  await act(async () => openFolder("nova"));
  await until(() => { expect(runs).toHaveLength(1); expect(pendingPanelModal()?.page).toBe("folder"); });
  await back();
  expect(document.querySelector(".mobile-sheet")).not.toBeNull();
  await act(async () => openFolder("moss"));
  await until(() => expect(sheet()).toBe("Moss"));
  await wait(100);
  expect(folderPage()).toBeNull();
  await land();
  await until(() => expect(folderPage()).not.toBeNull());
  expect(sheet()).toBe("Moss");
  expect(pendingPanelModal()).toBeNull();
}));

it("opens the folder link on the folder page, and never the picker", async () => {
  await launch("moss");
  await act(async () => openBotSettings(store.dispatch, "access", { botId: "moss", page: "folder" }));
  await until(() => expect(document.querySelector('[data-phone-bot-page="folder"]')).not.toBeNull());
  expect(sheet()).toBe("Moss");
  expect(picker()).toBeNull();
});

it("ignores a link to a bot that is gone", async () => {
  await launch("moss");
  await act(async () => openBotSettings(store.dispatch, "model", { botId: "gone" }));
  await wait(600);
  expect(sheet()).toBeNull();
});
