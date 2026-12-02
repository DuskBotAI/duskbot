import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PlanAccount } from "../plan-usage-types.ts";
import {
  ANTIGRAVITY_APP_DATA_DIR,
  ANTIGRAVITY_CLI_TOKEN_FILE,
  antigravityProfileDirectory,
  antigravityUsageHome,
  antigravityUsageTokenPath,
} from "./antigravity-acp.ts";
import { AntigravitySetupError, type AntigravityRuntime } from "./antigravity-runtime.ts";
import {
  ANTIGRAVITY_USAGE_UPDATE_MESSAGE,
  antigravityUsageEnvironment,
  createAntigravityUsageProbe,
  type AntigravityUsageCommandRunner,
} from "./antigravity-usage.ts";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function account(overrides: Partial<PlanAccount> = {}): PlanAccount {
  return {
    id: "antigravity",
    name: "Antigravity",
    driver: "antigravity",
    environment: {},
    ...overrides,
  };
}

function writeFakeCli(dir: string, scriptBody: string): string {
  const scriptPath = join(dir, "fake-agy.mjs");
  writeFileSync(scriptPath, `#!/usr/bin/env node\n${scriptBody}`, "utf8");
  if (process.platform !== "win32") chmodSync(scriptPath, 0o755);
  return scriptPath;
}

function seedProfileToken(dataDir: string, instanceId: string, content: string): { profileDir: string; tokenPath: string } {
  const profileDir = antigravityProfileDirectory(instanceId, dataDir);
  const tokenPath = join(profileDir, ANTIGRAVITY_APP_DATA_DIR, ANTIGRAVITY_CLI_TOKEN_FILE);
  mkdirSync(dirname(tokenPath), { recursive: true });
  writeFileSync(tokenPath, content, "utf8");
  return { profileDir, tokenPath };
}

