import type { ExecFileOptions } from "node:child_process";
import { readlinkSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { dirname } from "node:path";

import { CLAUDE_CODE_PACKAGE, claudeInstall, claudeUpdateCommand, type ClaudeInstall } from "./claude-install.ts";
import { parseClaudeCliVersion } from "./drivers/claude-cli-version.ts";
import { claudeStartFailure } from "./drivers/claude-cli-models.ts";
import { versionAtLeast } from "./drivers/acp/version-probe.ts";
import { enginesBinDir, enginesPrefix, npmLatest, recoverClaude, registerEnginesBinDir, replaceNpmPackage } from "./engine-install.ts";
import { augmentedPath, findCliCandidates, resetPathCache } from "./env-path.ts";
import { guardsPrograms, programPlace } from "./host-programs.ts";
import type { ProgressSink } from "./install-progress.ts";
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

type Accept = (version: string) => boolean;

export interface ClaudeUpdateTools {
  owns: (cli: string) => boolean;
  /** npm's newest release, null when it cannot say. */
  latest: (env: NodeJS.ProcessEnv) => Promise<string | null>;
  /** Puts a newer Claude Code in the app's own folder, ahead of every other copy on PATH. */
  reinstall: (env: NodeJS.ProcessEnv, accept: Accept) => Promise<void>;
  updateNpm: (prefix: string, env: NodeJS.ProcessEnv, accept: Accept) => Promise<void>;
  install: (cli: string) => ClaudeInstall;
  /** Why a Claude that answers `--version` still cannot start, null when it can. */
  startFailure: (cli: string, env: NodeJS.ProcessEnv, version: string) => Promise<string | null>;
  /** Finishes a swap that was stopped half way, so there is a copy to update. */
  recover: (cli: string, env: NodeJS.ProcessEnv) => Promise<unknown>;
  log: (line: string) => void;
}

const defaultTools = (onProgress?: ProgressSink): ClaudeUpdateTools => ({
  owns: (cli) => isAppInstalledClaude(cli),
  latest: (env) => npmLatest(CLAUDE_CODE_PACKAGE, env),
  reinstall: async (env, accept) => {
    await replaceNpmPackage(enginesPrefix(), CLAUDE_CODE_PACKAGE, { cli: "claude", env, accept, onProgress });
    registerEnginesBinDir();
  },
  updateNpm: (prefix, env, accept) => replaceNpmPackage(prefix, CLAUDE_CODE_PACKAGE, { cli: "claude", env, accept, onProgress }),
  install: (cli) => claudeInstall(cli),
  startFailure: claudeStartFailure,
  recover: recoverClaude,
  log: (line) => console.warn(line),
});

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
const CURRENT = /\bup to date\b/i;
const NOT_ALLOWED = /\bpermissions?\b|\bEACCES\b|\bEPERM\b|\bEROFS\b|isn't writable|not writable|read-only/i;

function newer(after: string, before: string): boolean {
  const [have, had] = [parseClaudeCliVersion(after), parseClaudeCliVersion(before)];
  return have && had ? !versionAtLeast(had, have) : after !== before;
}

/** Updates the copy a bot's turn runs and proves it: the version is read again from that same command, and only a newer one,
 * or an updater that says it is current, counts. A copy this account may not replace is left alone; for plain `claude` the
 * app's own then takes its place. The caller owns the environment, so credentials are stripped before anything launches. */
export async function updateClaudeCli(
  cli: string,
  env: NodeJS.ProcessEnv,
  execute: ExecCli = execCli,
  overrides: Partial<ClaudeUpdateTools> & { onProgress?: ProgressSink } = {},
): Promise<{ version: string }> {
  const tools = { ...defaultTools(overrides.onProgress), ...overrides };
  const readVersion = async (path = env.PATH): Promise<string | null> => {
    const ran = await run(execute, cli, ["--version"], { env: { ...env, PATH: path }, timeout: 10_000, killSignal: "SIGKILL", maxBuffer: 64 * 1024 });
    return ran.error ? null : ran.stdout.trim().split("\n")[0] || null;
  };
  await tools.recover(cli, env);
  const install = tools.install(cli), before = await readVersion(), causes: string[] = [];
  let command = claudeUpdateCommand(cli, install), after = before, current = false, notAllowed = false;

  /** Whether the copy bots run is the newest now. */
  const reached = async (): Promise<boolean> => {
    resetPathCache();
    after = await readVersion(augmentedPath());
    return after !== null && (before === null || current || newer(after, before));
  };
  const attempt = async (what: string, work: (accept: Accept) => Promise<void>): Promise<boolean> => {
    try {
      await work((version) => {
        const better = before === null || newer(version, before);
        if (!better) current = true;
        return better;
      });
      return await reached();
    } catch (error) {
      causes.push(`${what}: ${text(error)}`);
      if (NOT_ALLOWED.test(text(error))) notAllowed = true;
      await reached();
      return false;
    }
  };

  const owned = tools.owns(cli);
  if (owned || install.npmPrefix) {
    const latest = before && await tools.latest(env);
    if (latest && !newer(latest, before)) return { version: before };
    if (owned) {
      if (await attempt("the app's own copy", (accept) => tools.reinstall(env, accept))) return { version: after! };
    } else if (!install.writable) {
      notAllowed = true;
      causes.push(`${install.npmPrefix} belongs to another account`);
    } else if (await attempt(`npm in ${install.npmPrefix}`, (accept) => tools.updateNpm(install.npmPrefix!, env, accept))) return { version: after! };
  } else if (cli.trim() === "claude" && guardsPrograms() && install.path && !programPlace(install.path)) {
    // security: a bot could have written this copy, so it is neither updated nor kept as the one to go back to
    notAllowed = true;
    causes.push(`${install.path} is in a folder bots can write`);
  } else {
    // security: on a Cloud home the link is a bot's to write too, and putting it back would write where it leads
    const link = guardsPrograms() ? null : linkOf(install.path);
    const ran = await run(execute, cli, ["update"], { env, timeout: 180_000, killSignal: "SIGKILL", maxBuffer: 1024 * 1024 });
    const said = `${ran.stdout}\n${ran.stderr}`, wanted = OFFERED.exec(ran.stdout)?.[1];
    current = !ran.error && CURRENT.test(ran.stdout);
    if (ran.error) causes.push(`claude update: ${text(ran.error)}\n${said}`);
    let works = await reached();
    // a wrapper may need more of its person than this question gives it, so only an install that is a link is asked
    if (link && after !== null && after !== before) {
      const failure = await tools.startFailure(cli, { ...env, PATH: augmentedPath() }, after);
      if (failure) {
        causes.push(failure);
        works = false;
        after = null;
      }
    }
    if (works && !ran.error) return { version: after! };
    if (after === null && before !== null && link) {
      link.restore();
      causes.push("the updated copy did not start, so the one before is back");
      await reached();
    }
    const managed = PACKAGE_MANAGER.exec(said)?.[1];
    if (managed) {
      command = managed;
      return fail();
    }
    if (!ran.error) causes.push(wanted ? `the updater said ${wanted}, but ${install.path ?? cli} is still ${after}` : `the updater changed nothing: ${said}`);
    // It went into another copy, or this account may not write here: neither gets better by trying again.
    notAllowed = NOT_ALLOWED.test(causes.join("\n")) || Boolean(!ran.error && wanted && after && newer(wanted, after));
  }
  // Only plain `claude` is looked up on PATH, where the app's copy comes first; any other name or path is somebody's choice.
  if (cli.trim() === "claude" && !owned && (notAllowed || before === null)) {
    current = false;
    if (await attempt("the app's own copy", (accept) => tools.reinstall(env, accept))) {
      if (!current) tools.log(`[engines] Claude Code: ${install.path ?? cli} could not be updated, so the app's own copy (${after}) is used now. ${detail()}`);
      return { version: after! };
    }
  }
  return fail();

  function detail(): string {
    return redactSecretsInText(causes.join("; ").replace(/\s+/g, " ").trim()).slice(0, 1500);
  }
  function fail(): never {
    tools.log(`[engines] Claude Code update failed (runs ${install.path ?? cli}, ${before ?? "version unknown"} before, ${after ?? "does not start"} now${install.others.length ? `; other copies: ${install.others.join(", ")}` : ""}): ${detail() || `run ${command}`}`);
    const version = parseClaudeCliVersion(after)?.join(".");
    throw new ClaudeUpdateError(
      `Claude could not be updated here${version ? ` and is still version ${version}` : ""}. Run the command below on the computer that runs dusk bot, then try again.`,
      command,
    );
  }
}

/** The native installer's `claude` is a link to one version among several it keeps. */
function linkOf(path: string | null): { restore(): void } | null {
  if (!path) return null;
  try {
    const target = readlinkSync(path);
    return { restore() { const next = `${path}.dusk-${process.pid}`; try { rmSync(next, { force: true }); symlinkSync(target, next); renameSync(next, path); } catch {} } };
  } catch {
    return null;
  }
}
