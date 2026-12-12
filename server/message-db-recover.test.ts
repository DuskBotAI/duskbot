import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, it, vi } from "vitest";
import { closedOnThrow, openMessageDb } from "./message-db-recover.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) removeTempDir(dir); vi.restoreAllMocks(); });
const scratch = () => { const dir = mkdtempSync(join(tmpdir(), "dusk-msgdb-")); dirs.push(dir); return dir; };
const schema = (db: DatabaseSync) => closedOnThrow(db, (db) => { db.exec("CREATE TABLE IF NOT EXISTS messages (thread_id TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (thread_id, id))"); return db; });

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
  old.exec("BEGIN");
  for (let i = 0; i < 500; i++) insert.run("t1", `m${i}`, JSON.stringify({ id: `m${i}`, text: "x".repeat(200) }));
  old.exec("COMMIT");
  old.close();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let first = true;
  const { db, recovered } = openMessageDb(file, (path) => {
    const opened = schema(new DatabaseSync(path));
    if (first) { first = false; opened.close(); throw Object.assign(new Error("database disk image is malformed"), { errcode: 11 }); }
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
  old.exec("BEGIN");
  for (let i = 0; i < 2000; i++) insert.run("t1", `m${String(i).padStart(5, "0")}`, JSON.stringify({ text: "y".repeat(300) }));
  old.exec("COMMIT");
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

const filled = (file: string, count: number) => {
  const old = schema(new DatabaseSync(file));
  old.exec("PRAGMA journal_mode = DELETE");
  const insert = old.prepare("INSERT INTO messages VALUES (?, ?, ?)");
  old.exec("BEGIN");
  for (let i = 0; i < count; i++) insert.run("t1", `m${String(i).padStart(5, "0")}`, JSON.stringify({ text: "y".repeat(300) }));
  old.exec("COMMIT");
  return old;
};

it("keeps the rows before a damaged LAST page, the usual way a crash leaves the file", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  filled(file, 2000).close();
  const bytes = readFileSync(file);
  // the table's last leaf: the page holding the newest row's text (the key index keeps the id too, so search the json)
  const lastRow = bytes.lastIndexOf(Buffer.from("m01999"));
  const page = Math.floor(bytes.lastIndexOf(Buffer.from('{"text":"yyy'), bytes.length) / 4096) * 4096;
  expect(lastRow).toBeGreaterThan(0);
  bytes.fill(0x5a, page, page + 4096);
  writeFileSync(file, bytes);
  const probe = new DatabaseSync(file, { readOnly: true });
  expect(() => probe.prepare("SELECT max(rowid) FROM messages").get(), "the damage hides the table's end").toThrow();
  probe.close();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { db, recovered } = openMessageDb(file, (path) => schema(new DatabaseSync(path)));
  expect(recovered).not.toBeNull();
  const kept = (db.prepare("SELECT count(*) AS n FROM messages").get() as { n: number }).n;
  expect(kept).toBeGreaterThan(1900);
  db.close();
});

it("carries every table of the person's own, standing rules and memory included, even ones the new file has not made yet", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  const old = filled(file, 10);
  old.exec("CREATE TABLE standing_rules (owner TEXT NOT NULL, ident TEXT NOT NULL, message_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (owner, ident))");
  old.prepare("INSERT INTO standing_rules VALUES (?, ?, ?, ?)").run("ada", "rule-1", "m1", 1);
  old.exec("CREATE VIRTUAL TABLE messages_fts USING fts5(text)");
  old.close();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let first = true;
  const { db } = openMessageDb(file, (path) => {
    const opened = schema(new DatabaseSync(path));
    if (first) { first = false; opened.close(); throw Object.assign(new Error("database disk image is malformed"), { errcode: 11 }); }
    return opened;
  });
  expect(db.prepare("SELECT owner, ident FROM standing_rules").all()).toEqual([{ owner: "ada", ident: "rule-1" }]);
  expect(db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'messages_fts%'").all()).toEqual([]);
  db.close();
});

it("finishes a recovery a start cut off: the half-built file goes and the kept copy is read again", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  filled(join(dir, "messages.db.damaged-1000"), 50).close();
  writeFileSync(join(dir, "messages.db.recovering"), "half built");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { db, recovered } = openMessageDb(file, (path) => schema(new DatabaseSync(path)));
  expect(recovered?.movedTo).toBe(join(dir, "messages.db.damaged-1000"));
  expect(db.prepare("SELECT count(*) AS n FROM messages").get()).toEqual({ n: 50 });
  expect(existsSync(join(dir, "messages.db.recovering"))).toBe(false);
  db.close();
});

it("checks the file only when asked, once per start, never on a reopen", () => {
  const dir = scratch(), file = join(dir, "messages.db");
  const quickChecks: string[] = [];
  const opener = (path: string) => {
    const db = schema(new DatabaseSync(path));
    const prepare = db.prepare.bind(db);
    db.prepare = ((sql: string) => { if (/quick_check/.test(sql)) quickChecks.push(sql); return prepare(sql); }) as typeof db.prepare;
    return db;
  };
  openMessageDb(file, opener, { check: false }).db.close();
  expect(quickChecks).toEqual([]);
  openMessageDb(file, opener).db.close();
  expect(quickChecks).toHaveLength(1);
});
