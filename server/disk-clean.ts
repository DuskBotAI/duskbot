// Security invariant: only what its owner fetches or makes again is ever deleted here: package-manager caches, the app's
// own temporary and cache folders, and the caches inside a browser profile that is not running (never its cookies or
// storage). People's files, bots, chats and memory are only measured. Links are never followed and a root that is itself
// a link is skipped.
import { lstat, opendir, rm, statfs } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { DISK_ROOM_FILE } from "./disk-room.ts";

const GIB = 1024 ** 3;
/** At or above this share used, or under FULL_FREE_BYTES free, a disk counts as almost full. */
export const FULL_PERCENT = 90;
export const FULL_FREE_BYTES = GIB;
/** A temporary file younger than this may belong to a running turn. */
const TEMP_MIN_AGE_MS = 60 * 60_000;
const WALK_MAX_ENTRIES = 400_000;
const TOP_FOLDERS = 5;

/** Package-manager caches under a home, as their tools lay them out. */
export const PACKAGE_CACHES = [".npm/_cacache", ".npm/_npx", ".cache/pip", ".cache/uv", ".cache/node-gyp", ".cache/yarn", ".cache/pnpm", ".bun/install/cache", ".cache/go-build"] as const;
/** Chromium's caches inside a profile (Chromium 120+ layout). */
export const BROWSER_PROFILE_CACHES = ["Cache", "Code Cache", "GPUCache", "GrShaderCache", "ShaderCache", "GraphiteDawnCache", "DawnGraphiteCache", "DawnWebGPUCache",
  "Service Worker/CacheStorage", "Service Worker/ScriptCache", "component_crx_cache", "optimization_guide_model_store"] as const;
const OWN_TEMP_PREFIXES = ["dusk-", "duskbot-"];

export type StorageKind = "cache" | "browserCache" | "temp" | "computerCache" | "app" | "folder";
export interface StorageItem { kind: StorageKind; /** a folder's own name, for kind "folder" */ name?: string; bytes: number; cleanable: boolean }
export interface DiskNumbers { totalBytes: number; freeBytes: number; usedPercent: number }
export interface StorageReport {
  disk: DiskNumbers;
  /** the machine's system disk (a cloud's bot computers live there), when it is not the app's disk */
  system: DiskNumbers | null;
  almostFull: boolean;
  items: StorageItem[];
  cleanableBytes: number;
}

export interface CleanPlan {
  dataDir: string;
  /** the home whose package caches and top folders count: a dusk cloud's machine home; null on a person's own computer */
  home: string | null;
  now?: () => number;
}

export function diskNumbers(stats: { blocks: number; bsize: number; bavail: number; bfree: number }): DiskNumbers {
  const totalBytes = stats.blocks * stats.bsize, freeBytes = stats.bavail * stats.bsize;
  const used = (stats.blocks - stats.bfree) * stats.bsize, usable = used + freeBytes;
  return { totalBytes, freeBytes, usedPercent: usable > 0 ? Math.min(100, Math.ceil((used / usable) * 100)) : 0 };
}
export const isAlmostFull = (disk: DiskNumbers) => disk.usedPercent >= FULL_PERCENT || disk.freeBytes < FULL_FREE_BYTES;

async function plainDir(path: string): Promise<boolean> {
  try { return (await lstat(path)).isDirectory(); } catch { return false; }
}

/** Bytes on disk under a path, never through a link; a partial count past the entry limit. */
export async function measure(path: string, budget = { entries: WALK_MAX_ENTRIES }): Promise<number> {
  let info;
  try { info = await lstat(path); } catch { return 0; }
  if (!info.isDirectory()) return info.blocks * 512;
  let total = info.blocks * 512;
  let dir;
  try { dir = await opendir(path); } catch { return total; }
  for await (const entry of dir) {
    if (--budget.entries < 0) break;
    total += await measure(join(path, entry.name), budget);
  }
  return total;
}

async function profileRunning(profile: string): Promise<boolean> {
  for (const lock of ["SingletonLock", "SingletonSocket"]) { try { await lstat(join(profile, lock)); return true; } catch {} }
  return false;
}

interface Target { kind: "cache" | "browserCache" | "temp"; path: string; /** only entries older than this go */ minAgeMs?: number }

async function targets(plan: CleanPlan): Promise<Target[]> {
  const found: Target[] = [];
  if (plan.home) for (const cache of PACKAGE_CACHES) found.push({ kind: "cache", path: join(plan.home, cache) });
  found.push({ kind: "cache", path: join(plan.dataDir, "cache") }, { kind: "cache", path: join(plan.dataDir, ".cache") });
  found.push({ kind: "temp", path: join(plan.dataDir, "tmp"), minAgeMs: TEMP_MIN_AGE_MS });
  const profiles = join(plan.dataDir, "agent-browser-profiles");
  if (await plainDir(profiles)) {
    const dir = await opendir(profiles).catch(() => null);
    if (dir) for await (const entry of dir) {
      const profile = join(profiles, entry.name);
      if (!entry.isDirectory() || await profileRunning(profile)) continue;
      for (const cache of BROWSER_PROFILE_CACHES) found.push({ kind: "browserCache", path: join(profile, cache) });
    }
  }
  return found;
}

