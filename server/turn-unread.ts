import { failedTurnCause } from "../shared/failed-turn.ts";
import { SILENT_LINE } from "../shared/routine-run.ts";

type Row = { role: string; kind: string; at: number; text?: string; attachments?: readonly unknown[]; reaction?: unknown; quietRun?: boolean; autoSummary?: boolean;
  peerResume?: unknown; tool?: { name?: string; newSession?: unknown } };

/** Whether a finished turn leaves its chat unread: only when the chat has something new to show. A turn whose rows the
 * chat all hides ("NOTHING NEW", "(pass)", a work digest, a quiet step) or a quiet automation run in its own chat
 * leaves nothing to read. */
export function turnEndsUnread(turn: { shows: boolean; routineReportThread: string | null; ranInItsChat: boolean; quietInItsChat: boolean; internal: boolean; reviewAnswer: boolean; passedQuietly: boolean }): boolean {
  if (turn.passedQuietly || !turn.shows) return false;
  if (turn.internal && !turn.reviewAnswer) return false;
  return !turn.routineReportThread || (turn.ranInItsChat && !turn.quietInItsChat);
}

/** Whether the turn added a row the chat shows. `startedAt` unknown: the rows after the person's last message. When
 * no row has landed yet, the turn's reply text decides. */
export function turnShows(path: readonly Row[], startedAt: number | undefined, reply: string): boolean {
  const lastAsk = path.findLastIndex((row) => row.role === "user");
  const rows = startedAt === undefined ? path.slice(lastAsk + 1) : path.filter((row) => row.at >= startedAt && row.role !== "user");
  if (!rows.length) return reply.trim() !== "" && !SILENT_LINE.test(reply);
  return rows.some(shownRow);
}

function shownRow(row: Row): boolean {
  if (row.role === "user" || row.reaction || row.quietRun || row.autoSummary || row.tool?.newSession) return false;
  if (row.kind === "digest" || row.kind === "screen") return false;
  if (row.kind === "activity") return !row.peerResume && failedTurnCause(row.tool?.name ?? "") !== null;
  if (row.kind === "text" && !row.attachments?.length) return (row.text ?? "").trim() !== "" && !SILENT_LINE.test(row.text ?? "");
  return true;
}
