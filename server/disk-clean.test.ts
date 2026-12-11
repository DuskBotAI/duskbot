import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { cleanRegenerable, diskNumbers, isAlmostFull, storageReport } from "./disk-clean.ts";

const roots: string[] = [];
const HOUR = 3_600_000;
function bytes(path: string, size = 64 * 1024, ageMs = 0): string {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.alloc(size, 1));
  const at = new Date(Date.now() - ageMs);
  utimesSync(path, at, at);
  return path;
}
/** A dusk cloud's /data: the machine home, the app's data folder in it, and everything a full disk held. */
function cloud() {
  const home = mkdtempSync(join(tmpdir(), "dusk-disk-clean-"));
  roots.push(home);
  const dataDir = join(home, ".duskbot");
  const oldTemp = join(dataDir, "tmp", "dusk-old-download");
  const files = {
    npm: bytes(join(home, ".npm", "_cacache", "content-v2", "blob")),
    pip: bytes(join(home, ".cache", "pip", "http", "wheel")),
    npmrc: bytes(join(home, ".npmrc"), 10),
    appCache: bytes(join(dataDir, "cache", "models", "index.json")),
    reserve: bytes(join(dataDir, "cache", "disk-room.reserve")),
    oldTemp: bytes(join(oldTemp, "part.bin")),
    freshTemp: bytes(join(dataDir, "tmp", "dusk-mcp-now", "mcp.json")),
    idleCache: bytes(join(dataDir, "agent-browser-profiles", "idle", "Cache", "data_0")),
    idleCookies: bytes(join(dataDir, "agent-browser-profiles", "idle", "Default", "Cookies")),
    busyCache: bytes(join(dataDir, "agent-browser-profiles", "busy", "Cache", "data_0")),
    chat: bytes(join(dataDir, "messages.db")),
    memory: bytes(join(dataDir, "memory", "facts.json")),
    projects: bytes(join(home, "projects", "site", "index.html"), 256 * 1024),
    snapshot: bytes(join(home, "home", ".omb-snapshot.tar")),
  };
  const old = new Date(Date.now() - 3 * HOUR);
  utimesSync(oldTemp, old, old);
  symlinkSync("/nonexistent", join(dataDir, "agent-browser-profiles", "busy", "SingletonLock"));
  const systemTemp = join(home, "system-tmp");
  const leftover = bytes(join(systemTemp, "dusk-system-abc", "prompt.txt"));
  const others = bytes(join(systemTemp, "someone-else", "file"));
  utimesSync(join(systemTemp, "dusk-system-abc"), old, old);
  utimesSync(join(systemTemp, "someone-else"), old, old);
  return { home, dataDir, systemTemp, files: { ...files, leftover, others } };
}
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

describe("cleanRegenerable", () => {
  it("deletes only what is fetched or made again, and never a running browser's cache, the reserve or anyone's files", async () => {
    const { home, dataDir, systemTemp, files } = cloud();
    const result = await cleanRegenerable({ dataDir, home, systemTemp });
    const gone = (path: string) => !existsSync(path);
    expect([files.npm, files.pip, files.appCache, files.oldTemp, files.idleCache, files.leftover].every(gone)).toBe(true);
    expect([files.npmrc, files.reserve, files.freshTemp, files.idleCookies, files.busyCache, files.chat, files.memory, files.projects, files.snapshot, files.others].every(existsSync)).toBe(true);
    expect(result.kinds.map((k) => k.kind).sort()).toEqual(["browserCache", "cache", "temp"]);
    expect(result.kinds.reduce((sum, k) => sum + k.bytes, 0)).toBeGreaterThanOrEqual(5 * 64 * 1024);
  });

  it("leaves a person's own computer's home alone", async () => {
    const { dataDir, systemTemp, files } = cloud();
    await cleanRegenerable({ dataDir, home: null, systemTemp });
    expect([files.npm, files.pip, files.leftover].every(existsSync)).toBe(true);
    expect(existsSync(files.appCache)).toBe(false);
  });
});

describe("storageReport", () => {
  it("names what is using the disk, biggest first, and how much a clean would free", async () => {
    const { home, dataDir, systemTemp } = cloud();
    const report = await storageReport({ dataDir, home, systemTemp });
    const kinds = report.items.map((item) => item.kind === "folder" ? `folder:${item.name}` : item.kind);
    expect(kinds).toContain("folder:projects");
    expect(kinds).toContain("app");
    expect(kinds).not.toContain("folder:.duskbot");
    expect(kinds).not.toContain("folder:.npm");
    expect(kinds).not.toContain("folder:system-tmp");
    expect(report.items.find((item) => item.kind === "folder")?.cleanable).toBe(false);
    expect(report.items.filter((item) => item.cleanable).map((item) => item.kind).sort()).toEqual(["browserCache", "cache", "temp"]);
    expect(report.cleanableBytes).toBe(report.items.filter((item) => item.cleanable).reduce((sum, item) => sum + item.bytes, 0));
    expect([...report.items].sort((a, b) => b.bytes - a.bytes)).toEqual(report.items);
    expect(report.system).toBeNull();
  });
});

describe("almost full", () => {
  it("is 90% used or under 1 GiB free", () => {
    const GIB = 1024 ** 3, block = 4096, blocks = (20 * GIB) / block;
    const at = (usedShare: number) => diskNumbers({ blocks, bsize: block, bfree: Math.round(blocks * (1 - usedShare)), bavail: Math.round(blocks * (1 - usedShare)) });
    expect(isAlmostFull(at(0.81))).toBe(false);
    expect(isAlmostFull(at(0.9))).toBe(true);
    expect(at(1).usedPercent).toBe(100);
    expect(isAlmostFull(diskNumbers({ blocks: 1000, bsize: block, bfree: 900, bavail: 900 }))).toBe(true);
  });
});
