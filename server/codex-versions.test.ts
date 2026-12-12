import { existsSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readCodexVersion } from "./codex-upkeep.ts";
import {
  activateManagedCodex, deactivateManagedCodex, managedCodexBinDir, pruneManagedCodex, readCodexVersionsState, registerManagedCodexBin, stageCodexVersion,
  writeCodexVersionsState, type NpmRunner,
} from "./codex-versions.ts";
import { codexVersionsRoot, engineInstallRoots } from "./engine-roots.ts";
import { resetPathCacheForTests } from "./env-path.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const INTEGRITY = `sha512-${"B".repeat(86)}==`;
const roots: string[] = [];

function dataDir(): string {
  const root = mkdtempSync(join(tmpdir(), "codex-versions-"));
  roots.push(root);
  return root;
}

/** What `npm install --prefix <dir> @openai/codex@<v>` leaves: a lockfile with the checked integrity and a launcher. */
function npmWriting(integrity = INTEGRITY, version?: string): NpmRunner & { calls: string[][] } {
  const calls: string[][] = [];
  const run = async (args: string[], _env: NodeJS.ProcessEnv, cwd: string) => {
    calls.push(args);
    const wanted = version ?? args.at(-1)!.split("@").at(-1)!;
    writeFileSync(join(cwd, "package-lock.json"), JSON.stringify({ packages: { "node_modules/@openai/codex": { version: wanted, integrity } } }));
    mkdirSync(join(cwd, "node_modules", ".bin"), { recursive: true });
    writeFileSync(join(cwd, "node_modules", ".bin", "codex"), `#!/bin/sh\necho "codex-cli ${wanted}"\n`, { mode: 0o755 });
    writeFileSync(join(cwd, "node_modules", ".bin", "codex.cmd"), `@echo codex-cli ${wanted}\r\n`);
    return { code: 0, output: "" };
  };
  return Object.assign(run, { calls });
}

describe("codex versions side by side", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    resetPathCacheForTests();
    for (const root of roots.splice(0)) await removeTempDir(root);
  });

  it("installs an exact version into its own folder and finds it there the next time", async () => {
    const data = dataDir();
    const npm = npmWriting();
    const launcher = await stageCodexVersion("0.177.3", INTEGRITY, { dataDir: data, npm, platform: "darwin" });
    expect(launcher).toBe(join(codexVersionsRoot(data), "0.177.3", "node_modules", ".bin", "codex"));
    expect(npm.calls[0]).toContain("@openai/codex@0.177.3");
    expect(npm.calls[0]).not.toContain("-g");
    // npm 11 refuses --allow-scripts in a project folder (EALLOWSCRIPTS), found installing 0.177.3 for real
    expect(npm.calls[0]!.some((arg) => arg.startsWith("--allow-scripts"))).toBe(false);
    await stageCodexVersion("0.177.3", INTEGRITY, { dataDir: data, npm, platform: "darwin" });
    expect(npm.calls).toHaveLength(1);
    expect(readdirSync(codexVersionsRoot(data))).toEqual(["0.177.3"]);
  });

  it("refuses a build whose integrity or version is not the registry's, and leaves nothing behind", async () => {
    const data = dataDir();
    await expect(stageCodexVersion("0.177.3", INTEGRITY, { dataDir: data, npm: npmWriting(`sha512-${"C".repeat(86)}==`), platform: "darwin" }))
      .rejects.toThrow("does not match the registry's integrity");
    await expect(stageCodexVersion("0.177.3", INTEGRITY, { dataDir: data, npm: npmWriting(INTEGRITY, "0.177.2"), platform: "darwin" }))
      .rejects.toThrow("did not install");
    await expect(stageCodexVersion("latest", INTEGRITY, { dataDir: data, npm: npmWriting(), platform: "darwin" })).rejects.toThrow("not a release version");
    expect(readdirSync(codexVersionsRoot(data))).toEqual([]);
  });

  it.skipIf(process.platform === "win32")("switches by one link, ahead of the person's own copy, and hands back to it", async () => {
    const data = dataDir();
    const own = join(data, "own-bin");
    mkdirSync(own, { recursive: true });
    writeFileSync(join(own, "codex"), "#!/bin/sh\necho \"codex-cli 0.170.0\"\n", { mode: 0o755 });
    vi.stubEnv("PATH", `${own}:/usr/bin:/bin`);
    resetPathCacheForTests();
    const npm = npmWriting();
    await stageCodexVersion("0.176.1", INTEGRITY, { dataDir: data, npm });
    await stageCodexVersion("0.177.3", INTEGRITY, { dataDir: data, npm });
    await expect(readCodexVersion()).resolves.toBe("codex-cli 0.170.0");
    activateManagedCodex(data, "0.176.1");
    await expect(readCodexVersion()).resolves.toBe("codex-cli 0.176.1");
    activateManagedCodex(data, "0.177.3");
    expect(readlinkSync(join(managedCodexBinDir(data), "codex"))).toBe(join("..", "0.177.3", "node_modules", ".bin", "codex"));
    await expect(readCodexVersion()).resolves.toBe("codex-cli 0.177.3");
    deactivateManagedCodex(data);
    await expect(readCodexVersion()).resolves.toBe("codex-cli 0.170.0");
    expect(existsSync(join(own, "codex"))).toBe(true);
  });

  it("goes on PATH at start only while it holds an installed version", async () => {
    const data = dataDir();
    expect(registerManagedCodexBin(data)).toBe(false);
    writeCodexVersionsState(data, { current: "0.177.3", previous: null, probation: false, bad: [], staged: null });
    expect(registerManagedCodexBin(data)).toBe(false);
    await stageCodexVersion("0.177.3", INTEGRITY, { dataDir: data, npm: npmWriting() });
    expect(registerManagedCodexBin(data)).toBe(true);
  });

  it("keeps only the versions asked for, and reads a damaged state as empty", async () => {
    const data = dataDir();
    const npm = npmWriting();
    for (const version of ["0.175.0", "0.176.1", "0.177.3"]) await stageCodexVersion(version, INTEGRITY, { dataDir: data, npm });
    mkdirSync(join(codexVersionsRoot(data), ".staging-0.178.0-abcd1234"));
    pruneManagedCodex(data, ["0.177.3", "0.176.1", null]);
    expect(readdirSync(codexVersionsRoot(data)).sort()).toEqual(["0.176.1", "0.177.3"]);
    writeFileSync(join(codexVersionsRoot(data), "state.json"), "{not json");
    expect(readCodexVersionsState(data)).toEqual({ current: null, previous: null, probation: false, bad: [], staged: null });
    writeCodexVersionsState(data, { current: "../x", previous: "0.176.1", probation: true, bad: ["0.177.0", "nope"], staged: { version: "0.177.3", adds: true } });
    expect(readCodexVersionsState(data)).toEqual({ current: null, previous: "0.176.1", probation: true, bad: ["0.177.0"], staged: { version: "0.177.3", adds: true } });
  });

  it("is one of the engine folders a bot box shows read-only", () => {
    expect(engineInstallRoots("/data")).toContain(codexVersionsRoot("/data"));
  });
});
