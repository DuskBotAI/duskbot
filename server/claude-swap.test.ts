import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claudeCopy, claudeInstall } from "./claude-install.ts";
import { updateClaudeCli } from "./claude-update.ts";
import type { ProviderInstance } from "./contracts.ts";
import { ClaudeDriver } from "./drivers/claude.ts";
import { installNpmEngine, enginesBinDir, replaceNpmPackage } from "./engine-install.ts";
import { findCliCandidates, registerPathDir, resetPathCacheForTests } from "./env-path.ts";
import { answers, binOf, claudeOf, layClaude, modulesOf, npmLays, PACKAGE, type Kind } from "./testing/claude-package.ts";
import { removeTempDir } from "./testing/cleanup.ts";

let root = "", own = "", cli = "", path: string | undefined;
const instances: ProviderInstance[] = [];
beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "dusk-claude-swap-")));
  own = join(root, "own");
  cli = claudeOf(own);
  path = process.env.PATH;
  resetPathCacheForTests();
});
afterEach(async () => {
  for (const instance of instances.splice(0)) await instance.dispose();
  process.env.PATH = path;
  resetPathCacheForTests();
  await removeTempDir(root);
});

type Files = NonNullable<Parameters<typeof replaceNpmPackage>[2]["files"]>;
const rename = (from: string, to: string) => renameSync(from, to), remove = (at: string) => rmSync(at, { recursive: true, force: true });
const refuse = () => { throw Object.assign(new Error("EBUSY: resource busy or locked"), { code: "EBUSY" }); };
const replace = (version: string, kind: Kind = "full", more: object = {}) => replaceNpmPackage(own, PACKAGE, { cli: "claude", npm: npmLays(version, kind), ...more });
/** What stands beside the installed packages. */
const beside = () => readdirSync(modulesOf(own)).filter((name) => name.startsWith(".dusk-"));
const open = async (command: string, environment: Record<string, string> = {}) => {
  const instance = await ClaudeDriver.create({ instanceId: `swap-${instances.length}`, displayName: "Claude", environment: { HOME: root, USERPROFILE: root, ...environment }, enabled: true, config: ClaudeDriver.decodeConfig({ cli: command }) });
  instances.push(instance);
  await instance.startupModelRefresh;
  return instance;
};

describe("replacing Claude Code", () => {
  it("moves in a copy that starts, and leaves nothing beside it", async () => {
    layClaude(own, "2.1.314");
    await replace("2.1.358");
    expect([await answers(cli), readdirSync(modulesOf(own))]).toEqual(["2.1.358", ["@anthropic-ai"]]);
  });

  it("never touches the copy in use when npm exits 0 without the platform's program", async () => {
    layClaude(own, "2.1.314");
    // a folder that was moved away and back has a new change time
    const changed = () => statSync(join(modulesOf(own), "@anthropic-ai", "claude-code")).ctimeMs, before = changed();
    await expect(replace("2.1.358", "broken")).rejects.toThrow("`claude` does not start: Error: claude native binary not installed.");
    expect([changed(), await answers(cli), beside()]).toEqual([before, "2.1.314", []]);
  });

  it("never puts a broken copy in the app's folder, first on PATH, not for a moment", async () => {
    const base = join(root, "data"), seen: string[] = [], ours = () => findCliCandidates("claude").filter((at) => at.startsWith(root));
    registerPathDir(enginesBinDir(base));
    const npm = (kind: Kind) => async (args: string[]) => { seen.push(...ours()); return npmLays("2.1.358", kind)(args); };
    await expect(installNpmEngine(PACKAGE, { baseDir: base, cli: "claude", npm: npm("broken") })).rejects.toThrow("does not start");
    resetPathCacheForTests();
    registerPathDir(enginesBinDir(base));
    expect([seen, ours()]).toEqual([[], []]);
    await installNpmEngine(PACKAGE, { baseDir: base, cli: "claude", npm: npm("full") });
    expect(await answers(ours()[0]!)).toBe("2.1.358");
  });

  it("keeps the folder as it is when the proven copy is not wanted", async () => {
    layClaude(own, "2.1.358");
    await replace("2.1.314", "full", { accept: () => false });
    expect(await answers(cli)).toBe("2.1.358");
  });
});

