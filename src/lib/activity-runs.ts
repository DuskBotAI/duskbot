import type { Message } from "@/state/store";
import { formatElapsed } from "@/lib/working-time";
import { t } from "@/lib/i18n";
import { failedTurnCause } from "../../shared/failed-turn";
import { isStoppedTurnName } from "../../shared/client-cancel";
import { isRepeatNotice } from "../../shared/repeat-notice";
import { localDay } from "@/lib/transcript-derivations";

export type ActivityTranscriptItem =
  | { kind: "message"; message: Message }
  | { kind: "run"; id: string; messages: Message[] };

export type TranscriptItem =
  | ActivityTranscriptItem
  | { kind: "turn"; id: string; turnId: string; label: string; messages: Message[]; startedAt: number;
      /** No reply has ended this turn yet: it may still be running. */
      unended?: true };

export function statusActivity(message: Message): { kind: "recovery" | "notice" | "stopped"; text: string } | null {
  const name = message.kind === "activity" ? message.tool?.name : undefined;
  if (name?.startsWith("recovery:")) return { kind: "recovery", text: name.slice("recovery:".length).trim() };
  if (name?.startsWith("notice:")) return { kind: "notice", text: name.slice("notice:".length).trim() };
  if (name && isStoppedTurnName(name)) return { kind: "stopped", text: name.slice("stopped:".length).trim() };
  return null;
}

export function isRecoveryActivity(message: Message): boolean {
  return statusActivity(message)?.kind === "recovery";
}

export function isStatusActivity(message: Message): boolean {
  return statusActivity(message) !== null;
}

export function isToolStep(message: Message): message is Message & { tool: NonNullable<Message["tool"]> } {
  const tool = message.tool;
  if (message.kind !== "activity" || !tool) return false;
  if (message.comm || message.threadRef || message.relay || message.dataResult || message.peerResume || isStatusActivity(message) || isRepeatNotice(tool.name)) return false;
  return failedTurnCause(tool.name) === null;
}

function foldable(message: Message): boolean {
  return isToolStep(message) && message.tool.ok === true;
}

type TurnFold = Extract<TranscriptItem, { kind: "turn" }>;

/** "Worked for 29s", or plain "Worked" for a turn under a second. */
export function workedLabel(elapsed: number): string {
  return elapsed >= 1_000 ? t("chat.run.workedFor", { elapsed: formatElapsed(elapsed) }) : t("chat.run.worked");
}

/** Once a turn has its answer, the rows `folded` picks go behind one "Worked for 29s" chip at the first of them. One pass: the
 * whole list is read this way each time a row lands. `starts` is when each turn started: with the person's last message before
 * its first row, or with that row when nobody wrote first. */
function settledTurnFolds(messages: readonly Message[], folded: (message: Message) => boolean): {
  byAnchorId: Map<string, TurnFold>;
  hiddenIds: Set<string>;
  starts: Map<string, number>;
} {
  const byAnchorId = new Map<string, TurnFold>();
  const hiddenIds = new Set<string>();
  const starts = new Map<string, number>();
  const rowsOf = new Map<string, Message[]>();
  let asked: number | undefined;
  for (const message of messages) {
    const { turnId } = message;
    if (turnId) {
      if (!starts.has(turnId)) starts.set(turnId, asked ?? message.at);
      const rows = rowsOf.get(turnId);
      if (rows && message.role === "bot" && message.kind === "text" && message.turnTerminal) {
        const startedAt = starts.get(turnId)!;
        const label = workedLabel(Math.max(0, message.at - startedAt));
        byAnchorId.set(rows[0]!.id, { kind: "turn", id: `turn:${turnId}`, turnId, label, messages: [...rows], startedAt });
        for (const row of rows) hiddenIds.add(row.id);
      }
      if (folded(message)) rowsOf.set(turnId, rows ? (rows.push(message), rows) : [message]);
    }
    if (message.role === "user") asked = message.at;
  }
  return { byAnchorId, hiddenIds, starts };
}

/** Advanced mode folds every tool step of a turn, failed and running ones too, the bot's lines from its first step on
 * (so a line that lands mid-turn never moves when the next step comes), and a turn no reply has ended yet. */
