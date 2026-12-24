// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askForCall, takeCallAsk } from "@/lib/call";
import { initialState, type AppState, type Bot } from "@/state/store";
import type { MobileConnectionRecord } from "../../shared/mobile-link";
import type { MobilePlatform } from "./platform";
import { getDraft } from "@/lib/drafts";
import { installSystemDialogs } from "@/lib/system-dialog";
import { useOfferedComposerFiles } from "@/lib/composer-offers";
import { shareBot, shortcutAction, useShortcuts, type ShortcutAction, type ShortcutsBridge } from "./shortcuts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const record = (id: string, environmentId: string, label: string) => ({ id, environmentId, label } as MobileConnectionRecord);
const linked = [record("home", "env-home", "Home Mac"), record("cloud", "env-cloud", "my cloud")];
const kiln = { id: "kiln", name: "Kiln", threadId: "t-kiln", messages: [] } as unknown as Bot;

let root: Root, host: HTMLDivElement, fire: (action: ShortcutAction) => void, setBots: ReturnType<typeof vi.fn<ShortcutsBridge["setBots"]>>, forget: ReturnType<typeof vi.fn<ShortcutsBridge["forget"]>>, bridge: ShortcutsBridge;
beforeEach(() => {
  host = document.createElement("div"); root = createRoot(host); sessionStorage.clear();
  fire = () => {};
  setBots = vi.fn<ShortcutsBridge["setBots"]>(); forget = vi.fn<ShortcutsBridge["forget"]>();
  bridge = { setBots, forget, onAction: (listener) => { fire = listener; return () => {}; } };
});
afterEach(() => { act(() => root.unmount()); installSystemDialogs(null); });

function mount(state: Partial<AppState>, connections = linked) {
  const dispatch = vi.fn(), switchTo = vi.fn(async () => {}), openChat = vi.fn();
  const full = { ...initialState, hydrated: true, connected: true, bots: [kiln], ...state } as AppState;
  const Probe = () => { useShortcuts({ platform: { shortcuts: bridge } as unknown as MobilePlatform, state: full, dispatch, place: "home", connections, loaded: true, switchTo, openChat }); return null; };
  act(() => root.render(createElement(Probe)));
  return { dispatch, switchTo, openChat };
}

describe("Siri and Shortcuts runs", () => {
  it("reads only well formed runs", () => {
    expect(shortcutAction({ kind: "send", place: "env-home", botId: "kiln", text: "  hi  " })).toEqual({ kind: "send", place: "env-home", botId: "kiln", text: "hi" });
    expect(shortcutAction({ kind: "send", place: "env-home", botId: "kiln", text: "   " })).toBeNull();
    expect(shortcutAction({ kind: "call", place: "env-home", botId: "../x" })).toBeNull();
    expect(shortcutAction({ kind: "delete", place: "env-home", botId: "kiln" })).toBeNull();
  });

  it("lists the place's bots by name and forgets them once no place is left", () => {
    mount({});
    expect(setBots).toHaveBeenCalledWith({ place: "env-home", placeName: "Home Mac", bots: [{ id: "kiln", name: "Kiln" }], places: ["env-home", "env-cloud"] });
    act(() => root.unmount()); root = createRoot(host);
    mount({}, []);
    expect(forget).toHaveBeenCalledOnce();
  });

  it("sends the message from the bot's chat, as a notification's reply does", () => {
    const app = mount({});
    act(() => fire({ kind: "send", place: "env-home", botId: "kiln", text: "Ship it" }));
    expect(app.openChat).toHaveBeenCalledWith("kiln");
    expect(app.dispatch).toHaveBeenCalledWith({ type: "send", botId: "kiln", text: "Ship it", threadId: "t-kiln" });
  });

  it("waits for the place to connect before sending", () => {
    const app = mount({ connected: false });
    act(() => fire({ kind: "send", place: "env-home", botId: "kiln", text: "Later" }));
    expect(app.dispatch).not.toHaveBeenCalled();
  });

  it("a call opens the chat and asks its call button to start", () => {
    const app = mount({});
    act(() => fire({ kind: "call", place: "env-home", botId: "kiln" }));
    expect(app.openChat).toHaveBeenCalledWith("kiln");
    expect(takeCallAsk("kiln")).toBe(true);
    expect(takeCallAsk("kiln")).toBe(false);
  });

  it("a bot on another linked place switches to it and keeps the run for after the reload", () => {
    const app = mount({});
    act(() => fire({ kind: "send", place: "env-cloud", botId: "nova", text: "Hi" }));
    expect(app.switchTo).toHaveBeenCalledWith("cloud");
    expect(JSON.parse(sessionStorage.getItem("dusk.mobile.shortcut.held")!)).toEqual({ kind: "send", place: "env-cloud", botId: "nova", text: "Hi" });
    expect(app.dispatch).not.toHaveBeenCalled();
  });
});

