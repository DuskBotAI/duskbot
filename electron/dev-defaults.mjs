// What `pnpm dev:app` uses when nothing says otherwise, so it runs beside the installed app instead of sharing its
// single-instance lock, its port 8799 and its data folder. DUSK_PORT, DUSK_DATA_DIR and --user-data-dir always win.
import { basename, dirname, join } from "node:path";

export const DEV_FIRST_PORT = 8819;
const SEARCH_SPAN = 100;

/** The dev app's electron folder, beside the installed app's (duskbot-dev next to duskbot). */
export function devUserDataDir(userData) {
  return basename(userData).endsWith("-dev") ? userData : join(dirname(userData), `${basename(userData)}-dev`);
}

/** The dev app's data folder: DUSK_DATA_DIR if set, else ~/.duskbot-dev, never the installed app's ~/.duskbot. */
export function devDataDir(env, home) {
  return env.DUSK_DATA_DIR || join(home, ".duskbot-dev");
}

/** DUSK_PORT if set; 8799 while it is free; else the first free pair (harness, webhook) from 8819. */
export async function devPort(env, taken) {
  if (/^\d{2,5}$/.test(env.DUSK_PORT ?? "")) return Number(env.DUSK_PORT);
  if (!(await taken(8799))) return 8799;
  for (let port = DEV_FIRST_PORT; port < DEV_FIRST_PORT + SEARCH_SPAN; port += 1) {
    if (!(await taken(port)) && !(await taken(port + 1))) return port;
  }
  throw new Error(`no free port from ${DEV_FIRST_PORT}; set DUSK_PORT`);
}
