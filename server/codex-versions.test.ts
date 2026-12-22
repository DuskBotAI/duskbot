import { existsSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, utimesSync, writeFileSync } from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { codexProbeEnv, probeCodexVersion } from "./codex-probe.ts";
import { CodexReleaseRefused, type CheckedCodexRelease } from "./codex-release-check.ts";
import {
  activateManagedCodex, benchCodexVersion, codexVersionHeld, deactivateManagedCodex, linkedVersion, managedCodexBinDir, pruneManagedCodex, readCodexVersionsState,
  registerManagedCodexBin, stageCodexVersion, withCodexLock, writeCodexVersionsState, type NpmRunner,
} from "./codex-versions.ts";
import { codexVersionsRoot, engineInstallRoots } from "./engine-roots.ts";
import { resetPathCacheForTests } from "./env-path.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const A = `sha512-${"A".repeat(86)}==`;
const B = `sha512-${"B".repeat(86)}==`;
const roots: string[] = [];

function dataDir(): string {
  const root = mkdtempSync(join(tmpdir(), "codex-versions-"));
  roots.push(root);
  return root;
}

const release = (version: string): CheckedCodexRelease => ({
  version, platform: "darwin-arm64",
  launcher: { name: "@openai/codex", version, integrity: A },
  build: { name: "@openai/codex", version: `${version}-darwin-arm64`, integrity: B },
});

