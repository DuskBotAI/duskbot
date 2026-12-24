import { useCallback, useEffect, useRef, useState } from "react";
import { askForCall } from "@/lib/call";
import { offerComposerFiles } from "@/lib/composer-offers";
import { appendComposerDraft } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import { systemDialogs } from "@/lib/system-dialog";
import type { Action, AppState } from "@/state/store";
import type { MobileConnectionRecord } from "../../shared/mobile-link";
import type { MobilePlatform } from "./platform";

export interface ShortcutBot { id: string; name: string }

/** What a Siri, Spotlight or Shortcuts app run asks of a bot. `place`: the environment id of the place the bot is on.
 * A share from another app (ios/App/ShareExtension) lands in a bot's composer: the one picked, else the default bot of
 * the place on screen; `images` are JPEG, base64. */
export type ShortcutAction =
  | { kind: "send"; place: string; botId: string; text: string }
  | { kind: "call" | "open"; place: string; botId: string }
  | { kind: "share"; place?: string; botId?: string; text: string; images: string[] };

/** The phone's App Shortcuts (ios/App/App/BotIntents.swift). */
export interface ShortcutsBridge {
  /** The bots of the place on screen, offered by name; `places`: every place still on the phone, the rest are forgotten. */
  setBots(update: { place: string; placeName: string; bots: ShortcutBot[]; places: string[] }): void;
  /** Forgets every bot, for a phone with no place left. */
  forget(): void;
  /** Each run, including one made before the app had loaded. Returns the stop. */
  onAction(listener: (action: ShortcutAction) => void): () => void;
}

const ID = /^[\w:.-]{1,200}$/;
const SHARE_IMAGES = 4;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const HELD_KEY = "dusk.mobile.shortcut.held";

function shareAction(raw: Record<string, unknown>): ShortcutAction | null {
  const { place, botId, text, images } = raw;
  const words = typeof text === "string" ? text.trim().slice(0, 8000) : "";
  const pictures = Array.isArray(images) ? images.filter((one): one is string => typeof one === "string" && one.length > 0 && BASE64.test(one)).slice(0, SHARE_IMAGES) : [];
  if (!words && !pictures.length) return null;
  const at = typeof place === "string" && place && place.length <= 300 ? place : undefined;
  const bot = typeof botId === "string" && ID.test(botId) ? botId : undefined;
  if ((place !== undefined || botId !== undefined) && (!at || !bot)) return null;
  return { kind: "share", ...(at && bot ? { place: at, botId: bot } : {}), text: words, images: pictures };
}

export function shortcutAction(raw: unknown): ShortcutAction | null {
  if (!raw || typeof raw !== "object") return null;
  if ((raw as Record<string, unknown>).kind === "share") return shareAction(raw as Record<string, unknown>);
  const { kind, place, botId, text } = raw as Record<string, unknown>;
  if (typeof place !== "string" || !place || place.length > 300 || typeof botId !== "string" || !ID.test(botId)) return null;
  if (kind === "send") {
    const message = typeof text === "string" ? text.trim().slice(0, 8000) : "";
    return message ? { kind, place, botId, text: message } : null;
  }
  return kind === "call" || kind === "open" ? { kind, place, botId } : null;
}

/** what the shortcuts list for the place on screen, in the home list's order of names */
export function shortcutBots(bots: AppState["bots"]): ShortcutBot[] {
  return bots.filter((bot) => bot.name.trim()).map((bot) => ({ id: bot.id, name: bot.name.trim() }));
}

/** the bot a share with none picked goes to: the place's default bot, else the first one shown */
export function shareBot(bots: AppState["bots"]): AppState["bots"][number] | undefined {
  return bots.find((bot) => bot.defaultBot && !bot.hidden) ?? bots.find((bot) => !bot.hidden);
}

function sharedFile(data: string, index: number): File | null {
  try {
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
    return new File([bytes], `shared-${index + 1}.jpg`, { type: "image/jpeg" });
  } catch {
    return null;
  }
}

