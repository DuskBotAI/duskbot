// One Stop-this-tool press: aborts only the named in-flight tool of the live turn so the model
// hears the cancel and can recover. The turn itself keeps running (unlike sendStop / interrupt).
import { liveTurnId } from "@/lib/stop-turn";

export const CANCEL_TOOL_REPEAT_MS = 1_000;

const lastCancels = new Map<string, number>();

/** Tests only. */
export function forgetCancelToolPresses(): void {
  lastCancels.clear();
}

export type CancelToolRequest = { botId: string; threadId: string; itemId: string; onError?: () => void };
type Api = (path: string, init?: RequestInit) => Promise<unknown>;

export function canCancelLiveTool(
  live: boolean,
  itemId: string | undefined,
  capabilities: { cancelActiveTool?: boolean } | undefined,
): boolean {
  return live && Boolean(itemId) && capabilities?.cancelActiveTool === true;
}

export function sendCancelTool(api: Api, request: CancelToolRequest, showError: (error: unknown) => void): void {
  const key = `${request.threadId}:${request.itemId}`;
  const now = Date.now();
  const last = lastCancels.get(key);
  if (last !== undefined && now - last < CANCEL_TOOL_REPEAT_MS) return;
  lastCancels.set(key, now);
  const turnId = liveTurnId(request.threadId);
  api(`/api/bots/${request.botId}/cancel-tool`, {
    method: "POST",
    body: JSON.stringify({
      threadId: request.threadId,
      itemId: request.itemId,
      ...(turnId ? { turnId } : {}),
    }),
  }).catch((error) => {
    if (lastCancels.get(key) === now) lastCancels.delete(key);
    showError(error);
    request.onError?.();
  });
}
