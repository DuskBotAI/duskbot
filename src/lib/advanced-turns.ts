import type { Message } from "@/state/store";
import { isToolStep } from "@/lib/activity-runs";
import { callView, type WebSource } from "@/lib/tool-call-view";
import { traceRootId } from "../../shared/usage-trace";
import type { TurnDigest } from "../../shared/digest";

/** The newest ask has tool steps after it: advanced mode is drawing its running turn line. */
export function stepsSinceAsk(messages: readonly Message[]): boolean {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]!.role === "user") return false;
    if (isToolStep(messages[i]!)) return true;
  }
  return false;
}

const MAX_SOURCES = 8;

/** What a finished turn leaves beside its reply: its usage trace (from its digest row, for advanced mode's turn line,
 * by turn) and the pages it read for it (under the reply, by the reply's id): pages it opened first, then what its
 * searches found, each once; and its digest (model, usage, timing) by the reply's id. */
export function turnExtras(messages: readonly Message[]): { traces: Map<string, { id: string; at: number }>; sources: Map<string, WebSource[]>; details: Map<string, TurnDigest> } {
  const traces = new Map<string, { id: string; at: number }>();
  const digests = new Map<string, TurnDigest>(), replies = new Map<string, string>(), details = new Map<string, TurnDigest>();
  const opened = new Map<string, WebSource[]>(), found = new Map<string, WebSource[]>();
  const sources = new Map<string, WebSource[]>();
  for (const message of messages) {
    const digest = message.digest;
    if (digest?.turnId) { traces.set(digest.turnId, { id: traceRootId(digest.threadId, digest.turnId), at: digest.at }); digests.set(digest.turnId, digest); }
    if (message.turnId && isToolStep(message) && message.tool.ok !== false) {
      const view = callView(message.tool);
      if (!view.sources?.length) continue;
      const into = view.kind === "web" ? found : opened;
      into.set(message.turnId, [...(into.get(message.turnId) ?? []), ...view.sources]);
    }
    if (message.turnId && message.turnTerminal && message.role === "bot" && message.kind === "text") {
      replies.set(message.turnId, message.id);
      const seen = new Set<string>();
      const pages = [...(opened.get(message.turnId) ?? []), ...(found.get(message.turnId) ?? [])]
        .filter((page) => !seen.has(page.url) && seen.add(page.url)).slice(0, MAX_SOURCES);
      if (pages.length) sources.set(message.id, pages);
    }
  }
  // a turn's digest lands after its reply
  for (const [turnId, replyId] of replies) { const digest = digests.get(turnId); if (digest) details.set(replyId, digest); }
  return { traces, sources, details };
}
