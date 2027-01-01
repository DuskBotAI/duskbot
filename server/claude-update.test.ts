import type { ExecFileOptions } from "node:child_process";
import { describe, expect, it } from "vitest";

import { chmodSync, mkdirSync, mkdtempSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { claudeCopy, claudeInstall, claudeUpdateCommand, type ClaudeInstall } from "./claude-install.ts";
import { CLAUDE_CODE_PACKAGE, ClaudeUpdateError, isAppInstalledClaude, updateClaudeCli, type ClaudeUpdateTools } from "./claude-update.ts";
import { ClaudeDriver } from "./drivers/claude.ts";
import { npmPackageOf } from "./engine-install.ts";
import { registerPathDir, resetPathCacheForTests } from "./env-path.ts";

type Callback = (error: Error | null, stdout: string, stderr?: string) => void;

const COMMAND = "sudo -u dusk -H npm install -g --prefix /home/dusk/.local @anthropic-ai/claude-code@latest";
const native: ClaudeInstall = { path: "/home/dusk/.local/bin/claude", npmPrefix: null, writable: false, others: [] };
const npmCopy: ClaudeInstall = { path: "/home/dusk/.local/bin/claude", npmPrefix: "/home/dusk/.local", writable: true, others: [] };
const rootCopy: ClaudeInstall = { path: "/usr/local/bin/claude", npmPrefix: "/usr/local", writable: false, others: ["/opt/claude"] };

/** A computer with one runnable Claude: `version` is what the copy a bot runs answers, whatever an updater claims. */
function computer(version: string | null, onUpdate: (state: { version: string | null }) => { stdout?: string; error?: Error } = () => ({})) {
  const state = { version }, ran: string[] = [], logged: string[] = [], took: string[] = [];
  const execute = (_cli: string, args: string[], _options: ExecFileOptions, callback: Callback) => {
    ran.push(args.join(" "));
    if (args[0] === "--version") return state.version === null ? callback(new Error("does not start"), "") : callback(null, `${state.version} (Claude Code)\n`);
    const { stdout = "", error = null } = onUpdate(state);
    callback(error, stdout);
  };
  /** npm offers 2.1.358 and it starts, as replaceNpmPackage would report it. */
  const put = (where: string) => async (accept: (version: string) => boolean) => { took.push(where); if (accept("2.1.358 (Claude Code)")) state.version = "2.1.358"; };
  const tools = (over: Partial<ClaudeUpdateTools> = {}): Partial<ClaudeUpdateTools> => ({
    owns: () => false,
    latest: async () => "2.1.358",
    install: () => native,
    reinstall: (_env, accept) => put("app")(accept),
    updateNpm: (prefix, _env, accept) => put(prefix)(accept),
    startFailure: async () => null,
    recover: async () => false,
    log: (line) => { logged.push(line); },
    ...over,
  });
  return { state, ran, logged, took, execute, tools };
}
const failure = async (run: Promise<unknown>): Promise<ClaudeUpdateError> => run.then(() => { throw new Error("it succeeded"); }, (error) => error);

describe("updateClaudeCli", () => {
  it("runs the official updater for a native install and reports the version a bot runs now", async () => {
    const pc = computer("2.1.314", (state) => { state.version = "2.1.358"; return { stdout: "Successfully updated from 2.1.314 to version 2.1.358\n" }; });
    await expect(updateClaudeCli("claude", { PATH: "/bin" }, pc.execute, pc.tools())).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.ran).toEqual(["--version", "update", "--version"]);
    expect([pc.logged, pc.took]).toEqual([[], []]);
  });

  it("accepts an install that is already the newest its channel has, and asks npm for nothing it has", async () => {
    const pc = computer("2.1.352", () => ({ stdout: "Claude Code is up to date (2.1.352)\n" }));
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools())).resolves.toEqual({ version: "2.1.352 (Claude Code)" });
    for (const install of [npmCopy, rootCopy]) {
      const npm = computer("2.1.358");
      await expect(updateClaudeCli("claude", {}, npm.execute, npm.tools({ install: () => install }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
      expect(npm.took).toEqual([]);
    }
  });

  it.each(["", "Another process is currently performing an update\n", "Updated Claude Code 2.1.314 -> 2.1.358\n", "Successfully updated from 2.1.314 to version 2.1.358\n"])(
    "never says updated when the version did not move and the updater does not call it current: %j", async (stdout) => {
      const pc = computer("2.1.314", () => ({ stdout }));
      const error = await failure(updateClaudeCli("/home/dusk/.local/bin/claude", {}, pc.execute, pc.tools()));
      expect(error).toBeInstanceOf(ClaudeUpdateError);
      expect(error.message).toContain("still version 2.1.314");
    });

  it("updates an npm copy in its own folder: `claude update` uses npm's default folder, which the VPS account may not write", async () => {
    const pc = computer("2.1.314", () => ({ error: new Error("Error: Insufficient permissions to install update") }));
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools({ install: () => npmCopy }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.took).toEqual(["/home/dusk/.local"]);
    expect(pc.ran).not.toContain("update");
  });

  it.each([
    ["belongs to another account", rootCopy, {}],
    ["is one this account may not write", native, { error: new Error("Error: Insufficient permissions to install update") }],
    ["was passed over by an updater that changed another", native, { stdout: "Successfully updated from 2.1.314 to version 2.1.358\n" }],
  ])("uses the app's own copy when the one on PATH %s", async (_why, install, answer) => {
    const pc = computer("2.1.314", () => answer);
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools({ install: () => install }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.took).toEqual(["app"]);
    expect(pc.logged.join()).toContain("the app's own copy (2.1.358 (Claude Code)) is used now");
  });

  it("does not put the app's copy in front of a native one that failed for another reason", async () => {
    for (const answer of [{ error: new Error("getaddrinfo ENOTFOUND downloads.claude.ai") }, { stdout: "Another process is currently performing an update\n" }]) {
      const pc = computer("2.1.314", () => answer);
      await failure(updateClaudeCli("claude", {}, pc.execute, pc.tools()));
      expect(pc.took).toEqual([]);
    }
  });

  it.each(["claude-work", "/usr/local/bin/claude", "claude --profile x"])("leaves %s to the person: only plain `claude` gives way to the app's copy", async (cli) => {
    const pc = computer("2.1.314", () => ({ error: new Error("Insufficient permissions") }));
    const error = await failure(updateClaudeCli(cli, {}, pc.execute, pc.tools({ install: () => rootCopy })));
    expect(pc.took).toEqual([]);
    expect(error.command).toBe(`${process.platform === "win32" ? "" : "sudo "}npm install -g --prefix /usr/local @anthropic-ai/claude-code@latest`);
    expect(pc.logged.join()).toContain("other copies: /opt/claude");
  });

  it("gives the version read after the attempt, one plain sentence, and the raw cause to the log", async () => {
    const pc = computer("2.1.314", (state) => { state.version = "2.1.300"; return { error: Object.assign(new Error("exit 1"), { code: 1, stderr: "EACCES: mkdir '/usr/lib/node_modules'" }) }; });
    const error = await failure(updateClaudeCli("claude", {}, pc.execute, pc.tools({ reinstall: async () => { throw new Error("npm is not installed on this server."); } })));
    expect(error.message).toBe("Claude could not be updated here and is still version 2.1.300. Run the command below on the computer that runs dusk bot, then try again.");
    expect(pc.logged.join()).toContain("EACCES: mkdir");
    expect(pc.logged.join()).toContain("npm is not installed on this server");
  });

  it("hands a Homebrew copy its own command", async () => {
    const pc = computer("2.1.314", () => ({ stdout: "Update available: 2.1.314 → 2.1.358\nTo update, run:\n  brew upgrade claude-code\n" }));
    expect((await failure(updateClaudeCli("claude", {}, pc.execute, pc.tools()))).command).toBe("brew upgrade claude-code");
    expect(pc.took).toEqual([]);
  });

  it("updates the copy the app installed through npm, not `claude update`", async () => {
    const pc = computer("2.1.314");
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools({ owns: () => true }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.ran).toEqual(["--version", "--version"]);
  });

  it.skipIf(process.platform === "win32")("puts a native install's link back when the version it moved to does not start, whether --version says so or not", async () => {
   for (const says of [null, "2.1.358"]) {
    const root = mkdtempSync(join(tmpdir(), "dusk-claude-native-"));
    try {
      writeFileSync(join(root, "2.1.314"), ""); writeFileSync(join(root, "2.1.358"), "");
      const path = join(root, "claude");
      symlinkSync(join(root, "2.1.314"), path);
      const pc = computer("2.1.314", () => { rmSync(path); symlinkSync(join(root, "2.1.358"), path); return { stdout: "Successfully updated to version 2.1.358\n" }; });
      const execute: typeof pc.execute = (cli, args, options, callback) => {
        if (args[0] === "--version") pc.state.version = readlinkSync(path).endsWith("358") ? says : "2.1.314";
        pc.execute(cli, args, options, callback);
      };
      const error = await failure(updateClaudeCli(path, {}, execute, pc.tools({ install: () => ({ ...native, path }), startFailure: async () => "Cannot find module" })));
      expect(error.message).toContain("still version 2.1.314");
      expect(readlinkSync(path)).toBe(join(root, "2.1.314"));
    } finally { rmSync(root, { recursive: true, force: true }); }
   }
  });
});

describe("claudeUpdateCommand", () => {
  it("runs as the account dusk bot runs as, in the folder of the copy it runs", () => {
    expect(claudeUpdateCommand("claude", npmCopy, "dusk")).toBe(COMMAND);
    expect(claudeUpdateCommand("claude", native, "dusk")).toBe("sudo -u dusk -H /home/dusk/.local/bin/claude update");
    expect(claudeUpdateCommand("claude", { ...native, path: null }, null)).toBe("claude update");
    expect(claudeUpdateCommand("claude", { ...native, path: "/Users/a b/claude" }, null)).toBe("'/Users/a b/claude' update");
  });
});

describe.skipIf(process.platform === "win32")("claudeInstall", () => {
  it("finds the npm folder behind the first claude on PATH and lists the others", () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "dusk-claude-install-")));
    try {
      const pkg = join(root, "one", "lib", "node_modules", "@anthropic-ai", "claude-code", "bin");
      const [first, second] = [join(root, "one", "bin"), join(root, "two", "bin")];
      for (const dir of [pkg, first, second]) mkdirSync(dir, { recursive: true });
      writeFileSync(join(pkg, "claude.exe"), "", { mode: 0o755 });
      symlinkSync(join("..", "lib", "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe"), join(first, "claude"));
      writeFileSync(join(second, "claude"), "", { mode: 0o755 });
      resetPathCacheForTests();
      registerPathDir(second);
      registerPathDir(first);
      const found = claudeInstall("claude");
      expect(found).toMatchObject({ path: join(first, "claude"), npmPrefix: join(root, "one"), writable: true });
      expect(found.others).toContain(join(second, "claude"));
      expect([claudeCopy("claude"), claudeCopy(join(first, "claude"))]).toEqual([join(pkg, "claude.exe"), join(pkg, "claude.exe")]);
      expect(claudeCopy(join(second, "claude"))).not.toBe(claudeCopy("claude"));
      if (process.getuid?.() !== 0) {
        chmodSync(join(root, "one", "lib", "node_modules"), 0o555);
        expect(claudeInstall("claude").writable).toBe(false);
        chmodSync(join(root, "one", "lib", "node_modules"), 0o755);
      }
    } finally {
      resetPathCacheForTests();
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("isAppInstalledClaude", () => {
  it("is true only when the claude a turn runs is the one in the app's engines folder", () => {
    const root = mkdtempSync(join(tmpdir(), "dusk-claude-update-"));
    try {
      const engines = join(root, "tools", "npm", "bin");
      const other = join(root, "elsewhere");
      mkdirSync(engines, { recursive: true });
      mkdirSync(other, { recursive: true });
      // Windows discovery follows PATHEXT; an extensionless POSIX stub is not a runnable CLI there.
      const name = process.platform === "win32" ? "claude.cmd" : "claude";
      writeFileSync(join(engines, name), process.platform === "win32" ? "@echo off\r\n" : "#!/bin/sh\n", { mode: 0o755 });
      resetPathCacheForTests();
      registerPathDir(engines);

      expect(isAppInstalledClaude("claude", engines)).toBe(true);
      expect(isAppInstalledClaude("claude", other)).toBe(false);
      expect(isAppInstalledClaude("/opt/homebrew/bin/claude", engines)).toBe(false);
      expect(isAppInstalledClaude("/usr/local/bin/ag claude agp", engines)).toBe(false);
    } finally {
      resetPathCacheForTests();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("names the same package ClaudeDriver installs", () => {
    expect(npmPackageOf(ClaudeDriver.install)).toBe(CLAUDE_CODE_PACKAGE);
  });
});
