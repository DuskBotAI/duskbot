const TERMINAL = new Set(["completed", "failed", "cancelled", "missed"]);
const REMEMBERED = 2_000;

type SettledRun = { id: string; status: string; createdAt: number; finishedAt?: number };

/** True once per run, the first time this process sees it finished. A run that finished before this process started was
 * counted by the process that finished it, so a later save of it (seen, cost, a moved destination) never counts again. */
export function createRoutineDoneSignal(startedAt: number) {
  const seen = new Set<string>();
  return (run: SettledRun): boolean => {
    if (!TERMINAL.has(run.status) || seen.has(run.id)) return false;
    if ((run.finishedAt ?? run.createdAt) < startedAt) return false;
    seen.add(run.id);
    if (seen.size > REMEMBERED) seen.delete(seen.values().next().value!);
    return true;
  };
}
