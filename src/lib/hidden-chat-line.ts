import type { Message } from "@/state/store";
import { isAutoSummaryRow } from "@/lib/auto-summary";
import { isCancelledTranscriptRow } from "../../shared/client-cancel";
import { SILENT_LINE } from "../../shared/routine-run";
import { isPureLeakedBotText } from "../../shared/system-message-guard";
import { routineStartName } from "@/components/RoutineStartLine";
import { settledCardGoes } from "@/components/OptionsCardRow";
import { showsSettledChange } from "@/components/ApprovalCard";

/** A row the chat never shows, whatever the person's settings: a list's preview, unread line and last-active time skip
 * it too, so they never quote a line the chat itself hides. */
export function hiddenChatLine(message: Message): boolean {
  if (message.reaction || message.quietRun || isAutoSummaryRow(message) || isCancelledTranscriptRow(message) || message.tool?.newSession) return true;
  if (message.kind === "digest" || (message.kind === "activity" && message.peerResume)) return true;
  if (message.kind === "options" && !message.helperFollowup && !message.card?.tool) return settledCardGoes(message) && !showsSettledChange(message.card);
  if (message.role === "bot" && message.kind === "text" && !message.attachments?.length) return SILENT_LINE.test(message.text ?? "") || isPureLeakedBotText(message.text);
  return message.role === "user" && message.kind === "text" && routineStartName(message) !== null;
}
