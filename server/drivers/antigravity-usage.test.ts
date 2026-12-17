import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { antigravityProfileDirectory, removeAntigravitySignIn } from "./antigravity-acp.ts";
import type { AntigravityRuntime } from "./antigravity-runtime.ts";
import {
  classifyAntigravityUsage,
  createAntigravityUsageReader,
  managedRuntimeUpdater,
  type AntigravityCliRunner,
} from "./antigravity-usage.ts";
import type { AntigravityReleaseAsset } from "./antigravity-release.ts";

const TOKEN = JSON.stringify({ token: { access_token: "usage-test-access", refresh_token: "usage-test-refresh" } });
const USAGE = { status: "SUCCESS", command: { name: "usage", data: { groups: [] } } };
const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function signedInDataDir(instanceId: string): { dataDir: string; profile: string } {
  const dataDir = mkdtempSync(join(tmpdir(), "dusk-ag-usage-"));
  dirs.push(dataDir);
  const profile = antigravityProfileDirectory(instanceId, dataDir);
  mkdirSync(join(profile, "antigravity-acp"), { recursive: true });
  writeFileSync(join(profile, "antigravity-acp", "antigravity-oauth-token"), TOKEN, { mode: 0o600 });
  return { dataDir, profile };
}

const runtime = (version: string | null, source: AntigravityRuntime["source"] = "managed"): (() => Promise<AntigravityRuntime>) =>
  async () => ({ executablePath: "/opt/agy/antigravity", source, version });
const noUpdate = async () => null;

