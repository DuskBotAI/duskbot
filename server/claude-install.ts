// Which copy of Claude Code a bare `claude` runs, who put it there, and whether this process may replace it.
import { accessSync, constants, existsSync, realpathSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join, sep } from "node:path";

import { findCliCandidates } from "./env-path.ts";
import { installsInto } from "./host-programs.ts";

/** Claude Code's npm package: the one ClaudeDriver's install descriptor names. */
export const CLAUDE_CODE_PACKAGE = "@anthropic-ai/claude-code";

/** Folders in which an update keeps what was in use until its successor has proved itself. */
export const KEPT_COPY = ".dusk-before-";

export interface ClaudeInstall {
  /** The program a turn starts; null for a wrapper command or a name found nowhere. */
  path: string | null;
  /** The npm folder that holds it, when npm installed it. */
  npmPrefix: string | null;
  /** This process may replace the npm copy. */
  writable: boolean;
  /** Other copies of the same name further down PATH. */
  others: string[];
}

function mayWrite(path: string): boolean {
  try {
    accessSync(path, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function npmPrefixOf(path: string, platform: NodeJS.Platform): string | null {
  if (platform === "win32") {
    const dir = dirname(path);
    return existsSync(join(dir, "node_modules", ...CLAUDE_CODE_PACKAGE.split("/"))) ? dir : null;
  }
  let real: string;
  try { real = realpathSync(path); } catch { return null; }
  const modules = join(sep, "lib", "node_modules", sep), at = real.indexOf(modules), inside = real.slice(at + modules.length);
  // the second is where an update keeps the copy before, which may have to run from there for a while
  return at > 0 && (inside.startsWith(join(CLAUDE_CODE_PACKAGE, sep)) || inside.startsWith(KEPT_COPY)) ? real.slice(0, at) : null;
}

export function claudeInstall(cli: string, platform: NodeJS.Platform = process.platform): ClaudeInstall {
  const [path, ...others] = findCliCandidates(cli);
  if (!path || !existsSync(path)) return { path: null, npmPrefix: null, writable: false, others: [] };
  const npmPrefix = npmPrefixOf(path, platform);
  const modules = npmPrefix && (platform === "win32" ? join(npmPrefix, "node_modules") : join(npmPrefix, "lib", "node_modules"));
  const writable = npmPrefix !== null && modules !== null && installsInto(npmPrefix)
    && [modules, join(modules, dirname(CLAUDE_CODE_PACKAGE)), join(modules, CLAUDE_CODE_PACKAGE), dirname(path)].every((dir) => mayWrite(dir) || !existsSync(dir));
  return { path, npmPrefix, writable, others };
}

/** One name for one copy: `claude`, its full path and a link to it are the same, and on Windows so are the three commands npm
 * writes for it, in any case. A wrapper stands for itself. */
export function claudeCopy(cli: string, platform: NodeJS.Platform = process.platform): string {
  const path = findCliCandidates(cli)[0];
  if (!path) return cli;
  if (platform === "win32") {
    const prefix = npmPrefixOf(path, platform);
    if (prefix) return join(prefix, "node_modules", CLAUDE_CODE_PACKAGE).toLowerCase();
  }
  try { return platform === "win32" ? realpathSync.native(path).toLowerCase() : realpathSync(path); } catch { return cli; }
}

const shellWord = (word: string) => /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`;

/** The account to run a command as when dusk bot is a system service: the person signs in to that server as someone else. */
function serviceUser(env: NodeJS.ProcessEnv = process.env): string | null {
  // systemd sets INVOCATION_ID for every unit it starts
  if (process.platform !== "linux" || !env.INVOCATION_ID) return null;
  try {
    const { username, uid } = userInfo();
    return uid === 0 ? null : username;
  } catch {
    return null;
  }
}

/** One command that updates this copy, for a person to paste into a terminal on the computer that runs dusk bot. */
export function claudeUpdateCommand(cli: string, install: ClaudeInstall, user: string | null = serviceUser()): string {
  const asUser = user ? `sudo -u ${shellWord(user)} -H ` : "";
  if (install.npmPrefix) {
    const npm = `npm install -g --prefix ${shellWord(install.npmPrefix)} ${CLAUDE_CODE_PACKAGE}@latest`;
    return `${install.writable ? asUser : process.platform === "win32" ? "" : "sudo "}${npm}`;
  }
  return `${asUser}${install.path ? shellWord(install.path) : cli} update`;
}
