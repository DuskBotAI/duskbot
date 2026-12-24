// Where a dev or test run of the desktop app writes server.log, the trail and its crash log. The installed app keeps its
// own logs folder; a dev run never writes there (hidden e2e runs mixed their lines into the person's own logs, 2026-11-29).
import { basename, dirname, join } from "node:path";

/**
 * @param {{ packaged: boolean, logs: string, env?: Record<string, string | undefined>, userDataDir?: string | null, home?: string }} input
 *   logs: the app's logs folder; userDataDir: the run's --user-data-dir, if any; home: this user's real home folder
 * @returns {string}
 */
export function desktopLogDir({ packaged, logs, env = process.env, userDataDir = null, home = "" }) {
  if (packaged) return logs;
  if (env.DUSK_LOG_DIR) return env.DUSK_LOG_DIR;
  if (env.DUSK_DATA_DIR) return join(env.DUSK_DATA_DIR, "logs");
  if (userDataDir) return join(userDataDir, "logs");
  // a run under a home of its own (a test's temp HOME): that home's
  if (env.HOME && home && env.HOME !== home) return join(env.HOME, ".duskbot", "logs");
  // the person's own dev app: beside the installed app's folder, never in it
  return join(dirname(logs), `${basename(logs)}-dev`);
}
