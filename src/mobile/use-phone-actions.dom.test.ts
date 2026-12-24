// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MobileConnectionRecord, MobileOpenTarget } from "../../shared/mobile-link";
import type { Action, AppState } from "@/state/store";
import { LAST_CONVERSATION_KEY } from "@/lib/last-conversation";
import type { MobilePlatform } from "./platform";
import { launchOpening, usePhoneActions } from "./use-phone-actions";
import { createNotificationTaps } from "./notification-taps";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const connections = [
  { id: "home", environmentId: "env-home" },
  { id: "cloud", environmentId: "env-cloud" },
] as MobileConnectionRecord[];
const state = { hydrated: true, connected: true } as AppState;
let root: Root;
let host: HTMLDivElement;
let fire: (action: { actionId: string; inputValue?: string; data: Record<string, unknown> }) => void;

// Node 25+ defines its own localStorage global, undefined without --localstorage-file, which hides happy-dom's
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: key => items.get(key) ?? null,
    key: index => [...items.keys()][index] ?? null,
    removeItem: key => { items.delete(key); },
    setItem: (key, value) => { items.set(key, String(value)); },
  };
}
beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("localStorage", memoryStorage());
  host = document.createElement("div");
  root = createRoot(host);
  fire = () => {};
});
afterEach(() => { act(() => root.unmount()); vi.unstubAllGlobals(); });

function mount(place: string, initial: AppState = state) {
  const dispatch = vi.fn<(action: Action) => void>();
  const openTarget = vi.fn<(target: MobileOpenTarget) => void>();
  const switchTo = vi.fn(async (_id: string) => {});
  const platform = { onPhoneAction: (listener: typeof fire) => { fire = listener; return () => {}; } } as MobilePlatform;
  function Probe({ app }: { app: AppState }) {
    usePhoneActions(platform, app, dispatch, openTarget, { place, connections, loaded: true, switchTo });
    return null;
  }
  const render = (app: AppState) => act(() => root.render(createElement(StrictMode, null, createElement(Probe, { app }))));
  render(initial);
  return { dispatch, openTarget, switchTo, render };
}

function reload() {
  act(() => root.unmount());
  root = createRoot(host);
}

describe("notification actions from another linked place", () => {
  it("opens the exact cloud conversation only after switching away from Home", () => {
    const home = mount("home");
    act(() => fire({ actionId: "tap", data: { kind: "done", environmentId: "env-cloud", botId: "cloud-bot", threadId: "cloud-side-thread", id: "notification-1" } }));
    expect(home.switchTo).toHaveBeenCalledWith("cloud");
    expect(home.openTarget).not.toHaveBeenCalled();
    expect(home.dispatch).not.toHaveBeenCalled();

    reload();
    const cloud = mount("cloud");
    expect(cloud.openTarget).toHaveBeenCalledWith({ environmentId: "env-cloud", botId: "cloud-bot", threadId: "cloud-side-thread" });
    expect(cloud.dispatch).not.toHaveBeenCalled();
  });

  it("does not send a notification reply to the currently open, wrong place", () => {
    const home = mount("home");
    act(() => fire({ actionId: "dusk.reply", inputValue: "Answer from fixture", data: { kind: "done", environmentId: "env-cloud", botId: "cloud-bot", threadId: "cloud-thread", id: "notification-2" } }));
    expect(home.switchTo).toHaveBeenCalledWith("cloud");
    expect(home.dispatch).not.toHaveBeenCalled();

    reload();
    const cloud = mount("cloud");
    expect(cloud.dispatch).toHaveBeenCalledWith({ type: "send", botId: "cloud-bot", text: "Answer from fixture", threadId: "cloud-thread" });
  });

  it("drops a held action if the requested place did not become active", () => {
    const home = mount("home");
    act(() => fire({ actionId: "dusk.approve", data: { kind: "approval", environmentId: "env-cloud", botId: "cloud-bot", threadId: "cloud-thread", requestId: "ask-1" } }));
    expect(home.switchTo).toHaveBeenCalledWith("cloud");
    expect(home.dispatch).not.toHaveBeenCalled();

    reload();
    const stillHome = mount("home");
    expect(stillHome.switchTo).not.toHaveBeenCalled();
    expect(stillHome.dispatch).not.toHaveBeenCalled();
  });
});

