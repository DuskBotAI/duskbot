import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

import { isRefusedSpawn, keepRunningOnRefusedSpawns, spawnSite } from "./refused-spawn.ts";

const GUARD = fileURLToPath(new URL("./refused-spawn.ts", import.meta.url));

/** A real node process with the guard on: an argv past ARG_MAX makes spawn() throw E2BIG, the same synchronous
 *  throw Windows makes for spawn UNKNOWN. */
function runWithGuard(body: string, guarded = true) {
  const script = `${guarded ? `const { keepRunningOnRefusedSpawns } = await import(${JSON.stringify(GUARD)}); keepRunningOnRefusedSpawns();` : ""}
const { spawn } = await import("node:child_process");
${body}`;
  return spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", script], { encoding: "utf8", timeout: 20_000 });
}
const REFUSED_FROM_A_TIMER = `setTimeout(() => spawn("/bin/echo", ["x".repeat(4 * 1024 * 1024)], { windowsHide: true }), 5);
setTimeout(() => console.log("still serving"), 100);`;

describe.skipIf(process.platform === "win32")("a program the system refuses to start", () => {
  it("ends an unguarded process, which is how the server crashed", () => {
    const run = runWithGuard(REFUSED_FROM_A_TIMER, false);
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/Error: spawn E2BIG/);
    expect(run.stdout).not.toContain("still serving");
  });

  it("no longer ends the server, from a timer or a rejection nobody handled", () => {
    const run = runWithGuard(`${REFUSED_FROM_A_TIMER}
process.on("unhandledRejection", (reason) => { throw reason; });
setTimeout(() => void new Promise(() => spawn("/bin/echo", ["y".repeat(4 * 1024 * 1024)], { windowsHide: true })), 20);
setTimeout(() => Promise.reject(new Error("unrelated")).catch(() => {}), 30);`);
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("still serving");
    expect(run.stderr).toMatch(/a program could not start \(E2BIG\); the server keeps running \[/);
    expect(run.stderr).not.toMatch(/^Error: spawn/m);
  });

  it("still ends the server with exit 1 for any other uncaught throw, printed with its header", () => {
    const run = runWithGuard(`setTimeout(() => { throw new TypeError("boom"); }, 5); setTimeout(() => console.log("after"), 200);`);
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/^TypeError: boom/m);
    expect(run.stdout).not.toContain("after");
  });
});

describe("isRefusedSpawn", () => {
  it("is Node's synchronous spawn throw, not a child's error event or another failure", () => {
    expect(isRefusedSpawn(Object.assign(new Error("spawn UNKNOWN"), { errno: -4094, code: "UNKNOWN", syscall: "spawn" }))).toBe(true);
    expect(isRefusedSpawn(Object.assign(new Error("spawn agy.exe ENOENT"), { errno: -2, code: "ENOENT", syscall: "spawn agy.exe" }))).toBe(false);
    expect(isRefusedSpawn(Object.assign(new Error("open"), { errno: -2, code: "ENOENT", syscall: "open" }))).toBe(false);
    expect(isRefusedSpawn({ syscall: "spawn", errno: -4094 })).toBe(false);
    expect(isRefusedSpawn(new Error("spawn UNKNOWN"))).toBe(false);
  });
});

describe("keepRunningOnRefusedSpawns", () => {
  it("names where the spawn came from and keeps the process; prints and exits 1 on anything else", () => {
    const handlers: Array<(error: unknown) => void> = [];
    const proc = { on: (_event: string, handler: (error: unknown) => void) => { handlers.push(handler); return proc; }, exit: vi.fn() };
    const warn = vi.fn(), fail = vi.fn();
    keepRunningOnRefusedSpawns({ proc: proc as never, warn, fail });
    const refused = Object.assign(new Error("spawn UNKNOWN"), { errno: -4094, code: "UNKNOWN", syscall: "spawn" });
    refused.stack = "Error: spawn UNKNOWN\n    at ChildProcess.spawn (node:internal/child_process:421:11)\n    at spawn (node:child_process:761:9)\n    at readUsage (C:\\app\\server\\index.js:10:3)";
    handlers[0]!(refused);
    expect(warn).toHaveBeenCalledWith("server: a program could not start (UNKNOWN); the server keeps running [readUsage (C:\\app\\server\\index.js:10:3)]");
    expect(proc.exit).not.toHaveBeenCalled();
    handlers[0]!("thrown text");
    expect(fail).toHaveBeenCalledWith("Uncaught 'thrown text'");
    expect(proc.exit).toHaveBeenCalledWith(1);
  });

  it("finds the first frame outside Node", () => {
    expect(spawnSite(Object.assign(new Error("x"), { stack: "Error: x\n    at node:internal/a:1:1\n    at poll (/srv/s.js:2:3)" }))).toBe("poll (/srv/s.js:2:3)");
    expect(spawnSite(Object.assign(new Error("x"), { stack: "Error: x" }))).toBeNull();
  });
});