describe("a disk that refuses while Claude is replaced", () => {
  it("brings the one before back when the new one fails in its place and nothing can be deleted", async () => {
    layClaude(own, "2.1.314");
    await expect(replace("2.1.358", "beside", { files: { rename, remove: refuse } })).rejects.toThrow("does not start");
    expect(await answers(cli)).toBe("2.1.314");
    // in its own place again, not run from where it was kept
    expect(claudeCopy(cli)).not.toContain(".dusk-before-");
    await replace("2.1.358");
    expect([await answers(cli), beside()]).toEqual(["2.1.358", []]);
  });

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("does so with a folder this account really cannot delete", async () => {
    layClaude(own, "2.1.314");
    const npm = async (args: string[]) => {
      const home = join(modulesOf(args[args.indexOf("--prefix") + 1]!), PACKAGE);
      await npmLays("2.1.358", "beside")(args);
      mkdirSync(join(home, "held", "inside"), { recursive: true });
      chmodSync(join(home, "held"), 0o555);
      return { code: 0, output: "" };
    };
    try {
      await expect(replace("2.1.358", "beside", { npm })).rejects.toThrow("does not start");
      expect(await answers(cli)).toBe("2.1.314");
    } finally {
      const free = (dir: string) => { for (const entry of readdirSync(dir, { withFileTypes: true })) if (entry.isDirectory()) { chmodSync(join(dir, entry.name), 0o755); free(join(dir, entry.name)); } };
      free(modulesOf(own));
    }
  });

  it("runs the one before from where it is kept while the failed one cannot be moved, and puts it back later", async () => {
    layClaude(own, "2.1.314");
    let moved = 0;
    const files: Files = { rename: (from, to) => { if (++moved > 4) refuse(); rename(from, to); }, remove: refuse };
    await expect(replace("2.1.358", "beside", { files })).rejects.toThrow("does not start");
    expect(await answers(cli)).toBe("2.1.314");
    expect(claudeInstall(cli).npmPrefix).toBe(own);
    await expect(replace("2.1.358", "broken")).rejects.toThrow("does not start");
    expect([await answers(cli), beside(), existsSync(join(modulesOf(own), PACKAGE))]).toEqual(["2.1.314", [], true]);
  }, 60_000);

  it.each(["once", "from then on"])("keeps a working copy whichever move is refused, %s", async (how) => {
    for (const kind of ["full", "beside"] as const) {
      for (let at = 1; at <= 8; at += 1) {
        await removeTempDir(own);
        layClaude(own, "2.1.314");
        let moves = 0;
        const files: Files = { rename: (from, to) => { moves += 1; if (how === "once" ? moves === at : moves >= at) refuse(); rename(from, to); }, remove };
        // Windows tries each move again, so one refusal there is only a delay
        const outcome = await replace("2.1.358", kind, { files }).then(() => "2.1.358", () => "2.1.314");
        expect([kind, at, await answers(cli)]).toEqual([kind, at, outcome]);
      }
    }
  }, 240_000);

  it("is a success when only the copy before cannot be deleted, which a later update does", async () => {
    layClaude(own, "2.1.314");
    await replace("2.1.358", "full", { files: { rename, remove: refuse } });
    expect([await answers(cli), beside().length > 0]).toEqual(["2.1.358", true]);
    await replace("2.1.400");
    expect([await answers(cli), beside()]).toEqual(["2.1.400", []]);
  });
});

