import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { BOX_SCRATCH_SCRIPT, BoxDiskNotes, boxScratchArgs, clearBoxScratch, clearDesktops, parseBoxScratch, type BoxScratchMode } from "./box-scratch.ts";

const DAY_MS = 24 * 60 * 60_000;
const gnuFind = spawnSync("find", [".", "-maxdepth", "0", "-printf", "%p"], { encoding: "utf8" }).stdout === ".";

const homes: string[] = [];
function box(): string {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "dusk-box-home-")));
  homes.push(home);
  return home;
}
function file(path: string, ageMs = 0): string {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, "x");
  const at = new Date(Date.now() - ageMs);
  utimesSync(path, at, at);
  return path;
}
/** The script exactly as a desktop runs it, with its home moved into a temporary folder. */
function run(home: string, mode: BoxScratchMode, limit = 100): string {
  return execFileSync("bash", ["-c", BOX_SCRATCH_SCRIPT.replaceAll("/home/cua", home), "dusk-scratch", mode, String(limit)], { encoding: "utf8" });
}
afterEach(() => { for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true }); });

describe("boxScratchArgs", () => {
  it("runs the fixed script as the desktop user, with only the mode and limit as arguments", () => {
    const args = boxScratchArgs("my-vps", "dusk-vps-bot-1-abc", "turn");
    expect(args.slice(0, 2)).toEqual(["-H", "ssh://my-vps"]);
    expect(args.slice(2, 7)).toEqual(["exec", "-u", "cua", "dusk-vps-bot-1-abc", "bash"]);
    expect(args.slice(-4)).toEqual([BOX_SCRATCH_SCRIPT, "dusk-scratch", "turn", "80"]);
  });

  it("refuses a container reference that is not a plain name or id", () => {
    for (const bad of ["", "-rf", "a b", "a;rm", "../x"]) expect(() => boxScratchArgs("my-vps", bad, "sweep")).toThrow();
  });
});

describe("clearBoxScratch", () => {
  it("reads the disk line, and treats an unreachable desktop as nothing to clear", async () => {
    expect(parseBoxScratch("disk 83 full\n")).toEqual({ usedPercent: 83, full: true });
    expect(parseBoxScratch("noise\ndisk 41 ok\n")).toEqual({ usedPercent: 41, full: false });
    expect(parseBoxScratch("")).toBeNull();
    expect(await clearBoxScratch(async () => ({ stdout: "disk 12 ok\n" }), "my-vps", "box", "sweep")).toEqual({ usedPercent: 12, full: false });
    expect(await clearBoxScratch(async () => { throw new Error("is not running"); }, "my-vps", "box", "turn")).toBeNull();
  });

  it("keeps a calm note only while the desktop is still full", () => {
    const notes = new BoxDiskNotes();
    notes.record("bot-1", { usedPercent: 91, full: true });
    expect(notes.note("bot-1")).toMatch(/nearly out of disk space/);
    expect(notes.note("bot-1")).not.toMatch(/—/);
    notes.record("bot-1", null);
    expect(notes.note("bot-1")).not.toBe("");
    notes.record("bot-1", { usedPercent: 60, full: false });
    expect(notes.note("bot-1")).toBe("");
  });
});

