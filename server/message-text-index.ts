import type { DatabaseSync } from "node:sqlite";

export function describeMissingFts5(error: unknown): Error | null {
  const message = error instanceof Error ? error.message : String(error);
  if (!/no such module:\s*fts5/i.test(message)) return null;
  return new Error(
    `dusk bot needs SQLite with FTS5, which is built into Node 24 and newer (and into the app). ` +
    `This Node (${process.version}) has none: install Node 24 or newer. (${message})`,
  );
}

export function ensureRecallIndex(db: DatabaseSync): void {
  const existed = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'messages_fts'")
    .get();
  try {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
        text, content='messages', content_rowid='rowid', tokenize='unicode61'
      );
    `);
  } catch (error) {
    throw describeMissingFts5(error) ?? error;
  }
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS messages_fts_ai AFTER INSERT ON messages BEGIN
      INSERT INTO messages_fts(rowid, text) VALUES (new.rowid, new.text);
    END;
    CREATE TRIGGER IF NOT EXISTS messages_fts_ad AFTER DELETE ON messages BEGIN
      INSERT INTO messages_fts(messages_fts, rowid, text) VALUES ('delete', old.rowid, old.text);
    END;
    CREATE TRIGGER IF NOT EXISTS messages_fts_au AFTER UPDATE ON messages BEGIN
      INSERT INTO messages_fts(messages_fts, rowid, text) VALUES ('delete', old.rowid, old.text);
      INSERT INTO messages_fts(rowid, text) VALUES (new.rowid, new.text);
    END;
  `);
  if (!existed) db.exec("INSERT INTO messages_fts(messages_fts) VALUES ('rebuild')");
}

const searchableText = (row: "new" | "messages") =>
  `CASE WHEN ${row}.kind = 'text' THEN ${row}.text ` +
  `WHEN ${row}.kind = 'activity' AND json_valid(${row}.json) THEN json_extract(${row}.json, '$.tool.name') END`;

/**
 * A trigram index of what search can match: a text message's text and an activity's tool name. It is contentless
 * with detail=none, so it stores only which rows hold each trigram, and it only narrows a search to candidate rows:
 * the search query's own comparison decides every match. SQLite's case folding is older than JavaScript's, so a
 * search names each trigram as it can be written rather than relying on it. The triggers use SQLite built-ins only, so
 * an older dusk bot can still write to a database this one opened.
 */
export function ensureMessageSearchIndex(database: DatabaseSync): void {
  const existed = database.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'messages_search'").get();
  if (existed) return;
  database.exec("BEGIN IMMEDIATE");
  try {
    dropMessageSearchIndex(database);
    database.exec(`
      CREATE VIRTUAL TABLE messages_search USING fts5(
        body, content='', contentless_delete=1, tokenize='trigram case_sensitive 0', detail=none
      );
      CREATE TRIGGER messages_search_ai AFTER INSERT ON messages BEGIN
        INSERT INTO messages_search(rowid, body) SELECT new.rowid, ${searchableText("new")} WHERE ${searchableText("new")} IS NOT NULL;
      END;
      CREATE TRIGGER messages_search_ad AFTER DELETE ON messages BEGIN
        DELETE FROM messages_search WHERE rowid = old.rowid;
      END;
      CREATE TRIGGER messages_search_au AFTER UPDATE ON messages BEGIN
        DELETE FROM messages_search WHERE rowid = old.rowid;
        INSERT INTO messages_search(rowid, body) SELECT new.rowid, ${searchableText("new")} WHERE ${searchableText("new")} IS NOT NULL;
      END;
      INSERT INTO messages_search(rowid, body)
        SELECT rowid, ${searchableText("messages")} FROM messages WHERE ${searchableText("messages")} IS NOT NULL;
    `);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

/** Security: a deleted row's trigrams stay in a contentless index until its segments merge, so a copy that must not
 * hold removed messages' words drops the index; ensureMessageSearchIndex builds it again from the rows left. */
export function dropMessageSearchIndex(database: DatabaseSync): void {
  database.exec(`
    DROP TRIGGER IF EXISTS messages_search_ai;
    DROP TRIGGER IF EXISTS messages_search_ad;
    DROP TRIGGER IF EXISTS messages_search_au;
    DROP TABLE IF EXISTS messages_search;
  `);
}
