// A full disk must never lock a person out of their chats. The app keeps a reserve file of real blocks on its own disk;
// only the app's own state writes (atomic saves, the chat databases, a turn's temporary files) let it out, a slice at a
// time, so a bot or a cache that filled the disk cannot take the room chat needs. Every slice let out asks for a clean of
// what can be fetched again (disk-clean.ts), and the reserve fills back once there is room.
// Known open risk: a slice let out is free space like any other until the write that asked for it lands, so a process
// writing at that instant can take it; and once the reserve is gone with nothing left to clean, saves fail as before
// (507), with the storage card still showing what is using the disk.
import { closeSync, ftruncateSync, fstatSync, mkdirSync, mkdtempSync, openSync, statfsSync, unlinkSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDiskFull } from "./sqlite-rollback.ts";

const MIB = 1024 * 1024;
export const DEFAULT_RESERVE_BYTES = 64 * MIB;
/** A turn's temporary files (its MCP config, its system prompt) are small; a folder with less than this is skipped. */
const TURN_TEMP_MIN_BYTES = 4 * MIB;
const CHECK_EVERY_MS = 250;

export type DiskSpace = (path: string) => { totalBytes: number; freeBytes: number } | null;
const statDisk: DiskSpace = (path) => {
  try { const s = statfsSync(path); return { totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize }; } catch { return null; }
};

interface Room { dir: string; file: string; spare: string; target: number; slice: number; low: number; space: DiskSpace; onPressure: () => void; now: () => number }
let room: Room | null = null;
let checkedAt = 0, lastFree = Number.POSITIVE_INFINITY;

/** The reserve size from DUSK_DISK_RESERVE_MB (0 turns it off), else 64 MiB. */
export function reserveBytesFromEnv(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return DEFAULT_RESERVE_BYTES;
  const mb = Number(value);
  return Number.isFinite(mb) && mb >= 0 ? Math.floor(mb * MIB) : DEFAULT_RESERVE_BYTES;
}

export function configureDiskRoom(options: { dataDir: string; reserveBytes?: number; space?: DiskSpace; onPressure?: () => void; now?: () => number }): void {
  const target = options.reserveBytes ?? DEFAULT_RESERVE_BYTES;
  const cache = join(options.dataDir, "cache");
  try { mkdirSync(cache, { recursive: true }); } catch (error) { if (!isDiskFull(error)) throw error; }
  room = { dir: cache, file: join(cache, DISK_ROOM_FILE), spare: join(options.dataDir, "tmp"), target, slice: Math.max(MIB, Math.floor(target / 4)),
    low: Math.min(16 * MIB, Math.max(MIB, Math.floor(target / 4))), space: options.space ?? statDisk, onPressure: options.onPressure ?? (() => {}), now: options.now ?? Date.now };
  checkedAt = 0; lastFree = Number.POSITIVE_INFINITY;
}
export const DISK_ROOM_FILE = "disk-room.reserve";
export function resetDiskRoomForTests(): void { room = null; refilling = null; checkedAt = 0; lastFree = Number.POSITIVE_INFINITY; }

function reserveSize(r: Room): number {
  let fd: number | null = null;
  try { fd = openSync(r.file, "r"); return fstatSync(fd).size; } catch { return 0; } finally { if (fd !== null) closeSync(fd); }
}

/** Lets out one slice of the reserve; false when there is none left. */
function letOut(r: Room): boolean {
  const size = reserveSize(r);
  if (size <= 0) return false;
  const next = Math.max(0, size - r.slice);
  try {
    if (next === 0) unlinkSync(r.file);
    else { const fd = openSync(r.file, "r+"); try { ftruncateSync(fd, next); } finally { closeSync(fd); } }
  } catch { return false; }
  console.warn(`[disk-room] the disk is full: let out ${Math.round((size - next) / MIB)} MiB of the app's reserve (${Math.round(next / MIB)} MiB left)`);
  checkedAt = 0;
  try { r.onPressure(); } catch {}
  return true;
}

/** Before an essential write: when the app's disk is nearly full, a slice of the reserve is let out first. */
export function ensureRoom(): void {
  const r = room;
  if (!r) return;
  const now = r.now();
  if (now - checkedAt < CHECK_EVERY_MS && lastFree >= r.low * 2) return;
  checkedAt = now;
  const disk = r.space(r.dir);
  if (!disk) return;
  lastFree = disk.freeBytes;
  if (disk.freeBytes < r.low && letOut(r)) lastFree = r.space(r.dir)?.freeBytes ?? lastFree;
}

/** An essential write that the disk refused is tried once more after a slice of the reserve is let out. Only for writes
 *  that leave nothing behind when they fail (an atomic save, a rolled back transaction). */
export function withRoom<T>(write: () => T): T {
  ensureRoom();
  try { return write(); } catch (error) {
    if (!room || !isDiskFull(error) || !letOut(room)) throw error;
    return write();
  }
}

/** True while the app's disk is below the reserve's low line with no reserve left: optional writes (logs, screenshots,
 *  caches) should be skipped. */
export function diskIsTight(): boolean {
  const r = room;
  if (!r) return false;
  ensureRoom();
  return lastFree < r.low && reserveSize(r) === 0;
}

let refilling: Promise<number> | null = null;
/** Fills the reserve back up while the disk has plenty of room; never pushes the disk near full itself, and writes a
 *  piece at a time without holding up the server. */
export function refillReserve(): Promise<number> {
  refilling ??= (async () => {
    const r = room;
    if (!r || r.target <= 0) return 0;
    const have = reserveSize(r), missing = r.target - have;
    if (missing <= 0) return have;
    const disk = r.space(r.dir);
    if (!disk || disk.freeBytes - missing < r.target * 3 + r.low) return have;
    const file = await open(r.file, "a", 0o600);
    const block = Buffer.alloc(MIB);
    let size = have;
    try {
      while (size < r.target) { const n = Math.min(block.length, r.target - size); await file.write(block, 0, n); size += n; }
    } catch (error) {
      if (!isDiskFull(error)) throw error;
    } finally { await file.close(); }
    checkedAt = 0;
    return size;
  })().finally(() => { refilling = null; });
  return refilling;
}

export function reserveStatus(): { reserveBytes: number; targetBytes: number } | null {
  return room ? { reserveBytes: reserveSize(room), targetBytes: room.target } : null;
}

/** A private temporary folder for a turn's files: the system's when it has room, else the app's own (a cloud's /tmp is a
 *  small memory disk that a busy computer can fill), letting the reserve out when even that is full. */
export function turnTempDir(prefix: string): string {
  const system = tmpdir();
  const systemRoom = (room?.space ?? statDisk)(system);
  if (!room || !systemRoom || systemRoom.freeBytes >= TURN_TEMP_MIN_BYTES) {
    try { return mkdtempSync(join(system, prefix)); } catch (error) { if (!room || !isDiskFull(error)) throw error; }
  }
  const r = room;
  return withRoom(() => { mkdirSync(r.spare, { recursive: true }); return mkdtempSync(join(r.spare, prefix)); });
}

/** A turn's private file (0600), written with the reserve's help when the disk is full. */
export function writeTurnFile(path: string, data: string): void {
  withRoom(() => writeFileSync(path, data, { mode: 0o600 }));
}

/** Node ends the process on an unhandled rejection; a background save the full disk refused must not, or a full cloud
 *  restarts forever and never answers. Every other rejection still ends it. */
export function guardDiskFullRejections(): void {
  process.on("unhandledRejection", (reason) => {
    if (!isDiskFull(reason)) throw reason;
    console.error("[disk-room] a background save failed because the disk is full:", reason);
  });
}
