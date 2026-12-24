import { sentFeedbackStamp } from "@/components/FeedbackHistory";
import { useFeedbackHistory } from "@/lib/feedback-history";
import { t } from "@/lib/i18n";
import { Sheet } from "../Sheet";
import { SettingsSection } from "./SettingsRow";

/** Settings' Sent feedback on the phone: what this phone sent through Give feedback, newest first, with when it went. */
export function SentFeedbackPage({ onClose }: { onClose: () => void }) {
  const entries = useFeedbackHistory();
  return (
    <Sheet open onClose={onClose} title={t("giveFeedback.history")}>
      <SettingsSection card>
        <ul aria-label={t("giveFeedback.history")}>
          {entries.map((entry) => (
            <li key={entry.id} data-feedback-history-entry="" className="px-4 py-3">
              <time dateTime={new Date(entry.at).toISOString()} className="block text-[13px] leading-[18px] text-ink-secondary">{sentFeedbackStamp(entry)}</time>
              <p dir="auto" className="mt-1 whitespace-pre-wrap text-[16px] leading-[22px] text-ink [overflow-wrap:anywhere]">{entry.text}</p>
            </li>
          ))}
        </ul>
      </SettingsSection>
    </Sheet>
  );
}
