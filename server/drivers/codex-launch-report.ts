// The Codex driver's app-server `initialize` and each turn's end, reported to the Codex upkeep, which watches a newly
// switched-to build for crashes and failing turns.
import { noteCodexRun } from "../codex-launch-watch.ts";
import { versionFromUserAgent } from "../codex-probe.ts";
import { serverVersion } from "../environment.ts";

/** `initialize` for a new app-server: whether it answered, and the version it reports. */
export async function initializeCodexAppServer<T>(request: (method: string, params: unknown) => Promise<T>, cli: string, abandoned: () => boolean): Promise<T> {
  let initialized: T;
  try {
    initialized = await request("initialize", {
      clientInfo: { name: "duskbot", title: "dusk bot", version: serverVersion() },
      // Named permission profiles are an experimental app-server field in Codex 0.151.
      capabilities: { experimentalApi: true },
    });
  } catch (error) {
    if (!abandoned()) noteCodexRun({ kind: "launch", started: false, version: null, cli });
    throw error;
  }
  noteCodexRun({ kind: "launch", started: true, version: versionFromUserAgent(initialized), cli });
  return initialized;
}

/** Why a turn's app-server request failed (server/drivers/retry.ts classifyError), kept per app-server until the turn ends. */
const failureOf = new WeakMap<object, string>();

/** Failures that may be the build's own; a usage limit, a sign-in, the network or the provider's side never are. */
const BUILD_FAILURES = new Set(["unknown", "terminal_exit", "invalid_request", "not_found"]);

export function noteCodexTurnFailure(server: object, reason: string): void {
  failureOf.set(server, reason);
}

/** A finished turn: a process that died before its result is a crash; a request that failed counts only when the failure
 * could be the build's; a stop, a sign-in, a limit, the network or a provider refusal is not reported. */
export function reportCodexTurn(server: { initialized?: unknown }, cli: string, ok: boolean, stopReason: string | null): void {
  const reason = failureOf.get(server);
  failureOf.delete(server);
  const outcome = ok ? "ok"
    : stopReason === "exit_before_result" || stopReason === "spawn_error" ? "crashed"
    : stopReason === "rpc_error" && reason !== undefined && BUILD_FAILURES.has(reason) ? "failed"
    : null;
  if (!outcome) return;
  noteCodexRun({ kind: "turn", outcome, version: versionFromUserAgent(server.initialized), cli });
}
