import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// Windows Node (since CVE-2024-27980) throws spawn EINVAL synchronously for a .cmd/.bat started without a shell.
vi.mock("node:child_process", async (original) => {
  const real = await original<typeof import("node:child_process")>();
  const refuseBatch = (file: string, options?: { shell?: unknown }) => {
    if (process.platform === "win32" && /\.(?:cmd|bat)$/i.test(file) && !options?.shell)
      throw Object.assign(new Error("spawn EINVAL"), { code: "EINVAL", errno: -4071, syscall: "spawn" });
  };
  return {
    ...real,
    execFile: ((file: string, args: string[], options: { shell?: unknown }, cb: unknown) => {
      refuseBatch(file, options);
      return real.execFile(file, args, options as never, cb as never);
    }) as typeof real.execFile,
  };
});

const { probeOpenCodeVersion } = await import("./opencode-pick.ts");

const realPlatform = process.platform;
const realPathext = process.env.PATHEXT;
const dirs: string[] = [];

afterEach(() => {
  Object.defineProperty(process, "platform", { value: realPlatform, configurable: true });
  if (realPathext === undefined) delete process.env.PATHEXT;
  else process.env.PATHEXT = realPathext;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** What `npm i -g opencode-ai` leaves in %APPDATA%\npm: a cmd-shim over a node script (its separators are the host's,
 * so the simulated Windows resolves it on this filesystem). */
function npmOpenCode(version: string): string {
  const dir = mkdtempSync(join(tmpdir(), "dusk-opencode-npm-"));
  dirs.push(dir);
  const bin = join(dir, "node_modules", "opencode-ai", "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "opencode"), `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(`${version}\n`)});\n`);
  const shim = join(dir, "opencode.cmd");
  writeFileSync(shim, [
    "@ECHO off", "GOTO start", ":find_dp0", "SET dp0=%~dp0", "EXIT /b", ":start", "SETLOCAL", "CALL :find_dp0",
    'IF EXIST "%dp0%\\node.exe" (', '  SET "_prog=%dp0%\\node.exe"', ") ELSE (", '  SET "_prog=node"', "  SET PATHEXT=%PATHEXT:;.JS;=;%", ")",
    'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\opencode-ai\\bin\\opencode" %*', "",
  ].join("\r\n").replaceAll("\\", sep));
  return shim;
}

describe("reading an OpenCode version on Windows", () => {
  it("reads an npm-installed opencode.cmd through what it wraps, since Windows refuses to spawn the .cmd itself", async () => {
    const shim = npmOpenCode("1.14.2");
    Object.defineProperty(process, "platform", { value: "win32", configurable: true });
    process.env.PATHEXT = ".COM;.EXE;.BAT;.CMD";
    await expect(probeOpenCodeVersion(shim)).resolves.toBe("1.14.2");
  });

  it("gives no version, never a thrown spawn error, for a .cmd it cannot see through", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-opencode-cmd-"));
    dirs.push(dir);
    const shim = join(dir, "opencode.cmd");
    writeFileSync(shim, "@echo off\r\nopencode-real.exe %*\r\n");
    Object.defineProperty(process, "platform", { value: "win32", configurable: true });
    process.env.PATHEXT = ".COM;.EXE;.BAT;.CMD";
    await expect(probeOpenCodeVersion(shim)).resolves.toBeNull();
  });
});
