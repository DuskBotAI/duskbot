// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askForCall, takeCallAsk } from "@/lib/call";
import { initialState, StoreContext, type Action, type AppState, type Bot } from "@/state/store";
import { aiSendAllowed } from "@/lib/ai-consent-gate";
import type { MobileConnectionRecord } from "../../shared/mobile-link";
import { PlatformContext, type MobilePlatform } from "./platform";
import { PASTE_INLINE_MAX_BYTES } from "@/lib/composer-attachments";
import { changeDraftAttachmentPending, getDraft, getDraftAttachments, setDraft, setDraftAttachments } from "@/lib/drafts";
import { installSystemDialogs } from "@/lib/system-dialog";
import { useOfferedComposerFiles } from "@/lib/composer-offers";
import { ActiveConnection } from "./connection/active";
import { AiConsentProvider, AiConsentSheet } from "./consent/AiConsent";
import { SHORTCUT_TEXT_MAX_BYTES, shareBot, shortcutAction, useShortcuts, type ShortcutAction, type ShortcutsBridge } from "./shortcuts";

vi.mock("./Sheet", () => ({ Sheet: ({ open, children }: { open: boolean; children: ReactNode }) => open ? createElement("div", { "data-sheet": "" }, children) : null }));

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

const Probe = (props: Parameters<typeof useShortcuts>[0]) => { useShortcuts(props); return null; };

