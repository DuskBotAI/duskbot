// Which programs a Cloud home's server may start outside the bot box, and what those programs read. Bots, routines and
// their scripts write to HOME and to their own folders, so nothing there is ever run, or read as a setting, by a program
// that runs beside the server. Everywhere else (a person's own computer or server) every function here changes nothing.
import { existsSync, lstatSync, mkdirSync, readlinkSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve } from "node:path";

import { dataDirFor } from "../electron/legacy-names.mjs";
import { cloudRole } from "./bot-box/detect.ts";
import { codeTrustProblem } from "./code-trust.ts";
import { augmentedPath, findCliCandidates, splitCliString } from "./env-path.ts";
import { fixtureServer, temporaryRoots } from "./fixture-server.ts";
import { SERVER_ROOT } from "./proxy-paths.ts";

/** Folders of the data folder holding what the server itself runs or loads: no box ever gets one, whatever working
 * folder, account folder or link names it (bot-box/plan.ts). */
export const SERVER_FOLDERS: ReadonlySet<string> = new Set([
  "tools", "ssh", "host", "box", "bin", "cache", ".cache", "models", "native", "browser", "agent-browser-profiles",
  "checkpoints", "tunnel-runtime", "duckdb-extensions", "caddy", "hook-tokens", "runtime", "cloudflared",
]);
/** What the server keeps in HOME for a program it runs beside itself: the browser engine's sockets and settings. */
export const SERVER_HOME_FOLDERS = [".agent-browser"] as const;

export const PROGRAM_REFUSED = "On dusk cloud an AI runs only from where dusk bot installed it. Leave the path empty to use that one.";

/** `code` reads like the system refusing to run the file, which every caller already handles. */
export class ProgramRefused extends Error {
  readonly code = "EACCES";
  constructor() { super(PROGRAM_REFUSED); }
}

export const guardsPrograms = (): boolean => cloudRole(process.env);

/** The real path, or the path itself when nothing is there. */
export const realOrSelf = (path: string): string => { try { return realpathSync(path); } catch { return resolve(path); } };
const under = (child: string, parent: string): boolean => {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};
const dataDir = () => dataDirFor(process.env.DUSK_DATA_DIR, homedir());
/** DUSK_EXTRA_PATH is the operator's: a Cloud home's supervisor never passes one on (cloud-home-start.ts). */
const extraDirs = () => (process.env.DUSK_EXTRA_PATH ?? "").split(delimiter).filter((dir) => isAbsolute(dir));
/** The app's own code and what it installed: read-only in every box, or not there at all. A test's server also runs the
 * engines its fixture wrote. */
const appRoots = () => [join(dataDir(), "tools"), SERVER_ROOT, ...extraDirs(), ...(fixtureServer() ? temporaryRoots() : [])].map(realOrSelf);
/** Folders any process may write to, whoever owns the file. */
const SHARED_FOLDERS = ["/tmp", "/var/tmp", "/run", "/dev", "/proc"];

type Place = "app" | "system" | null;

function placeOf(file: string): Place {
  if (file === realOrSelf(process.execPath) || appRoots().some((root) => under(file, root))) return "app";
  if (SHARED_FOLDERS.some((root) => under(file, realOrSelf(root)))) return null;
  return codeTrustProblem([file], realOrSelf(homedir())) === null ? "system" : null;
}

/** Whether a path the system reported is in a folder only the app writes. */
export const appInstalled = (path: string): boolean => under(resolve(path), realOrSelf(join(dataDir(), "tools")));

/** Whether the server may install into, or put back files in, this folder. Security: on a Cloud home only one of the app's
 * own: npm runs a package's scripts from there, and a bot could have written what lies in any other. */
export const installsInto = (folder: string): boolean => !guardsPrograms() || appInstalled(folder) || under(resolve(folder), join(dataDir(), "tools"));

/** Where a program file lives, following each link by itself: a link anyone but root or the app could change refuses the
 * whole path. Null for a file that is missing or that a bot could have written. */
export function programPlace(path: string): Place {
  if (!isAbsolute(path)) return null;
  let place: Place = null, current = path;
  for (let hop = 0; hop < 40; hop += 1) {
    let file: string, link: boolean;
    try {
      const dir = realpathSync(dirname(resolve(current)));
      file = join(dir, basename(resolve(current)));
      const stat = lstatSync(file);
      link = stat.isSymbolicLink();
      if (!link && !stat.isFile()) return null;
    } catch { return null; }
    const here = placeOf(file);
    if (!here) return null;
    place ??= here;
    if (!link) return place;
    current = resolve(dirname(file), readlinkSync(file));
  }
  return null;
}

