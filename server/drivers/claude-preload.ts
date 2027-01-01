// Claude Code fixes a session's tool definitions at its first request and renders them ahead of the cached system
// prompt. Probed on Claude Code 2.1.314 and 2.1.334 with --resume: a server it had deferred stays deferred even when it is
// marked alwaysLoad later, and one it loaded up front stays loaded when the mark goes; but a tool name it has never seen
// from an always-loaded server is put into the definitions, so the next request rewrites the whole cached conversation.

/** The MCP servers a turn may load up front instead of behind tool search. */
export interface ClaudePreloads {
  browser: boolean;
  computer: boolean;
}

/** What the session a thread last launched was started with. */
export interface SessionPreloads extends ClaudePreloads {
  sessionId: string;
}

const NONE: ClaudePreloads = { browser: false, computer: false };

/** A new session loads what the turn asks for; a continued one (`continued`, its id) keeps what it started with, so a
 * turn never adds an up-front server to a conversation already cached. A continued session whose start this process
 * never saw loads nothing more up front: what it loaded then stays loaded by the engine. */
export function sessionPreloads(
  started: SessionPreloads | undefined,
  continued: string | null,
  fresh: string | null,
  turn: { preloadBrowserTools?: boolean; preloadComputerTools?: boolean },
): SessionPreloads {
  if (continued === null) return { sessionId: fresh ?? "", browser: turn.preloadBrowserTools === true, computer: turn.preloadComputerTools === true };
  if (started?.sessionId === continued) return started;
  return { sessionId: continued, ...NONE };
}

/** Sets the up-front mark on the computer and browser servers a turn mounts. */
export function markPreloads(servers: Record<string, unknown>, preloads: ClaudePreloads): void {
  for (const [name, upFront] of [["computer", preloads.computer], ["browser", preloads.browser]] as const) {
    const server = servers[name] as { alwaysLoad?: boolean } | undefined;
    if (!server) continue;
    if (upFront) server.alwaysLoad = true;
    else delete server.alwaysLoad;
  }
}

/** A brand-new session, started because the warm one could not be reused, takes its own turn's up-front servers. */
export function ownPreloads(current: SessionPreloads, fresh: string | null, turn: Parameters<typeof sessionPreloads>[3], servers: Record<string, unknown>): SessionPreloads {
  const own = sessionPreloads(undefined, null, fresh, turn);
  if (own.browser === current.browser && own.computer === current.computer) return current;
  markPreloads(servers, own);
  return own;
}

const STARTS_KEPT = 1_000;

/** Records a thread's launch, keeping only the latest threads: a forgotten one resumes as a start this process never saw. */
export function rememberStart(starts: Map<string, SessionPreloads>, threadId: string, started: SessionPreloads): void {
  starts.delete(threadId);
  starts.set(threadId, started);
  if (starts.size > STARTS_KEPT) starts.delete(starts.keys().next().value!);
}
