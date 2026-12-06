// Antigravity account quota through the official CLI's `agy usage --json` (Antigravity CLI 1.5.22+), on the same
// per-instance profile and sign-in file the ACP driver uses.
import { mkdir, readlink, rm, symlink } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";

import { DATA_DIR } from "../config.ts";
import { augmentedPath } from "../env-path.ts";
import { parseJson } from "../plan-usage-types.ts";
import { execCli } from "../procs.ts";
import {
  ANTIGRAVITY_APP_DATA_DIR,
  ANTIGRAVITY_CLI_TOKEN_FILE,
  ANTIGRAVITY_LEGACY_TOKEN_FILE,
  antigravityProfileAuthenticated,
  antigravityProfileDirectory,
  prepareAntigravityProfile,
  validateAntigravityRuntime,
} from "./antigravity-acp.ts";
import { compareSemver, fetchAntigravityCliRelease } from "./antigravity-release.ts";
import { installAntigravityRuntime, resolveAntigravityRuntime, type AntigravityRuntime } from "./antigravity-runtime.ts";
import { whileAntigravityCliRuns } from "./antigravity-signin.ts";
import { scheduleAntigravityTempSweep } from "./antigravity-temp.ts";

export const ANTIGRAVITY_USAGE_MIN_VERSION = "1.5.22";
const USAGE_TIMEOUT_MS = 30_000;
const USAGE_MAX_OUTPUT_BYTES = 256 * 1024;
const CLI_HOME = "cli-home";
const RUNTIME_UPDATE_RETRY_MS = 6 * 3600_000;

// 1.4.4 answers `agy usage` with `unexpected argument "usage"` (exit 2); flag parsing in 1.5.x says "flags provided but not defined".
const UNSUPPORTED_OUTPUT = /unexpected argument ["']?usage|flags? provided but not defined|unknown (?:sub)?command/iu;
// 1.5.22 without a sign-in: `Please sign in to view account usage.` (exit 1).
const SIGNED_OUT_OUTPUT = /please sign in|not signed in|sign in again|invalid_grant|unauthenticated/iu;
const RATE_LIMITED_OUTPUT = /\b429\b|resource[_ ]exhausted|too many requests|rate[- ]?limit/iu;

/** `unsupported`: no runtime, or one without `agy usage`; such an instance shows no usage at all. */
export type AntigravityUsageRead =
  | { kind: "ok"; body: unknown }
  | { kind: "unsupported" }
  | { kind: "signed-out" }
  | { kind: "rate-limited" }
  | { kind: "failed" };

export interface AntigravityUsageAccount {
  id: string;
  environment: Record<string, string | undefined>;
  cli?: string;
}

export type AntigravityUsageReader = (account: AntigravityUsageAccount) => Promise<AntigravityUsageRead>;

export interface AntigravityCliResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

export type AntigravityCliRunner = (
  executable: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; timeoutMs: number },
) => Promise<AntigravityCliResult>;

const runAntigravityCli: AntigravityCliRunner = (executable, args, options) => new Promise((resolveRun) => {
  execCli(executable, args, {
    cwd: options.cwd,
    env: options.env,
    timeout: options.timeoutMs,
    killSignal: "SIGKILL",
    maxBuffer: USAGE_MAX_OUTPUT_BYTES,
  }, (error, stdout, stderr) => {
    const code = error ? (error as NodeJS.ErrnoException & { code?: unknown }).code : 0;
    resolveRun({ exitCode: typeof code === "number" ? code : null, stdout: String(stdout ?? ""), stderr: String(stderr ?? "") });
  });
});

export function classifyAntigravityUsage(result: AntigravityCliResult): AntigravityUsageRead {
  if (result.exitCode === 0) {
    const body = parseJson(result.stdout.trim());
    return body && typeof body === "object" ? { kind: "ok", body } : { kind: "failed" };
  }
  const output = `${result.stderr}\n${result.stdout}`;
  if (UNSUPPORTED_OUTPUT.test(output)) return { kind: "unsupported" };
  if (SIGNED_OUT_OUTPUT.test(output)) return { kind: "signed-out" };
  if (RATE_LIMITED_OUTPUT.test(output)) return { kind: "rate-limited" };
  return { kind: "failed" };
}

async function linksTo(link: string, wanted: string, platform: NodeJS.Platform): Promise<boolean> {
  try {
    const current = await readlink(link);
    return platform === "win32" ? resolve(current.replace(/^\\\\\?\\/u, "")) === resolve(wanted) : current === wanted;
  } catch {
    return false;
  }
}

/** `agy usage` (1.5.22) has no --gemini-dir and ignores GEMINI_HOME: it reads `$HOME/.gemini/antigravity-cli`. This home's
 * `antigravity-cli` is a link to the profile's own app-data folder, so the CLI reads and renews the one sign-in file the
 * driver uses; no copy of the sign-in exists anywhere else. */
export async function antigravityCliHome(profileDirectory: string, platform: NodeJS.Platform = process.platform): Promise<string> {
  const home = join(profileDirectory, CLI_HOME);
  const link = join(home, ".gemini", "antigravity-cli");
  const target = join(profileDirectory, ANTIGRAVITY_APP_DATA_DIR);
  // Windows junctions take an absolute target and need no symlink privilege.
  const wanted = platform === "win32" ? target : relative(dirname(link), target);
  if (await linksTo(link, wanted, platform)) return home;
  await mkdir(dirname(link), { recursive: true, mode: 0o700 });
  await rm(link, { recursive: true, force: true });
  try {
    await symlink(wanted, link, platform === "win32" ? "junction" : "dir");
  } catch (error) {
    if (!(await linksTo(link, wanted, platform))) throw error;
  }
  return home;
}

