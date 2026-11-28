/** Result text when the person cancels one tool; the model must see it and the turn must continue. */
export const TOOL_CANCELLED = "Tool cancelled; an operation already dispatched may have taken effect. Verify its state before retrying or try another approach.";
export const TOOL_INTERRUPTED = "Tool interrupted; an operation already dispatched may have taken effect. Verify its state before retrying.";

export function isPersonCancelledTool(text: string): boolean {
  return text.startsWith("Tool cancelled");
}

export type ActiveChatTurn = {
  abort: AbortController;
  turnId: string;
  done: Promise<void>;
  ending: boolean;
  toolAborts: Map<string, AbortController>;
};

export async function interruptChatTurn(active: Map<string, ActiveChatTurn>, threadId: string, turnId?: string): Promise<void> {
  const turn = active.get(threadId);
  if (!turn || (turnId && turn.turnId !== turnId)) return;
  turn.abort.abort();
  await turn.done;
}

export async function cancelChatTool(active: Map<string, ActiveChatTurn>, threadId: string, itemId: string, turnId?: string): Promise<"cancelled" | "not-running"> {
  const turn = active.get(threadId);
  if (!turn || turn.ending || (turnId && turn.turnId !== turnId)) return "not-running";
  const call = turn.toolAborts.get(itemId);
  if (!call) return "not-running";
  call.abort();
  return "cancelled";
}
