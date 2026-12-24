import { useCallback, useEffect, useMemo, useRef } from "react";

import { rememberConversation } from "@/lib/last-conversation";
import { dataShown } from "@/state/saved-chat-list";
import type { Action, AppState } from "@/state/store";
import type { MobileConnectionRecord, MobileOpenTarget } from "../../shared/mobile-link";
import { PHONE_ACTION } from "../../shared/phone-activity";
import { phoneActionFrom, type PhoneAction } from "./phone-actions";
import type { MobilePlatform } from "./platform";

const HELD_KEY = "dusk.mobile.phoneAction.held";

function hold(action: PhoneAction): string | null {
  try {
    const value = JSON.stringify(action);
    sessionStorage.setItem(HELD_KEY, value);
    return value;
  } catch { return null; }
}

function discard(value: string): void {
  try { if (sessionStorage.getItem(HELD_KEY) === value) sessionStorage.removeItem(HELD_KEY); } catch {}
}

/** A notification tap, a push's button or a link is waiting to be done at launch, here or held across a reload to
 * another place: the chat the app was left on is not reopened over it. */
export function launchOpening(platform: Pick<MobilePlatform, "launchOpens">): boolean {
  try { if (sessionStorage.getItem(HELD_KEY)) return true; } catch { /* storage off */ }
  return platform.launchOpens?.() ?? false;
}

function takeHeld(): PhoneAction | null {
  try {
    const saved = sessionStorage.getItem(HELD_KEY);
    sessionStorage.removeItem(HELD_KEY);
    if (!saved) return null;
    const value = JSON.parse(saved) as Partial<PhoneAction>;
    if (!value || typeof value !== "object" || !value.target || typeof value.target !== "object") return null;
    const actionId = value.kind === "decide"
      ? value.behavior === "allow" ? PHONE_ACTION.approve : value.behavior === "deny" ? PHONE_ACTION.deny : ""
      : value.kind === "reply" ? PHONE_ACTION.reply : "tap";
    const action = phoneActionFrom({ actionId, data: { ...value.target, ...(value.kind === "decide" ? { requestId: value.requestId } : {}) },
      ...(value.kind === "reply" && typeof value.text === "string" ? { inputValue: value.text } : {}) });
    return action?.kind === value.kind ? action : null;
  } catch { return null; }
}

type Ready = { opens: boolean; acts: boolean; listed: ((action: PhoneAction) => boolean) | null };

/** A plain tap only opens a chat, so the saved list is enough when it has that chat; what changes something waits for
 * the live stream. */
function due(ready: Ready, action: PhoneAction): boolean {
  if (action.kind !== "open") return ready.acts;
  return ready.opens || Boolean(ready.listed?.(action));
}

/** The saved list on screen holds the chat a tap opens, on this place. */
function savedListHas(state: Pick<AppState, "bots" | "groups">, action: PhoneAction, here: boolean): boolean {
  const { botId, groupId } = action.target;
  return here && (botId ? state.bots.some((bot) => bot.id === botId) : Boolean(groupId) && state.groups.some((group) => group.id === groupId));
}

/** Approve, Deny, Reply and Answer from a notification or a Live Activity: the app opens on the exact chat and does what
 * was pressed once the workspace is connected. A plain tap opens its chat as soon as the saved list or the first snapshot
 * is in; one that comes before the first snapshot is read makes its chat the one the snapshot carries. The chat on screen is the one pressed
 * last: an action that waited for the stream still does what was pressed, but never opens its chat over a later tap. */
export function usePhoneActions(platform: MobilePlatform, state: AppState, dispatch: (action: Action) => void, openTarget: (target: MobileOpenTarget) => void, routing: {
  place: string | null;
  connections: readonly Pick<MobileConnectionRecord, "id" | "environmentId">[];
  loaded: boolean;
  switchTo: (id: string) => Promise<void>;
}) {
  const { place, connections, loaded, switchTo } = routing;
  const queue = useRef<Array<{ action: PhoneAction; order: number; resumed: boolean }>>([]);
  const arrived = useRef(0);
  const shown = useRef(0);
  const opens = Boolean(state.hydrated) && loaded;
  const acts = opens && state.connected;
  const fromSaved = !opens && loaded && dataShown(state);

  const here = useCallback((action: PhoneAction) => {
    const source = action.target.environmentId;
    return !source || source === connections.find((one) => one.id === place)?.environmentId;
  }, [connections, place]);
  const latest = useRef(state);
  latest.current = state;
  const listed = useMemo(() => fromSaved ? (action: PhoneAction) => savedListHas(latest.current, action, here(action)) : null, [fromSaved, here]);
  const readyRef = useRef<Ready>({ opens, acts, listed });
  readyRef.current = { opens, acts, listed };

  const run = useCallback((action: PhoneAction, order: number, resumed = false) => {
    if (!here(action)) {
      if (resumed) return;
      const other = connections.find((one) => one.environmentId === action.target.environmentId);
      if (!other) return;
      const saved = hold(action);
      if (saved) void switchTo(other.id).catch(() => discard(saved));
      return;
    }
    if (order > shown.current) { shown.current = order; openTarget(action.target); }
    const threadId = action.target.threadId!;
    if (action.kind === "decide") dispatch({ type: "decideRequest", threadId, requestId: action.requestId, behavior: action.behavior });
    else if (action.kind === "reply" && action.target.botId) dispatch({ type: "send", botId: action.target.botId, text: action.text, threadId });
  }, [connections, dispatch, here, openTarget, switchTo]);
  const runRef = useRef(run);
  runRef.current = run;

  const firstRead = !state.hydrated;
  const prime = useCallback(() => {
    if (!firstRead || !loaded) return;
    const tapped = [...queue.current].reverse().find(({ action }) => here(action))?.action.target;
    const id = tapped?.botId ?? tapped?.groupId;
    if (id) rememberConversation(id);
  }, [firstRead, here, loaded]);
  const primeRef = useRef(prime);
  primeRef.current = prime;

  useEffect(() => {
    const held = takeHeld();
    if (!held) return;
    const order = ++arrived.current;
    if (due(readyRef.current, held)) runRef.current(held, order, true);
    else { queue.current.unshift({ action: held, order, resumed: true }); primeRef.current(); }
  }, []);

  useEffect(() => platform.onPhoneAction?.((raw) => {
    const action = phoneActionFrom(raw);
    if (!action) return;
    const order = ++arrived.current;
    if (due(readyRef.current, action)) run(action, order);
    else { queue.current.push({ action, order, resumed: false }); primeRef.current(); }
  }), [platform, run]);

  useEffect(prime, [prime]);

  useEffect(() => {
    if (!opens && !listed) return;
    for (const item of queue.current.splice(0)) {
      if (due({ opens, acts, listed }, item.action)) run(item.action, item.order, item.resumed);
      else queue.current.push(item);
    }
  }, [opens, acts, listed, run]);
  return useCallback(() => queue.current.length > 0, []);
}
