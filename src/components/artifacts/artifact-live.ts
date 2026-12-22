// What the chat shows of an artifact the bot is writing in the running turn: the live row while its create_artifact or
// update_artifact call streams and saves, which the card takes over in place once it lands, and the row a failed save
// leaves. Read from the live status (turn-status.ts) and the transcript; nothing here is stored.
import { artifactWriteAction, type ArtifactDraft, type ArtifactKind, type ChatArtifactCard } from "../../../shared/artifacts";
import type { Message } from "@/state/store";
import type { TurnLive } from "@/state/turn-status";

export interface ArtifactLive {
  action: ArtifactDraft["action"];
  /** The provider's id for the call, when known: its card lands after the call's own activity row. */
  itemId?: string;
  id?: string;
  title?: string;
  kind?: ArtifactKind;
  /** The version this write becomes: one past the artifact's latest card in this chat, for an update. */
  version?: number;
  lines?: number;
  section?: string;
  note?: string;
}

const PREVIEW_FIELD = (name: string) => new RegExp(`"${name}"\\s*:\\s*"((?:[^"\\\\]|\\\\.){1,200})"`);

/** A field of a call's input preview, which the activity row keeps as clipped JSON text. */
function previewField(input: string | undefined, name: string): string | undefined {
  const match = input ? PREVIEW_FIELD(name).exec(input) : null;
  if (!match) return undefined;
  try { return (JSON.parse(`"${match[1]}"`) as string).trim() || undefined; } catch { return undefined; }
}

const writeAction = (message: Message) => message.kind === "activity" ? artifactWriteAction(message.tool?.name) : null;

/** Where this turn's rows start: after the person's last message. */
function turnStart(messages: readonly Message[]): number {
  for (let i = messages.length - 1; i >= 0; i -= 1) if (messages[i]!.role === "user" && !messages[i]!.steered) return i + 1;
  return 0;
}

/** The newest card of an artifact in the chat, for an update's title, kind and version. */
function latestCard(messages: readonly Message[], id: string | undefined): ChatArtifactCard | undefined {
  if (!id) return undefined;
  for (let i = messages.length - 1; i >= 0; i -= 1) if (messages[i]!.artifact?.id === id) return messages[i]!.artifact;
  return undefined;
}

/** A card the call at `from` (its activity row's index) made: the first card after its row. */
function cardAfter(messages: readonly Message[], from: number, draft: Pick<ArtifactLive, "action" | "id">): number {
  for (let i = from + 1; i < messages.length; i += 1) {
    const card = messages[i]!.artifact;
    if (!card) continue;
    if (draft.action === "update" ? !draft.id || card.id === draft.id : card.change === "created") return i;
  }
  return -1;
}

function withCard(draft: ArtifactLive, messages: readonly Message[]): ArtifactLive {
  if (draft.action !== "update") return draft;
  const card = latestCard(messages, draft.id);
  if (!card) return draft;
  return { ...draft, title: draft.title ?? card.title, kind: draft.kind ?? card.kind, version: card.version + 1 };
}

/**
 * The artifact the running turn is writing, or null. The engine's own report of the call while it streams comes first;
 * an engine that streams nothing has the call's activity row once it starts. Null once its card is in the chat.
 */
export function artifactLive(live: TurnLive, messages: readonly Message[], running: boolean): ArtifactLive | null {
  if (!running || live.ended) return null;
  const start = turnStart(messages);
  const status = live.status;
  if (status && "artifact" in status && status.artifact) {
    const { artifact, itemId } = status;
    const row = itemId ? messages.findLastIndex((m, i) => i >= start && m.tool?.itemId === itemId && writeAction(m) !== null) : -1;
    if (row >= 0 && cardAfter(messages, row, artifact) >= 0) return null;
    // nothing to name yet: the working line keeps the turn until the call says what it writes
    if (!artifact.title && !artifact.kind && !artifact.id) return null;
    return withCard({ ...artifact, ...(itemId ? { itemId } : {}) }, messages);
  }
  for (let i = messages.length - 1; i >= start; i -= 1) {
    const message = messages[i]!;
    const action = writeAction(message);
    if (!action) continue;
    if (message.tool?.ok !== undefined) return null;
    const draft: ArtifactLive = { action };
    const input = message.tool?.input;
    const title = previewField(input, "title"), kind = previewField(input, "kind"), id = previewField(input, "id"), note = previewField(input, "note");
    if (title) draft.title = title;
    if (kind === "app" || kind === "doc") draft.kind = kind;
    if (id && /^a[a-z0-9]{21}$/.test(id)) draft.id = id;
    if (note) draft.note = note;
    if (message.tool?.itemId) draft.itemId = message.tool.itemId;
    if (cardAfter(messages, i, draft) >= 0) return null;
    return withCard(draft, messages);
  }
  return null;
}

export interface ArtifactFailure {
  action: ArtifactDraft["action"];
  title?: string;
  kind?: ArtifactKind;
}

/**
 * A failed artifact write that still stands: its turn has ended (a bot that tries again in the same turn shows the
 * live row again, not a failure), and no card for it came after it.
 */
export function artifactFailure(message: Message, transcript: readonly Message[], running: boolean): ArtifactFailure | null {
  const action = writeAction(message);
  if (!action || message.tool?.ok !== false) return null;
  const at = transcript.findIndex((m) => m.id === message.id);
  if (at < 0) return null;
  if (running && at >= turnStart(transcript)) return null;
  const input = message.tool?.input;
  const id = previewField(input, "id");
  const draft = { action, ...(id ? { id } : {}) };
  // a card after it in the same turn means the bot tried again and it saved
  let end = transcript.length;
  for (let i = at + 1; i < transcript.length; i += 1) if (transcript[i]!.role === "user" && !transcript[i]!.steered) { end = i; break; }
  const later = cardAfter(transcript.slice(0, end), at, draft);
  if (later >= 0) return null;
  const card = latestCard(transcript.slice(0, at), id);
  const kind = previewField(input, "kind");
  return {
    action,
    ...(previewField(input, "title") ?? card?.title ? { title: previewField(input, "title") ?? card?.title } : {}),
    ...(kind === "app" || kind === "doc" ? { kind } : card ? { kind: card.kind } : {}),
  };
}

/** Whether a row is a failed artifact write: the chat draws it even with steps hidden. */
export function isArtifactWriteFailure(message: Message): boolean {
  return writeAction(message) !== null && message.tool?.ok === false;
}

/** A card that just arrived in the chat: the moment the live row, when one showed, becomes the card. */
export interface ArtifactLanding {
  card: ChatArtifactCard;
  messageId: string;
  botId?: string;
  threadId?: string;
}

const landingListeners = new Set<(landing: ArtifactLanding) => void>();
const landed = new Set<string>();

/** Called once per card message as it lands (never for one read back from history); returns the unsubscribe. */
export function onArtifactLanded(listener: (landing: ArtifactLanding) => void): () => void {
  landingListeners.add(listener);
  return () => { landingListeners.delete(listener); };
}

export function noteArtifactLanded(landing: ArtifactLanding): void {
  if (landed.has(landing.messageId)) return;
  landed.add(landing.messageId);
  for (const listener of Array.from(landingListeners)) listener(landing);
}
