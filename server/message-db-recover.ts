// A damaged messages.db must never stop the server from starting: the file is kept beside it, renamed, and every row
// that can still be read goes into a new database built at <file>.recovering, which takes the file's place only once
// it is complete. A start cut off mid-recovery finds <file>.recovering and does it again from the kept copy.
import { chmodSync, closeSync, existsSync, openSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** Past this a full check would hold up every start for seconds; a large damaged file still fails on open or first use. */
const CHECK_MAX_BYTES = 512 * 1024 * 1024;
const CHUNK = 500;
/** How far past a damaged range the copy looks for the rows after it: past this, the rest of the table is unreadable. */
const SKIP_LIMIT = 2 ** 50;
/** Rows looked up one by one at the start of a damaged range, to keep those that sit around the bad page. */
const POINT_LOOKUPS = 4_096;
const SIDE_FILES = ["-wal", "-shm"];

export interface MessageDbRecovery { movedTo: string; rows: number }

/** Transcripts are private: the file is created owner-only, and an existing file's permissive umask is repaired. */
export function ownerOnly(file: string): void {
  closeSync(openSync(file, "a", 0o600));
  try { chmodSync(file, 0o600); } catch {}
}

/** `build` on a freshly opened database, which is closed again when `build` throws: Windows cannot rename a file
 * this process still holds open, so a damaged file failing its schema must let go before it is moved aside. */
export function closedOnThrow(db: DatabaseSync, build: (db: DatabaseSync) => DatabaseSync): DatabaseSync {
  try { return build(db); } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }
}

/** Windows antivirus and indexers hold a just-closed file for a moment: a rename that finds it busy is tried again. */
function renameRetrying(from: string, to: string): void {
  for (let attempt = 0; ; attempt++) {
    try { renameSync(from, to); return; } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 20 || (code !== "EBUSY" && code !== "EPERM" && code !== "EACCES")) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
}

const damaged = (error: unknown): boolean => {
  const code = (error as { errcode?: unknown })?.errcode;
  return code === 11 || code === 26 || /malformed|not a database|corrupt|file is encrypted/i.test(error instanceof Error ? error.message : String(error));
};

function checked(db: DatabaseSync, file: string): void {
  if (!existsSync(file) || statSync(file).size > CHECK_MAX_BYTES) return;
  const row = db.prepare("PRAGMA quick_check(1)").get() as Record<string, unknown> | undefined;
  const verdict = row ? Object.values(row)[0] : "ok";
  if (verdict !== "ok") throw Object.assign(new Error(`database disk image is malformed: ${String(verdict)}`), { errcode: 11 });
}

/** Moves a database file and its -wal and -shm (those first, so a crash between never leaves a log beside the wrong file). */
function move(from: string, to: string): void {
  for (const suffix of SIDE_FILES) if (existsSync(from + suffix)) renameRetrying(from + suffix, to + suffix);
  renameRetrying(from, to);
}

function drop(file: string): void {
  for (const suffix of ["", ...SIDE_FILES]) rmSync(file + suffix, { force: true });
}

/** The tables to carry over: every table of the old file except SQLite's own and the full-text indexes, which the new
 * database's triggers fill again as rows go in. */
function keptTables(old: DatabaseSync): Array<{ name: string; sql: string }> {
  const all = old.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string; sql: string | null }>;
  const virtual = all.filter((table) => /^\s*CREATE\s+VIRTUAL\s+TABLE/i.test(table.sql ?? "")).map((table) => table.name);
  return all.filter((table): table is { name: string; sql: string } => Boolean(table.sql) && !table.name.startsWith("sqlite_")
    && !virtual.includes(table.name) && !virtual.some((name) => table.name.startsWith(`${name}_`)));
}

const quoted = (name: string) => `"${name.replace(/"/g, '""')}"`;

