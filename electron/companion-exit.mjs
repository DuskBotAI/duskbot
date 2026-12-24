/** the phone companion's exit code when another program holds one of its ports (sysexits EX_TEMPFAIL) */
export const COMPANION_PORT_TAKEN_EXIT = 75;

/**
 * What one companion exit means. `started` is whether it had come up; `problem` its last stderr line that names a
 * failure. Exit 0 is the sidecar's own shutdown on SIGTERM or SIGINT, which only something asking it to stop sends, so
 * it is never a crash; a taken port is the computer's state, told to the person instead.
 */
export function companionExit({ code, expected = false, started, port, problem = null }) {
  if (expected || code === 0) return { crash: null, error: null };
  if (code === COMPANION_PORT_TAKEN_EXIT) {
    return { crash: null, error: `Another app is using port ${port}, which the phone companion needs. Quit that app and turn the companion on again.` };
  }
  const what = started ? "companion process stopped" : "companion process could not start";
  return { crash: `${what} (exit ${Number.isInteger(code) ? code : "none"})${problem ? `: ${problem}` : ""}`, error: null };
}
