import { SILENT_LINE } from "../shared/routine-run.ts";

/** Whether a finished turn leaves its chat unread: only when the chat has something new to show. A reply the chat hides
 * ("NOTHING NEW", "(pass)") or a quiet automation run in its own chat leaves nothing to read. */
export function turnEndsUnread(turn: { reply: string; routineReportThread: string | null; ranInItsChat: boolean; quietInItsChat: boolean; internal: boolean; reviewAnswer: boolean; passedQuietly: boolean }): boolean {
  if (turn.passedQuietly || hiddenReply(turn.reply)) return false;
  if (turn.internal && !turn.reviewAnswer) return false;
  return !turn.routineReportThread || (turn.ranInItsChat && !turn.quietInItsChat);
}

/** A reply the chat never shows, so nothing announces it either. */
export function hiddenReply(reply: string): boolean {
  return SILENT_LINE.test(reply);
}
