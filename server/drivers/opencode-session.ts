// OpenCode Go (opencode.ai/inference/go and opencode.ai/zen/go) answers a chat request without an `x-opencode-session`
// header with 400 MissingSessionID, and asks every client to name itself in its user agent
// (https://opencode.ai/v2/docs/console/go/#where-can-i-use-it, checked 2026-11-29). Zen reads the same header to keep a
// conversation on one route and prompt cache.
import { createHash, randomBytes } from "node:crypto";

function opencodeHost(apiUrl: string): boolean {
  try {
    const host = new URL(apiUrl).hostname.toLowerCase();
    return host === "opencode.ai" || host.endsWith(".opencode.ai");
  } catch {
    return false;
  }
}

/** A stable session id for one conversation: the same thread always maps to the same id, and the id says nothing about it. */
export function conversationSession(thread: string): string {
  return `ses_${createHash("sha256").update(thread).digest("hex").slice(0, 26)}`;
}

/** The headers OpenCode's gateway needs on a model request; none for any other address. A request with no conversation
 * (a one-off helper call) gets a fresh id. */
export function opencodeSessionHeaders(apiUrl: string, session?: string): Record<string, string> {
  if (!opencodeHost(apiUrl)) return {};
  return {
    "x-opencode-session": session ?? `ses_${randomBytes(13).toString("hex")}`,
    "user-agent": `dusk-bot/${process.env.DUSK_APP_VERSION || "dev"}`,
  };
}