// the script runs in the bot computer's Linux container; Windows has no bash that reads its paths
describe.skipIf(process.platform === "win32")("the desktop's scratch script", () => {
  it("empties the scratch folder at a turn's end and touches nothing else", () => {
    const home = box();
    const shot = file(join(home, "scratch", "shot.png"));
    const recording = file(join(home, "scratch", "rec", "screen.mp4"));
    const report = file(join(home, "workspace", "report.pdf"), 3 * DAY_MS);
    const download = file(join(home, "Downloads", "invoice.pdf"), 3 * DAY_MS);
    const dump = file(join(home, ".config", "chromium", "Crash Reports", "pending", "fresh.dmp"));
    symlinkSync(report, join(home, "scratch", "linked-report.pdf"));
    expect(parseBoxScratch(run(home, "turn"))?.full).toBe(false);
    expect(existsSync(shot)).toBe(false);
    expect(existsSync(recording)).toBe(false);
    expect(existsSync(join(home, "scratch", "linked-report.pdf"))).toBe(false);
    expect(existsSync(join(home, "scratch"))).toBe(true);
    expect(existsSync(report)).toBe(true);
    expect(existsSync(download)).toBe(true);
    expect(existsSync(dump)).toBe(true);
  });

  it("sweeps only day-old scratch and crash dumps", () => {
    const home = box();
    const old = file(join(home, "scratch", "old.png"), DAY_MS + 5 * 60_000);
    const fresh = file(join(home, "scratch", "fresh.png"));
    const oldDump = file(join(home, ".config", "chromium", "Crash Reports", "old.dmp"), DAY_MS + 5 * 60_000);
    const screenDump = file(join(home, ".config", "omb", "screens", "a".repeat(64), "chromium", "Crash Reports", "old.dmp"), DAY_MS + 5 * 60_000);
    const report = file(join(home, "workspace", "old-report.pdf"), 30 * DAY_MS);
    run(home, "sweep");
    expect(existsSync(old)).toBe(false);
    expect(existsSync(oldDump)).toBe(false);
    expect(existsSync(screenDump)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
    expect(existsSync(report)).toBe(true);
  });

  it("leaves a scratch folder alone when it is a link somewhere else", () => {
    const home = box();
    const report = file(join(home, "workspace", "report.pdf"), 3 * DAY_MS);
    symlinkSync(join(home, "workspace"), join(home, "scratch"));
    run(home, "turn");
    expect(existsSync(report)).toBe(true);
  });

  it.runIf(gnuFind)("over the disk limit, clears the oldest scratch and reports the disk still full when that is not enough", () => {
    const home = box();
    const old = file(join(home, "scratch", "old.png"), 60_000);
    const report = file(join(home, "workspace", "report.pdf"), 3 * DAY_MS);
    const result = parseBoxScratch(run(home, "sweep", 0));
    expect(existsSync(old)).toBe(false);
    expect(existsSync(report)).toBe(true);
    expect(result?.full).toBe(true);
  });
});

describe.skipIf(process.platform === "win32")("package caches in a bot desktop", () => {
  it("are emptied only for the person's clean or an idle desktop over the line, never at a turn's end, never npx's or uv's tool folders, never through a link", () => {
    const home = box();
    const npm = () => file(join(home, ".npm", "_cacache", "content-v2", "blob"));
    const pip = file(join(home, ".cache", "pip", "http", "wheel"));
    const npx = file(join(home, ".npm", "_npx", "abc", "server.js"));
    const uv = file(join(home, ".cache", "uv", "tools", "x.py"));
    const kept = file(join(home, "projects", "app", "package.json"));
    let blob = npm();
    run(home, "turn", 0);
    run(home, "sweep", 0);
    expect([existsSync(blob), existsSync(pip)]).toEqual([true, true]);
    run(home, "idleSweep", 100);
    expect(existsSync(blob)).toBe(true);
    run(home, "idleSweep", 0);
    expect([existsSync(blob), existsSync(pip)]).toEqual([false, false]);
    blob = npm();
    run(home, "clean", 100);
    expect([existsSync(blob), existsSync(npx), existsSync(uv), existsSync(kept)]).toEqual([false, true, true, true]);
    const outside = file(join(box(), "precious.txt"));
    rmSync(join(home, ".cache", "pnpm"), { recursive: true, force: true });
    symlinkSync(join(outside, ".."), join(home, ".cache", "pnpm"));
    run(home, "clean", 100);
    expect(existsSync(outside)).toBe(true);
  });
});

describe("clearDesktops", () => {
  it("never cleans a desktop in use and only sweeps it, so a turn never loses its caches", async () => {
    const targets = [{ ownerId: "busy" }, { ownerId: "idle" }];
    const calls: string[] = [];
    const clear = async (target: { ownerId: string }, mode: string) => { calls.push(`${target.ownerId}:${mode}`); };
    expect(await clearDesktops(targets, "clean", (t) => t.ownerId === "busy", clear)).toEqual(["busy"]);
    await clearDesktops(targets, "sweep", (t) => t.ownerId === "busy", clear);
    expect(calls).toEqual(["idle:clean", "busy:sweep", "idle:idleSweep"]);
  });
});
