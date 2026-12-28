import type { ExecFileOptions } from "node:child_process";
import { describe, expect, it } from "vitest";

import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { claudeInstall, claudeUpdateCommand, type ClaudeInstall } from "./claude-install.ts";
import { CLAUDE_CODE_PACKAGE, ClaudeUpdateError, isAppInstalledClaude, updateClaudeCli, type ClaudeUpdateTools } from "./claude-update.ts";
import { ClaudeDriver } from "./drivers/claude.ts";
import { npmPackageOf } from "./engine-install.ts";
import { registerPathDir, resetPathCacheForTests } from "./env-path.ts";

type Callback = (error: Error | null, stdout: string, stderr?: string) => void;

const COMMAND = "sudo -u dusk -H npm install -g --prefix /home/dusk/.local @anthropic-ai/claude-code@latest";
const native: ClaudeInstall = { path: "/home/dusk/.local/bin/claude", npmPrefix: null, writable: false, others: [] };
const npmCopy: ClaudeInstall = { path: "/home/dusk/.local/bin/claude", npmPrefix: "/home/dusk/.local", writable: true, others: [] };

/** A computer with one runnable Claude: `version` is what the copy a bot runs answers, whatever an updater claims. */
function computer(version: string, onUpdate: (state: { version: string }) => { stdout?: string; error?: Error } = () => ({})) {
  const state = { version }, ran: string[] = [], logged: string[] = [];
  const execute = (_cli: string, args: string[], _options: ExecFileOptions, callback: Callback) => {
    ran.push(args.join(" "));
    if (args[0] === "--version") return callback(null, `${state.version} (Claude Code)\n`);
    const { stdout = "", error = null } = onUpdate(state);
    callback(error, stdout);
  };
  const tools = (over: Partial<ClaudeUpdateTools> = {}): Partial<ClaudeUpdateTools> => ({
    owns: () => false,
    install: () => native,
    reinstall: async () => { throw new Error("npm is not installed on this server."); },
    updateNpm: async () => { throw new Error("not an npm copy"); },
    log: (line) => { logged.push(line); },
    ...over,
  });
  return { state, ran, logged, execute, tools };
}
const failure = async (run: Promise<unknown>): Promise<ClaudeUpdateError> => run.then(() => { throw new Error("it succeeded"); }, (error) => error);

describe("updateClaudeCli", () => {
  it("runs the official updater for a native install and reports the version a bot runs now", async () => {
    const pc = computer("2.1.314", (state) => { state.version = "2.1.358"; return { stdout: "Successfully updated from 2.1.314 to version 2.1.358\n" }; });
    await expect(updateClaudeCli("claude", { PATH: "/bin" }, pc.execute, pc.tools())).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.ran).toEqual(["--version", "update", "--version"]);
    expect(pc.logged).toEqual([]);
  });

  it("accepts an install that is already the newest its channel has", async () => {
    const pc = computer("2.1.352", () => ({ stdout: "Claude Code is up to date (2.1.352)\n" }));
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools())).resolves.toEqual({ version: "2.1.352 (Claude Code)" });
  });

  it("updates an npm copy in its own folder: `claude update` uses npm's default folder, which the VPS account may not write", async () => {
    const pc = computer("2.1.314", () => ({ error: new Error("Error: Insufficient permissions to install update") }));
    const prefixes: string[] = [];
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools({
      install: () => npmCopy, updateNpm: async (prefix) => { prefixes.push(prefix); pc.state.version = "2.1.358"; },
    }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(prefixes).toEqual(["/home/dusk/.local"]);
    expect(pc.ran).not.toContain("update");
  });

  it("never reports success when the updater changed another copy", async () => {
    // word for word what Claude Code 2.1.314 prints, exit 0, with npm's prefix on another folder
    const pc = computer("2.1.314", () => ({ stdout: "New version available: 2.1.358 (current: 2.1.314)\nSuccessfully updated from 2.1.314 to version 2.1.358\n" }));
    const error = await failure(updateClaudeCli("/home/dusk/.local/bin/claude", {}, pc.execute, pc.tools()));
    expect(error).toBeInstanceOf(ClaudeUpdateError);
    expect(error.message).toContain("still version 2.1.314");
    expect(pc.logged.join()).toContain("the updater said 2.1.358, but /home/dusk/.local/bin/claude is still 2.1.314");
  });

  it("uses the app's own copy when the one on PATH belongs to another account", async () => {
    const pc = computer("2.1.314");
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools({
      install: () => ({ path: "/usr/local/bin/claude", npmPrefix: "/usr/local", writable: false, others: [] }),
      reinstall: async () => { pc.state.version = "2.1.358"; },
    }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.logged.join()).toContain("/usr/local belongs to another account");
  });

  it("leaves a path the person set alone, and says what to run", async () => {
    const pc = computer("2.1.314");
    let reinstalled = false;
    const error = await failure(updateClaudeCli("/usr/local/bin/claude", {}, pc.execute, pc.tools({
      install: () => ({ path: "/usr/local/bin/claude", npmPrefix: "/usr/local", writable: false, others: ["/opt/claude"] }),
      reinstall: async () => { reinstalled = true; },
    })));
    expect(reinstalled).toBe(false);
    expect(error.command).toBe(`${process.platform === "win32" ? "" : "sudo "}npm install -g --prefix /usr/local @anthropic-ai/claude-code@latest`);
    expect(pc.logged.join()).toContain("other copies: /opt/claude");
  });

  it("keeps the raw cause for the log and gives the person one plain sentence", async () => {
    const pc = computer("2.1.314", () => ({ error: Object.assign(new Error("exit 1"), { code: 1, stderr: "EACCES: permission denied, mkdir '/usr/lib/node_modules'" }) }));
    const error = await failure(updateClaudeCli("claude", {}, pc.execute, pc.tools()));
    expect(error.message).toBe("Claude could not be updated here and is still version 2.1.314. Run the command below on the computer that runs dusk bot, then try again.");
    expect(pc.logged.join()).toContain("EACCES: permission denied");
    expect(pc.logged.join()).toContain("npm is not installed on this server");
  });

  it("hands a Homebrew copy its own command", async () => {
    const pc = computer("2.1.314", () => ({ stdout: "Update available: 2.1.314 → 2.1.358\nTo update, run:\n  brew upgrade claude-code\n" }));
    expect((await failure(updateClaudeCli("claude", {}, pc.execute, pc.tools()))).command).toBe("brew upgrade claude-code");
  });

  it("updates the copy the app installed through npm, not `claude update`", async () => {
    const pc = computer("2.1.314");
    await expect(updateClaudeCli("claude", {}, pc.execute, pc.tools({ owns: () => true, reinstall: async () => { pc.state.version = "2.1.358"; } }))).resolves.toEqual({ version: "2.1.358 (Claude Code)" });
    expect(pc.ran).toEqual(["--version", "--version"]);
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
