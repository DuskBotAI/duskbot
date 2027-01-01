// Whether this server is a test's: its data folder is a temporary one, which no real home's is.
import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";

export const real = (path: string) => { try { return realpathSync(path); } catch { return resolve(path); } };
export const within = (path: string, roots: readonly string[]) => roots.some((root) => path === root || path.startsWith(root.endsWith(sep) ? root : root + sep));

/** the temporary folders a fixture lives in: this process's, and the system's whatever TMPDIR it was given (macOS keeps
 * each user's under /var/folders) */
export function temporaryRoots(env: NodeJS.ProcessEnv = process.env): string[] {
  const named = [tmpdir(), env.TMPDIR, env.TEMP, env.TMP].filter((one): one is string => Boolean(one));
  return [...new Set([...named, "/tmp", "/var/tmp", "/var/folders"].map(real))];
}

/** whether this server runs as a test fixture: its data folder is a temporary one */
export function fixtureServer(env: NodeJS.ProcessEnv = process.env): boolean {
  const dataDir = env.DUSK_DATA_DIR;
  return Boolean(dataDir) && env.DUSK_ALLOW_REAL_ENGINES !== "1" && within(real(dataDir!), temporaryRoots(env));
}
