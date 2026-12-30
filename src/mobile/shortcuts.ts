import { useCallback, useEffect, useRef, useState } from "react";
import { askForCall } from "@/lib/call";
import { offerComposerFiles } from "@/lib/composer-offers";
import { attachmentUnsent, byteLength, pasteAttachment, pastedTextFile } from "@/lib/composer-attachments";
import { appendComposerDraft, appendDraftAttachments, getDraftAttachments, isDraftAttachmentPending } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import { systemDialogs } from "@/lib/system-dialog";
import type { Action, AppState } from "@/state/store";
import type { MobileConnectionRecord } from "../../shared/mobile-link";
import { useAiConsent } from "./consent/AiConsent";
import type { MobilePlatform } from "./platform";

export interface ShortcutBot { id: string; name: string }

/** What a Siri, Spotlight or Shortcuts app run asks of a bot. `place`: the environment id of the place the bot is on.
 * A share from another app (ios/App/ShareExtension) lands in a bot's composer: the one picked, else the default bot of
 * the place on screen; `images` are JPEG, base64.
 * `tooLong`: a send or share whose text is over SHORTCUT_TEXT_MAX_BYTES; none of it comes along.
 * `shareFailed`: a share the phone could not read back, or with any part unreadable; none of it comes along. */
export type ShortcutAction =
  | { kind: "send"; place: string; botId: string; text: string }
  | { kind: "call" | "open"; place: string; botId: string }
  | { kind: "share"; place?: string; botId?: string; text: string; images: string[] }
  | { kind: "tooLong" }
  | { kind: "shareFailed" };

type PlacedAction = Extract<ShortcutAction, { text: string } | { botId: string }>;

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
/** ShareHandoff.maxTextBytes on iOS: a share extension is killed near 120 MB, and it holds several copies of the text. */
export const SHORTCUT_TEXT_MAX_BYTES = 4 * 1024 * 1024;
/** Longer shared words sit in the composer as an attachment instead of filling the message box. */
const SHARE_DRAFT_CHARS = 8000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const HELD_KEY = "dusk.mobile.shortcut.held";
/** how long an offered file or an asked call has to be picked up by the chat it opened */
const ARRIVING_MS = 10_000;

/** the text whole, or null when it is too long to take */
function wholeText(raw: Record<string, unknown>): string | null {
  const text = typeof raw.text === "string" ? raw.text.trim() : "";
  return raw.tooLong === true || byteLength(text) > SHORTCUT_TEXT_MAX_BYTES ? null : text;
}

function readableImage(one: unknown): one is string {
  return typeof one === "string" && one.length % 4 === 0 && BASE64.test(one);
}

function shareAction(raw: Record<string, unknown>): ShortcutAction | null {
  const { place, botId, text = "", images = [] } = raw;
  if (raw.handoffFailed === true) return { kind: "shareFailed" };
  const words = wholeText(raw);
  if (words === null) return { kind: "tooLong" };
  if (typeof text !== "string" || !Array.isArray(images) || images.length > SHARE_IMAGES || !images.every(readableImage)) return { kind: "shareFailed" };
  if (!words && !images.length) return null;
  const at = typeof place === "string" && place && place.length <= 300 ? place : undefined;
  const bot = typeof botId === "string" && ID.test(botId) ? botId : undefined;
  if ((place !== undefined || botId !== undefined) && (!at || !bot)) return null;
  return { kind: "share", ...(at && bot ? { place: at, botId: bot } : {}), text: words, images };
}