/** What npm does in the staging folder: `install` leaves a lockfile and launchers, `audit signatures` prints its verdict. */
function npm(over: { launcher?: string; build?: string; version?: string; audit?: { code: number; output: string } } = {}): NpmRunner & { calls: Array<{ args: string[]; env: NodeJS.ProcessEnv }> } {
  const calls: Array<{ args: string[]; env: NodeJS.ProcessEnv }> = [];
  const run = async (args: string[], env: NodeJS.ProcessEnv, cwd: string) => {
    calls.push({ args, env });
    if (args[0] === "audit") return over.audit ?? { code: 0, output: "audited 2 packages in 0s\n\n2 packages have verified registry signatures\n\n2 packages have verified attestations\n" };
    const wanted = over.version ?? args.at(-1)!.split("@").at(-1)!;
    writeFileSync(join(cwd, "package-lock.json"), JSON.stringify({ packages: {
      "node_modules/@openai/codex": { version: wanted, integrity: over.launcher ?? A },
      "node_modules/@openai/codex-darwin-arm64": { version: `${wanted}-darwin-arm64`, integrity: over.build ?? B },
    } }));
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

  it("installs with scripts off from the public registry only, with no npm config or secret of this process", async () => {
    const data = dataDir();
    const runner = npm();
    const env = { PATH: "/usr/bin", HOME: "/home/x", OPENAI_API_KEY: "sk-secret", npm_config_registry: "https://evil.test/", NPM_CONFIG_IGNORE_SCRIPTS: "false", HTTPS_PROXY: "http://proxy.test:3128" };
    await stageCodexVersion(release("0.177.3"), { dataDir: data, npm: runner, platform: "darwin", env });
    const [install, audit] = runner.calls;
    expect(install!.args[0]).toBe("install");
    expect(install!.args).toEqual(expect.arrayContaining(["--ignore-scripts", "--registry=https://registry.npmjs.org/", "--include=optional", "@openai/codex@0.177.3"]));
    expect(install!.args.some((arg) => arg.startsWith("--userconfig="))).toBe(true);
    expect(install!.args.some((arg) => arg.startsWith("--globalconfig="))).toBe(true);
    expect(install!.args.some((arg) => arg.startsWith("--allow-scripts") || arg === "-g")).toBe(false);
    // npm 11 exits "double-loading config" when the user and global config are the same file
    const configs = install!.args.filter((arg) => /^--(user|global)config=/.test(arg)).map((arg) => arg.split("=")[1]);
    expect(new Set(configs).size).toBe(2);
    expect(Object.keys(install!.env).filter((name) => /npm_config_(registry|ignore)|OPENAI/i.test(name))).toEqual([]);
    expect(install!.env.HTTPS_PROXY).toBe("http://proxy.test:3128");
    expect(audit!.args.slice(0, 2)).toEqual(["audit", "signatures"]);
    expect(audit!.args).toContain("--registry=https://registry.npmjs.org/");
    // its own npm cache inside the staging folder, gone with it: ~/.npm would keep ~170 MB per release
    const caches = runner.calls.map((call) => call.args.find((arg) => arg.startsWith("--cache="))?.slice("--cache=".length));
    expect(caches[0]).toContain(`${join(codexVersionsRoot(data), ".staging-")}`);
    expect(caches[1]).toBe(caches[0]);
    expect(existsSync(caches[0]!)).toBe(false);
    expect(readdirSync(join(codexVersionsRoot(data), "0.177.3")).filter((name) => name.startsWith("."))).toEqual([]);
    expect(readdirSync(codexVersionsRoot(data))).toEqual(["0.177.3"]);
    await stageCodexVersion(release("0.177.3"), { dataDir: data, npm: runner, platform: "darwin", env });
    expect(runner.calls).toHaveLength(2);
  });

  it.each([
    ["the launcher's integrity differs", { launcher: B }, "does not match the registry's integrity"],
    ["the platform build's integrity differs", { build: A }, "0.177.3-darwin-arm64 does not match"],
    ["npm installed another version", { version: "0.177.2" }, "did not install"],
    ["an attestation is invalid", { audit: { code: 1, output: "1 package has an invalid attestation" } }, "could not verify"],
    ["a package has no attestation", { audit: { code: 0, output: "2 packages have verified registry signatures\n\n1 package has a verified attestation\n" } }, "could not verify"],
  ])("refuses a build when %s, and leaves nothing behind", async (_name, over, said) => {
    const data = dataDir();
    await expect(stageCodexVersion(release("0.177.3"), { dataDir: data, npm: npm(over), platform: "darwin" })).rejects.toSatisfy((error: Error) => error instanceof CodexReleaseRefused && error.message.includes(said));
    expect(readdirSync(codexVersionsRoot(data))).toEqual([]);
  });

  it("tries again later when npm cannot finish, without refusing the release", async () => {
    const data = dataDir();
    const offline: NpmRunner = async () => ({ code: 1, output: "npm error code ENOTFOUND\nnpm error A complete log of this run can be found in: x\n" });
    await expect(stageCodexVersion(release("0.177.3"), { dataDir: data, npm: offline, platform: "darwin" })).rejects.toSatisfy((error: Error) => !(error instanceof CodexReleaseRefused) && error.message.includes("ENOTFOUND"));
    const auditOffline = npm({ audit: { code: 1, output: "npm error code ECONNRESET" } });
    await expect(stageCodexVersion(release("0.177.3"), { dataDir: data, npm: auditOffline, platform: "darwin" })).rejects.toSatisfy((error: Error) => !(error instanceof CodexReleaseRefused));
    expect(readdirSync(codexVersionsRoot(data))).toEqual([]);
  });

  it.skipIf(process.platform === "win32")("switches by one link, ahead of the person's own copy, and hands back to it", async () => {
    const data = dataDir();
    const own = join(data, "own-bin");
    mkdirSync(own, { recursive: true });
    writeFileSync(join(own, "codex"), "#!/bin/sh\necho \"codex-cli 0.170.0\"\n", { mode: 0o755 });
    vi.stubEnv("PATH", `${own}:/usr/bin:/bin`);
    resetPathCacheForTests();
    const runner = npm();
    await stageCodexVersion(release("0.176.1"), { dataDir: data, npm: runner });
    await stageCodexVersion(release("0.177.3"), { dataDir: data, npm: runner });
    const version = async () => { const probe = await probeCodexVersion("codex", null, codexProbeEnv()); return probe.kind === "ok" ? probe.value : null; };
    await expect(version()).resolves.toBe("0.170.0");
    activateManagedCodex(data, "0.176.1");
    await expect(version()).resolves.toBe("0.176.1");
    activateManagedCodex(data, "0.177.3");
    expect(readlinkSync(join(managedCodexBinDir(data), "codex"))).toBe(join("..", "0.177.3", "node_modules", ".bin", "codex"));
    await expect(version()).resolves.toBe("0.177.3");
    deactivateManagedCodex(data);
    await expect(version()).resolves.toBe("0.170.0");
    expect(existsSync(join(own, "codex"))).toBe(true);
  });

  it("goes on PATH at start only while it holds an installed version", async () => {
    const data = dataDir();
    expect(registerManagedCodexBin(data)).toBe(false);
    writeCodexVersionsState(data, { current: "0.177.3", previous: null, probation: null, bad: [], benched: [], baseline: null, checked: null, staged: null });
    expect(registerManagedCodexBin(data)).toBe(false);
    await stageCodexVersion(release("0.177.3"), { dataDir: data, npm: npm() });
    expect(registerManagedCodexBin(data)).toBe(true);
  });

  it("keeps only the versions asked for, and only its own or day-old staging folders", async () => {
    const data = dataDir();
    const runner = npm();
    for (const version of ["0.175.0", "0.176.1", "0.177.3"]) await stageCodexVersion(release(version), { dataDir: data, npm: runner });
    const root = codexVersionsRoot(data);
    const own = `.staging-${hostname().replace(/[^\w-]/g, "_").slice(0, 40)}-${process.pid}-abcd1234`;
    const other = ".staging-otherhost-4242-abcd1234";
    const stale = ".staging-otherhost-4243-abcd1234";
    for (const name of [own, other, stale]) mkdirSync(join(root, name));
    const old = (Date.now() - 2 * 24 * 60 * 60_000) / 1000;
    utimesSync(join(root, stale), old, old);
    pruneManagedCodex(data, ["0.177.3", "0.176.1"]);
    expect(readdirSync(root).sort()).toEqual([other, "0.176.1", "0.177.3"].sort());
  });

  it("never prunes the version bin/ points at or the saved state names, whatever the caller keeps", async () => {
    const data = dataDir();
    const runner = npm();
    for (const version of ["0.176.1", "0.177.3", "0.177.0"]) await stageCodexVersion(release(version), { dataDir: data, npm: runner });
    activateManagedCodex(data, "0.177.3");
    writeCodexVersionsState(data, { current: "0.177.3", previous: "0.177.0", probation: null, bad: [], benched: [], baseline: null, checked: null, staged: null });
    expect(linkedVersion(data)).toBe("0.177.3");
    pruneManagedCodex(data, []);
    expect(readdirSync(codexVersionsRoot(data)).filter((name) => /^\d/.test(name)).sort()).toEqual(["0.177.0", "0.177.3"]);
  });

  it("lets one server at a time update a shared data folder, and takes over a lock left half an hour", async () => {
    const data = dataDir();
    let release: () => void = () => {};
    const first = withCodexLock(data, () => new Promise<string>((resolve) => { release = () => resolve("first"); }));
    await expect(withCodexLock(data, async () => "second")).resolves.toBeNull();
    release();
    await expect(first).resolves.toBe("first");
    await expect(withCodexLock(data, async () => "third")).resolves.toBe("third");
    writeFileSync(join(codexVersionsRoot(data), ".upkeep.lock"), "dead 1 x");
    await expect(withCodexLock(data, async () => "late", Date.now() + 31 * 60_000)).resolves.toBe("late");
  });

  it("benches a failing release for a day, and refuses it on the third strike", () => {
    let state = readCodexVersionsState(dataDir());
    state = benchCodexVersion(state, "0.177.3", 0);
    expect(codexVersionHeld(state, "0.177.3", 24 * 60 * 60_000 - 1)).toBe(true);
    expect(codexVersionHeld(state, "0.177.3", 24 * 60 * 60_000)).toBe(false);
    state = benchCodexVersion(benchCodexVersion(state, "0.177.3", 1), "0.177.3", 2);
    expect(state).toMatchObject({ bad: ["0.177.3"], benched: [] });
    expect(codexVersionHeld(state, "0.177.3", 1e15)).toBe(true);
  });

  it("reads a damaged or foreign state as empty", () => {
    const data = dataDir();
    mkdirSync(codexVersionsRoot(data), { recursive: true });
    writeFileSync(join(codexVersionsRoot(data), "state.json"), "{not json");
    expect(readCodexVersionsState(data)).toEqual({ current: null, previous: null, probation: null, bad: [], benched: [], baseline: null, checked: null, staged: null });
    writeCodexVersionsState(data, { current: "../x" as string, previous: "0.176.1", probation: { version: "0.177.3", okTurns: 2, failedTurns: -1 }, bad: ["0.177.0", "nope"],
      benched: [{ version: "0.177.2", until: 5, strikes: 1 }, { version: "x", until: 5, strikes: 1 }], baseline: "0.170.0", checked: { version: "0.177.3" }, staged: null });
    expect(readCodexVersionsState(data)).toEqual({ current: null, previous: "0.176.1", probation: { version: "0.177.3", okTurns: 2, failedTurns: 0 }, bad: ["0.177.0"],
      benched: [{ version: "0.177.2", until: 5, strikes: 1 }], baseline: "0.170.0", checked: { version: "0.177.3" }, staged: null });
  });

  it("is one of the engine folders a bot box shows read-only", () => {
    expect(engineInstallRoots("/data")).toContain(codexVersionsRoot("/data"));
  });
});
