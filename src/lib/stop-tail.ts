import { PERSON_STOPPED_TURN_NAME } from "../../shared/client-cancel";
import type { Message } from "@/state/store";

/** The person stopped the newest turn: the chat's last word since their message is that Stop. `note`: a compaction they
 * asked for after it, which the chat draws under the Stopped line rather than above it. */
export function stoppedTail(messages: readonly Message[]): { stopped: boolean; note?: Message } {
  let note: Message | undefined;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]!;
    if (message.role === "user") return { stopped: false };
    if (message.kind === "compaction" && message.compaction?.by === "person") { note ??= message; continue; }
    if (message.kind === "activity" && message.tool?.name === PERSON_STOPPED_TURN_NAME) return note ? { stopped: true, note } : { stopped: true };
  }
  return { stopped: false };
}