function salvage(from: string, into: DatabaseSync): number {
  let old: DatabaseSync;
  try { old = new DatabaseSync(from, { readOnly: true }); } catch { return 0; }
  let rows = 0;
  try {
    let tables: Array<{ name: string; sql: string }>;
    try { tables = keptTables(old); } catch { return 0; }
    const columnsOf = (db: DatabaseSync, table: string) => {
      try { return (db.prepare(`PRAGMA table_info(${quoted(table)})`).all() as Array<{ name: string }>).map((column) => column.name); } catch { return []; }
    };
    into.exec("BEGIN");
    try {
      for (const table of tables) {
        if (!columnsOf(into, table.name).length) {
          try { into.exec(table.sql); } catch { continue; }
        }
        const target = new Set(columnsOf(into, table.name));
        const columns = columnsOf(old, table.name).filter((name) => target.has(name));
        if (!columns.length) continue;
        const list = columns.map(quoted).join(", ");
        const insert = into.prepare(`INSERT OR IGNORE INTO ${quoted(table.name)} (${list}) VALUES (${columns.map(() => "?").join(", ")})`);
        const after = old.prepare(`SELECT rowid AS _rowid, ${list} FROM ${quoted(table.name)} WHERE rowid > ? ORDER BY rowid LIMIT ${CHUNK}`);
        const one = old.prepare(`SELECT ${list} FROM ${quoted(table.name)} WHERE rowid = ?`);
        const put = (row: Record<string, never>) => {
          try { rows += Number(insert.run(...columns.map((name) => row[name])).changes); } catch {}
        };
        // the end is never read from max(rowid): a damaged last page, the usual crash, would hide the whole table
        let at = 0;
        for (;;) {
          let chunk: Array<Record<string, never> & { _rowid: number }>;
          try { chunk = after.all(at) as typeof chunk; } catch {
            // a damaged range: find where readable rows start again, then keep the rows before that one by one
            let skip = CHUNK, resumed = false;
            while (skip < SKIP_LIMIT) {
              try { after.all(at + skip); resumed = true; break; } catch { skip *= 2; }
            }
            for (let id = at + 1; id <= at + Math.min(resumed ? skip : CHUNK, POINT_LOOKUPS); id++) {
              try { const row = one.get(id) as Record<string, never> | undefined; if (row) put(row); } catch {}
            }
            if (!resumed) break;
            at += skip;
            continue;
          }
          if (!chunk.length) break;
          for (const row of chunk) put(row);
          at = Number(chunk[chunk.length - 1]!._rowid);
        }
      }
      into.exec("COMMIT");
    } catch (error) {
      try { into.exec("ROLLBACK"); } catch {}
      throw error;
    }
  } finally { try { old.close(); } catch {} }
  return rows;
}

function latestKept(file: string): string | null {
  const prefix = `${basename(file)}.damaged-`;
  const kept = readdirSync(dirname(file)).filter((name) => name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length)))
    .sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)));
  return kept[0] ? join(dirname(file), kept[0]) : null;
}

function rebuild(file: string, from: string, open: (file: string) => DatabaseSync, why: string): { db: DatabaseSync; recovered: MessageDbRecovery } {
  const recovering = `${file}.recovering`;
  console.warn(`[messages] recovering ${basename(file)} from ${basename(from)} (${why})`);
  const fresh = open(recovering);
  let rows = 0;
  try { rows = salvage(from, fresh); } catch (error) {
    console.warn(`[messages] could not carry rows out of ${basename(from)} (${error instanceof Error ? error.message : String(error)}); starting with an empty one`);
  }
  fresh.close();
  if (existsSync(file)) drop(file);
  move(recovering, file);
  console.warn(`[messages] kept the damaged file as ${from} and carried ${rows} readable rows into a new ${basename(file)}`);
  return { db: open(file), recovered: { movedTo: from, rows } };
}

/** Opens the database with `open` (which also creates its schema). `check`: run SQLite's integrity check first, done
 * once per start. A damaged file is moved to `<file>.damaged-<time>` with its -wal and -shm and kept for good; its
 * readable rows are copied into a new one. */
export function openMessageDb(file: string, open: (file: string) => DatabaseSync, { check = true }: { check?: boolean } = {}): { db: DatabaseSync; recovered: MessageDbRecovery | null } {
  const recovering = `${file}.recovering`;
  if (existsSync(recovering)) {
    // a start cut off mid-recovery: its half-built file goes, and the kept copy is read again
    drop(recovering);
    const kept = existsSync(file) ? null : latestKept(file);
    if (kept) return rebuild(file, kept, open, "a recovery was cut off");
  }
  let db: DatabaseSync | undefined;
  try {
    db = open(file);
    if (check) checked(db, file);
    return { db, recovered: null };
  } catch (error) {
    if (!damaged(error)) throw error;
    try { db?.close(); } catch {}
    const movedTo = `${file}.damaged-${Date.now()}`;
    // the marker goes first: a start cut off from here on resumes from the kept copy
    open(recovering).close();
    move(file, movedTo);
    return rebuild(file, movedTo, open, error instanceof Error ? error.message : String(error));
  }
}

let checkedThisStart = false;
let recoveredThisStart: MessageDbRecovery | null = null;

/** openMessageDb for the server's own messages.db: the integrity check runs on the first open of this start only, never
 * on a reopen (a restore or a backup swapping the file), and a recovery is remembered for the person to hear about. */
export function openAtStart(file: string, open: (file: string) => DatabaseSync): DatabaseSync {
  const opened = openMessageDb(file, open, { check: !checkedThisStart });
  checkedThisStart = true;
  recoveredThisStart ??= opened.recovered;
  return opened.db;
}

/** The recovery this start made, once: the caller tells the person, and a second call says nothing. */
export function takeStartRecovery(): MessageDbRecovery | null {
  const recovered = recoveredThisStart;
  recoveredThisStart = null;
  return recovered;
}