export function shortcutAction(raw: unknown): ShortcutAction | null {
  if (!raw || typeof raw !== "object") return null;
  if ((raw as Record<string, unknown>).kind === "share") return shareAction(raw as Record<string, unknown>);
  const { kind, place, botId } = raw as Record<string, unknown>;
  if (typeof place !== "string" || !place || place.length > 300 || typeof botId !== "string" || !ID.test(botId)) return null;
  if (kind === "send") {
    const message = wholeText(raw as Record<string, unknown>);
    if (message === null) return { kind: "tooLong" };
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

function sharedFile(data: string, index: number): File {
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
  return new File([bytes], `shared-${index + 1}.jpg`, { type: "image/jpeg" });
}

/** long words as a pasted-text attachment, or as its uploaded file past what one message can carry */
function attachText(draftId: string, text: string): void {
  const file = pastedTextFile(text);
  if (file) offerComposerFiles(draftId, [file]);
  else appendDraftAttachments(draftId, [pasteAttachment(text)]);
}

/** the shared words after anything already typed (long ones attached), the pictures as if picked */
export function placeShare(bot: AppState["bots"][number], action: Extract<ShortcutAction, { kind: "share" }>): void {
  const draftId = `bot:${bot.id}:${bot.threadId}`;
  const files = action.images.map(sharedFile);
  if (action.text.length > SHARE_DRAFT_CHARS) attachText(draftId, action.text);
  else if (action.text) appendComposerDraft(draftId, action.text);
  offerComposerFiles(draftId, files);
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

  const consent = useAiConsent();
  const questionOpen = consent?.asking ?? false;

  const [held] = useState(readHeld);
  const resumed = useRef(held.runs[0]);
  const waiting = useRef(held.runs);
  const stored = useRef(held.runs);
  const mounted = useRef(false);
  const moving = useRef(false);
  const asking = useRef(false);
  const arriving = useRef(new Map<string, number>());
  const ready = Boolean(state.hydrated && state.connected && loaded);
  const latest = useRef({ state, environment, connections, loaded, ready, consent });
  latest.current = { state, environment, connections, loaded, ready, consent };

  /** Stores what still waits. When it does not all fit, the runs stored before stay, without the finished ones. */
  const keep = useCallback(() => {
    const placed = waiting.current.filter((action) => action.place);
    if (hold(placed)) { stored.current = placed; return; }
    const left = stored.current.filter((action) => waiting.current.includes(action));
    if (left.length === stored.current.length) return;
    if (hold(left)) stored.current = left;
    else { letGo(); stored.current = []; }
  }, []);

  const refuse = useCallback((message: string) => {
    dispatch({ type: "error", message });
    void systemDialogs()?.alert({ title: message, confirmLabel: t("common.ok"), singleAction: true, tone: "neutral" });
  }, [dispatch]);

  const run = useCallback((action: PlacedAction) => {
    const { bots: here } = latest.current.state;
    const bot = action.botId ? here.find((one) => one.id === action.botId) : shareBot(here);
    if (!bot) return refuse(action.botId ? goneNotice(action) : t("mobile.share.noBot"));
    const draftId = `bot:${bot.id}:${bot.threadId}`;
    openChat(bot.id);
    if (action.kind === "share") {
      placeShare(bot, action);
      if (action.images.length || pastedTextFile(action.text)) arriving.current.set(draftId, Date.now());
    } else if (action.kind === "send") {
      // past one message's size nothing is sent: the whole text waits in the composer as a file
      if (pastedTextFile(action.text)) {
        attachText(draftId, action.text);
        arriving.current.set(draftId, Date.now());
      } else dispatch({ type: "send", botId: bot.id, text: action.text, threadId: bot.threadId });
    } else if (action.kind === "call") {
      askForCall(bot.id);
      arriving.current.set(draftId, Date.now());
    }
  }, [dispatch, openChat, refuse]);

  /** Does what can be done now, in the order asked. A run for another linked place takes the rest of the queue with it. */
  const work = useCallback(() => {
    if (!mounted.current || moving.current || !latest.current.loaded) return;
    const { state: now, environment: here, connections: linked, ready: connected, consent: ai } = latest.current;
    const drop = (gone: (action: PlacedAction) => boolean) => { waiting.current = waiting.current.filter((one) => !gone(one)); keep(); };
    if (now.hydrated && here && waiting.current.some((action) => !action.place)) {
      waiting.current = waiting.current.map((action) => {
        const bot = action.place ? undefined : shareBot(now.bots);
        return bot ? { ...action, place: here, botId: bot.id } : action;
      });
      keep();
    }
    const reached = resumed.current;
    let unanswered = false;
    for (const action of waiting.current) {
      if (!waiting.current.includes(action)) continue;
      if (!action.place || action.place === here) {
        if (!connected) continue;
        if (ai && !ai.covered && action.kind === "send" && now.bots.some((bot) => bot.id === action.botId) && !pastedTextFile(action.text)) {
          unanswered = true;
          if (!ai.asking) {
            openChat(action.botId);
            ai.open();
          }
          continue;
        }
        drop((one) => one === action);
        run(action);
        continue;
      }
      const target = linked.find((one) => one.environmentId === action.place);
      if (!target) {
        drop((one) => one === action);
        refuse(goneNotice(action));
        continue;
      }
      if (unanswered) continue;
      // two places that are both offline would send the phone back and forth
      if (reached && reached.place === here && waiting.current.includes(reached) && held.runs.includes(action)) continue;
      if (resumed.current === action) {
        drop((one) => one.place === action.place);
        refuse(t("mobile.shortcut.handoffFailed"));
        continue;
      }
      const queue = [action, ...waiting.current.filter((one) => one !== action)];
      if (stillArriving(arriving.current) || !hold(queue)) {
        drop((one) => one === action);
        refuse(t("mobile.shortcut.handoffFailed"));
        continue;
      }
      waiting.current = stored.current = queue;
      moving.current = true;
      void switchTo(target.id).catch(() => {
        if (!mounted.current) return;
        moving.current = false;
        drop((one) => one.place === action.place);
        refuse(t("mobile.shortcut.handoffFailed"));
        work();
      });
      return;
    }
  }, [held, keep, openChat, refuse, run, switchTo]);

  const take = useCallback((action: ShortcutAction) => {
    if (action.kind === "tooLong") return refuse(t("mobile.shortcut.tooLong"));
    if (action.kind === "shareFailed") return refuse(t("mobile.share.failed"));
    if (moving.current && !hold([...waiting.current, action])) return refuse(t("mobile.shortcut.handoffFailed"));
    waiting.current = [...waiting.current, action];
    keep();
  }, [keep, refuse]);

  useEffect(() => {
    mounted.current = true;
    for (const action of held.unreadable.splice(0)) take(action);
    keep();
    return () => { mounted.current = false; };
  }, [held, keep, take]);
  useEffect(() => shortcuts?.onAction((action) => { take(action); work(); }), [shortcuts, take, work]);

  useEffect(() => {
    const closed = asking.current && !questionOpen;
    asking.current = questionOpen;
    if (!closed || latest.current.consent?.covered) return;
    // A no discards the sends it blocked: they never go out silently after a later yes.
    const here = latest.current.environment;
    const blocked = waiting.current.some((action) => action.kind === "send" && action.place === here);
    waiting.current = waiting.current.filter((action) => !(action.kind === "send" && action.place === here));
    if (blocked) refuse(t("mobile.shortcut.notSent"));
    keep();
  }, [questionOpen, keep, refuse]);
  useEffect(work, [work, loaded, ready, environment, questionOpen, consent?.covered, consent?.consent]);
}

function goneNotice(action: PlacedAction): string {
  return t(action.kind === "share" ? "mobile.share.botUnavailable" : "mobile.shortcut.botUnavailable");
}

/** Files on their way into a composer, or a call about to start: a reload now would lose them. */
function stillArriving(drafts: Map<string, number>): boolean {
  for (const [draftId, at] of drafts) {
    if (Date.now() - at < ARRIVING_MS || isDraftAttachmentPending(draftId)
      || getDraftAttachments(globalThis.localStorage, draftId).some(attachmentUnsent)) return true;
    drafts.delete(draftId);
  }
  return false;
}

/** Keeps the runs across a reload, for a switch of places the one it switches for first. False, with what was kept
 * before left as it is, when they do not all fit or one has no place yet. */
function hold(actions: readonly PlacedAction[]): boolean {
  if (actions.some((action) => !action.place)) return false;
  if (!actions.length) { letGo(); return true; }
  try {
    sessionStorage.setItem(HELD_KEY, JSON.stringify(actions.length === 1 ? actions[0] : actions));
    return true;
  } catch {
    return false;
  }
}

function letGo(): void {
  try { sessionStorage.removeItem(HELD_KEY); } catch {}
}

function readHeld(): { runs: PlacedAction[]; unreadable: ShortcutAction[] } {
  const runs: PlacedAction[] = [], unreadable: ShortcutAction[] = [];
  try {
    const raw = sessionStorage.getItem(HELD_KEY);
    const kept: unknown = raw ? JSON.parse(raw) : [];
    for (const one of Array.isArray(kept) ? kept as unknown[] : [kept]) {
      const action = shortcutAction(one);
      if (!action) continue;
      if (action.kind === "tooLong" || action.kind === "shareFailed") unreadable.push(action);
      else if ((one as { declined?: unknown }).declined !== true) runs.push(action);
    }
  } catch {}
  return { runs, unreadable };
}
