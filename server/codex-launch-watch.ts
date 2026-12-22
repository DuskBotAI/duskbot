/** One Codex app-server launch or turn the driver saw: `version` is the CLI's own (from `initialize`), null when unknown;
 * `cli` is the engine's configured command, which is the managed copy only when it is the default `codex`. */
export type CodexRun =
  | { kind: "launch"; started: boolean; version: string | null; cli: string }
  | { kind: "turn"; outcome: "ok" | "failed" | "crashed"; version: string | null; cli: string };

type Listener = (run: CodexRun) => void;

const listeners = new Set<Listener>();

export function noteCodexRun(run: CodexRun): void {
  for (const listener of listeners) {
    try {
      listener(run);
    } catch {}
  }
}

export function onCodexRun(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