describe("notification actions before the live stream is open", () => {
  const tap = { actionId: "tap", data: { kind: "done", environmentId: "env-home", botId: "home-bot", threadId: "home-thread" } };
  const target = { environmentId: "env-home", botId: "home-bot", threadId: "home-thread" };

  it("opens a tapped chat once the first snapshot is in, with the stream still down", () => {
    const home = mount("home", { connected: false } as AppState);
    act(() => fire(tap));
    expect(home.openTarget).not.toHaveBeenCalled();

    home.render({ hydrated: true, connected: false } as AppState);
    expect(home.openTarget).toHaveBeenCalledWith(target);
  });

  it("sends a reply only once the stream is open", () => {
    const home = mount("home", { hydrated: true, connected: false } as AppState);
    act(() => fire({ ...tap, actionId: "dusk.reply", inputValue: "On my way" }));
    expect(home.openTarget).not.toHaveBeenCalled();
    expect(home.dispatch).not.toHaveBeenCalled();

    home.render({ hydrated: true, connected: true } as AppState);
    expect(home.dispatch).toHaveBeenCalledWith({ type: "send", botId: "home-bot", text: "On my way", threadId: "home-thread" });
  });

  it("keeps the chat tapped last on screen when an earlier approve runs after it", () => {
    const home = mount("home", { connected: false } as AppState);
    act(() => fire({ actionId: "dusk.approve", data: { kind: "approval", environmentId: "env-home", botId: "bot-a", threadId: "thread-a", requestId: "ask-a" } }));
    act(() => fire({ actionId: "tap", data: { kind: "done", environmentId: "env-home", botId: "bot-b", threadId: "thread-b" } }));

    home.render({ hydrated: true, connected: false } as AppState);
    expect(home.openTarget.mock.calls).toEqual([[{ environmentId: "env-home", botId: "bot-b", threadId: "thread-b" }]]);

    home.render({ hydrated: true, connected: true } as AppState);
    expect(home.dispatch).toHaveBeenCalledWith({ type: "decideRequest", threadId: "thread-a", requestId: "ask-a", behavior: "allow" });
    expect(home.openTarget.mock.calls).toEqual([[{ environmentId: "env-home", botId: "bot-b", threadId: "thread-b" }]]);
  });

  it("makes a tap that comes before the first snapshot the conversation that snapshot reads", () => {
    localStorage.setItem(LAST_CONVERSATION_KEY, "older-bot");
    mount("home", { connected: false } as AppState);
    act(() => fire(tap));
    expect(localStorage.getItem(LAST_CONVERSATION_KEY)).toBe("home-bot");
  });

  it("keeps the last conversation when the tap is for another place", () => {
    localStorage.setItem(LAST_CONVERSATION_KEY, "older-bot");
    mount("home", { connected: false } as AppState);
    act(() => fire({ ...tap, data: { ...tap.data, environmentId: "env-cloud", botId: "cloud-bot" } }));
    expect(localStorage.getItem(LAST_CONVERSATION_KEY)).toBe("older-bot");
  });
});

describe("a tap before the server answers", () => {
  const saved = { source: "saved", connected: false, bots: [{ id: "nova", threadId: "nova-thread" }], groups: [] } as unknown as AppState;

  it("opens its chat straight from the saved list, and a reply pressed with it still waits for the live stream", () => {
    const app = mount("home", saved);
    act(() => fire({ actionId: "tap", data: { kind: "done", environmentId: "env-home", botId: "nova", threadId: "nova-thread", id: "n-1" } }));
    expect(app.openTarget).toHaveBeenCalledWith({ environmentId: "env-home", botId: "nova", threadId: "nova-thread" });
    act(() => fire({ actionId: "dusk.reply", inputValue: "on it", data: { kind: "done", environmentId: "env-home", botId: "nova", threadId: "nova-thread", id: "n-2" } }));
    expect(app.dispatch).not.toHaveBeenCalled();
    app.render({ ...saved, hydrated: true, source: "fresh", connected: true } as AppState);
    expect(app.dispatch).toHaveBeenCalledWith({ type: "send", botId: "nova", text: "on it", threadId: "nova-thread" });
  });

  it("waits for the snapshot when the saved list does not have the chat, and names it for that snapshot", () => {
    const app = mount("home", saved);
    act(() => fire({ actionId: "tap", data: { kind: "done", environmentId: "env-home", botId: "new-bot", threadId: "new-thread", id: "n-3" } }));
    expect(app.openTarget).not.toHaveBeenCalled();
    expect(localStorage.getItem(LAST_CONVERSATION_KEY)).toBe("new-bot");
    app.render({ ...saved, hydrated: true, source: "fresh", connected: true, bots: [{ id: "new-bot", threadId: "new-thread" }] } as unknown as AppState);
    expect(app.openTarget).toHaveBeenCalledWith({ environmentId: "env-home", botId: "new-bot", threadId: "new-thread" });
  });
});

describe("what opened the app", () => {
  it("says a tap or a link is waiting, or an action held across a reload, so the chat left open is not reopened over it", () => {
    const taps = createNotificationTaps();
    expect(launchOpening({ launchOpens: () => taps.waiting() })).toBe(false);
    taps.feed({ actionId: "tap", data: { kind: "done", botId: "nova", threadId: "t", id: "n" } });
    expect(launchOpening({ launchOpens: () => taps.waiting() })).toBe(true);
    taps.onAction(() => {});
    expect(taps.waiting(), "taken by the page").toBe(false);
    sessionStorage.setItem("dusk.mobile.phoneAction.held", "{}");
    expect(launchOpening({})).toBe(true);
    sessionStorage.removeItem("dusk.mobile.phoneAction.held");
    expect(launchOpening({})).toBe(false);
  });
});