/** the shared words after anything already typed, the pictures as if picked */
export function placeShare(bot: AppState["bots"][number], action: Extract<ShortcutAction, { kind: "share" }>): void {
  const draftId = `bot:${bot.id}:${bot.threadId}`;
  if (action.text) appendComposerDraft(draftId, action.text);
  offerComposerFiles(draftId, action.images.map(sharedFile).filter((file): file is File => file !== null));
}

/** Keeps Siri's list of bots in step with the place on screen and does what a shortcut run asks once the place is
 * connected. A run for a bot on another linked place switches to it and is done there. */
export function useShortcuts({ platform, state, dispatch, place, connections, loaded, switchTo, openChat }: {
  platform: MobilePlatform;
  state: AppState;
  dispatch: (action: Action) => void;
  place: string | null;
  connections: readonly MobileConnectionRecord[];
  loaded: boolean;
  switchTo: (id: string) => Promise<void>;
  openChat: (id: string) => void;
}) {
  const shortcuts = platform.shortcuts;
  const record = connections.find((one) => one.id === place);
  const environment = record?.environmentId ?? null;
  const published = useRef("");

  const bots = state.hydrated ? shortcutBots(state.bots) : null;
  const update = shortcuts && environment && record && bots
    ? { place: environment, placeName: record.label.trim(), bots, places: connections.map((one) => one.environmentId) } : null;
  const key = update ? JSON.stringify(update) : loaded && connections.length === 0 ? "none" : "";
  const shown = useRef(update);
  shown.current = update;
  useEffect(() => {
    if (!shortcuts || !key || key === published.current) return;
    published.current = key;
    if (shown.current) shortcuts.setBots(shown.current);
    else shortcuts.forget();
  }, [shortcuts, key]);

  const [held] = useState(readHeld);
  const waiting = useRef<ShortcutAction[]>(held ? [held] : []);
  const ready = state.hydrated && state.connected && loaded;
  const latest = useRef({ state, environment, connections, ready });
  latest.current = { state, environment, connections, ready };

  const run = useCallback((action: ShortcutAction) => {
    const { state: now, environment: here, connections: linked } = latest.current;
    if (action.kind === "share" && !action.place) {
      const bot = shareBot(now.bots);
      if (!bot) return;
      openChat(bot.id);
      placeShare(bot, action);
      return;
    }
    if (action.place !== here) {
      const elsewhere = action === held ? undefined : linked.find((one) => one.environmentId === action.place);
      if (elsewhere) {
        if (hold(action)) void switchTo(elsewhere.id);
        else {
          const message = t("mobile.shortcut.handoffFailed");
          dispatch({ type: "error", message });
          void systemDialogs()?.alert({ title: message, confirmLabel: t("common.ok"), singleAction: true, tone: "neutral" });
        }
      }
      return;
    }
    const bot = now.bots.find((one) => one.id === action.botId);
    if (!bot) {
      if (action.kind === "share") {
        const message = t("mobile.share.botUnavailable");
        dispatch({ type: "error", message });
        void systemDialogs()?.alert({ title: message, confirmLabel: t("common.ok"), singleAction: true, tone: "neutral" });
      }
      return;
    }
    openChat(bot.id);
    if (action.kind === "share") placeShare(bot, action);
    else if (action.kind === "send") dispatch({ type: "send", botId: bot.id, text: action.text, threadId: bot.threadId });
    else if (action.kind === "call") askForCall(bot.id);
  }, [dispatch, openChat, switchTo, held]);

  useEffect(() => shortcuts?.onAction((action) => {
    if (latest.current.ready) run(action);
    else waiting.current.push(action);
  }), [shortcuts, run]);

  useEffect(() => {
    if (!ready) return;
    for (const action of waiting.current.splice(0)) run(action);
  }, [ready, run]);
}

/** a run kept across the reload that switches places; one that still finds no place after it is dropped */
function hold(action: ShortcutAction): boolean {
  try {
    sessionStorage.setItem(HELD_KEY, JSON.stringify(action));
    return true;
  } catch {
    return false;
  }
}

function readHeld(): ShortcutAction | null {
  try {
    const raw = sessionStorage.getItem(HELD_KEY);
    sessionStorage.removeItem(HELD_KEY);
    return raw ? shortcutAction(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