describe("Antigravity usage through agy usage --json", () => {
  it("runs `agy usage --json` with a home whose antigravity-cli folder links to the profile's own sign-in, never a copy", async () => {
    const { dataDir, profile } = signedInDataDir("ag-1");
    const seen: Array<{ executable: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv }> = [];
    const run = vi.fn<AntigravityCliRunner>(async (executable, args, options) => {
      seen.push({ executable, args, cwd: options.cwd, env: options.env });
      const cliToken = join(options.env.HOME ?? "", ".gemini", "antigravity-cli", "antigravity-oauth-token");
      expect(readFileSync(cliToken, "utf8")).toBe(TOKEN);
      return { exitCode: 0, stdout: `${JSON.stringify(USAGE)}\n`, stderr: "" };
    });
    const read = createAntigravityUsageReader({
      dataDir,
      platform: "darwin",
      env: { PATH: "/usr/bin", HOME: "/Users/someone", GEMINI_API_KEY: "foreign", AGY_ACP_DEFAULT_MODEL: "x" },
      resolveRuntime: runtime("1.5.22"),
      run,
    });

    expect(await read({ id: "ag-1", environment: {} })).toEqual({ kind: "ok", body: USAGE });
    expect(await read({ id: "ag-1", environment: {} })).toEqual({ kind: "ok", body: USAGE });
    expect(run).toHaveBeenCalledTimes(2);

    const home = join(profile, "cli-home");
    expect(seen[0]).toMatchObject({ executable: "/opt/agy/antigravity", args: ["usage", "--json"], cwd: home });
    expect(seen[0]?.env).toMatchObject({
      HOME: home,
      USERPROFILE: home,
      AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1",
      AGY_ACP_FORCE_FILE_STORAGE: "1",
      AGY_CLI_DISABLE_AUTO_UPDATE: "1",
    });
    expect(seen[0]?.env.GEMINI_API_KEY).toBeUndefined();
    expect(seen[0]?.env.AGY_ACP_DEFAULT_MODEL).toBeUndefined();

    const link = join(home, ".gemini", "antigravity-cli");
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(realpathSync(link)).toBe(realpathSync(join(profile, "antigravity-acp")));
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? files(join(dir, entry.name)) : [entry.name]);
    expect(files(home)).toEqual(["antigravity-cli"]);

    await removeAntigravitySignIn("ag-1", dataDir);
    expect(await read({ id: "ag-1", environment: {} })).toEqual({ kind: "signed-out" });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does not start a CLI older than 1.5.22, and treats one that does not know `usage` as having no usage", async () => {
    const { dataDir } = signedInDataDir("ag-2");
    const run = vi.fn<AntigravityCliRunner>(async () => ({ exitCode: 2, stdout: "", stderr: 'Error: unexpected argument "usage".\n' }));
    const old = createAntigravityUsageReader({ dataDir, platform: "darwin", env: {}, resolveRuntime: runtime("1.5.13", "path"), run });
    expect(await old({ id: "ag-2", environment: {} })).toEqual({ kind: "unsupported" });
    expect(run).not.toHaveBeenCalled();

    const unknown = createAntigravityUsageReader({ dataDir, platform: "darwin", env: {}, resolveRuntime: runtime(null), run });
    expect(await unknown({ id: "ag-2", environment: {} })).toEqual({ kind: "unsupported" });
    expect(run).toHaveBeenCalledTimes(1);

    const missing = createAntigravityUsageReader({
      dataDir,
      platform: "darwin",
      env: {},
      resolveRuntime: async () => { throw new Error("Antigravity is not installed."); },
      run,
    });
    expect(await missing({ id: "ag-2", environment: {} })).toEqual({ kind: "unsupported" });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("moves a managed runtime older than 1.5.22 to Google's current release, so usage reads once it lands", async () => {
    const { dataDir } = signedInDataDir("ag-4");
    let installed = "1.5.14";
    const run = vi.fn<AntigravityCliRunner>(async () => ({ exitCode: 0, stdout: JSON.stringify(USAGE), stderr: "" }));
    let landed: () => void = () => {};
    const done = new Promise<void>((resolveDone) => { landed = resolveDone; });
    const updateRuntime = vi.fn(async () => {
      installed = "1.5.22";
      landed();
      return { executablePath: "/opt/agy/antigravity", source: "managed" as const, version: installed };
    });
    const read = createAntigravityUsageReader({
      dataDir,
      platform: "darwin",
      env: {},
      resolveRuntime: async () => runtime(installed)(),
      run,
      updateRuntime,
    });

    expect(await read({ id: "ag-4", environment: {} })).toEqual({ kind: "unsupported" });
    expect(run).not.toHaveBeenCalled();
    await done;
    expect(updateRuntime).toHaveBeenCalledWith(dataDir);
    expect(await read({ id: "ag-4", environment: {} })).toEqual({ kind: "ok", body: USAGE });
  });

  it("tries a runtime update at most once in a while, and never for an Antigravity dusk bot did not install", async () => {
    const managed = signedInDataDir("ag-5");
    const failing = vi.fn(async () => { throw new Error("Google download failed (503)."); });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const read = createAntigravityUsageReader({ dataDir: managed.dataDir, platform: "darwin", env: {}, resolveRuntime: runtime("1.5.14"), run: vi.fn(), updateRuntime: failing });
    expect(await read({ id: "ag-5", environment: {} })).toEqual({ kind: "unsupported" });
    expect(await read({ id: "ag-5", environment: {} })).toEqual({ kind: "unsupported" });
    expect(failing).toHaveBeenCalledTimes(1);

    const external = signedInDataDir("ag-6");
    const update = vi.fn(noUpdate);
    for (const source of ["path", "override"] as const) {
      const own = createAntigravityUsageReader({ dataDir: external.dataDir, platform: "darwin", env: {}, resolveRuntime: runtime("1.5.14", source), run: vi.fn(), updateRuntime: update });
      expect(await own({ id: "ag-6", environment: {} })).toEqual({ kind: "unsupported" });
    }
    expect(update).not.toHaveBeenCalled();
    await new Promise((resolveTick) => setTimeout(resolveTick, 0));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("runtime update for usage limits failed"));
    warn.mockRestore();
  });

  it("installs only a release that has `agy usage`, through the checked install", async () => {
    const asset = (version: string): AntigravityReleaseAsset => ({
      version,
      url: "https://storage.googleapis.com/antigravity-public/x",
      sha512: "a".repeat(128),
      executable: { name: "antigravity" },
      format: "tar.gz",
    });
    const install = vi.fn(async () => ({ executablePath: "/opt/agy/antigravity", source: "managed" as const, version: "1.5.23" }));

    expect(await managedRuntimeUpdater({ fetchRelease: async () => asset("1.5.13"), install })("/data")).toBeNull();
    expect(await managedRuntimeUpdater({ fetchRelease: async () => null, install })("/data")).toBeNull();
    expect(install).not.toHaveBeenCalled();

    expect(await managedRuntimeUpdater({ fetchRelease: async () => asset("1.5.23"), install })("/data")).toMatchObject({ version: "1.5.23" });
    expect(install).toHaveBeenCalledWith(expect.objectContaining({ baseDir: "/data", asset: asset("1.5.23"), validate: expect.any(Function) }));
  });

  it("reports a profile without a sign-in as signed out without starting the CLI", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "dusk-ag-usage-"));
    dirs.push(dataDir);
    const run = vi.fn<AntigravityCliRunner>();
    const read = createAntigravityUsageReader({ dataDir, platform: "darwin", env: {}, resolveRuntime: runtime("1.5.22"), run });
    expect(await read({ id: "never", environment: {} })).toEqual({ kind: "signed-out" });
    expect(run).not.toHaveBeenCalled();
  });

  it("makes a sign-out wait for a usage read still running, so a token the CLI renews mid-read cannot come back", async () => {
    const { dataDir, profile } = signedInDataDir("ag-3");
    const tokenPath = join(profile, "antigravity-acp", "antigravity-oauth-token");
    let finish: () => void = () => {};
    const started = new Promise<void>((resolveStarted) => {
      const run = vi.fn<AntigravityCliRunner>(() => new Promise((resolveRun) => {
        resolveStarted();
        finish = () => {
          writeFileSync(tokenPath, TOKEN);
          resolveRun({ exitCode: 0, stdout: JSON.stringify(USAGE), stderr: "" });
        };
      }));
      void createAntigravityUsageReader({ dataDir, platform: "darwin", env: {}, resolveRuntime: runtime("1.5.22"), run })({ id: "ag-3", environment: {} });
    });
    await started;
    let signedOut = false;
    const signOut = removeAntigravitySignIn("ag-3", dataDir).then(() => { signedOut = true; });
    await new Promise((resolveTick) => setTimeout(resolveTick, 20));
    expect(signedOut).toBe(false);
    finish();
    await signOut;
    expect(() => readFileSync(tokenPath)).toThrow();
  });

  it("classifies the CLI's answers", () => {
    expect(classifyAntigravityUsage({ exitCode: 1, stdout: "", stderr: "Error: Please sign in to view account usage. Launch the CLI without arguments to sign in.\n" }))
      .toEqual({ kind: "signed-out" });
    expect(classifyAntigravityUsage({ exitCode: 2, stdout: "", stderr: "Error: flags provided but not defined: -json\n" })).toEqual({ kind: "unsupported" });
    expect(classifyAntigravityUsage({ exitCode: 1, stdout: "", stderr: "HTTP 429 Too Many Requests" })).toEqual({ kind: "rate-limited" });
    expect(classifyAntigravityUsage({ exitCode: null, stdout: "", stderr: "" })).toEqual({ kind: "failed" });
    expect(classifyAntigravityUsage({ exitCode: 0, stdout: "not json", stderr: "" })).toEqual({ kind: "failed" });
  });
});