describe("a share from another app", () => {
  const nova = { id: "nova", name: "Nova", threadId: "t-nova", messages: [], defaultBot: {} } as unknown as Bot;
  const PIXEL = btoa("jpeg-bytes");

  it("reads text, base64 pictures and a picked bot, and drops an empty share", () => {
    expect(shortcutAction({ kind: "share", text: " https://example.com ", images: [] })).toEqual({ kind: "share", text: "https://example.com", images: [] });
    expect(shortcutAction({ kind: "share", place: "env-home", botId: "kiln", text: "", images: [PIXEL, "not base64!", 3] }))
      .toEqual({ kind: "share", place: "env-home", botId: "kiln", text: "", images: [PIXEL] });
    expect(shortcutAction({ kind: "share", place: "env-home", botId: "../x", text: "hi", images: [] })).toBeNull();
    expect(shortcutAction({ kind: "share", text: "  ", images: [] })).toBeNull();
  });

  it("goes to the place's default bot when none was picked", () => {
    expect(shareBot([kiln, nova])?.id).toBe("nova");
    expect(shareBot([{ ...nova, hidden: true } as Bot, kiln])?.id).toBe("kiln");
  });

  it("opens the bot's chat with the words in its draft and the pictures offered to its composer", () => {
    const app = mount({ bots: [kiln, nova] });
    const taken: File[][] = [];
    const Composer = () => { useOfferedComposerFiles("bot:nova:t-nova", (files) => taken.push(files)); return null; };
    act(() => fire({ kind: "share", text: "Look at this https://example.com", images: [PIXEL] }));
    expect(app.openChat).toHaveBeenCalledWith("nova");
    expect(app.dispatch).not.toHaveBeenCalled();
    expect(getDraft(localStorage, "bot:nova:t-nova")).toBe("Look at this https://example.com");
    const composer = createRoot(document.createElement("div"));
    act(() => composer.render(createElement(Composer)));
    expect(taken).toHaveLength(1);
    expect(taken[0]![0]).toMatchObject({ name: "shared-1.jpg", type: "image/jpeg" });
    act(() => composer.unmount());
  });

  it("a picked bot on another place switches there first", () => {
    const app = mount({});
    act(() => fire({ kind: "share", place: "env-cloud", botId: "nova", text: "Hi", images: [] }));
    expect(app.switchTo).toHaveBeenCalledWith("cloud");
    expect(app.openChat).not.toHaveBeenCalled();
  });

  it("does not open another bot when the picked bot is no longer in this place", () => {
    const alert = vi.fn(async () => "confirm" as const);
    installSystemDialogs({ alert, form: vi.fn() });
    const app = mount({ bots: [kiln] });
    act(() => fire({ kind: "share", place: "env-home", botId: "removed", text: "private note", images: [] }));
    expect(app.openChat).not.toHaveBeenCalled();
    expect(app.dispatch).toHaveBeenCalledWith({ type: "error", message: "That bot is no longer available. Share again after opening the right bot." });
    expect(alert).toHaveBeenCalledWith({ title: "That bot is no longer available. Share again after opening the right bot.", confirmLabel: "OK", singleAction: true, tone: "neutral" });
    expect(getDraft(localStorage, "bot:kiln:t-kiln")).toBe("");
  });

  it("keeps this place open and explains when an image-only share cannot be retained", () => {
    const alert = vi.fn(async () => "confirm" as const);
    installSystemDialogs({ alert, form: vi.fn() });
    const app = mount({});
    vi.stubGlobal("sessionStorage", {
      getItem: () => null,
      setItem: () => { throw new DOMException("Quota exceeded", "QuotaExceededError"); },
      removeItem: () => {},
    });
    try {
      act(() => fire({ kind: "share", place: "env-cloud", botId: "nova", text: "", images: [PIXEL] }));
      expect(app.switchTo).not.toHaveBeenCalled();
      expect(app.dispatch).toHaveBeenCalledWith({ type: "error", message: "Couldn't carry that action to the other place. Open the place first, then try again." });
      expect(alert).toHaveBeenCalledWith({ title: "Couldn't carry that action to the other place. Open the place first, then try again.", confirmLabel: "OK", singleAction: true, tone: "neutral" });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not carry only the text when a shared image exceeds storage", () => {
    const app = mount({});
    const saved: string[] = [];
    vi.stubGlobal("sessionStorage", {
      getItem: () => null,
      setItem: (_key: string, value: string) => {
        if (JSON.parse(value).images.length) throw new DOMException("Quota exceeded", "QuotaExceededError");
        saved.push(value);
      },
      removeItem: () => {},
    });
    try {
      act(() => fire({ kind: "share", place: "env-cloud", botId: "nova", text: "See this", images: [PIXEL] }));
      expect(app.switchTo).not.toHaveBeenCalled();
      expect(saved).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("an asked call", () => {
  it("lapses when no call button takes it soon", () => {
    askForCall("kiln", 1_000);
    expect(takeCallAsk("kiln", 20_000)).toBe(false);
  });
});
