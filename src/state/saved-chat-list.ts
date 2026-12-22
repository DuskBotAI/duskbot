import { storableMessage, type SavedStart } from "./transcript-cache";
import type { Action, AppState, Bot, Group, Message } from "./store";

/** Where the list and the open chat on screen came from: nothing yet, this device's saved copy, or the server. */
export type DataSource = "none" | "saved" | "fresh";

/** Every move `AppState.source` may make: saved data only before anything is shown, the server's snapshot from anywhere. */
export const SOURCE_MOVES = { none: ["saved", "fresh"], saved: ["fresh"], fresh: ["fresh"] } as const satisfies Record<DataSource, readonly DataSource[]>;

export function canMove(from: DataSource, to: DataSource): boolean {
  const allowed: readonly DataSource[] = SOURCE_MOVES[from];
  return allowed.includes(to);
}

/** The chat list as this device last had it from the server, saved to draw at once on the next start. */
export interface SavedChatList {
  bots: Bot[];
  groups: Group[];
  sections: string[];
  savedAt: number;
}

const SAVED_PREVIEW_MESSAGES = 4;

/** The newest few lines a list row can show, from what the server previewed and what this device holds. */
function previewLines(owner: Pick<Bot | Group, "messages" | "previewMessages">): Message[] {
  const rows = new Map((owner.previewMessages ?? []).map((message) => [message.id, message]));
  for (const message of owner.messages.slice(-SAVED_PREVIEW_MESSAGES)) {
    if (!message.id.startsWith("optimistic-")) rows.set(message.id, message);
  }
  return [...rows.values()].sort((a, b) => a.at - b.at).slice(-SAVED_PREVIEW_MESSAGES).map(storableMessage);
}

/** What of the list is worth saving: every row without its transcript, which the transcript cache keeps apart. */
export function savedChatListOf(state: Pick<AppState, "bots" | "groups" | "sections">, savedAt: number): SavedChatList {
  const row = <T extends Bot | Group>(owner: T) =>
    ({ ...owner, messages: [], transcriptLoaded: false, transcriptStale: undefined, previewMessages: previewLines(owner) });
  return {
    bots: state.bots.map((bot) => ({ ...row(bot), switchingTo: undefined, awaitingThreadSnapshot: undefined })),
    groups: state.groups.map(row),
    sections: state.sections ?? [],
    savedAt,
  };
}

/** Whether something read from disk has the shape of a saved chat list. */
export function isSavedChatList(value: unknown): value is SavedChatList {
  if (typeof value !== "object" || value === null) return false;
  const { bots, groups, sections } = value as Partial<Record<keyof SavedChatList, unknown>>;
  return Array.isArray(bots) && Array.isArray(groups) && Array.isArray(sections);
}

/** The chat a saved list opens on: the last one open when it is still listed, as the fresh snapshot picks it. */
export function savedSelection(list: SavedChatList, lastOpen: string | null): string {
  const listed = lastOpen && (list.bots.some((bot) => bot.id === lastOpen && !bot.hidden) || list.groups.some((group) => group.id === lastOpen));
  return listed ? lastOpen : list.bots[0]?.id ?? "";
}

/** The saved list on screen before the server answers; nothing once anything else is shown. The open chat's
 * transcript is seeded after it, as any cached transcript is. */
export function showSaved(state: AppState, { list, selectedId }: SavedStart): AppState {
  if (!canMove(state.source, "saved")) return state;
  return {
    ...state,
    bots: list.bots,
    groups: list.groups,
    sections: list.sections,
    selectedId: state.selectedId || selectedId,
    source: "saved",
  };
}

/** Whether a list and an open chat can be drawn: from the server, or from the saved copy until the server answers. */
export function dataShown(state: Pick<AppState, "hydrated" | "source">): boolean {
  return state.hydrated === true || state.source === "saved";
}

/** The saved list, and the open chat's transcript, already read when the store mounts: drawn in its first frame. */
export function withSavedStart(state: AppState, start: SavedStart | null | undefined, reduce: (state: AppState, action: Action) => AppState): AppState {
  if (!start) return state;
  const listed = reduce(state, { type: "savedChatList", start });
  return start.transcript ? reduce(listed, { type: "transcriptsCached", transcripts: [start.transcript] }) : listed;
}
