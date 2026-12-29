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
  if (message.comm || message.threadRef || message.relay || message.dataResult || message.peerResume || isStatusActivity(message)) return false;
  return failedTurnCause(tool.name) === null;
}

function foldable(message: Message): boolean {
  return isToolStep(message) && message.tool.ok === true;
}

type TurnFold = Extract<TranscriptItem, { kind: "turn" }>;

/** A turn starts with the person's last message before its first row, or with that row when nobody wrote first. */
function turnStartedAt(messages: readonly Message[], firstIndex: number, fallback: number): number {
  for (let i = firstIndex - 1; i >= 0; i -= 1) if (messages[i]!.role === "user") return messages[i]!.at;
  return messages[firstIndex]?.at ?? fallback;
}

/** "Worked for 29s", or plain "Worked" for a turn under a second. */
export function workedLabel(elapsed: number): string {
  return elapsed >= 1_000 ? t("chat.run.workedFor", { elapsed: formatElapsed(elapsed) }) : t("chat.run.worked");
}

/** Once a turn has its answer, the rows `folded` picks go behind one "Worked for 29s" chip at the first of them. */
function settledTurnFolds(messages: Message[], folded: (message: Message, turnId: string) => boolean): {
  byAnchorId: Map<string, TurnFold>;
  hiddenIds: Set<string>;
} {
  const byAnchorId = new Map<string, TurnFold>();
  const hiddenIds = new Set<string>();

  messages.forEach((terminal, terminalIndex) => {
    if (
      terminal.role !== "bot" ||
      terminal.kind !== "text" ||
      !terminal.turnId ||
      !terminal.turnTerminal
    ) return;
    const turnId = terminal.turnId;
    const before = messages.slice(0, terminalIndex);
    const rows = before.filter((message) => folded(message, turnId));
    if (!rows.length) return;

    const firstIndex = before.findIndex((message) => message.turnId === turnId);
    const startedAt = turnStartedAt(messages, firstIndex, rows[0].at);
    const label = workedLabel(Math.max(0, terminal.at - startedAt));
    byAnchorId.set(rows[0].id, { kind: "turn", id: `turn:${turnId}`, turnId, label, messages: rows, startedAt });
    for (const message of rows) hiddenIds.add(message.id);
  });

  return { byAnchorId, hiddenIds };
}

/** Advanced mode folds every tool step of a turn, failed and running ones too, the bot's lines from its first step on
 * (so a line that lands mid-turn never moves when the next step comes), and a turn no reply has ended yet. */
function advancedTurnFolds(messages: Message[]) {
  const span = new Map<string, { first: number }>();
  messages.forEach((message, index) => {
    if (message.turnId && isToolStep(message) && !span.has(message.turnId)) span.set(message.turnId, { first: index });
  });
  const inFold = (message: Message, index: number) => {
    const turn = message.turnId ? span.get(message.turnId) : undefined;
    if (!turn || index < turn.first) return false;
    return isToolStep(message) || (message.role === "bot" && message.kind === "text" && !message.turnTerminal && !message.attachments?.length);
  };
  const folded = new Set(messages.filter(inFold).map((message) => message.id));
  const folds = settledTurnFolds(messages, (message, turnId) => message.turnId === turnId && folded.has(message.id));
  const ended = new Set(messages.filter((one) => one.turnTerminal && one.turnId).map((one) => one.turnId));
  const open = new Map<string, Message[]>();
  for (const message of messages) {
    if (!message.turnId || ended.has(message.turnId) || !folded.has(message.id)) continue;
    const rows = open.get(message.turnId) ?? [];
    rows.push(message);
    open.set(message.turnId, rows);
  }
  for (const [turnId, rows] of open) {
    const firstIndex = messages.findIndex((message) => message.turnId === turnId);
    const startedAt = turnStartedAt(messages, firstIndex, rows[0]!.at);
    const label = workedLabel(Math.max(0, rows.at(-1)!.at - startedAt));
    folds.byAnchorId.set(rows[0]!.id, { kind: "turn", id: `turn:${turnId}`, turnId, label, messages: rows, startedAt, unended: true });
    for (const message of rows) folds.hiddenIds.add(message.id);
  }
  return folds;
}

/** A conversation keeps the bot's own progress lines and folds only its finished tool steps. */
function toolStepFolds(messages: Message[]) {
  return settledTurnFolds(messages, (message, turnId) => message.turnId === turnId && foldable(message));
}

function group(messages: Message[], foldAssistantTurns: boolean, advanced = false): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  const folds = !foldAssistantTurns
    ? { byAnchorId: new Map<string, TurnFold>(), hiddenIds: new Set<string>() }
    : advanced ? advancedTurnFolds(messages) : toolStepFolds(messages);
  // "it may be stuck" is news while the turn runs, and says nothing once it has ended
  const ended = messages.findLast((message) => message.turnTerminal || message.role === "user");
  let settled = ended !== undefined;
  let run: Message[] = [];
  const flush = () => {
    if (run.length > 1) items.push({ kind: "run", id: `run:${run[0].id}`, messages: run });
    else for (const message of run) items.push({ kind: "message", message });
    run = [];
  };
  for (const message of messages) {
    if (message === ended) settled = false;
    if (settled && isRepeatNotice(message.tool?.name)) continue;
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

export function groupActivityRuns(messages: Message[]): ActivityTranscriptItem[] {
  return group(messages, false) as ActivityTranscriptItem[];
}

export function groupTranscript(messages: Message[], { advanced = false }: { advanced?: boolean } = {}): TranscriptItem[] {
  return group(messages, true, advanced);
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
