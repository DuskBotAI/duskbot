// A damaged messages.db must never stop the server from starting: the file is kept beside it, renamed, and every row
// that can still be read goes into a fresh database.
import { existsSync, renameSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

/** The tables whose rows are the person's own; search and memory indexes are rebuilt from them. */
const KEPT_TABLES = ["messages", "thread_state", "chat_followups", "command_receipts", "notification_log"];
/** Past this a full check would hold up every start for seconds; a large damaged file still fails on open or first use. */
const CHECK_MAX_BYTES = 512 * 1024 * 1024;
const CHUNK = 500;

export interface MessageDbRecovery { movedTo: string; rows: number }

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

function salvage(from: string, into: DatabaseSync): number {
  let old: DatabaseSync;
  try { old = new DatabaseSync(from, { readOnly: true }); } catch { return 0; }
  let rows = 0;
  try {
    const columnsOf = (db: DatabaseSync, table: string) => {
      try { return (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name); } catch { return []; }
    };
    for (const table of KEPT_TABLES) {
      const target = new Set(columnsOf(into, table));
      const columns = columnsOf(old, table).filter((name) => target.has(name));
      if (!columns.length) continue;
      const list = columns.map((name) => `"${name}"`).join(", ");
      const insert = into.prepare(`INSERT OR IGNORE INTO ${table} (${list}) VALUES (${columns.map(() => "?").join(", ")})`);
      let last = 0;
      try { last = Number((old.prepare(`SELECT max(rowid) AS n FROM ${table}`).get() as { n: number | null }).n ?? 0); } catch { last = 0; }
      const read = old.prepare(`SELECT ${list} FROM ${table} WHERE rowid BETWEEN ? AND ?`);
      const copy = (from: number, to: number): void => {
        let chunk: Array<Record<string, never>>;
        try { chunk = read.all(from, to) as Array<Record<string, never>>; } catch {
          // a damaged page spoils the whole range: read it one row at a time to keep the rows around it
          if (to > from) for (let one = from; one <= to; one++) copy(one, one);
          return;
        }
        for (const row of chunk) {
          try { rows += Number(insert.run(...columns.map((name) => row[name])).changes); } catch {}
        }
      };
      into.exec("BEGIN");
      try { for (let start = 1; start <= last; start += CHUNK) copy(start, start + CHUNK - 1); } finally { into.exec("COMMIT"); }
    }
  } finally { try { old.close(); } catch {} }
  return rows;
}

/** Opens the database with `open` (which also creates its schema). A damaged file is moved to
 * `<file>.damaged-<time>` with its -wal and -shm, kept, and its readable rows are copied into a new one. */
export function openMessageDb(file: string, open: (file: string) => DatabaseSync): { db: DatabaseSync; recovered: MessageDbRecovery | null } {
  let db: DatabaseSync | undefined;
  try {
    db = open(file);
    checked(db, file);
    return { db, recovered: null };
  } catch (error) {
    if (!damaged(error)) throw error;
    try { db?.close(); } catch {}
    const movedTo = `${file}.damaged-${Date.now()}`;
    renameSync(file, movedTo);
    for (const suffix of ["-wal", "-shm"]) if (existsSync(file + suffix)) renameSync(file + suffix, movedTo + suffix);
    const fresh = open(file);
    const rows = salvage(movedTo, fresh);
    console.warn(`[messages] messages.db was damaged (${error instanceof Error ? error.message : String(error)}); kept it as ${movedTo} and carried ${rows} readable rows into a new one`);
    return { db: fresh, recovered: { movedTo, rows } };
  }
}