describe("a server killed while Claude is replaced", () => {
  /** Replaces the copy in a process of its own that ends for good after its `moves`th move. */
  const killedAfter = async (moves: number) => {
    const at = (file: string) => JSON.stringify(pathToFileURL(join(import.meta.dirname, file)).href), script = join(root, "killed.mjs");
    writeFileSync(script, `import { renameSync, rmSync } from "node:fs";
const { replaceNpmPackage } = await import(${at("engine-install.ts")}), { npmLays, PACKAGE } = await import(${at("testing/claude-package.ts")});
let moves = 0;
await replaceNpmPackage(${JSON.stringify(own)}, PACKAGE, { cli: "claude", npm: npmLays("2.1.358"), files: {
  rename(from, to) { renameSync(from, to); if (++moves === ${moves}) process.kill(process.pid, "SIGKILL"); },
  remove(path) { rmSync(path, { recursive: true, force: true }); } } });
`);
    const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", script], { stdio: "ignore", env: { ...process.env, DUSK_DATA_DIR: join(root, "data") } });
    await new Promise((done) => child.once("close", done));
    expect(child.signalCode ?? child.exitCode).not.toBe(0);
  };

  it.each([1, 2, 3])("finds a working Claude again after move %i, by the path a person set and by its name", async (moves) => {
    for (const command of [cli, "claude"]) {
      await removeTempDir(own);
      layClaude(own, "2.1.314");
      await killedAfter(moves);
      if (command === "claude") {
        process.env.PATH = [binOf(own), path].join(delimiter);
        resetPathCacheForTests();
      }
      expect((await (await open(command)).snapshot())).toMatchObject({ state: "available", version: expect.stringMatching(/^2\.1\.(?:314|358) /) });
      expect(await answers(cli)).not.toBeNull();
    }
  }, 120_000);

  it("updates from there when a person presses Update first", async () => {
    layClaude(own, "2.1.314");
    await killedAfter(1);
    expect(await answers(cli)).toBeNull();
    const updateNpm = (prefix: string) => replaceNpmPackage(prefix, PACKAGE, { cli: "claude", npm: npmLays("2.1.358") });
    await expect(updateClaudeCli(cli, { ...process.env }, undefined, { updateNpm, latest: async () => "2.1.358" })).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect([await answers(cli), beside()]).toEqual(["2.1.358", []]);
  }, 60_000);
});

describe("what counts as a Claude that starts", () => {
  it("refuses one that only answers --version, and says which version is really there", async () => {
    layClaude(own, "2.1.314");
    const updateNpm = (prefix: string) => replaceNpmPackage(prefix, PACKAGE, { cli: "claude", npm: npmLays("2.1.358", "mute") });
    await expect(updateClaudeCli(cli, { ...process.env }, undefined, { updateNpm, latest: async () => "2.1.358", log: () => {} })).rejects.toThrow("is still version 2.1.314");
    expect(await answers(cli)).toBe("2.1.314");
  });

  it("goes by --version for a release that cannot be asked, or that does not know the question", async () => {
    layClaude(own, "2.1.200");
    await replace("2.1.250", "mute");
    expect(await answers(cli)).toBe("2.1.250");
    await replace("2.1.358", "refuses");
    expect(await answers(cli)).toBe("2.1.358");
  });
});

it("waits for a short background call, and holds the next one until the new copy is in", async () => {
  layClaude(own, "2.1.314");
  const started = join(root, "started"), go = join(root, "go"), moves: string[] = [];
  const claude = await open(cli, { FAKE_CLAUDE_STARTED: started, FAKE_CLAUDE_GO: go });
  const first = claude.generateText!("title", {});
  await vi.waitFor(() => expect(existsSync(started)).toBe(true), { timeout: 10_000 });
  let staged = false;
  const swap = replace("2.1.358", "full", { accept: () => (staged = true), files: { rename: (from: string, to: string) => { moves.push(from); rename(from, to); }, remove } });
  await vi.waitFor(() => expect(staged).toBe(true), { timeout: 20_000 });
  const second = claude.generateText!("title", {});
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(moves).toEqual([]);
  writeFileSync(go, "");
  expect(await first).toContain("answered by 2.1.314");
  await swap;
  expect(await second).toContain("answered by 2.1.358");
}, 60_000);

it("knows npm's three Windows commands as one copy, in any case", () => {
  for (const name of ["claude", "claude.cmd", "claude.ps1"]) {
    mkdirSync(join(root, "npm", "node_modules", PACKAGE), { recursive: true });
    writeFileSync(join(root, "npm", name), "");
  }
  const copies = ["claude", "claude.cmd", "claude.CMD", "claude.ps1"].map((name) => claudeCopy(join(root, "npm", name), "win32"));
  expect(new Set(copies).size).toBe(1);
  writeFileSync(join(root, "claude.cmd"), "");
  expect(claudeCopy(join(root, "claude.cmd"), "win32")).not.toBe(copies[0]);
});
