// Reads Antigravity account quota through Google's official `agy usage --json` subcommand (CLI 1.5.22+).
//
// Private usage-home isolation and `agy usage --json` probe behavior adapted from pingdotgg/t3code
// (MIT License, Copyright (c) 2026 T3 Tools Inc., full text in third_party/t3-code/LICENSE):
// apps/server/src/provider/antigravityUsageLimits.ts and antigravityAuthSupport.ts.
import { chmod, copyFile, mkdir, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { DATA_DIR, stripWorkspaceCredentialEnv } from "../config.ts";
import { parseAntigravityCliUsage } from "../plan-usage-parsers.ts";
import { parseJson, type AntigravityUsageOutcome, type AntigravityUsageProbe, type PlanAccount } from "../plan-usage-types.ts";
import { killCliTree, spawnCli } from "../procs.ts";
import {
  ANTIGRAVITY_APP_DATA_DIR,
  ANTIGRAVITY_CLI_TOKEN_FILE,
  ANTIGRAVITY_LEGACY_TOKEN_FILE,
  antigravityProfileDirectory,
  antigravityUsageHome,
  antigravityUsageTokenPath,
  isRemovedAntigravityEnvKey,
  resolveLinuxCaBundle,
} from "./antigravity-acp.ts";
import { compareSemver } from "./antigravity-release.ts";
import { AntigravitySetupError, resolveAntigravityRuntime, type AntigravityRuntime } from "./antigravity-runtime.ts";
import { ensureAntigravitySignIn, withAntigravitySignInGate } from "./antigravity-signin.ts";
import { antigravityTempDir, scheduleAntigravityTempSweep, setAntigravityTempEnvironment } from "./antigravity-temp.ts";

/** First Antigravity CLI release with the `agy usage` subcommand. */
export const ANTIGRAVITY_USAGE_MIN_VERSION = "1.5.22";
export const ANTIGRAVITY_USAGE_UPDATE_MESSAGE =
  `Update Antigravity to ${ANTIGRAVITY_USAGE_MIN_VERSION} or newer to see usage limits.`;
/** Launching `agy` unpacks ~1 GB on Windows, so routine usage polls reuse recent readings. */
export const ANTIGRAVITY_USAGE_CACHE_MS = 5 * 60_000;

const USAGE_TIMEOUT_MS = 30_000;
const USAGE_MAX_STDOUT_BYTES = 256 * 1024;
const USAGE_MAX_STDERR_BYTES = 16 * 1024;
const TOKEN_MAX_BYTES = 1_000_000;

const SIGN_IN_MESSAGE = "Sign in again in Antigravity";
const COULD_NOT_REACH_MESSAGE = "Could not reach Antigravity";
const UNEXPECTED_MESSAGE = "Antigravity returned an unexpected usage response";
const RATE_LIMITED_MESSAGE = "Antigravity is temporarily limiting usage checks. Trying again soon.";

const UNSUPPORTED_USAGE_PATTERN = /unexpected argument ["']?usage["']?|unknown command ["']?usage["']?/iu;
const AUTH_ERROR_PATTERN = /please sign in|authentication required|not signed in|sign in again|invalid_grant/iu;
const RATE_LIMIT_PATTERN = /\b429\b|too many requests|rate[- ]?limit/iu;

export interface AntigravityUsageCommandResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export type AntigravityUsageCommandRunner = (input: {
  executablePath: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
}) => Promise<AntigravityUsageCommandResult>;

/** `agy usage` ignores `GEMINI_HOME` and reads `$HOME/.gemini`, so each profile runs in a private home. */
export function antigravityUsageEnvironment(
  baseEnv: NodeJS.ProcessEnv,
  usageHome: string,
  options: { platform?: NodeJS.Platform; tempDirectory?: string } = {},
): NodeJS.ProcessEnv {
  const platform = options.platform ?? process.platform;
  const environment: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    const upper = key.toUpperCase();
    if (upper === "HOME" || upper === "USERPROFILE") continue;
    if (!isRemovedAntigravityEnvKey(key)) environment[key] = value;
  }
  stripWorkspaceCredentialEnv(environment);
  const caBundlePath = resolveLinuxCaBundle(baseEnv, platform);
  Object.assign(environment, {
    ...(caBundlePath ? { SSL_CERT_FILE: caBundlePath } : {}),
    HOME: usageHome,
    USERPROFILE: usageHome,
    // Keep `agy usage` on the staged per-profile token file instead of the shared OS keyring entry.
    SSH_CONNECTION: baseEnv.SSH_CONNECTION || "127.0.0.1 0 127.0.0.1 0",
    AGY_ACP_FORCE_FILE_STORAGE: "1",
    AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1",
    AGY_CLI_DISABLE_AUTO_UPDATE: "1",
  });
  if (platform === "win32" && options.tempDirectory) {
    setAntigravityTempEnvironment(environment, options.tempDirectory, "win32");
  }
  return environment;
}

function appendCapped(chunks: Buffer[], totalBytes: number, chunk: Buffer, maxBytes: number): number {
  const remaining = maxBytes - totalBytes;
  if (remaining <= 0) return totalBytes;
  const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
  chunks.push(slice);
  return totalBytes + slice.length;
}

export function runAntigravityUsageCommand(input: {
  executablePath: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
}): Promise<AntigravityUsageCommandResult> {
  return new Promise((resolveRun) => {
    let settled = false;
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: AntigravityUsageCommandResult) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolveRun(result);
    };
    let child: ReturnType<typeof spawnCli>;
    try {
      child = spawnCli(input.executablePath, input.args, {
        cwd: input.cwd,
        env: input.env,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      finish({
        exitCode: null,
        stdout: "",
        stderr: error instanceof Error ? error.message : String(error),
        timedOut: false,
      });
      return;
    }
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    child.stdout?.on("data", (chunk: Buffer) => {
      stdoutBytes = appendCapped(stdoutChunks, stdoutBytes, chunk, USAGE_MAX_STDOUT_BYTES);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrBytes = appendCapped(stderrChunks, stderrBytes, chunk, USAGE_MAX_STDERR_BYTES);
    });
    timer = setTimeout(() => {
      timedOut = true;
      void killCliTree(child, 0).finally(() => {
        finish({
          exitCode: null,
          stdout: Buffer.concat(stdoutChunks).toString("utf8"),
          stderr: Buffer.concat(stderrChunks).toString("utf8"),
          timedOut: true,
        });
      });
    }, input.timeoutMs);
    timer.unref?.();
    child.once("error", (error) => {
      finish({
        exitCode: null,
        stdout: Buffer.concat(stdoutChunks).toString("utf8"),
        stderr: Buffer.concat(stderrChunks).toString("utf8") || error.message,
        timedOut,
      });
    });
    child.once("close", (code) => {
      finish({
        exitCode: code,
        stdout: Buffer.concat(stdoutChunks).toString("utf8"),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
        timedOut,
      });
    });
  });
}

async function readableTokenFile(path: string): Promise<boolean> {
  try {
    const info = await stat(path);
    return info.isFile() && info.size > 0 && info.size <= TOKEN_MAX_BYTES;
  } catch {
    return false;
  }
}

async function resolveProfileToken(
  account: PlanAccount,
  dataDir: string,
): Promise<{ profileDir: string; tokenPath: string | null }> {
  const customHome = account.environment.GEMINI_HOME?.trim();
  const profileDir = resolve(customHome || antigravityProfileDirectory(account.id, dataDir));
  const primaryToken = join(profileDir, ANTIGRAVITY_APP_DATA_DIR, ANTIGRAVITY_CLI_TOKEN_FILE);
  const legacyToken = join(profileDir, ANTIGRAVITY_APP_DATA_DIR, ANTIGRAVITY_LEGACY_TOKEN_FILE);
  await ensureAntigravitySignIn({ tokenPath: primaryToken, legacyTokenPath: legacyToken }).catch(() => "none");
  const candidates = customHome
    ? [primaryToken, legacyToken, join(profileDir, "jetski-standalone-oauth-token")]
    : [primaryToken, legacyToken];
  for (const candidate of candidates) {
    if (await readableTokenFile(candidate)) return { profileDir, tokenPath: candidate };
  }
  return { profileDir, tokenPath: null };
}

function classifyCliFailure(result: AntigravityUsageCommandResult): AntigravityUsageOutcome {
  const combined = `${result.stderr}\n${result.stdout}`;
  if (UNSUPPORTED_USAGE_PATTERN.test(combined)) {
    return { kind: "other", error: ANTIGRAVITY_USAGE_UPDATE_MESSAGE };
  }
  if (AUTH_ERROR_PATTERN.test(combined)) {
    return { kind: "auth", error: SIGN_IN_MESSAGE };
  }
  if (RATE_LIMIT_PATTERN.test(combined)) {
    return { kind: "rate_limit", error: RATE_LIMITED_MESSAGE };
  }
  if (result.timedOut || result.exitCode !== 0) {
    return { kind: "transient", error: COULD_NOT_REACH_MESSAGE };
  }
  return { kind: "other", error: UNEXPECTED_MESSAGE };
}

export function createAntigravityUsageProbe(options: {
  env?: NodeJS.ProcessEnv;
  dataDir?: string;
  platform?: NodeJS.Platform;
  resolveRuntime?: (binaryPath: string | undefined, env: NodeJS.ProcessEnv, baseDir: string) => Promise<AntigravityRuntime>;
  runCommand?: AntigravityUsageCommandRunner;
} = {}): AntigravityUsageProbe {
  const baseEnv = options.env ?? process.env;
  const dataDir = options.dataDir ?? DATA_DIR;
  const platform = options.platform ?? process.platform;
  const resolveRuntime = options.resolveRuntime ?? resolveAntigravityRuntime;
  const runCommand = options.runCommand ?? runAntigravityUsageCommand;

  return async (account, callOptions): Promise<AntigravityUsageOutcome> => {
    const { profileDir, tokenPath } = await resolveProfileToken(account, dataDir);
    const usageHome = antigravityUsageHome(profileDir);
    const usageTokenPath = antigravityUsageTokenPath(profileDir);

    if (!tokenPath) {
      await rm(usageTokenPath, { force: true }).catch(() => {});
      return { kind: "auth", error: SIGN_IN_MESSAGE };
    }

    const mergedEnv: NodeJS.ProcessEnv = { ...baseEnv, ...account.environment };
    let runtime: AntigravityRuntime;
    try {
      runtime = await resolveRuntime(account.cli, mergedEnv, dataDir);
    } catch (error) {
      if (error instanceof AntigravitySetupError) {
        return { kind: "other", error: error.message };
      }
      return { kind: "transient", error: COULD_NOT_REACH_MESSAGE };
    }

    if (runtime.version !== null && compareSemver(runtime.version, ANTIGRAVITY_USAGE_MIN_VERSION) < 0) {
      return { kind: "other", error: ANTIGRAVITY_USAGE_UPDATE_MESSAGE };
    }

    try {
      await withAntigravitySignInGate(tokenPath, async () => {
        await mkdir(dirname(usageTokenPath), { recursive: true, mode: 0o700 });
        await copyFile(tokenPath, usageTokenPath);
        if (platform !== "win32") await chmod(usageTokenPath, 0o600);
      });
    } catch {
      return { kind: "transient", error: COULD_NOT_REACH_MESSAGE };
    }

    let tempDirectory: string | undefined;
    if (platform === "win32") {
      tempDirectory = resolve(antigravityTempDir(dataDir, account.id));
      await mkdir(tempDirectory, { recursive: true }).catch(() => {});
      scheduleAntigravityTempSweep(account.id, { dataDir });
    }

    const result = await runCommand({
      executablePath: runtime.executablePath,
      args: ["usage", "--json"],
      cwd: usageHome,
      env: antigravityUsageEnvironment(mergedEnv, usageHome, { platform, tempDirectory }),
      timeoutMs: callOptions?.timeoutMs ?? USAGE_TIMEOUT_MS,
    });

    if (result.timedOut || result.exitCode !== 0) {
      return classifyCliFailure(result);
    }

    const parsed = parseAntigravityCliUsage(parseJson(result.stdout.trim()));
    if (parsed) return { kind: "ok", windows: parsed };
    return classifyCliFailure(result);
  };
}