describe("Antigravity CLI usage probe", () => {
  it("isolates usage-home, copies the profile token, strips foreign env vars, and parses agy usage --json", async () => {
    const dataDir = makeTempDir("dusk-agy-usage-data-");
    const binDir = makeTempDir("dusk-agy-usage-bin-");
    const tokenContent = JSON.stringify({ token: { access_token: "live-tok", refresh_token: "live-ref" } });
    const { profileDir } = seedProfileToken(dataDir, "antigravity", tokenContent);

    const fakeCli = writeFakeCli(
      binDir,
      `
import { readFileSync } from "node:fs";
import { join } from "node:path";
if (process.argv[2] !== "usage" || process.argv[3] !== "--json") {
  console.error("bad args", process.argv.slice(2));
  process.exit(2);
}
if (process.env.GEMINI_API_KEY || process.env.AGY_ACP_DEFAULT_MODEL || process.env.ANTIGRAVITY_LS_ADDRESS) {
  console.error("leaked env");
  process.exit(3);
}
if (process.env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE !== "1" || process.env.AGY_ACP_FORCE_FILE_STORAGE !== "1" || !process.env.SSH_CONNECTION) {
  console.error("missing file storage flags");
  process.exit(4);
}
const home = process.platform === "win32" ? process.env.USERPROFILE : process.env.HOME;
const staged = readFileSync(join(home, ".gemini", "antigravity-cli", "antigravity-oauth-token"), "utf8");
if (!staged.includes("live-ref")) {
  console.error("missing staged token");
  process.exit(5);
}
console.log(JSON.stringify({
  status: "SUCCESS",
  command: {
    name: "usage",
    data: {
      groups: [
        {
          name: "Gemini",
          buckets: [
            { id: "gemini-5h", window: "5h", remaining_fraction: 0.75, reset_time: "2027-01-01T05:00:00Z" },
            { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.9, reset_time: "2027-01-07T00:00:00Z" },
          ],
        },
        {
          name: "Claude & GPT",
          buckets: [
            { id: "3p-5h", window: "5h", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" },
          ],
        },
      ],
    },
  },
}));
`,
    );

    const probe = createAntigravityUsageProbe({
      dataDir,
      env: {
        ...process.env,
        HOME: "/should/not/be/used",
        USERPROFILE: "C:\\should\\not\\be\\used",
        GEMINI_API_KEY: "secret-key",
        AGY_ACP_DEFAULT_MODEL: "gemini-3",
        ANTIGRAVITY_LS_ADDRESS: "127.0.0.1:9999",
      },
      resolveRuntime: async (): Promise<AntigravityRuntime> => ({
        executablePath: fakeCli,
        source: "managed",
        version: "1.5.22",
      }),
    });

    const outcome = await probe(account());
    expect(outcome).toEqual({
      kind: "ok",
      windows: {
        plan: null,
        fiveHour: { available: true, usedPercent: 25, remainingPercent: 75, resetsAt: "2027-01-01T05:00:00.000Z" },
        weekly: { available: true, usedPercent: 10, remainingPercent: 90, resetsAt: "2027-01-07T00:00:00.000Z" },
        extra: [],
        models: [
          {
            name: "Claude & GPT",
            windows: [{ label: "5-hour", usedPercent: 0, remainingPercent: 100, resetsAt: null }],
          },
        ],
      },
    });
    expect(readFileSync(antigravityUsageTokenPath(profileDir), "utf8")).toBe(tokenContent);
  });

  it("refuses versions older than 1.5.22 without spawning agy", async () => {
    const dataDir = makeTempDir("dusk-agy-old-");
    seedProfileToken(dataDir, "antigravity", JSON.stringify({ token: { access_token: "a", refresh_token: "r" } }));
    const runCommand = vi.fn<AntigravityUsageCommandRunner>();
    const probe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => ({ executablePath: "agy", source: "path", version: "1.5.17" }),
      runCommand,
    });
    const outcome = await probe(account());
    expect(outcome).toEqual({ kind: "other", error: ANTIGRAVITY_USAGE_UPDATE_MESSAGE });
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("maps unknown-version unexpected argument errors to the 1.5.22 update message", async () => {
    const dataDir = makeTempDir("dusk-agy-override-");
    seedProfileToken(dataDir, "antigravity", JSON.stringify({ token: { access_token: "a", refresh_token: "r" } }));
    const probe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => ({ executablePath: "/custom/agy", source: "override", version: null }),
      runCommand: async () => ({
        exitCode: 1,
        stdout: "",
        stderr: 'Error: unexpected argument "usage".',
        timedOut: false,
      }),
    });
    expect(await probe(account({ cli: "/custom/agy" }))).toEqual({
      kind: "other",
      error: ANTIGRAVITY_USAGE_UPDATE_MESSAGE,
    });
  });

  it("clears any stale usage-home token copy and asks to sign in when the profile has no token", async () => {
    const dataDir = makeTempDir("dusk-agy-missing-");
    const profileDir = antigravityProfileDirectory("antigravity", dataDir);
    const staleUsageToken = antigravityUsageTokenPath(profileDir);
    mkdirSync(dirname(staleUsageToken), { recursive: true });
    writeFileSync(staleUsageToken, "stale-token", "utf8");

    const runCommand = vi.fn<AntigravityUsageCommandRunner>();
    const probe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => ({ executablePath: "agy", source: "managed", version: "1.5.22" }),
      runCommand,
    });
    expect(await probe(account())).toEqual({ kind: "auth", error: "Sign in again in Antigravity" });
    expect(existsSync(staleUsageToken)).toBe(false);
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("classifies auth, rate-limit, setup, and timeout failures cleanly", async () => {
    const dataDir = makeTempDir("dusk-agy-err-");
    seedProfileToken(dataDir, "antigravity", JSON.stringify({ token: { access_token: "a", refresh_token: "r" } }));

    const setupProbe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => { throw new AntigravitySetupError("Antigravity is not installed."); },
    });
    expect(await setupProbe(account())).toEqual({ kind: "other", error: "Antigravity is not installed." });

    const authProbe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => ({ executablePath: "agy", source: "managed", version: "1.5.22" }),
      runCommand: async () => ({ exitCode: 1, stdout: "", stderr: "Please sign in first.", timedOut: false }),
    });
    expect(await authProbe(account())).toEqual({ kind: "auth", error: "Sign in again in Antigravity" });

    const rateProbe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => ({ executablePath: "agy", source: "managed", version: "1.5.22" }),
      runCommand: async () => ({ exitCode: 1, stdout: "", stderr: "HTTP 429 Too Many Requests", timedOut: false }),
    });
    expect(await rateProbe(account())).toEqual({
      kind: "rate_limit",
      error: "Antigravity is temporarily limiting usage checks. Trying again soon.",
    });

    const binDir = makeTempDir("dusk-agy-timeout-");
    const slowCli = writeFakeCli(binDir, "setTimeout(() => {}, 10_000);\n");
    const timeoutProbe = createAntigravityUsageProbe({
      dataDir,
      resolveRuntime: async () => ({ executablePath: slowCli, source: "managed", version: "1.5.22" }),
    });
    expect(await timeoutProbe(account(), { timeoutMs: 150 })).toEqual({
      kind: "transient",
      error: "Could not reach Antigravity",
    });
  });

  it("sets isolated HOME, USERPROFILE, and Windows TEMP without leaking case-variant keys", () => {
    const usageHome = antigravityUsageHome("/tmp/profile");
    const env = antigravityUsageEnvironment(
      {
        PATH: "/usr/bin",
        home: "/old/home",
        UserProfile: "C:\\old\\home",
        Temp: "C:\\old\\temp",
        GEMINI_API_KEY: "bad",
      },
      usageHome,
      { platform: "win32", tempDirectory: "C:\\dusk\\tmp\\agy\\abc" },
    );
    expect(env.HOME).toBe(usageHome);
    expect(env.USERPROFILE).toBe(usageHome);
    expect(env.home).toBeUndefined();
    expect(env.UserProfile).toBeUndefined();
    expect(env.TEMP).toBe("C:\\dusk\\tmp\\agy\\abc");
    expect(env.TMP).toBe("C:\\dusk\\tmp\\agy\\abc");
    expect(env.Temp).toBeUndefined();
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE).toBe("1");
    expect(env.AGY_CLI_DISABLE_AUTO_UPDATE).toBe("1");
  });
});