/** The app's own leftovers in the system's temporary folder: named for the app, and old enough that no turn holds them. */
async function systemTemp(now: number): Promise<string[]> {
  const root = tmpdir(), found: string[] = [];
  const dir = await opendir(root).catch(() => null);
  if (!dir) return found;
  for await (const entry of dir) {
    if (!OWN_TEMP_PREFIXES.some((prefix) => entry.name.startsWith(prefix))) continue;
    const path = join(root, entry.name);
    try { const info = await lstat(path); if (now - info.mtimeMs >= TEMP_MIN_AGE_MS) found.push(path); } catch {}
  }
  return found;
}

/** What a target would free: for a target with an age limit, only its old entries. */
async function entriesOf(target: Target, now: number): Promise<string[]> {
  if (!await plainDir(target.path)) return [];
  if (target.minAgeMs === undefined && target.kind !== "cache") return [target.path];
  const dir = await opendir(target.path).catch(() => null);
  const found: string[] = [];
  if (!dir) return found;
  for await (const entry of dir) {
    if (entry.name === DISK_ROOM_FILE) continue;
    const path = join(target.path, entry.name);
    if (target.minAgeMs !== undefined) {
      try { if (now - (await lstat(path)).mtimeMs < target.minAgeMs) continue; } catch { continue; }
    }
    found.push(path);
  }
  return found;
}

async function cleanable(plan: CleanPlan): Promise<Array<{ kind: Target["kind"]; paths: string[] }>> {
  const now = (plan.now ?? Date.now)();
  const groups = await Promise.all((await targets(plan)).map(async (target) => ({ kind: target.kind, paths: await entriesOf(target, now) })));
  if (resolve(tmpdir()) !== resolve(plan.dataDir, "tmp")) groups.push({ kind: "temp", paths: await systemTemp(now) });
  return groups.filter((group) => group.paths.length > 0);
}

export async function storageReport(plan: CleanPlan, options: { system?: boolean } = {}): Promise<StorageReport> {
  const disk = diskNumbers(await statfs(plan.dataDir));
  let system: DiskNumbers | null = null;
  if (options.system) {
    const root = await statfs("/").catch(() => null);
    const numbers = root ? diskNumbers(root) : null;
    if (numbers && numbers.totalBytes !== disk.totalBytes) system = numbers;
  }
  const byKind = new Map<StorageKind, number>();
  const data = resolve(plan.dataDir);
  let insideData = 0;
  for (const group of await cleanable(plan)) {
    for (const path of group.paths) {
      const bytes = await measure(path);
      byKind.set(group.kind, (byKind.get(group.kind) ?? 0) + bytes);
      if (resolve(path).startsWith(data + sep)) insideData += bytes;
    }
  }
  const cleanableBytes = [...byKind.values()].reduce((sum, bytes) => sum + bytes, 0);
  const items: StorageItem[] = [...byKind].filter(([, bytes]) => bytes > 0).map(([kind, bytes]) => ({ kind, bytes, cleanable: true }));
  const appBytes = Math.max(0, await measure(plan.dataDir) - insideData);
  items.push({ kind: "app", bytes: appBytes, cleanable: false });
  if (plan.home) {
    const dir = await opendir(plan.home).catch(() => null);
    const skip = new Set([resolve(plan.dataDir), ...PACKAGE_CACHES.map((cache) => resolve(plan.home!, cache.split("/")[0]!))]);
    if (dir) for await (const entry of dir) {
      const path = resolve(plan.home, entry.name);
      if (!entry.isDirectory() || skip.has(path)) continue;
      const bytes = await measure(path);
      if (bytes > 0) items.push({ kind: "folder", name: basename(path), bytes, cleanable: false });
    }
  }
  const folders = items.filter((item) => item.kind === "folder").sort((a, b) => b.bytes - a.bytes).slice(0, TOP_FOLDERS);
  const shown = [...items.filter((item) => item.kind !== "folder"), ...folders].sort((a, b) => b.bytes - a.bytes);
  return { disk, system, almostFull: isAlmostFull(disk) || (system !== null && isAlmostFull(system)), items: shown, cleanableBytes };
}

/** Deletes what can be fetched or made again, biggest kinds first; returns the bytes the disk got back. */
export async function cleanRegenerable(plan: CleanPlan): Promise<{ freedBytes: number; kinds: Array<{ kind: StorageItem["kind"]; bytes: number }> }> {
  const before = (await statfs(plan.dataDir).then(diskNumbers)).freeBytes;
  const kinds = new Map<StorageItem["kind"], number>();
  for (const group of await cleanable(plan)) {
    for (const path of group.paths) {
      const bytes = await measure(path);
      try { await rm(path, { recursive: true, force: true }); kinds.set(group.kind, (kinds.get(group.kind) ?? 0) + bytes); }
      catch (error) { console.warn(`[disk-clean] could not remove a ${group.kind} entry: ${(error as Error).message}`); }
    }
  }
  const after = (await statfs(plan.dataDir).then(diskNumbers)).freeBytes;
  return { freedBytes: Math.max(0, after - before), kinds: [...kinds].map(([kind, bytes]) => ({ kind, bytes })) };
}
