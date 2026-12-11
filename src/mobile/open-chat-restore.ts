import { pageServer } from "@/lib/page-server";
import type { AppState } from "@/state/store";
import { threadsNeedingPages } from "@/state/use-selected-transcript";
import type { MobileConnectionRecord } from "../../shared/mobile-link";

const OPEN_CHAT_KEY = "dusk.mobile.openChat";
const SAME_ORIGIN = "same-origin";

/** localStorage outlives the app being closed; a web view without it keeps the chat for the session. */
function keeping(): Storage {
  try { if (globalThis.localStorage) return globalThis.localStorage; } catch { /* storage off */ }
  return sessionStorage;
}

/** The chat open when the app last closed on this place, whether iOS reclaimed its web view or it was swiped away. A
 * chat kept for another place, or before a sign-out, is not reopened. */
export function readOpenChat(place: string | null): string | null {
  try {
    const lasting = keeping().getItem(OPEN_CHAT_KEY);
    const kept: unknown = JSON.parse(lasting ?? sessionStorage.getItem(OPEN_CHAT_KEY) ?? "null");
    if (!kept || typeof kept !== "object") return null;
    const { place: keptPlace, chat, server } = kept as { place?: unknown; chat?: unknown; server?: unknown };
    // the page's own workspace is one of several that can take turns on this origin, and a lasting record outlives the
    // session: it reopens only on the server it was kept for
    if (lasting !== null && keeping() !== sessionStorage && place === SAME_ORIGIN && (!server || server !== pageServer())) return null;
    return keptPlace === place && typeof chat === "string" && chat ? chat : null;
  } catch { return null; }
}

export function rememberOpenChat(id: string | null, place: string | null = null): void {
  try {
    const kept = keeping();
    if (kept !== sessionStorage) sessionStorage.removeItem(OPEN_CHAT_KEY);
    if (id) kept.setItem(OPEN_CHAT_KEY, JSON.stringify({ place, chat: id, ...(place === SAME_ORIGIN ? { server: pageServer() } : {}) }));
    else kept.removeItem(OPEN_CHAT_KEY);
  } catch { /* storage off */ }
}

/** The saved place a link or notification belongs to when it is not the one on screen: its chat lives there. */
export function placeForTarget(environmentId: string | undefined, records: readonly Pick<MobileConnectionRecord, "id" | "environmentId">[], activeId: string | null): string | null {
  if (!environmentId) return null;
  const active = records.find((record) => record.id === activeId);
  if (active?.environmentId === environmentId) return null;
  return records.find((record) => record.environmentId === environmentId)?.id ?? null;
}

/** The chat to open again: at once when the saved list has it, else once the snapshot has landed; null when it is gone
 * from this workspace, "wait" until one of them says. A chat opened from the saved list that the snapshot no longer
 * has closes again then. */
export function restoredChat(id: string, state: Pick<AppState, "hydrated" | "source" | "bots" | "groups">): string | null | "wait" {
  const listed = (shown: boolean) => state.bots.some((bot) => bot.id === id && (!shown || !bot.hidden)) || state.groups.some((group) => group.id === id);
  if (state.hydrated) return listed(false) ? id : null;
  return state.source === "saved" && listed(true) ? id : "wait";
}

/** A snapshot read aborts the transcript reads under way, so with any still loading the stream-down reread waits: on a
 * slow route a read every few seconds would abort them every time and leave the open chat empty. */
export function rereadDue(state: Pick<AppState, "bots" | "groups">, hidden: boolean): boolean {
  return !hidden && threadsNeedingPages(state).length === 0;
}
