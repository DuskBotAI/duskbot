import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { StorageCleanResult, StorageReport } from "../../shared/storage-api.ts";
import { PASS, type RouteContext } from "../routes/table.ts";
import { createStorageHost } from "./storage-host.ts";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function call(handler: ReturnType<typeof createStorageHost>["routes"], method: string, path: string) {
  let answer: { status: number; body: unknown } | null = null;
  const ctx = { method, path, res: { setHeader() {} }, json: (_res: unknown, status: number, body: unknown) => { answer = { status, body }; } } as unknown as RouteContext;
  return handler(ctx).then((result) => (result === PASS ? PASS : answer!));
}

describe("the storage routes", () => {
  it("report what is using the disk, and a clean frees the caches, empties the bot computers' and keeps the rest", async () => {
    const home = mkdtempSync(join(tmpdir(), "dusk-storage-host-"));
    roots.push(home);
    const dataDir = join(home, ".duskbot");
    mkdirSync(join(home, ".npm", "_cacache"), { recursive: true });
    writeFileSync(join(home, ".npm", "_cacache", "blob"), Buffer.alloc(256 * 1024, 1));
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(join(dataDir, "messages.db"), "chats");
    const cleanComputers = vi.fn(async () => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const host = createStorageHost({ plan: { dataDir, home, systemTemp: join(home, "tmp") }, cloudHome: false, cleanComputers });

    expect(await call(host.routes, "GET", "/api/bots")).toBe(PASS);
    const report = await call(host.routes, "GET", "/api/storage") as { status: number; body: StorageReport };
    expect(report.status).toBe(200);
    expect(report.body.cleanableBytes).toBeGreaterThanOrEqual(256 * 1024);
    expect(typeof report.body.almostFull).toBe("boolean");

    const cleaned = await call(host.routes, "POST", "/api/storage/clean") as { status: number; body: StorageCleanResult };
    expect(cleaned.status).toBe(200);
    expect(cleanComputers).toHaveBeenCalledTimes(1);
    expect(existsSync(join(home, ".npm", "_cacache", "blob"))).toBe(false);
    expect(existsSync(join(dataDir, "messages.db"))).toBe(true);
    expect(cleaned.body.storage.cleanableBytes).toBe(0);
    expect((await call(host.routes, "DELETE", "/api/storage") as { status: number }).status).toBe(405);
    log.mockRestore();
  });
});
