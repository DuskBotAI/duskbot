type LaunchListener = (started: boolean) => void;

const listeners = new Set<LaunchListener>();

/** Called by the Codex driver when a turn's app-server answered `initialize` (true) or failed before it (false). */
export function noteCodexLaunch(started: boolean): void {
  for (const listener of listeners) {
    try {
      listener(started);
    } catch {}
  }
}

export function onCodexLaunch(listener: LaunchListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
