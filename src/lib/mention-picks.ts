import { MENTION_PICKS_MAX, resolveMentions } from "../../shared/room-mentions";
import { isMentionBoundary, isMentionNameContinuation } from "../../shared/mention-boundary";
import { MESSAGE_REFS_MAX, messageRefKey, type MessageRef, type MessageRefInput } from "../../shared/references";

type Picked = { id: string; name: string };

const picksByDraft = new Map<string, Picked[]>();
const pickedNames = new Map<string, string>();

/** The bots a person chose from the @ list while writing one draft. A send carries the ids of those its text still
 * @-tags, so the chosen bot is the one reached even when another bot has the same name. */
export function mentionPicksFor(draftId: string) {
  return {
    pick(choice: { id: string; name: string; bot?: unknown }): void {
      if (!choice.bot) return;
      pickedNames.set(choice.id, choice.name);
      const kept = (picksByDraft.get(draftId) ?? []).filter((one) => one.id !== choice.id);
      picksByDraft.set(draftId, [...kept, { id: choice.id, name: choice.name }]);
    },
    ids(text: string): string[] {
      const picks = picksByDraft.get(draftId) ?? [];
      if (!picks.length) return [];
      return resolveMentions(text, picks, picks.map((one) => one.id)).bots.map((one) => one.id).slice(0, MENTION_PICKS_MAX);
    },
    clear(): void {
      picksByDraft.delete(draftId);
    },
  };
}

/** A send that failed hands its words back to the draft, and its picks with them. */
export function restoreMentionPicks(draftId: string, ids: readonly string[] | undefined): void {
  const picks = mentionPicksFor(draftId);
  for (const id of ids ?? []) {
    const name = pickedNames.get(id);
    if (name !== undefined) picks.pick({ id, name, bot: true });
  }
}

const refsByDraft = new Map<string, MessageRef[]>();

function tagged(text: string, label: string): boolean {
  const lower = text.toLowerCase();
  const tag = `@${label}`.toLowerCase();
  for (let at = lower.indexOf(tag); at !== -1; at = lower.indexOf(tag, at + 1)) {
    if (isMentionBoundary(text, at) && !isMentionNameContinuation(text.slice(at + tag.length))) return true;
  }
  return false;
}

/** The chats, documents, artifacts and files a person chose from the @ list while writing one draft. A send carries
 * those its text still @-tags. */
export function refPicksFor(draftId: string) {
  const picked = () => refsByDraft.get(draftId) ?? [];
  return {
    pick(ref: MessageRef): void {
      refsByDraft.set(draftId, [...picked().filter((one) => messageRefKey(one) !== messageRefKey(ref)), ref]);
    },
    labels(): string[] {
      return picked().map((one) => one.label);
    },
    refs(text: string): MessageRef[] {
      return picked().filter((one) => tagged(text, one.label)).slice(-MESSAGE_REFS_MAX);
    },
    clear(): void {
      refsByDraft.delete(draftId);
    },
  };
}

/** The refs as a send carries them: the label is the composer's, the server finds its own. */
export function refsForSend(refs: readonly MessageRef[] | undefined): MessageRefInput[] | undefined {
  return refs?.length ? refs.map(({ label: _label, ...ref }) => ref) : undefined;
}

/** A send that failed hands its refs back to the draft, with the labels its words still show. */
export function restoreRefPicks(draftId: string, refs: readonly MessageRef[] | undefined): void {
  const picks = refPicksFor(draftId);
  for (const ref of refs ?? []) picks.pick(ref);
}

/** Who and what a sent message @-tags: the bots and people around it, and the things it pointed at. */
export function withRefPeers<T extends { name: string }>(peers: readonly T[], refs: readonly MessageRef[] | undefined): Array<T | { name: string }> {
  return refs?.length ? [...peers, ...refs.map((ref) => ({ name: ref.label }))] : [...peers];
}
