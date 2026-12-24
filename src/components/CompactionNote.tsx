import { t } from "@/lib/i18n";
import type { Message } from "@/state/store";
import { TranscriptNote } from "./TranscriptNote";

/** A record the chat shows: one the person asked for (/compact, Compact now), or the time-based fresh start (hours away,
 * the bot's freshSession), which reads as a new conversation in the same chat. Size-threshold and warm summaries stay
 * silent: the record is kept for search and the replay, never shown. */
export function compactionShown(message: Pick<Message, "compaction">): boolean {
  return message.compaction?.by === "person" || timeBasedFreshStart(message);
}

export function timeBasedFreshStart(message: Pick<Message, "compaction">): boolean {
  return message.compaction?.by === "harness" && (message.compaction.awayHours !== undefined || message.compaction.fresh !== undefined);
}

/** A freshSession record is written after the message that started it; the divider belongs above that message. */
export function freshStartsFirst<M extends Pick<Message, "id" | "compaction">>(messages: M[]): M[] {
  if (!messages.some((message) => message.compaction?.fresh)) return messages;
  const out = [...messages];
  for (const record of messages) {
    if (!record.compaction?.fresh) continue;
    const from = out.indexOf(record), to = out.findIndex((message) => message.id === record.compaction!.firstKeptId);
    if (to === -1 || to > from) continue;
    out.splice(from, 1);
    out.splice(to, 0, record);
  }
  return out;
}

/** The person's own compaction note has landed for the turn under way: it takes the working line's place that frame. */
export function personNoteLanded(message: Pick<Message, "kind" | "at" | "compaction"> | undefined, turnStartedAt: number | null | undefined): boolean {
  return message?.kind === "compaction" && message.compaction?.by === "person" && message.at >= (turnStartedAt ?? Infinity);
}

export function CompactionNote({ message }: { message: Message }) {
  if (timeBasedFreshStart(message)) return <TranscriptNote text={t("chat.freshStart")} data-compaction-note="fresh" />;
  if (!compactionShown(message)) return null;
  return <TranscriptNote text={t("chat.compacted.person")} data-compaction-note="person" />;
}