/** Why a program someone set for an AI may not run here, or null. `names`: the engines' own program names. A bare name
 * must be one of them; a path must be a copy the app installed, or an engine of the system's. Never with arguments: a
 * shell or an interpreter is a system program too. `boxed`: helpers run in the bot box here, so an engine may also be the
 * copy its own name finds, where a vendor's installer left it in HOME: that name runs it already, and only in a box. */
export function engineProgramRefusal(cli: string, names: ReadonlySet<string>, boxed = false): string | null {
  const program = cli.trim();
  if (!guardsPrograms() || !program) return null;
  if (/[\s"'\0]/.test(program)) return PROGRAM_REFUSED;
  if (!isAbsolute(program)) return names.has(program) ? null : PROGRAM_REFUSED;
  if (boxed && names.has(basename(program)) && findCliCandidates(basename(program)).includes(program)) return null;
  const place = programPlace(program);
  return place === "app" || (place === "system" && names.has(basename(program))) ? null : PROGRAM_REFUSED;
}

/** The copies found of an engine that may be set for it: what is offered is accepted. */
export const offeredPrograms = (found: readonly string[], names: ReadonlySet<string>, boxed: boolean): string[] =>
  found.filter((path) => engineProgramRefusal(path, names, boxed) === null);

/** The program names of the engines these drivers run. */
export function engineProgramNames(drivers: ReadonlyArray<{ defaultConfig(): unknown }>): Set<string> {
  const names = new Set<string>();
  for (const driver of drivers) {
    let cli: unknown;
    try { cli = (driver.defaultConfig() as { cli?: unknown } | undefined)?.cli; } catch { continue; }
    const head = typeof cli === "string" ? splitCliString(cli)[0] : undefined;
    if (head) names.add(head);
  }
  return names;
}

/** `path` without the folders a bot can write to: HOME and everything in it but the app's own folders. */
export function hostPath(path: string = augmentedPath()): string {
  if (!guardsPrograms()) return path;
  const home = realOrSelf(homedir()), own = [...appRoots(), realOrSelf(join(dataDir(), "ssh"))], data = realOrSelf(dataDir());
  const kept = path.split(delimiter).filter((dir) => {
    if (!isAbsolute(dir)) return false;
    const full = realOrSelf(dir);
    return own.some((root) => under(full, root)) || !(under(full, home) || under(full, data) || SHARED_FOLDERS.some((root) => under(full, realOrSelf(root))));
  });
  // the server's own node runs the tools written in it
  return [...new Set([...kept, dirname(process.execPath)])].join(delimiter);
}

/** The server's own settings folder for the tools it runs, in place of the ones in HOME. */
function hostFolder(name: string): string {
  const dir = join(dataDir(), "host", name);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

/** The environment of a tool the server runs beside itself (docker, npm, the browser engine). */
export function hostEnvironment(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  if (!guardsPrograms()) return env;
  return { ...env, PATH: hostPath(env.PATH ?? augmentedPath()), DOCKER_CONFIG: hostFolder("docker") };
}

/** npm's settings on a Cloud home: its own HOME, empty files and cache, since the real HOME's could name another registry
 * or shell, or be read by a package's install script. */
export function hostNpmEnvironment(): Record<string, string> {
  if (!guardsPrograms()) return {};
  const dir = hostFolder("npm"), files = { user: join(dir, "npmrc-user"), global: join(dir, "npmrc-global") };
  for (const file of Object.values(files)) writeFileSync(file, "", { mode: 0o600 });
  return { HOME: dir, npm_config_userconfig: files.user, npm_config_globalconfig: files.global, npm_config_cache: join(dir, "cache") };
}

/** The program and environment for a start outside the box, checked at that moment. A bare name is looked up only where
 * no bot can write; a path must be the app's or the system's. */
export function hostStart(command: string, env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  if (!guardsPrograms()) return env;
  if (/[/\\]/.test(command) && existsSync(command) && !programPlace(command)) throw new ProgramRefused();
  return hostEnvironment(env);
}
