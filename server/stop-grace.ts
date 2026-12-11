/** A Stop its engine never confirmed: the engine's process group (or the process, where there is none) is killed
 * outright, so the driver's own close settles the turn and the next message can start on that chat. */
export function killStuckEngine(pid: number | undefined, kill: (pid: number, signal: NodeJS.Signals) => void = process.kill): boolean {
  if (!pid || !Number.isInteger(pid) || pid <= 1 || pid === process.pid) return false;
  for (const target of [-pid, pid]) {
    try { kill(target, "SIGKILL"); return true; } catch {}
  }
  return false;
}
