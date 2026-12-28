import type { ExecFileOptions } from "node:child_process";
import { dirname } from "node:path";

import { CLAUDE_CODE_PACKAGE, claudeInstall, claudeUpdateCommand, type ClaudeInstall } from "./claude-install.ts";
import { parseClaudeCliVersion } from "./drivers/claude-cli-version.ts";
import { versionAtLeast } from "./drivers/acp/version-probe.ts";
import { enginesBinDir, installNpmEngine, updateNpmPackageIn } from "./engine-install.ts";
import { augmentedPath, findCliCandidates, resetPathCache } from "./env-path.ts";
import { execCli } from "./procs.ts";
import { redactSecretsInText } from "./redact.ts";

export { CLAUDE_CODE_PACKAGE } from "./claude-install.ts";

type ExecCli = (
  cli: string,
  args: string[],
  options: ExecFileOptions,
  callback: (error: Error | null, stdout: string, stderr?: string) => void,
) => void;

/** The copy Settings installed into the app's npm prefix shadows every other on PATH. A configured path or wrapper is
 * never the app's copy. */
export function isAppInstalledClaude(cli: string, binDir: string = enginesBinDir()): boolean {
  const resolved = findCliCandidates(cli)[0];
  return resolved !== undefined && dirname(resolved) === binDir;
}

export interface ClaudeUpdateTools {
  owns: (cli: string) => boolean;
  /** Puts the newest Claude Code in the app's own folder, ahead of every other copy on PATH. */
  reinstall: (cli: string, env: NodeJS.ProcessEnv) => Promise<void>;
  updateNpm: (prefix: string, env: NodeJS.ProcessEnv) => Promise<void>;
  install: (cli: string) => ClaudeInstall;
  log: (line: string) => void;
}

const defaultTools: ClaudeUpdateTools = {
  owns: (cli) => isAppInstalledClaude(cli),
  reinstall: (cli, env) => installNpmEngine(CLAUDE_CODE_PACKAGE, { cli, env }),
  updateNpm: (prefix, env) => updateNpmPackageIn(prefix, CLAUDE_CODE_PACKAGE, { env }),
  install: (cli) => claudeInstall(cli),
  log: (line) => console.warn(line),
};

/** `message` is one plain sentence for the person, `command` what they can run themselves; the raw cause is logged. */
export class ClaudeUpdateError extends Error {
  readonly command: string;
  constructor(message: string, command: string) {
    super(message);
    this.command = command;
  }
}

interface Ran { error: Error | null; stdout: string; stderr: string }

const run = (execute: ExecCli, cli: string, args: string[], options: ExecFileOptions): Promise<Ran> =>
  new Promise((resolve) => execute(cli, args, options, (error, stdout, stderr) => {
    const own = (error as { stderr?: unknown } | null)?.stderr;
    resolve({ error, stdout: String(stdout ?? ""), stderr: String(stderr || own || "") });
  }));

const text = (error: unknown) => error instanceof Error ? error.message : String(error);

/** What `claude update` (2.1.314 and 2.1.358) says it set out to install. */
const OFFERED = /(?:New version available:|Update available:.*?(?:→|->)|to version)\s*v?(\d+\.\d+\.\d+)/;
/** Homebrew and WinGet copies are only told which command to run. */
const PACKAGE_MANAGER = /\b((?:brew|winget) upgrade [\w.@/-]+)/;

/** Updates the copy a bot's turn runs and proves it: the version is read again from that same command, so an updater that
 * changed another copy is a failure here, not a success. A copy this account may not replace is left alone and the app's
 * own takes its place. The caller owns the environment, so credentials are stripped before anything launches. */
export async function updateClaudeCli(
  cli: string,
  env: NodeJS.ProcessEnv,
  execute: ExecCli = execCli,
  overrides: Partial<ClaudeUpdateTools> = {},
): Promise<{ version: string }> {
  const tools = { ...defaultTools, ...overrides };
  const readVersion = async (path = env.PATH): Promise<string | null> => {
    const ran = await run(execute, cli, ["--version"], { env: { ...env, PATH: path }, timeout: 10_000, killSignal: "SIGKILL", maxBuffer: 64 * 1024 });
    return ran.error ? null : ran.stdout.trim().split("\n")[0] || null;
  };
  const install = tools.install(cli);
  const before = await readVersion();
  const causes: string[] = [];
  let command = claudeUpdateCommand(cli, install);

  const attempt = async (what: string, work: () => Promise<void>): Promise<boolean> => {
    try {
      await work();
      return true;
    } catch (error) {
      causes.push(`${what}: ${text(error)}`);
      return false;
    }
  };
  /** A bare name is looked up again at each start, so the app's copy can take over; a path the person set cannot move. */
  const appCopyCanTakeOver = !/[/\\\s]/.test(cli);
  const useAppCopy = () => attempt("the app's own copy", () => tools.reinstall(cli, env));

  let wanted: string | null = null;
  let done = false;
  if (tools.owns(cli)) {
    done = await useAppCopy();
  } else if (install.npmPrefix) {
    if (install.writable) done = await attempt(`npm in ${install.npmPrefix}`, () => tools.updateNpm(install.npmPrefix!, env));
    else causes.push(`${install.npmPrefix} belongs to another account`);
  } else {
    const ran = await run(execute, cli, ["update"], { env, timeout: 180_000, killSignal: "SIGKILL", maxBuffer: 1024 * 1024 });
    wanted = OFFERED.exec(ran.stdout)?.[1] ?? null;
    const managed = PACKAGE_MANAGER.exec(`${ran.stdout}\n${ran.stderr}`)?.[1];
    if (managed) command = managed;
    done = !ran.error;
    if (ran.error) causes.push(`claude update: ${text(ran.error)}\n${ran.stdout}\n${ran.stderr}`);
    if (managed && wanted) return fail();
  }

  const reached = async (): Promise<string | null> => {
    resetPathCache();
    const after = await readVersion(augmentedPath());
    if (!after) {
      causes.push("the updated copy does not answer --version");
      return null;
    }
    const [have, want] = [parseClaudeCliVersion(after), parseClaudeCliVersion(wanted)];
    if (have && want && !versionAtLeast(have, want)) {
      causes.push(`the updater said ${wanted}, but ${install.path ?? cli} is still ${after}`);
      return null;
    }
    return after;
  };

  if (done) {
    const version = await reached();
    if (version) return { version };
  }
  if (appCopyCanTakeOver && !tools.owns(cli) && await useAppCopy()) {
    wanted = null;
    const version = await reached();
    if (version) {
      tools.log(`[engines] Claude Code: ${install.path ?? cli} could not be updated, so the app's own copy (${version}) is used now. ${detail()}`);
      return { version };
    }
  }
  return fail();

  function detail(): string {
    return redactSecretsInText(causes.join("; ").replace(/\s+/g, " ").trim()).slice(0, 1500);
  }
  function fail(): never {
    tools.log(`[engines] Claude Code update failed (runs ${install.path ?? cli}, ${before ?? "version unknown"}${install.others.length ? `; other copies: ${install.others.join(", ")}` : ""}): ${detail() || `run ${command}`}`);
    const version = parseClaudeCliVersion(before)?.join(".");
    throw new ClaudeUpdateError(
      `Claude could not be updated here${version ? ` and is still version ${version}` : ""}. Run the command below on the computer that runs dusk bot, then try again.`,
      command,
    );
  }
}
