import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, it } from "vitest";

import { fixtureServer, guardRealEngines, realEngine, temporaryRoots } from "./engine-guard.ts";

// stand-ins for installed engines: outside every temporary folder, never run
const installed = join(dirname(fileURLToPath(import.meta.url)), "..", "node_modules", ".cache", `dusk-engine-guard-unit-${process.pid}`);
const bin = join(installed, "bin"), sdk = join(installed, "@anthropic-ai", "claude-agent-sdk", "cli.js");
mkdirSync(bin, { recursive: true });
mkdirSync(dirname(sdk), { recursive: true });
for (const file of [join(bin, "claude"), join(bin, "codex"), sdk]) writeFileSync(file, "", { mode: 0o755 });
const fixtureHome = mkdtempSync(join(tmpdir(), "dusk-engine-guard-"));
mkdirSync(join(fixtureHome, "bin"));
writeFileSync(join(fixtureHome, "bin", "claude"), "", { mode: 0o755 });
afterAll(() => { rmSync(installed, { recursive: true, force: true }); rmSync(fixtureHome, { recursive: true, force: true }); });
const fixtures = temporaryRoots();

it("refuses an installed engine CLI however it is named, and lets a fixture engine in a temporary folder run", () => {
  expect(realEngine("claude", ["-p", "hi"], fixtures, bin)).toBe("claude");
  expect(realEngine(join(bin, "codex"), ["app-server"], fixtures)).toBe("codex");
  expect(realEngine("claude -p hello", [], fixtures, bin)).toBe("claude");
  expect(realEngine(process.execPath, [sdk], fixtures)).toBe("@anthropic-ai/claude-agent-sdk");
  expect(realEngine("claude", [], fixtures, join(fixtureHome, "bin"))).toBeNull();
  expect(realEngine("git", ["status"], fixtures)).toBeNull();
});

it("lets the read-only probes through, and an engine that is not installed fail on its own", () => {
  expect(realEngine("claude", ["--version"], fixtures, bin)).toBeNull();
  expect(realEngine("claude", ["auth", "status", "--json"], fixtures, bin)).toBeNull();
  expect(realEngine("claude", ["-p", "--version"], fixtures, bin)).toBe("claude");
  expect(realEngine("claude", ["-p", "hi"], fixtures, "/nonexistent")).toBeNull();
});

it("refuses to fetch an engine through a real package manager, into a temporary folder too", () => {
  const install = (manager: string, path: string) => realEngine(manager, ["install", "-g", "--prefix", fixtureHome, "@anthropic-ai/claude-code@latest"], fixtures, path);
  writeFileSync(join(bin, "npm"), "", { mode: 0o755 });
  writeFileSync(join(bin, "npm-cli.js"), "");
  writeFileSync(join(fixtureHome, "bin", "npm"), "", { mode: 0o755 });
  expect(install("npm", bin)).toBe("@anthropic-ai/claude-code");
  expect(install(join(bin, "npm"), "")).toBe("@anthropic-ai/claude-code");
  expect(realEngine(process.execPath, [join(bin, "npm-cli.js"), "update", "-g", "opencode-ai"], fixtures)).toBe("opencode-ai");
  expect(realEngine("npm install -g @openai/codex", [], fixtures, bin)).toBe("@openai/codex");
  expect(install("npm", join(fixtureHome, "bin"))).toBeNull();
  expect(realEngine("npm", ["view", "@anthropic-ai/claude-code@latest", "version"], fixtures, bin)).toBeNull();
  expect(realEngine("npm", ["install", "-g", "left-pad"], fixtures, bin)).toBeNull();
});

it("guards a server whose data folder is temporary, never an installed one, unless a live check allows real engines", () => {
  expect(fixtureServer({ DUSK_DATA_DIR: fixtureHome })).toBe(true);
  expect(fixtureServer({ DUSK_DATA_DIR: fixtureHome, DUSK_ALLOW_REAL_ENGINES: "1" })).toBe(false);
  // the account's real home: the suite's setup points HOME at a throwaway folder under the temp root
  expect(fixtureServer({ DUSK_DATA_DIR: join(userInfo().homedir, ".duskbot") })).toBe(false);
  expect(fixtureServer({})).toBe(false);
});

it("stops a spawn of a real engine through the live child_process exports", async () => {
  guardRealEngines(fixtures, (engine) => { throw new Error(`refused ${engine}`); });
  const { spawn, execFileSync } = await import("node:child_process");
  expect(() => spawn(process.execPath, [sdk])).toThrow("refused @anthropic-ai/claude-agent-sdk");
  expect(() => execFileSync(join(bin, "codex"), ["exec", "hello"])).toThrow("refused codex");
});

it("keeps execFile's and exec's promisified answers whole, so code awaiting { stdout } reads what the command printed", async () => {
  guardRealEngines(fixtures, (engine) => { throw new Error(`refused ${engine}`); });
  const { execFile, exec } = await import("node:child_process");
  const { promisify } = await import("node:util");
  expect(await promisify(execFile)(process.execPath, ["-e", "process.stdout.write('{}')"], { encoding: "utf8" })).toEqual({ stdout: "{}", stderr: "" });
  expect(await promisify(exec)(`"${process.execPath}" -e "process.stdout.write('ok')"`, { encoding: "utf8" })).toEqual({ stdout: "ok", stderr: "" });
  await expect(async () => promisify(execFile)(join(bin, "codex"), ["exec", "hello"])).rejects.toThrow("refused codex");
});
