import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { configureDiskRoom, diskIsTight, ensureRoom, guardDiskFullRejections, refillReserve, reserveBytesFromEnv, reserveStatus, resetDiskRoomForTests, turnTempDir, withRoom } from "./disk-room.ts";

const MIB = 1024 * 1024;
const dirs: string[] = [];
const enospc = () => Object.assign(new Error("ENOSPC: no space left on device, write"), { code: "ENOSPC" });
function setup(free: { bytes: number }, onPressure = vi.fn()) {
  const dataDir = mkdtempSync(join(tmpdir(), "dusk-disk-room-"));
  dirs.push(dataDir);
  let clock = 0;
  configureDiskRoom({ dataDir, reserveBytes: 8 * MIB, space: () => ({ totalBytes: 1024 * MIB, freeBytes: free.bytes }), onPressure, now: () => (clock += 1000) });
  return { dataDir, onPressure, reserve: join(dataDir, "cache", "disk-room.reserve") };
}
afterEach(() => { resetDiskRoomForTests(); for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("the reserve", () => {
  it("is real blocks, made only while the disk has plenty of room", async () => {
    const free = { bytes: 10 * MIB };
    const { reserve } = setup(free);
    expect(await refillReserve()).toBe(0);
    expect(existsSync(reserve)).toBe(false);
    free.bytes = 500 * MIB;
    expect(await refillReserve()).toBe(8 * MIB);
    expect(statSync(reserve).blocks * 512).toBeGreaterThanOrEqual(8 * MIB);
    expect(reserveStatus()).toEqual({ reserveBytes: 8 * MIB, targetBytes: 8 * MIB });
  });

  it("is let out a slice at a time when an essential write finds the disk nearly full, asking for a clean each time", async () => {
    const free = { bytes: 500 * MIB };
    const { onPressure } = setup(free);
    await refillReserve();
    ensureRoom();
    expect(reserveStatus()?.reserveBytes).toBe(8 * MIB);
    free.bytes = 0;
    ensureRoom();
    expect(reserveStatus()?.reserveBytes).toBe(6 * MIB);
    expect(onPressure).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 5; i++) ensureRoom();
    expect(reserveStatus()?.reserveBytes).toBe(0);
    expect(diskIsTight()).toBe(true);
  });

  it("gives a write the disk refused one more try after letting a slice out, and only for a full disk", async () => {
    const free = { bytes: 500 * MIB };
    setup(free);
    await refillReserve();
    let tries = 0;
    expect(withRoom(() => { if (++tries === 1) throw enospc(); return "saved"; })).toBe("saved");
    expect(tries).toBe(2);
    expect(reserveStatus()?.reserveBytes).toBe(6 * MIB);
    expect(() => withRoom(() => { throw new Error("EACCES"); })).toThrow("EACCES");
    expect(reserveStatus()?.reserveBytes).toBe(6 * MIB);
  });

  it("lets a write fail as before once the reserve is gone", () => {
    setup({ bytes: 0 });
    expect(() => withRoom(() => { throw enospc(); })).toThrow("ENOSPC");
  });

  it("is sized from DUSK_DISK_RESERVE_MB, 0 turning it off", () => {
    expect(reserveBytesFromEnv(undefined)).toBe(64 * MIB);
    expect(reserveBytesFromEnv("4")).toBe(4 * MIB);
    expect(reserveBytesFromEnv("0")).toBe(0);
    expect(reserveBytesFromEnv("lots")).toBe(64 * MIB);
  });
});

describe("a turn's temporary folder", () => {
  it("moves to the app's own folder when the system's is full", () => {
    const free = { bytes: 500 * MIB };
    const { dataDir } = setup(free);
    const roomy = turnTempDir("dusk-test-");
    dirs.push(roomy);
    expect(resolve(roomy).startsWith(resolve(tmpdir()))).toBe(true);
    free.bytes = MIB;
    const spare = turnTempDir("dusk-test-");
    expect(resolve(spare).startsWith(resolve(dataDir, "tmp"))).toBe(true);
  });
});

describe("guardDiskFullRejections", () => {
  it("logs a background save the full disk refused and lets every other rejection end the process", () => {
    const before = process.listeners("unhandledRejection");
    guardDiskFullRejections();
    const added = process.listeners("unhandledRejection").find((listener) => !before.includes(listener))!;
    process.removeListener("unhandledRejection", added);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => added(enospc(), Promise.resolve())).not.toThrow();
    expect(() => added(new Error("boom"), Promise.resolve())).toThrow("boom");
    error.mockRestore();
  });
});
