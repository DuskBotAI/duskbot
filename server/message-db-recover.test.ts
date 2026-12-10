import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, it, vi } from "vitest";
import { openMessageDb } from "./message-db-recover.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) removeTempDir(dir); vi.restoreAllMocks(); });
const scratch = () => { const dir = mkdtempSync(join(tmpdir(), "dusk-msgdb-")); dirs.push(dir); return dir; };
const schema = (db: DatabaseSync) => { db.exec("CREATE TABLE IF NOT EXISTS messages (thread_id TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (thread_id, id))"); return db; };

it("moves a file that is not a database aside, keeps it, and opens a fresh one instead of throwing", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  writeFileSync(file, "this is not sqlite at all, it is ".repeat(200));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { db, recovered } = openMessageDb(file, (path) => schema(new DatabaseSync(path)));
  expect(recovered?.movedTo).toMatch(/messages\.db\.damaged-\d+$/);
  expect(readFileSync(recovered!.movedTo, "utf8")).toMatch(/^this is not sqlite/);
  expect(db.prepare("SELECT count(*) AS n FROM messages").get()).toEqual({ n: 0 });
  db.close();
});

it("carries every readable row into the fresh database when the old one fails its check", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  const old = schema(new DatabaseSync(file));
  const insert = old.prepare("INSERT INTO messages VALUES (?, ?, ?)");
  for (let i = 0; i < 500; i++) insert.run("t1", `m${i}`, JSON.stringify({ id: `m${i}`, text: "x".repeat(200) }));
  old.close();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let first = true;
  const { db, recovered } = openMessageDb(file, (path) => {
    const opened = schema(new DatabaseSync(path));
    if (first) { first = false; throw Object.assign(new Error("database disk image is malformed"), { errcode: 11 }); }
    return opened;
  });
  expect(recovered?.rows).toBe(500);
  expect(existsSync(recovered!.movedTo)).toBe(true);
  expect(db.prepare("SELECT count(*) AS n FROM messages").get()).toEqual({ n: 500 });
  expect(readdirSync(dir).filter((name) => name.startsWith("messages.db.damaged-"))).toHaveLength(1);
  db.close();
});

it("leaves a healthy database alone", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  const { db, recovered } = openMessageDb(file, (path) => schema(new DatabaseSync(path)));
  expect(recovered).toBeNull();
  db.close();
  expect(readdirSync(dir).some((name) => name.includes("damaged"))).toBe(false);
});

it("finds pages damaged on disk at start, and keeps the rows that can still be read", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  const old = schema(new DatabaseSync(file));
  old.exec("PRAGMA journal_mode = DELETE");
  const insert = old.prepare("INSERT INTO messages VALUES (?, ?, ?)");
  for (let i = 0; i < 2000; i++) insert.run("t1", `m${String(i).padStart(5, "0")}`, JSON.stringify({ text: "y".repeat(300) }));
  old.close();
  const bytes = readFileSync(file);
  bytes.fill(0x5a, bytes.length / 2, bytes.length / 2 + 8192);
  writeFileSync(file, bytes);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { db, recovered } = openMessageDb(file, (path) => schema(new DatabaseSync(path)));
  expect(recovered).not.toBeNull();
  const kept = (db.prepare("SELECT count(*) AS n FROM messages").get() as { n: number }).n;
  expect(kept).toBeGreaterThan(1000);
  expect(kept).toBeLessThan(2000);
  db.close();
});
