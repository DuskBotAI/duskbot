import { groupActivityRuns, groupTranscript, type TranscriptItem } from "@/lib/activity-runs";
import { exchangeDrawsNothing, exchangeEntries, exchangeRuns } from "@/lib/peer-exchange";
import type { Message } from "@/state/store";

/** A transcript in the pieces it draws, which is what a long chat pages by. A finished turn's steps are one line however
 * many there are, and so is a closed run of bot-to-bot rows: counted row by row, a page of steps nobody sees would let go
 * of everything on screen, and a window's edge would cut a turn's line in two. */
export interface TranscriptPieces<T> {
  /** The row each piece starts with. */
  leads: readonly T[];
  /** The piece of every row, and of every line that stands for several (an item's own id). */
  index: ReadonlyMap<string, number>;
}

/** `drawn` is each piece's rows, in order. A row that draws nothing goes with the piece after it, or with the last one. */
export function transcriptPieces<T extends { id: string }>(messages: readonly T[], drawn: readonly (readonly T[])[]): TranscriptPieces<T> {
  const index = new Map<string, number>();
  const pieces = drawn.filter((rows) => rows.length > 0);
  pieces.forEach((rows, piece) => { for (const row of rows) index.set(row.id, piece); });
  let next = pieces.length - 1;
  for (let i = messages.length - 1; i >= 0; i--) {
    const own = index.get(messages[i]!.id);
    if (own === undefined) index.set(messages[i]!.id, next);
    else next = own;
  }
  return { leads: pieces.map((rows) => rows[0]!), index };
}

export const itemRows = (item: TranscriptItem): readonly Message[] => item.kind === "message" ? [item.message] : item.messages;
const everyItemDrawn = () => false;
const foldedSteps = (item: TranscriptItem) => item.kind !== "message";
/** Which items a run of bot-to-bot rows reads past: the folded steps, while steps are not drawn. */
export const transparentItems = (steps: boolean) => steps ? everyItemDrawn : foldedSteps;

function listPieces(messages: readonly Message[], items: readonly TranscriptItem[], steps: boolean, draws: (item: TranscriptItem) => boolean, botId?: string): TranscriptPieces<Message> {
  // a turn is one piece from its line to its last row, its answer included, so its line never loses steps to a window's edge
  const lastOfTurn = new Map<string, number>();
  items.forEach((item, at) => { for (const row of itemRows(item)) if (row.turnId) lastOfTurn.set(row.turnId, at); });
  const runAt = new Map(exchangeRuns(items, itemRows, exchangeEntries(messages, botId), transparentItems(steps))
    .map((run) => [run.start, run] as const));
  const drawn: Message[][] = [];
  const lines: Array<[string, number]> = [];
  let until = -1;
  let runUntil = -1;
  let silentUntil = -1;
  items.forEach((item, at) => {
    const run = runAt.get(at);
    if (run && exchangeDrawsNothing(run.summary, false)) silentUntil = run.end;
    else if (run) runUntil = run.end;
    if (at <= silentUntil || !draws(item)) return;
    if (at > until) drawn.push([]);
    // a run is one line from here to its end, also where it starts with a step nobody sees
    until = Math.max(until, at <= runUntil ? runUntil : at);
    drawn.at(-1)!.push(...itemRows(item));
    if (item.kind !== "message") lines.push([item.id, drawn.length - 1]);
    if (item.kind === "turn") until = Math.max(until, lastOfTurn.get(item.turnId) ?? at);
  });
  const pieces = transcriptPieces(messages, drawn);
  return { leads: pieces.leads, index: new Map([...pieces.index, ...lines]) };
}

/** Where each piece starts in `rows`, for mounting a list some pieces at a time. */
export function pieceStarts(rows: readonly { id: string }[], index?: ReadonlyMap<string, number>): number[] {
  const starts: number[] = [];
  let last: number | undefined;
  rows.forEach((row, at) => {
    const piece = index?.get(row.id);
    if (piece === undefined || piece !== last) starts.push(at);
    last = piece;
  });
  return starts;
}

/** A bot's own chat. `steps`: its tool steps are drawn, folded under each turn's line. */
export const chatPieces = (messages: Message[], steps: boolean, visible: (message: Message) => boolean, botId: string) =>
  listPieces(messages, groupTranscript(messages, { advanced: steps }), steps, (item) => item.kind === "message" ? visible(item.message) : steps, botId);

/** A room: its steps fold run by run. */
export const roomPieces = (messages: Message[], steps: boolean, visible: (message: Message) => boolean) =>
  listPieces(messages, groupActivityRuns(messages.filter((message) => message.kind !== "activity" || visible(message))), steps, (item) => item.kind !== "message" || visible(item.message));