function withHome(environment: NodeJS.ProcessEnv, home: string): NodeJS.ProcessEnv {
  const next: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(environment)) {
    const upper = key.toUpperCase();
    if (upper !== "HOME" && upper !== "USERPROFILE") next[key] = value;
  }
  return { ...next, HOME: home, USERPROFILE: home };
}

export type AntigravityRuntimeUpdater = (dataDir: string) => Promise<AntigravityRuntime | null>;

/** The managed runtime runs with AGY_CLI_DISABLE_AUTO_UPDATE, so it stays at the version Connect installed: one older
 * than `agy usage` moves to Google's current release through the same checked install, when that release has it. */
export function managedRuntimeUpdater(deps: {
  fetchRelease?: typeof fetchAntigravityCliRelease;
  install?: typeof installAntigravityRuntime;
} = {}): AntigravityRuntimeUpdater {
  const fetchRelease = deps.fetchRelease ?? fetchAntigravityCliRelease;
  const install = deps.install ?? installAntigravityRuntime;
  return async (dataDir) => {
    const asset = await fetchRelease();
    if (!asset || compareSemver(asset.version, ANTIGRAVITY_USAGE_MIN_VERSION) < 0) return null;
    return install({ baseDir: dataDir, asset, validate: validateAntigravityRuntime });
  };
}

const runtimeUpdateAttempts = new Map<string, number>();

function startRuntimeUpdate(dataDir: string, update: AntigravityRuntimeUpdater): void {
  const now = Date.now();
  const last = runtimeUpdateAttempts.get(dataDir);
  if (last !== undefined && now - last < RUNTIME_UPDATE_RETRY_MS) return;
  runtimeUpdateAttempts.set(dataDir, now);
  void update(dataDir).then(
    (installed) => {
      if (installed) console.warn(`antigravity: runtime updated to ${installed.version ?? "the current release"} so usage limits can be read`);
    },
    (error: unknown) => {
      console.warn(`antigravity: runtime update for usage limits failed: ${error instanceof Error ? error.message : String(error)}`);
    },
  );
}

export interface AntigravityUsageReaderOptions {
  env?: NodeJS.ProcessEnv;
  dataDir?: string;
  platform?: NodeJS.Platform;
  timeoutMs?: number;
  resolveRuntime?: (binaryPath: string | undefined, env: NodeJS.ProcessEnv, baseDir: string) => Promise<AntigravityRuntime>;
  run?: AntigravityCliRunner;
  updateRuntime?: AntigravityRuntimeUpdater;
}

export function createAntigravityUsageReader(options: AntigravityUsageReaderOptions = {}): AntigravityUsageReader {
  const dataDir = options.dataDir ?? DATA_DIR;
  const platform = options.platform ?? process.platform;
  const resolveRuntime = options.resolveRuntime ?? resolveAntigravityRuntime;
  const run = options.run ?? runAntigravityCli;
  const timeoutMs = options.timeoutMs ?? USAGE_TIMEOUT_MS;
  const updateRuntime = options.updateRuntime ?? managedRuntimeUpdater();
  const reading = new Map<string, Promise<AntigravityUsageRead>>();

  const read = async (account: AntigravityUsageAccount): Promise<AntigravityUsageRead> => {
    const directory = antigravityProfileDirectory(account.id, dataDir);
    const tokenPath = join(directory, ANTIGRAVITY_APP_DATA_DIR, ANTIGRAVITY_CLI_TOKEN_FILE);
    const legacyTokenPath = join(directory, ANTIGRAVITY_APP_DATA_DIR, ANTIGRAVITY_LEGACY_TOKEN_FILE);
    if (!(await antigravityProfileAuthenticated({ tokenPath, legacyTokenPath }))) return { kind: "signed-out" };

    const environment: NodeJS.ProcessEnv = { ...(options.env ?? process.env), ...account.environment, PATH: augmentedPath() };
    let runtime: AntigravityRuntime;
    try {
      runtime = await resolveRuntime(account.cli, environment, dataDir);
    } catch {
      return { kind: "unsupported" };
    }
    if (runtime.version && compareSemver(runtime.version, ANTIGRAVITY_USAGE_MIN_VERSION) < 0) {
      if (runtime.source === "managed") startRuntimeUpdate(dataDir, updateRuntime);
      return { kind: "unsupported" };
    }

    const profile = await prepareAntigravityProfile({ instanceId: account.id, runtime, baseEnv: environment, baseDir: dataDir, platform });
    if (profile.tempDirectory) scheduleAntigravityTempSweep(account.id, { dataDir });
    const home = await antigravityCliHome(profile.directory, platform);
    const result = await whileAntigravityCliRuns(profile.tokenPath, () =>
      run(runtime.executablePath, ["usage", "--json"], { cwd: home, env: withHome(profile.environment, home), timeoutMs }));
    const outcome = classifyAntigravityUsage(result);
    if (outcome.kind === "failed") console.warn(`antigravity: usage read failed (exit ${result.exitCode ?? "none"})`);
    return outcome;
  };

  return (account) => {
    const running = reading.get(account.id);
    if (running) return running;
    const next = read(account)
      .catch((error: unknown): AntigravityUsageRead => {
        console.warn(`antigravity: usage read failed: ${error instanceof Error ? error.message : String(error)}`);
        return { kind: "failed" };
      })
      .finally(() => reading.delete(account.id));
    reading.set(account.id, next);
    return next;
  };
}
