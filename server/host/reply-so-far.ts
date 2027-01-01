import type { RuntimeEvent } from "../../shared/runtime-events.ts";
import type { ReplySoFarFrame } from "../../shared/reply-so-far.ts";
import type { ReplayFrame } from "./sse-replay.ts";

export const REPLY_SO_FAR_MAX_THREADS = 200;
export const REPLY_SO_FAR_MAX_CHARS = 256_000;
const STATUS_EVENT_MAX_CHARS = 16_000;

interface LiveTurn {
  turnId?: string;
  text: string;
  /** Deltas with a higher seq than this belong to `text`. */
  after: number;
  /** The reply outgrew the cap: what streamed so far cannot be told, so none is. */
  overflow: boolean;
  status?: RuntimeEvent;
  label?: RuntimeEvent;
}

const replyDelta = (event: RuntimeEvent): event is RuntimeEvent & { type: "content.delta" } =>
  event.type === "content.delta" && event.streamKind === "assistant_text";

/** A status event as small as the status line needs it: no streamed text, tool output or native payload. */
function statusEvent(event: RuntimeEvent): RuntimeEvent {
  const { raw: _raw, ...rest } = event;
  switch (rest.type) {
    case "content.delta":
      return { ...rest, delta: "" };
    case "item.completed":
      return rest.itemType === "tool" ? { ...rest, output: undefined } : rest.itemType === "assistant_text" ? { ...rest, text: "" } : { ...rest, data: "" };
    case "item.started":
      return { ...rest, input: undefined };
    case "request.opened":
      return { ...rest, command: undefined, commandLine: undefined, reads: undefined, questions: undefined, callFacts: undefined, sendKey: undefined };
    case "turn.progress":
      return JSON.stringify(rest).length > STATUS_EVENT_MAX_CHARS ? { ...rest, artifact: undefined, tail: undefined } : rest;
    default:
      return rest;
  }
}

const setsStatus = (event: RuntimeEvent) =>
  event.type === "turn.progress" || event.type === "content.delta" || event.type === "item.started" ||
  event.type === "item.completed" || event.type === "request.opened";

/** Each running turn's reply text since its last landed message and the newest events behind its status line, read from
 * the runtime frames as they are broadcast, so a stream that opens mid-turn draws the whole bubble. */
export function createReplySoFar(limits: { maxThreads?: number; maxChars?: number } = {}) {
  const maxThreads = limits.maxThreads ?? REPLY_SO_FAR_MAX_THREADS;
  const maxChars = limits.maxChars ?? REPLY_SO_FAR_MAX_CHARS;
  const turns = new Map<string, LiveTurn>();

  const touch = (threadId: string, turn: LiveTurn) => {
    turns.delete(threadId);
    turns.set(threadId, turn);
    if (turns.size > maxThreads) turns.delete(turns.keys().next().value!);
  };

  return {
    /** One broadcast payload with its frame's `seq`. */
    note(payload: Record<string, unknown>, seq: number): void {
      if (payload.kind === "message") {
        const message = payload.message as { role?: unknown; kind?: unknown } | undefined;
        const turn = typeof payload.threadId === "string" ? turns.get(payload.threadId) : undefined;
        // a bot's words landing replace the bubble on every client
        if (turn && message?.role === "bot" && message.kind === "text") Object.assign(turn, { text: "", after: seq, overflow: false });
        return;
      }
      if (payload.kind !== "runtime" || !payload.event) return;
      const event = payload.event as RuntimeEvent;
      const { threadId } = event;
      if (event.type === "turn.started") return touch(threadId, { turnId: event.turnId, text: "", after: seq, overflow: false });
      if (event.type === "turn.completed" || event.type === "cap.exhausted" || event.type === "session.exited") {
        turns.delete(threadId);
        return;
      }
      if (!setsStatus(event)) return;
      const turn = turns.get(threadId) ?? { text: "", after: seq - 1, overflow: false };
      if (event.turnId) turn.turnId = event.turnId;
      if (replyDelta(event) && event.delta && !turn.overflow) {
        turn.text += event.delta;
        if (turn.text.length > maxChars) Object.assign(turn, { text: "", overflow: true });
      }
      turn.status = statusEvent(event);
      if (event.type === "turn.progress" && event.label) turn.label = turn.status;
      touch(threadId, turn);
    },

    /** The frames a stream opening now is sent before any replay. `since`: the cursor it resumes from, with every frame
     * after it about to be replayed from `replay`, so each text stops where the replay takes over. */
    frames(since: number | null, replay: Iterable<ReplayFrame>): ReplySoFarFrame[] {
      if (!turns.size) return [];
      const replayed = new Map<string, number>();
      if (since !== null) {
        for (const frame of replay) {
          const event = frame.payload?.kind === "runtime" ? frame.payload.event as RuntimeEvent | undefined : undefined;
          if (frame.seq <= since || !event || !replyDelta(event)) continue;
          const turn = turns.get(event.threadId);
          if (turn && frame.seq > turn.after) replayed.set(event.threadId, (replayed.get(event.threadId) ?? 0) + event.delta.length);
        }
      }
      const out: ReplySoFarFrame[] = [];
      for (const [threadId, turn] of turns) {
        const text = turn.overflow ? "" : turn.text.slice(0, Math.max(0, turn.text.length - (replayed.get(threadId) ?? 0)));
        const status = [turn.label, turn.status].filter((event, index, all): event is RuntimeEvent => Boolean(event) && all.indexOf(event) === index);
        if (!text && !status.length) continue;
        out.push({ kind: "reply.sofar", threadId, ...(turn.turnId ? { turnId: turn.turnId } : {}), text, status });
      }
      return out;
    },
  };
}
