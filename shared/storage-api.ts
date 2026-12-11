/** One thing using the app's disk, biggest first in a report. */
export interface StorageItem {
  /** cache: package managers' and the app's caches; browserCache: a browser profile's caches; temp: old temporary files;
   *  app: chats, bots and memory; folder: one of the person's own folders on a dusk cloud, by `name` */
  kind: "cache" | "browserCache" | "temp" | "app" | "folder";
  name?: string;
  bytes: number;
  /** what POST /api/storage/clean deletes: only what is fetched or made again */
  cleanable: boolean;
}
export interface DiskNumbers { totalBytes: number; freeBytes: number; usedPercent: number }
/** GET /api/storage (admin only). */
export interface StorageReport {
  disk: DiskNumbers;
  /** a dusk cloud's system disk, where its bot computers live, when it is not the app's disk */
  system: DiskNumbers | null;
  /** 90% used or under 1 GiB free, on either disk */
  almostFull: boolean;
  items: StorageItem[];
  cleanableBytes: number;
}
/** POST /api/storage/clean (admin only): also empties the bot computers' scratch and package caches. */
export interface StorageCleanResult { freedBytes: number; storage: StorageReport }