function mount(state: Partial<AppState>, connections = linked, place = "home", loaded = true) {
  const dispatch = vi.fn(), switchTo = vi.fn<(id: string) => Promise<void>>(async () => {}), openChat = vi.fn();
  const full = { ...initialState, hydrated: true, connected: true, bots: [kiln], ...state } as AppState;
  act(() => root.render(createElement(Probe, { platform: { shortcuts: bridge } as unknown as MobilePlatform, state: full, dispatch, place, connections, loaded, switchTo, openChat })));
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

describe("runs for more than one place", () => {
  const HELD = "dusk.mobile.shortcut.held";
  const FAILED = "Couldn't carry that action to the other place. Open the place first, then try again.";
  const GONE = "That bot is no longer available, so nothing was done.";
  const three = [...linked, record("work", "env-work", "Work")];
  const nova = { ...kiln, id: "nova", name: "Nova", threadId: "t-nova" } as Bot;
  const send = (place: string, botId: string, text: string): ShortcutAction => ({ kind: "send", place, botId, text });
  const kept = () => JSON.parse(sessionStorage.getItem(HELD) ?? "null") as unknown;
  const errors = (app: ReturnType<typeof mount>) => app.dispatch.mock.calls.map(([action]) => action as { type: string; message?: string }).filter((action) => action.type === "error").map((action) => action.message);
  const sent = (app: ReturnType<typeof mount>) => app.dispatch.mock.calls.map(([action]) => action as { type: string; text?: string }).filter((action) => action.type === "send").map((action) => action.text);
  /** the page starting again on `place`, as the switch's reload does */
  const reload = (place: string, state: Partial<AppState> = {}, connections = three) => {
    act(() => root.unmount());
    root = createRoot(host);
    return mount(state, connections, place);
  };
  let alert: ReturnType<typeof vi.fn<() => Promise<"confirm">>>;
  beforeEach(() => { alert = vi.fn(async () => "confirm" as const); installSystemDialogs({ alert, form: vi.fn() }); });

  it.each<[string, Partial<AppState>]>([["offline", { connected: false }], ["not read yet", { connected: false, hydrated: undefined }]])("switches at once while the place on screen is %s", (_, state) => {
    const app = mount(state);
    act(() => fire(send("env-cloud", "nova", "Hi")));
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
    expect(kept()).toEqual(send("env-cloud", "nova", "Hi"));
  });

  it("switches once the linked places are read", () => {
    const app = mount({ connected: false }, three, "home", false);
    act(() => fire(send("env-cloud", "nova", "Hi")));
    expect(app.switchTo).not.toHaveBeenCalled();
    expect(errors(app)).toEqual([]);
    expect(mount({ connected: false }, three).switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
  });

  it("does each of several queued runs once, in order, across the switches", () => {
    let app = mount({ connected: false }, three, "home", false);
    act(() => { fire(send("env-cloud", "nova", "one")); fire(send("env-work", "kiln", "two")); fire(send("env-cloud", "nova", "three")); });
    app = mount({}, three);
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
    app = reload("cloud", { bots: [nova] });
    expect(sent(app)).toEqual(["one"]);
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("work");
    app = reload("work");
    expect(sent(app)).toEqual(["two"]);
    app = reload("cloud", { bots: [nova] });
    expect(sent(app)).toEqual(["three"]);
    expect(app.switchTo).not.toHaveBeenCalled();
    expect(kept()).toBeNull();
    expect(sent(reload("cloud", { bots: [nova] }))).toEqual([]);
  });

  it("carries a run still waiting for the offline place on screen, and one made while switching", () => {
    let app = mount({ connected: false }, three);
    act(() => fire(send("env-home", "kiln", "earlier")));
    act(() => fire(send("env-cloud", "nova", "Hi")));
    act(() => fire(send("env-work", "kiln", "during")));
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
    app = reload("cloud", { bots: [nova] });
    expect(sent(app)).toEqual(["Hi"]);
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("home");
    app = reload("home");
    expect(sent(app)).toEqual(["earlier"]);
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("work");
    expect(sent(reload("work"))).toEqual(["during"]);
  });

  it("reports a failed switch once, keeps nothing for later and goes on with the other runs", async () => {
    const app = mount({}, three);
    app.switchTo.mockRejectedValueOnce(new Error("connection unavailable"));
    await act(async () => { fire(send("env-cloud", "nova", "Hi")); fire(send("env-cloud", "nova", "again")); fire(send("env-home", "kiln", "here")); });
    expect(errors(app)).toEqual([FAILED]);
    expect(alert).toHaveBeenCalledOnce();
    expect(sent(app)).toEqual(["here"]);
    expect(app.switchTo).toHaveBeenCalledOnce();
    expect(kept()).toBeNull();
    const again = reload("cloud", { bots: [nova] });
    expect(sent(again)).toEqual([]);
    expect(errors(again)).toEqual([]);
  });

  it("says so once, without another switch, when the reload did not reach the place", () => {
    sessionStorage.setItem(HELD, JSON.stringify([send("env-cloud", "nova", "Hi"), send("env-cloud", "nova", "again")]));
    const app = mount({ connected: false });
    expect(app.switchTo).not.toHaveBeenCalled();
    expect(errors(app)).toEqual([FAILED]);
    expect(kept()).toBeNull();
  });

  it("still does a single run kept by an earlier version", () => {
    sessionStorage.setItem(HELD, JSON.stringify(send("env-home", "kiln", "Hi")));
    expect(sent(mount({}))).toEqual(["Hi"]);
  });

  it.each(["send", "open", "call"] as const)("says so when the bot or the place of a %s is gone", (kind) => {
    const app = mount({});
    act(() => fire({ ...send("env-home", "removed", "Hi"), kind } as ShortcutAction));
    expect(errors(app)).toEqual([GONE]);
    act(() => fire({ ...send("env-gone", "kiln", "Hi"), kind } as ShortcutAction));
    expect(errors(app)).toEqual([GONE, GONE]);
    expect(alert).toHaveBeenCalledTimes(2);
    expect(app.openChat).not.toHaveBeenCalled();
    expect(app.switchTo).not.toHaveBeenCalled();
  });

  it("leaves the queue whole when it cannot be kept across the switch", () => {
    const app = mount({ connected: false });
    vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => { throw new DOMException("Quota exceeded", "QuotaExceededError"); }, removeItem: () => {} });
    try {
      act(() => { fire(send("env-home", "kiln", "earlier")); fire(send("env-cloud", "nova", "Hi")); });
      expect(app.switchTo).not.toHaveBeenCalled();
      expect(errors(app)).toEqual([FAILED]);
      expect(sent(mount({}))).toEqual(["earlier"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps a share with no picked bot in the place it was made for", () => {
    const share: ShortcutAction = { kind: "share", text: "Look", images: [] };
    let app = mount({ connected: false, hydrated: undefined });
    act(() => { fire(share); fire(send("env-cloud", "nova", "Hi")); });
    expect(app.switchTo).not.toHaveBeenCalled();
    expect(errors(app)).toEqual([FAILED]);
    app = reload("home", { connected: false });
    act(() => { fire(share); fire(send("env-cloud", "nova", "Hi")); });
    expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
    expect(kept()).toEqual([send("env-cloud", "nova", "Hi"), { ...share, place: "env-home", botId: "kiln" }]);
  });

  it("does not reload over shared pictures still on their way in, or a call just asked for", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    try {
      for (const first of [{ kind: "share", place: "env-home", botId: "kiln", text: "", images: [btoa("jpeg")] }, { kind: "call", place: "env-home", botId: "kiln" }] as ShortcutAction[]) {
        const app = reload("home");
        act(() => { fire(first); fire(send("env-cloud", "nova", "Hi")); });
        expect(app.openChat).toHaveBeenCalledWith("kiln");
        expect(app.switchTo).not.toHaveBeenCalled();
        expect(errors(app)).toEqual([FAILED]);
      }
      const app = reload("home");
      act(() => fire({ kind: "share", place: "env-home", botId: "kiln", text: "", images: [btoa("jpeg")] }));
      changeDraftAttachmentPending("bot:kiln:t-kiln", true);
      now.mockReturnValue(1_060_000);
      act(() => fire(send("env-cloud", "nova", "Hi")));
      expect(app.switchTo).not.toHaveBeenCalled();
      changeDraftAttachmentPending("bot:kiln:t-kiln", false);
      act(() => fire(send("env-cloud", "nova", "Hi")));
      expect(app.switchTo).toHaveBeenCalledOnce();
    } finally {
      now.mockRestore();
      takeCallAsk("kiln");
      const composer = createRoot(document.createElement("div"));
      act(() => composer.render(createElement(() => { useOfferedComposerFiles("bot:kiln:t-kiln", () => {}); return null; })));
      act(() => composer.unmount());
    }
  });

  describe("across a remount or another reload", () => {
    it("keeps runs waiting for an offline place, then does each once in order", () => {
      let app = mount({ connected: false });
      act(() => { fire(send("env-home", "kiln", "one")); fire(send("env-home", "kiln", "two")); });
      app = reload("home", { connected: false });
      act(() => fire(send("env-home", "kiln", "three")));
      app = reload("home", { connected: false });
      expect(sent(app)).toEqual([]);
      app = reload("home");
      expect(sent(app)).toEqual(["one", "two", "three"]);
      expect(kept()).toBeNull();
      expect(sent(reload("home"))).toEqual([]);
    });

    it("keeps runs carried by a switch until the place they reached connects", () => {
      act(() => { mount({}, three); });
      act(() => { fire(send("env-cloud", "nova", "one")); fire(send("env-work", "kiln", "two")); });
      reload("cloud", { connected: false, hydrated: undefined, bots: [] });
      reload("cloud", { connected: false, bots: [nova] });
      const app = reload("cloud", { bots: [nova] });
      expect(sent(app)).toEqual(["one"]);
      expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("work");
      expect(sent(reload("work"))).toEqual(["two"]);
      expect(kept()).toBeNull();
    });

    it("does not go back and forth between two offline places", () => {
      sessionStorage.setItem(HELD, JSON.stringify([send("env-cloud", "nova", "one"), send("env-work", "kiln", "two")]));
      const app = mount({ connected: false, bots: [nova] }, three, "cloud");
      expect(app.switchTo).not.toHaveBeenCalled();
      expect(kept()).toHaveLength(2);
    });

    it("does not bring back a refused run", () => {
      mount({ connected: false });
      act(() => { fire(send("env-home", "removed", "gone")); fire(send("env-home", "kiln", "stays")); });
      const app = reload("home");
      expect(errors(app)).toEqual([GONE]);
      expect(sent(app)).toEqual(["stays"]);
      const again = reload("home");
      expect([errors(again), sent(again)]).toEqual([[], []]);
    });

    it("stores a share only once it has a place", () => {
      mount({ connected: false, hydrated: undefined });
      act(() => fire({ kind: "share", text: "Look", images: [] }));
      expect(kept()).toBeNull();
      mount({ connected: false });
      expect(kept()).toEqual({ kind: "share", place: "env-home", botId: "kiln", text: "Look", images: [] });
    });

    it("keeps the earlier runs when a later one does not fit, and does not repeat a finished one", () => {
      const store = new Map<string, string>();
      vi.stubGlobal("sessionStorage", {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => { if (value.includes("large")) throw new DOMException("Quota exceeded", "QuotaExceededError"); store.set(key, value); },
        removeItem: (key: string) => void store.delete(key),
      });
      try {
        let app = mount({ connected: false });
        act(() => { fire(send("env-home", "kiln", "one")); fire(send("env-home", "kiln", "two")); fire(send("env-home", "kiln", "large")); });
        expect(kept()).toEqual([send("env-home", "kiln", "one"), send("env-home", "kiln", "two")]);
        app = mount({});
        expect(sent(app)).toEqual(["one", "two", "large"]);
        app = reload("home");
        expect(sent(app)).toEqual([]);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("a switch that fails after the screen is gone does not touch what the next one keeps", async () => {
      let fail: (error: Error) => void = () => {};
      const app = mount({}, three);
      app.switchTo.mockReturnValueOnce(new Promise<void>((_, reject) => { fail = reject; }));
      act(() => fire(send("env-cloud", "nova", "Hi")));
      reload("cloud", { connected: false, bots: [nova] });
      await act(async () => fail(new Error("late")));
      expect(errors(app)).toEqual([]);
      expect(sent(reload("cloud", { bots: [nova] }))).toEqual(["Hi"]);
    });
  });

  describe("before the AI question is answered", () => {
    let prefs: Map<string, string>;
    beforeEach(() => { prefs = new Map(); document.body.append(host); });
    afterEach(() => host.remove());
    /** the app's own consent provider, and a store that asks before a send as the real one does */
    const open = async (place = "home", state: Partial<AppState> = {}) => {
      const delivered: string[] = [], switchTo = vi.fn<(id: string) => Promise<void>>(async () => {});
      const dispatch = (action: Action) => {
        if (action.type !== "send" || !aiSendAllowed(() => dispatch(action))) return;
        delivered.push(action.text);
      };
      const full = { ...initialState, hydrated: true, connected: true, bots: [place === "cloud" ? nova : kiln], ...state } as AppState;
      const platform = { shortcuts: bridge, prefs: { get: async (key: string) => prefs.get(key) ?? null, set: async (key: string, value: string) => void prefs.set(key, value) } } as unknown as MobilePlatform;
      await act(async () => root.unmount());
      root = createRoot(host);
      const probe = createElement(Probe, { platform, state: full, dispatch, place, connections: three, loaded: true, switchTo, openChat: vi.fn() });
      const store = { state: full, dispatch, flushBotPatches: async () => null };
      const draw = () => act(async () => root.render(createElement(PlatformContext, { value: platform }, createElement(ActiveConnection, { value: place }, createElement(StoreContext.Provider, { value: store as never },
        createElement(AiConsentProvider, null, probe, createElement(AiConsentSheet)))))));
      await draw();
      return { delivered, switchTo };
    };
    const question = () => host.querySelector("[data-sheet]");
    const press = async (label: string) => {
      const button = [...host.querySelectorAll("button")].find((one) => one.textContent === label)!;
      await act(async () => button.click());
    };

    it("delivers every waiting send once, in order, after Allow", async () => {
      const app = await open();
      await act(async () => { fire(send("env-home", "kiln", "one")); fire(send("env-home", "kiln", "two")); });
      expect(app.delivered).toEqual([]);
      expect(kept()).toEqual([send("env-home", "kiln", "one"), send("env-home", "kiln", "two")]);
      await press("Allow");
      expect(app.delivered).toEqual(["one", "two"]);
      expect(question()).toBeNull();
      expect(kept()).toBeNull();
    });

    it("keeps them over a reload, and holds a switch to another place until the answer", async () => {
      let app = await open();
      await act(async () => { fire(send("env-home", "kiln", "one")); fire(send("env-home", "kiln", "two")); });
      await act(async () => fire(send("env-cloud", "nova", "three")));
      expect(app.switchTo).not.toHaveBeenCalled();
      app = await open();
      expect(app.switchTo).not.toHaveBeenCalled();
      await press("Allow");
      expect(app.delivered).toEqual(["one", "two"]);
      expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
      app = await open("cloud");
      await press("Allow");
      expect(app.delivered).toEqual(["three"]);
      expect(kept()).toBeNull();
    });

    it("drops the sends a no blocked, and never sends them after a later yes", async () => {
      let app = await open();
      await act(async () => { fire(send("env-home", "kiln", "one")); fire(send("env-cloud", "nova", "two")); });
      await press("Not now");
      expect(question()).toBeNull();
      expect(app.delivered).toEqual([]);
      expect(app.switchTo).toHaveBeenCalledExactlyOnceWith("cloud");
      app = await open("cloud");
      await press("Allow");
      expect(app.delivered).toEqual(["two"]);
      expect(app.switchTo).not.toHaveBeenCalled();
      app = await open("cloud");
      expect(app.switchTo).not.toHaveBeenCalled();
      app = await open("home");
      expect(question()).toBeNull();
      await act(async () => fire(send("env-home", "kiln", "asked anew")));
      expect(question()).not.toBeNull();
      await press("Allow");
      expect(app.delivered, "the declined one never goes out").toEqual(["asked anew"]);
      expect(kept()).toBeNull();
    });

    it("says the blocked sends were dropped, once for a batch of them", async () => {
      const app = await open();
      await act(async () => { fire(send("env-home", "kiln", "one")); fire(send("env-home", "kiln", "two")); });
      await press("Not now");
      expect(app.delivered).toEqual([]);
      expect(kept()).toBeNull();
      expect(alert).toHaveBeenCalledOnce();
      expect(alert.mock.calls[0]?.[0]).toMatchObject({ title: expect.stringContaining("nothing was sent") });
    });

    it("leaves a send typed by hand its own retry", async () => {
      const app = await open();
      const typed = vi.fn();
      await act(async () => { aiSendAllowed(typed); });
      await act(async () => fire(send("env-home", "kiln", "one")));
      await press("Allow");
      expect(typed).toHaveBeenCalledOnce();
      expect(app.delivered).toEqual(["one"]);
    });
  });

  it("does not reload while an earlier bot's pictures are still on their way in", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const share = (botId: string): ShortcutAction => ({ kind: "share", place: "env-home", botId, text: "", images: [btoa("jpeg")] });
    changeDraftAttachmentPending("bot:kiln:t-kiln", true);
    try {
      const app = mount({ bots: [kiln, nova] });
      act(() => { fire(share("kiln")); fire(share("nova")); });
      now.mockReturnValue(1_060_000);
      act(() => fire(send("env-cloud", "nova", "Hi")));
      expect(app.switchTo).not.toHaveBeenCalled();
      expect(errors(app)).toEqual([FAILED]);
      changeDraftAttachmentPending("bot:kiln:t-kiln", false);
      act(() => fire(send("env-cloud", "nova", "Hi")));
      expect(app.switchTo).toHaveBeenCalledOnce();
    } finally {
      now.mockRestore();
      changeDraftAttachmentPending("bot:kiln:t-kiln", false);
      for (const draft of ["bot:kiln:t-kiln", "bot:nova:t-nova"]) {
        const composer = createRoot(document.createElement("div"));
        act(() => composer.render(createElement(() => { useOfferedComposerFiles(draft, () => {}); return null; })));
        act(() => composer.unmount());
      }
    }
  });
});

describe("a share from another app", () => {
  const nova = { id: "nova", name: "Nova", threadId: "t-nova", messages: [], defaultBot: {} } as unknown as Bot;
  const PIXEL = btoa("jpeg-bytes");

  it("reads text, base64 pictures and a picked bot, and drops an empty share", () => {
    expect(shortcutAction({ kind: "share", text: " https://example.com ", images: [] })).toEqual({ kind: "share", text: "https://example.com", images: [] });
    expect(shortcutAction({ kind: "share", place: "env-home", botId: "kiln", text: "", images: [PIXEL] }))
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

  describe("that cannot be taken whole", () => {
    const DRAFT = "bot:kiln:t-kiln";
    const FAILED = "Couldn't read everything you shared, so nothing was added. Try sharing it again.";
    const NO_BOT = "There's no bot here to share with, so nothing was added. Open a place with a bot, then share again.";
    const GONE = "That bot is no longer available. Share again after opening the right bot.";
    let alert: ReturnType<typeof vi.fn<() => Promise<"confirm">>>;
    beforeEach(() => {
      alert = vi.fn(async () => "confirm" as const);
      installSystemDialogs({ alert, form: vi.fn() });
      setDraft(localStorage, DRAFT, "Already typed"); setDraftAttachments(localStorage, DRAFT, []);
    });
    const expectRefused = (app: ReturnType<typeof mount>, message: string) => {
      const files = vi.fn();
      const Composer = () => { useOfferedComposerFiles(DRAFT, files); return null; };
      const composer = createRoot(document.createElement("div"));
      act(() => composer.render(createElement(Composer)));
      act(() => composer.unmount());
      expect(files).not.toHaveBeenCalled();
      expect(getDraft(localStorage, DRAFT)).toBe("Already typed");
      expect(getDraftAttachments(localStorage, DRAFT)).toEqual([]);
      expect(app.openChat).not.toHaveBeenCalled();
      expect(app.switchTo).not.toHaveBeenCalled();
      expect(sessionStorage.getItem("dusk.mobile.shortcut.held")).toBeNull();
      expect(app.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "error", message });
      expect(alert).toHaveBeenCalledExactlyOnceWith({ title: message, confirmLabel: "OK", singleAction: true, tone: "neutral" });
    };
    const run = (raw: Record<string, unknown>) => { const action = shortcutAction({ kind: "share", ...raw }); if (action) act(() => fire(action)); };

    it.each<[string, Record<string, unknown>]>([
      ["the phone could not read it back", { handoffFailed: true }],
      ["it failed with some of its content along", { handoffFailed: true, text: "Look", images: [PIXEL] }],
      ["one picture is not base64", { text: "Look", images: [PIXEL, "not base64!"] }],
      ["one picture is cut short", { text: "Look", images: [PIXEL, "A"] }],
      ["one picture is empty", { text: "Look", images: ["", PIXEL] }],
      ["one picture is not text", { text: "", images: [PIXEL, 3] }],
      ["the pictures are not a list", { text: "Look", images: PIXEL }],
      ["there are more pictures than fit", { text: "Look", images: Array(5).fill(PIXEL) }],
      ["the words are unreadable", { text: 3, images: [PIXEL] }],
    ])("adds nothing and asks to share again when %s", (_, raw) => {
      const app = mount({});
      run(raw);
      expectRefused(app, FAILED);
    });

    it("stays in this place when a share for another place has an unreadable picture", () => {
      const app = mount({});
      run({ place: "env-cloud", botId: "nova", text: "Look", images: [PIXEL, "not base64!"] });
      expectRefused(app, FAILED);
    });

    it("says so when a share kept across the reload comes back damaged", () => {
      sessionStorage.setItem("dusk.mobile.shortcut.held", JSON.stringify({ kind: "share", place: "env-home", botId: "kiln", text: "Look", images: [PIXEL, null] }));
      expectRefused(mount({}), FAILED);
    });

    it.each(["{", "null", "[]", '{"kind":"share","place":"env-home","text":"Look","images":[]}'])("ignores a kept run that names no bot: %s", (kept) => {
      sessionStorage.setItem("dusk.mobile.shortcut.held", kept);
      const app = mount({});
      expect(app.openChat).not.toHaveBeenCalled();
      expect(app.dispatch).not.toHaveBeenCalled();
      expect(getDraft(localStorage, DRAFT)).toBe("Already typed");
    });

    it.each<[string, Bot[]]>([["has no bots", []], ["only has hidden bots", [{ ...kiln, hidden: true } as Bot]]])("says so when the place %s", (_, bots) => {
      const app = mount({ bots });
      run({ text: "Look", images: [PIXEL] });
      expectRefused(app, NO_BOT);
    });

    it("says nothing about missing bots until they have loaded", () => {
      const app = mount({ hydrated: undefined, bots: [] });
      run({ text: "Look", images: [] });
      expect(app.dispatch).not.toHaveBeenCalled();
      expect(alert).not.toHaveBeenCalled();
    });

    it("says so when the picked bot's place is no longer on the phone", () => {
      const app = mount({});
      run({ place: "env-gone", botId: "kiln", text: "Look", images: [] });
      expectRefused(app, GONE);
    });
  });
});

describe("long text", () => {
  const DRAFT = "bot:kiln:t-kiln";
  const TOO_LONG = "That text is too long to bring over, so nothing was added or sent. Save it as a file and attach that instead.";
  const read = (raw: Record<string, unknown>) => shortcutAction({ place: "env-home", botId: "kiln", images: [], ...raw })!;
  const offered = () => {
    const taken: File[] = [];
    const Composer = () => { useOfferedComposerFiles(DRAFT, (files) => taken.push(...files)); return null; };
    const composer = createRoot(document.createElement("div"));
    act(() => composer.render(createElement(Composer)));
    act(() => composer.unmount());
    return taken;
  };
  beforeEach(() => { setDraft(localStorage, DRAFT, ""); setDraftAttachments(localStorage, DRAFT, []); });

  it.each(["send", "share"])("a %s keeps every character where the old cut fell inside an emoji", (kind) => {
    for (const mark of ["\u{1F600}", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}", "e\u0301", "\u{1F1EE}\u{1F1F3}"]) {
      for (const lead of [7998, 7999, 8000]) {
        const text = `${"a".repeat(lead)}${mark} end`;
        expect(read({ kind, text })).toMatchObject({ kind, text });
      }
    }
  });

  it("a share of 8,000 characters goes in the message box, a longer one whole in an attachment beside what was typed", () => {
    mount({});
    act(() => fire(read({ kind: "share", text: "a".repeat(8000) })));
    expect(getDraft(localStorage, DRAFT)).toHaveLength(8000);
    expect(getDraftAttachments(localStorage, DRAFT)).toEqual([]);

    setDraft(localStorage, DRAFT, "Sum this up");
    const text = `${"a".repeat(7999)}\u{1F600}`;
    act(() => fire(read({ kind: "share", text, images: [btoa("jpeg")] })));
    expect(getDraft(localStorage, DRAFT)).toBe("Sum this up");
    expect(getDraftAttachments(localStorage, DRAFT)).toMatchObject([{ kind: "paste", text }]);
    expect(offered().map((file) => file.name)).toEqual(["shared-1.jpg"]);
  });

  it("a share past one message's size is offered as a text file with all of it", async () => {
    mount({});
    const text = "\u{1F600}".repeat(PASTE_INLINE_MAX_BYTES / 4);
    act(() => fire(read({ kind: "share", text })));
    const files = offered();
    expect(files.map((file) => file.name)).toEqual(["pasted-text.txt"]);
    expect(await files[0]!.text()).toBe(text);
  });

  it("an instruction that fits one message is sent whole", () => {
    const app = mount({});
    const text = "a".repeat(PASTE_INLINE_MAX_BYTES - 2);
    act(() => fire(read({ kind: "send", text })));
    expect(app.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "send", botId: "kiln", text, threadId: "t-kiln" });
  });

  it("an instruction past one message's size waits in the composer as a file and is not sent", async () => {
    const app = mount({});
    const text = "a".repeat(PASTE_INLINE_MAX_BYTES - 1);
    act(() => fire(read({ kind: "send", text })));
    expect(app.openChat).toHaveBeenCalledWith("kiln");
    expect(app.dispatch).not.toHaveBeenCalled();
    expect(await offered()[0]!.text()).toBe(text);
  });

  it.each(["send", "share"])("a %s over the limit, or that the phone could not carry, is refused with a notice", (kind) => {
    const fits = "\u{1F600}".repeat(SHORTCUT_TEXT_MAX_BYTES / 4);
    expect(read({ kind, text: fits }).kind).toBe(kind);
    expect(read({ kind, text: `${fits}a` })).toEqual({ kind: "tooLong" });
    const alert = vi.fn(async () => "confirm" as const);
    installSystemDialogs({ alert, form: vi.fn() });
    const app = mount({});
    act(() => fire(read({ kind, tooLong: true, images: [btoa("jpeg")] })));
    expect(app.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "error", message: TOO_LONG });
    expect(alert).toHaveBeenCalledWith({ title: TOO_LONG, confirmLabel: "OK", singleAction: true, tone: "neutral" });
    expect(app.openChat).not.toHaveBeenCalled();
    expect(getDraft(localStorage, DRAFT)).toBe("");
    expect(offered()).toEqual([]);
  });
});

describe("an asked call", () => {
  it("lapses when no call button takes it soon", () => {
    askForCall("kiln", 1_000);
    expect(takeCallAsk("kiln", 20_000)).toBe(false);
  });
});
