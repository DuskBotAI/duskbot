// The app's disk: what is using it (GET /api/storage), a clean the person asks for (POST /api/storage/clean), and the
// clean that runs by itself when the disk is almost full or the reserve had to be let out (disk-room.ts).
import { statfsSync } from "node:fs";
import { cleanRegenerable, diskNumbers, isAlmostFull, storageReport, type CleanPlan } from "../disk-clean.ts";
import { refillReserve } from "../disk-room.ts";
import { PASS, type RouteContext, type RouteHandler } from "../routes/table.ts";

const MIB = 1024 * 1024;
const WATCH_EVERY_MS = 60_000;
const AUTO_CLEAN_EVERY_MS = 10 * 60_000;

export interface StorageHostDeps {
  plan: CleanPlan;
  /** a dusk cloud: its system disk (the bot computers' images) is reported too */
  cloudHome: boolean;
  /** empties the bot computers' scratch and package caches, for a clean the person asked for */
  cleanComputers: () => Promise<void>;
  now?: () => number;
}
type Cleaned = Awaited<ReturnType<typeof cleanRegenerable>>;

export function createStorageHost(deps: StorageHostDeps) {
  const now = deps.now ?? Date.now;
  let running: Promise<Cleaned> | null = null;
  let cleanedAt = 0;

  function clean(reason: "pressure" | "almostFull" | "person"): Promise<Cleaned> {
    running ??= (async () => {
      const result = await cleanRegenerable(deps.plan);
      if (reason === "person") await deps.cleanComputers();
      cleanedAt = now();
      if (result.freedBytes > 0 || reason !== "almostFull") {
        const kinds = result.kinds.map((k) => `${k.kind} ${Math.round(k.bytes / MIB)} MiB`).join(", ") || "nothing to clear";
        console.log(`[disk-clean] ${reason}: freed ${Math.round(result.freedBytes / MIB)} MiB (${kinds})`);
      }
      refillReserve();
      return result;
    })().finally(() => { running = null; });
    return running;
  }
  const report = () => storageReport(deps.plan, { system: deps.cloudHome });
  const quietly = (work: Promise<unknown>) => void work.catch((error) => console.warn("[disk-clean] failed:", error));

  async function watch(): Promise<void> {
    refillReserve();
    if (isAlmostFull(diskNumbers(statfsSync(deps.plan.dataDir))) && now() - cleanedAt > AUTO_CLEAN_EVERY_MS) await clean("almostFull");
  }

  const routes: RouteHandler = async ({ res, path, method, json }: RouteContext): Promise<typeof PASS | void> => {
    if (path !== "/api/storage" && path !== "/api/storage/clean") return PASS;
    res.setHeader("cache-control", "no-store");
    if (path === "/api/storage" && method === "GET") { json(res, 200, await report()); return; }
    if (path === "/api/storage/clean" && method === "POST") {
      const cleaned = await clean("person");
      json(res, 200, { freedBytes: cleaned.freedBytes, storage: await report() });
      return;
    }
    json(res, 405, { error: "method not allowed" });
  };

  return {
    routes,
    onPressure: () => quietly(clean("pressure")),
    start(): void {
      setTimeout(() => quietly(watch()), 5_000).unref();
      setInterval(() => quietly(watch()), WATCH_EVERY_MS).unref();
    },
  };
}
