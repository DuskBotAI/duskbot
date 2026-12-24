import type { SentFeedback } from "@/lib/feedback-history";
import { activeLocale, t } from "@/lib/i18n";

export function sentFeedbackStamp(entry: Pick<SentFeedback, "at" | "images">): string {
  const when = new Intl.DateTimeFormat(activeLocale(), { dateStyle: "medium", timeStyle: "short" }).format(entry.at);
  if (!entry.images) return when;
  return `${when} · ${entry.images === 1 ? t("giveFeedback.historyOneImage") : t("giveFeedback.historyImages", { n: entry.images })}`;
}

/** Settings' Sent feedback: each message this device sent through Give feedback, newest first, with when it went. */
export function FeedbackHistoryRows({ entries }: { entries: readonly SentFeedback[] }) {
  return (
    <ol aria-label={t("giveFeedback.history")} className="flex flex-col">
      {entries.map((entry) => (
        <li key={entry.id} data-feedback-history-entry="" className="px-2 py-1.5">
          <time dateTime={new Date(entry.at).toISOString()} className="block text-[12px] leading-4 text-ink-tertiary">{sentFeedbackStamp(entry)}</time>
          <p dir="auto" className="mt-0.5 whitespace-pre-wrap text-[13px] leading-[18px] tracking-[0.015em] text-ink [overflow-wrap:anywhere]">{entry.text}</p>
        </li>
      ))}
    </ol>
  );
}
