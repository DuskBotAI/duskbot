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
  age(path, ageMs);
  return path;
}
function age(path: string, ageMs: number): void {
  const at = new Date(Date.now() - ageMs);
  utimesSync(path, at, at);
}
/** A folder whose every entry, itself included, was last changed `ageMs` ago. */
function oldFolder(folder: string, files: string[], ageMs: number): string[] {
  const made = files.map((name) => bytes(join(folder, name), 64 * 1024, ageMs));
  for (const file of made) for (let dir = dirname(file); dir.startsWith(folder); dir = dirname(dir)) age(dir, ageMs);
  return made;
}
/** A dusk cloud's /data: the machine home, the app's data folder in it, and everything a full disk held. */
function cloud() {
  const home = mkdtempSync(join(tmpdir(), "dusk-disk-clean-"));
  roots.push(home);
  const dataDir = join(home, ".duskbot"), systemTemp = join(home, "system-tmp"), browsers = join(dataDir, "agent-browser-profiles");
  const files = {
    npm: bytes(join(home, ".npm", "_cacache", "content-v2", "blob")),
    pip: bytes(join(home, ".cache", "pip", "http", "wheel")),
    npx: bytes(join(home, ".npm", "_npx", "abc", "node_modules", "server.js")),
    uv: bytes(join(home, ".cache", "uv", "archive-v0", "tool.py")),
    npmrc: bytes(join(home, ".npmrc"), 10),
    appCache: bytes(join(dataDir, "cache", "models", "index.json")),
    reserve: bytes(join(dataDir, "cache", "disk-room.reserve")),
    oldTemp: oldFolder(join(dataDir, "tmp", "dusk-old-download"), ["part.bin"], 8 * HOUR)[0]!,
    oldFolderFreshFile: oldFolder(join(dataDir, "tmp", "dusk-long-turn"), ["a.bin"], 8 * HOUR)[0]!,
    freshInside: "",
    movePart: oldFolder(join(dataDir, "tmp", "move-files"), ["upload.part"], 20 * HOUR)[0]!,
    agy: oldFolder(join(dataDir, "tmp", "agy"), ["runtime", "bin"].map((n) => n), 20 * HOUR)[0]!,
    idleCache: bytes(join(browsers, "idle", "Default", "Cache", "Cache_Data", "data_0")),
    idleProfile2: bytes(join(browsers, "idle", "Profile 2", "Code Cache", "js", "x")),
    idleShader: bytes(join(browsers, "idle", "GrShaderCache", "data_0")),
    idleCookies: bytes(join(browsers, "idle", "Default", "Cookies")),
    idleStorage: bytes(join(browsers, "idle", "Default", "Local Storage", "leveldb", "000003.log")),
    busyCache: bytes(join(browsers, "busy", "Default", "Cache", "Cache_Data", "data_0")),
    chat: bytes(join(dataDir, "messages.db")),
    memory: bytes(join(dataDir, "memory", "facts.json")),
    projects: bytes(join(home, "projects", "site", "index.html"), 256 * 1024),
    snapshot: bytes(join(home, "home", ".omb-snapshot.tar")),
    crashLeftover: oldFolder(join(systemTemp, "dusk-document-abc"), ["page.txt"], 8 * HOUR)[0]!,
    freshLeftover: bytes(join(systemTemp, "dusk-heif-new", "a.heic")),
    edgeHome: oldFolder(join(systemTemp, "dusk-edge"), ["data/caddy/cert.pem"], 8 * HOUR)[0]!,
    turnMcp: oldFolder(join(systemTemp, "dusk-mcp-xyz"), ["mcp.json"], 8 * HOUR)[0]!,
    scriptChecks: oldFolder(join(systemTemp, "dusk-script-checks"), ["check.sh"], 8 * HOUR)[0]!,
    others: oldFolder(join(systemTemp, "someone-else"), ["file"], 8 * HOUR)[0]!,
  };
  files.freshInside = bytes(join(dataDir, "tmp", "dusk-long-turn", "fresh.bin"));
  symlinkSync("/nonexistent", join(browsers, "busy", "SingletonLock"));
  return { home, dataDir, systemTemp, files };
}
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

describe("cleanRegenerable", () => {
  it("deletes only what is fetched or made again, and never a running browser's cache, a live tool folder, the reserve or anyone's files", async () => {
    const { home, dataDir, systemTemp, files } = cloud();
    const result = await cleanRegenerable({ dataDir, home, systemTemp });
    const gone = (path: string) => !existsSync(path);
    expect([files.npm, files.pip, files.appCache, files.oldTemp, files.idleCache, files.idleProfile2, files.idleShader, files.crashLeftover].filter(existsSync)).toEqual([]);
    expect([files.npx, files.uv, files.npmrc, files.reserve, files.oldFolderFreshFile, files.freshInside, files.movePart, files.agy, files.idleCookies, files.idleStorage,
      files.busyCache, files.chat, files.memory, files.projects, files.snapshot, files.freshLeftover, files.edgeHome, files.turnMcp, files.scriptChecks, files.others].filter(gone)).toEqual([]);
    expect(result.kinds.map((k) => k.kind).sort()).toEqual(["browserCache", "cache", "temp"]);
  });

  it("leaves a person's own computer's home and system temporary folder alone", async () => {
    const { dataDir, systemTemp, files } = cloud();
    await cleanRegenerable({ dataDir, home: null, systemTemp });
    expect([files.npm, files.pip, files.crashLeftover].every(existsSync)).toBe(true);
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
    for (const hidden of ["folder:.duskbot", "folder:.npm", "folder:system-tmp"]) expect(kinds).not.toContain(hidden);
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