function advancedTurnFolds(messages: Message[]) {
  const stepped = new Set<string>();
  const inFold = (message: Message) => {
    if (!message.turnId) return false;
    if (isToolStep(message)) return Boolean(stepped.add(message.turnId));
    return stepped.has(message.turnId) && message.role === "bot" && message.kind === "text" && !message.turnTerminal && !message.attachments?.length;
  };
  const folded = new Set(messages.filter(inFold).map((message) => message.id));
  const folds = settledTurnFolds(messages, (message) => folded.has(message.id));
  const ended = new Set(messages.filter((one) => one.turnTerminal && one.turnId).map((one) => one.turnId));
  const open = new Map<string, Message[]>();
  for (const message of messages) {
    if (!message.turnId || ended.has(message.turnId) || !folded.has(message.id)) continue;
    const rows = open.get(message.turnId) ?? [];
    rows.push(message);
    open.set(message.turnId, rows);
  }
  for (const [turnId, rows] of open) {
    const startedAt = folds.starts.get(turnId) ?? rows[0]!.at;
    const label = workedLabel(Math.max(0, rows.at(-1)!.at - startedAt));
    folds.byAnchorId.set(rows[0]!.id, { kind: "turn", id: `turn:${turnId}`, turnId, label, messages: rows, startedAt, unended: true });
    for (const message of rows) folds.hiddenIds.add(message.id);
  }
  return folds;
}

/** A conversation keeps the bot's own progress lines and folds only its finished tool steps. */
const toolStepFolds = (messages: Message[]) => settledTurnFolds(messages, foldable);

const NO_NOTICES: ReadonlySet<string> = new Set();

/** The "it may be stuck" lines with nothing left to say: their turn has its answer, or the person wrote again and was
 * answered. One from before these lines named their turn goes with the next answer or message. */
function spentNotices(messages: readonly Message[]): ReadonlySet<string> {
  const isNotice = (message: Message) => isRepeatNotice(message.tool?.name);
  if (!messages.some(isNotice)) return NO_NOTICES;
  const answered = new Set(messages.filter((message) => message.turnTerminal).map((message) => message.turnId));
  const lastAnswer = messages.findLastIndex((message) => message.turnTerminal);
  const answeredAsk = messages.findLastIndex((message, index) => message.role === "user" && index < lastAnswer);
  const lastWord = messages.findLastIndex((message) => message.turnTerminal || message.role === "user");
  const spent = (message: Message, index: number) =>
    isNotice(message) && (message.turnId ? answered.has(message.turnId) || index < answeredAsk : index < lastWord);
  return new Set(messages.filter(spent).map((message) => message.id));
}

/** `whole`: the transcript `messages` is a window of, where the end of a turn may lie outside the window. */
function group(messages: Message[], foldAssistantTurns: boolean, whole: readonly Message[], advanced = false): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  const folds = !foldAssistantTurns
    ? { byAnchorId: new Map<string, TurnFold>(), hiddenIds: new Set<string>() }
    : advanced ? advancedTurnFolds(messages) : toolStepFolds(messages);
  const spent = spentNotices(whole);
  let run: Message[] = [];
  const flush = () => {
    if (run.length > 1) items.push({ kind: "run", id: `run:${run[0].id}`, messages: run });
    else for (const message of run) items.push({ kind: "message", message });
    run = [];
  };
  for (const message of messages) {
    if (spent.has(message.id)) continue;
    const turn = folds.byAnchorId.get(message.id);
    if (turn) {
      flush();
      items.push(turn);
      continue;
    }
    if (folds.hiddenIds.has(message.id) || message.reaction) continue;
    if (foldable(message)) {
      const first = run[0];
      if (
        first &&
        (first.role !== message.role ||
          first.from?.botId !== message.from?.botId ||
          localDay(first.at) !== localDay(message.at))
      ) {
        flush();
      }
      run.push(message);
      continue;
    }
    flush();
    items.push({ kind: "message", message });
  }
  flush();
  return items;
}

export function groupActivityRuns(messages: Message[], whole: readonly Message[] = messages): ActivityTranscriptItem[] {
  return group(messages, false, whole) as ActivityTranscriptItem[];
}

export function groupTranscript(messages: Message[], { advanced = false, whole = messages }: { advanced?: boolean; whole?: readonly Message[] } = {}): TranscriptItem[] {
  return group(messages, true, whole, advanced);
}

const MAX_NAMES = 3;

export function describeRun(messages: Message[], label: (tool: NonNullable<Message["tool"]>) => string = (tool) => tool.label ?? tool.name): string {
  const counts = new Map<string, number>();
  for (const message of messages) {
    const name = message.tool ? label(message.tool) : "";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const names = [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name));
  const shown = names.slice(0, MAX_NAMES).join(", ");
  const rest = names.length > MAX_NAMES ? ` ${t("chat.run.more", { count: names.length - MAX_NAMES })}` : "";
  return t("chat.run.steps", { count: messages.length, tools: `${shown}${rest}` });
}
