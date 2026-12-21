use std::time::{SystemTime, UNIX_EPOCH};

use anyhow::{bail, ensure, Context, Result};
use rusqlite::{params, params_from_iter, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::store::Store;

/// One note in a bot's memory. Times are Unix milliseconds.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct MemoryNote {
    pub id: String,
    pub bot_id: String,
    pub title: String,
    pub body: String,
    pub created_at: i64,
    pub updated_at: i64,
}

const MAX_QUERY_TERMS: usize = 16;

const NOTE_COLUMNS: &str = "n.id, n.bot_id, n.title, n.body, n.created_at, n.updated_at";

const SEARCH_INDEX: &str = "
CREATE VIRTUAL TABLE memory_fts USING fts5(
    title, body, content='memory_notes', content_rowid='seq'
);
CREATE TRIGGER memory_fts_insert AFTER INSERT ON memory_notes BEGIN
    INSERT INTO memory_fts(rowid, title, body) VALUES (new.seq, new.title, new.body);
END;
CREATE TRIGGER memory_fts_delete AFTER DELETE ON memory_notes BEGIN
    INSERT INTO memory_fts(memory_fts, rowid, title, body)
        VALUES ('delete', old.seq, old.title, old.body);
END;
CREATE TRIGGER memory_fts_update AFTER UPDATE ON memory_notes BEGIN
    INSERT INTO memory_fts(memory_fts, rowid, title, body)
        VALUES ('delete', old.seq, old.title, old.body);
    INSERT INTO memory_fts(rowid, title, body) VALUES (new.seq, new.title, new.body);
END;
INSERT INTO memory_fts(memory_fts) VALUES ('rebuild');
";

/// Creates the full-text index when it is missing. A SQLite built without FTS5 keeps
/// working without it: searches then use `LIKE`.
pub(crate) fn ensure_search_index(connection: &Connection) -> Result<()> {
    if has_search_index(connection)? {
        return Ok(());
    }
    let transaction = connection.unchecked_transaction()?;
    if transaction.execute_batch(SEARCH_INDEX).is_ok() {
        transaction.commit()?;
    }
    Ok(())
}

fn has_search_index(connection: &Connection) -> Result<bool> {
    Ok(connection.query_row(
        "SELECT EXISTS (SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'memory_fts')",
        [],
        |row| row.get(0),
    )?)
}

impl Store {
    /// The bot's notes, most recently updated first.
    pub fn memory_list(&self, bot_id: &str) -> Result<Vec<MemoryNote>> {
        let connection = self.lock()?;
        collect_notes(
            &connection,
            &format!(
                "SELECT {NOTE_COLUMNS} FROM memory_notes n WHERE n.bot_id = ?1
                 ORDER BY n.updated_at DESC, n.seq DESC"
            ),
            params![bot_id],
        )
    }

    pub fn memory_get(&self, id: &str) -> Result<Option<MemoryNote>> {
        let connection = self.lock()?;
        get_note(&connection, id)
    }

    /// Inserts or updates a note and returns it as stored. An empty `id` gets a new one;
    /// `created_at` is kept from the stored note (or set now for a new note when it is 0);
    /// `updated_at` is set to now, or just after the bot's latest note so that saves stay
    /// strictly ordered within one millisecond. The bot must exist, and a note cannot move to
    /// another bot.
    pub fn memory_upsert(&self, note: &MemoryNote) -> Result<MemoryNote> {
        let title = note.title.trim();
        ensure!(
            !title.is_empty() || !note.body.trim().is_empty(),
            "A memory note needs a title or a body"
        );
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let bot_exists: bool = transaction.query_row(
            "SELECT EXISTS (SELECT 1 FROM bots WHERE id = ?1)",
            [&note.bot_id],
            |row| row.get(0),
        )?;
        ensure!(bot_exists, "There is no bot {}", note.bot_id);
        let id = if note.id.trim().is_empty() {
            Uuid::new_v4().to_string()
        } else {
            note.id.clone()
        };
        let owner: Option<String> = transaction
            .query_row(
                "SELECT bot_id FROM memory_notes WHERE id = ?1",
                [&id],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(owner) = owner.filter(|owner| *owner != note.bot_id) {
            bail!("Memory note {id} belongs to bot {owner}");
        }
        let latest: Option<i64> = transaction.query_row(
            "SELECT MAX(updated_at) FROM memory_notes WHERE bot_id = ?1",
            [&note.bot_id],
            |row| row.get(0),
        )?;
        let now = latest.map_or(now_ms(), |latest| now_ms().max(latest.saturating_add(1)));
        let created_at = if note.created_at > 0 {
            note.created_at
        } else {
            now
        };
        transaction.execute(
            "INSERT INTO memory_notes (id, bot_id, title, body, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET title = excluded.title, body = excluded.body,
               updated_at = excluded.updated_at",
            params![id, note.bot_id, title, note.body, created_at, now],
        )?;
        let stored = get_note(&transaction, &id)?.context("The saved memory note vanished")?;
        transaction.commit()?;
        Ok(stored)
    }

    /// Returns whether the note existed.
    pub fn memory_delete(&self, id: &str) -> Result<bool> {
        let connection = self.lock()?;
        Ok(connection.execute("DELETE FROM memory_notes WHERE id = ?1", [id])? > 0)
    }

    /// Notes of the bot matching any word of `query` (prefix match on title and body),
    /// best match first. A query without words returns the most recent notes.
    pub fn memory_search(
        &self,
        bot_id: &str,
        query: &str,
        limit: usize,
    ) -> Result<Vec<MemoryNote>> {
        self.search_notes(Some(bot_id), query, limit)
    }

    /// Like `memory_search`, over the notes of every bot.
    pub fn memory_search_all(&self, query: &str, limit: usize) -> Result<Vec<MemoryNote>> {
        self.search_notes(None, query, limit)
    }

    fn search_notes(
        &self,
        bot_id: Option<&str>,
        query: &str,
        limit: usize,
    ) -> Result<Vec<MemoryNote>> {
        if limit == 0 {
            return Ok(Vec::new());
        }
        let limit = i64::try_from(limit).unwrap_or(i64::MAX);
        let terms = query_terms(query);
        let connection = self.lock()?;
        if terms.is_empty() {
            return collect_notes(
                &connection,
                &format!(
                    "SELECT {NOTE_COLUMNS} FROM memory_notes n WHERE {OWNER}
                     ORDER BY n.updated_at DESC, n.seq DESC LIMIT ?2"
                ),
                params![bot_id, limit],
            );
        }
        if has_search_index(&connection)? {
            search_fts(&connection, bot_id, &terms, limit)
        } else {
            search_like(&connection, bot_id, &terms, limit)
        }
    }
}

/// `?1` is the owning bot's id, or NULL for every bot.
const OWNER: &str = "(?1 IS NULL OR n.bot_id = ?1)";

fn query_terms(query: &str) -> Vec<String> {
    let mut terms: Vec<String> = Vec::new();
    for term in query
        .split(|c: char| !c.is_alphanumeric())
        .filter(|term| !term.is_empty())
        .map(str::to_lowercase)
    {
        if !terms.contains(&term) {
            terms.push(term);
        }
        if terms.len() == MAX_QUERY_TERMS {
            break;
        }
    }
    terms
}

fn search_fts(
    connection: &Connection,
    bot_id: Option<&str>,
    terms: &[String],
    limit: i64,
) -> Result<Vec<MemoryNote>> {
    let expression = terms
        .iter()
        .map(|term| format!("\"{term}\"*"))
        .collect::<Vec<_>>()
        .join(" OR ");
    collect_notes(
        connection,
        &format!(
            "SELECT {NOTE_COLUMNS} FROM memory_fts JOIN memory_notes n ON n.seq = memory_fts.rowid
             WHERE {OWNER} AND memory_fts MATCH ?3
             ORDER BY bm25(memory_fts, 2.0, 1.0), n.updated_at DESC LIMIT ?2"
        ),
        params![bot_id, limit, expression],
    )
}

fn search_like(
    connection: &Connection,
    bot_id: Option<&str>,
    terms: &[String],
    limit: i64,
) -> Result<Vec<MemoryNote>> {
    let conditions = (0..terms.len())
        .map(|index| {
            let parameter = index + 3;
            format!("n.title LIKE ?{parameter} ESCAPE '\\' OR n.body LIKE ?{parameter} ESCAPE '\\'")
        })
        .collect::<Vec<_>>()
        .join(" OR ");
    let mut values: Vec<rusqlite::types::Value> = vec![bot_id.map(str::to_owned).into(), limit.into()];
    values.extend(
        terms
            .iter()
            .map(|term| format!("%{}%", escape_like(term)).into()),
    );
    collect_notes(
        connection,
        &format!(
            "SELECT {NOTE_COLUMNS} FROM memory_notes n WHERE {OWNER} AND ({conditions})
             ORDER BY n.updated_at DESC, n.seq DESC LIMIT ?2"
        ),
        params_from_iter(values),
    )
}

fn escape_like(term: &str) -> String {
    let mut escaped = String::with_capacity(term.len());
    for c in term.chars() {
        if matches!(c, '%' | '_' | '\\') {
            escaped.push('\\');
        }
        escaped.push(c);
    }
    escaped
}

fn get_note(connection: &Connection, id: &str) -> Result<Option<MemoryNote>> {
    Ok(connection
        .query_row(
            &format!("SELECT {NOTE_COLUMNS} FROM memory_notes n WHERE n.id = ?1"),
            [id],
            note_from_row,
        )
        .optional()?)
}

fn collect_notes(
    connection: &Connection,
    sql: &str,
    parameters: impl rusqlite::Params,
) -> Result<Vec<MemoryNote>> {
    let mut statement = connection.prepare(sql)?;
    let notes = statement
        .query_map(parameters, note_from_row)?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(notes)
}

fn note_from_row(row: &Row<'_>) -> rusqlite::Result<MemoryNote> {
    Ok(MemoryNote {
        id: row.get(0)?,
        bot_id: row.get(1)?,
        title: row.get(2)?,
        body: row.get(3)?,
        created_at: row.get(4)?,
        updated_at: row.get(5)?,
    })
}

pub(crate) fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| i64::try_from(elapsed.as_millis()).unwrap_or(i64::MAX))
        .unwrap_or_default()
}

const PROMPT_HEADER: &str =
    "Your memory (notes kept across chats; change them with the memory tools):\n";

/// The notes, in the given order, as an instructions block of at most `max_bytes` bytes:
/// one line per note with its id, title and whitespace-collapsed body. Notes that do not
/// fit are counted in a closing line. Empty when there are no notes or nothing fits.
pub fn prompt_block(notes: &[MemoryNote], max_bytes: usize) -> String {
    if notes.is_empty() || PROMPT_HEADER.len() > max_bytes {
        return String::new();
    }
    let lines: Vec<String> = notes.iter().map(note_line).collect();
    let mut shown = 0;
    let mut used = PROMPT_HEADER.len();
    while shown < lines.len() && used + lines[shown].len() <= max_bytes {
        used += lines[shown].len();
        shown += 1;
    }
    let mut footer = String::new();
    while shown < lines.len() {
        footer = omitted_line(lines.len() - shown);
        if used + footer.len() <= max_bytes {
            break;
        }
        if shown == 0 {
            return String::new();
        }
        shown -= 1;
        used -= lines[shown].len();
    }
    let mut block = String::with_capacity(used + footer.len());
    block.push_str(PROMPT_HEADER);
    for line in &lines[..shown] {
        block.push_str(line);
    }
    block.push_str(&footer);
    block
}

fn note_line(note: &MemoryNote) -> String {
    let title = collapse_whitespace(&note.title);
    let body = collapse_whitespace(&note.body);
    match (title.is_empty(), body.is_empty()) {
        (false, false) => format!("- [{}] {title}: {body}\n", note.id),
        (false, true) => format!("- [{}] {title}\n", note.id),
        _ => format!("- [{}] {body}\n", note.id),
    }
}

fn omitted_line(count: usize) -> String {
    let notes = if count == 1 { "note" } else { "notes" };
    format!("({count} more {notes} not shown; search memory to find them.)\n")
}

fn collapse_whitespace(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Bot, Workspace};
    use crate::store::DB_FILE;

    fn store_with_bots(dir: &tempfile::TempDir, ids: &[&str]) -> Result<Store> {
        let store = Store::open(&dir.path().join(DB_FILE))?;
        for id in ids {
            store.upsert_bot(&Bot {
                id: (*id).into(),
                ..Bot::default()
            })?;
        }
        Ok(store)
    }

    fn note(bot_id: &str, title: &str, body: &str) -> MemoryNote {
        MemoryNote {
            bot_id: bot_id.into(),
            title: title.into(),
            body: body.into(),
            ..MemoryNote::default()
        }
    }

    fn titles(notes: &[MemoryNote]) -> Vec<&str> {
        notes.iter().map(|n| n.title.as_str()).collect()
    }

    #[test]
    fn upsert_assigns_ids_keeps_created_at_and_lists_newest_first() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1", "b2"])?;
        let first = store.memory_upsert(&note("b1", "  Coffee  ", "Takes it black"))?;
        assert!(!first.id.is_empty());
        assert_eq!(first.title, "Coffee");
        assert!(first.created_at > 0 && first.updated_at >= first.created_at);
        let second = store.memory_upsert(&MemoryNote {
            id: "fixed".into(),
            created_at: 5,
            ..note("b1", "Name", "Call me Sam")
        })?;
        assert_eq!(second.created_at, 5);
        store.memory_upsert(&note("b2", "Other bot", "x"))?;

        let mut edited = first.clone();
        edited.body = "Takes it with oat milk".into();
        edited.created_at = 0;
        let edited = store.memory_upsert(&edited)?;
        assert_eq!(edited.id, first.id);
        assert_eq!(edited.created_at, first.created_at);
        assert_eq!(store.memory_get(&first.id)?, Some(edited.clone()));
        assert_eq!(store.memory_get("missing")?, None);

        let listed = store.memory_list("b1")?;
        assert_eq!(listed.len(), 2);
        assert_eq!(listed[0].id, edited.id);
        assert_eq!(titles(&store.memory_list("b2")?), ["Other bot"]);
        assert!(store.memory_list("nobody")?.is_empty());
        Ok(())
    }

    #[test]
    fn upsert_rejects_unknown_bots_empty_notes_and_moving_notes() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1", "b2"])?;
        assert!(store.memory_upsert(&note("ghost", "t", "b")).is_err());
        assert!(store.memory_upsert(&note("b1", " ", "\n")).is_err());
        let saved = store.memory_upsert(&note("b1", "t", "b"))?;
        let moved = MemoryNote {
            bot_id: "b2".into(),
            ..saved.clone()
        };
        assert!(store.memory_upsert(&moved).is_err());
        assert_eq!(store.memory_get(&saved.id)?, Some(saved));
        Ok(())
    }

    #[test]
    fn delete_reports_whether_the_note_existed() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1"])?;
        let saved = store.memory_upsert(&note("b1", "t", "b"))?;
        assert!(store.memory_delete(&saved.id)?);
        assert!(!store.memory_delete(&saved.id)?);
        assert!(store.memory_search("b1", "t", 10)?.is_empty());
        Ok(())
    }

    #[test]
    fn deleting_a_bot_deletes_its_notes_but_upserting_it_does_not() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1", "b2", "b3"])?;
        store.memory_upsert(&note("b1", "one", ""))?;
        store.memory_upsert(&note("b2", "two", ""))?;
        store.memory_upsert(&note("b3", "three", ""))?;

        store.upsert_bot(&Bot {
            id: "b1".into(),
            name: "Renamed".into(),
            ..Bot::default()
        })?;
        assert_eq!(store.memory_list("b1")?.len(), 1);

        assert!(store.delete_bot("b1")?);
        assert!(!store.delete_bot("b1")?);
        assert!(store.memory_list("b1")?.is_empty());
        assert!(store.memory_search("b1", "one", 5)?.is_empty());
        assert_eq!(store.load()?.bots.len(), 2);

        let mut workspace = store.load()?;
        workspace.bots.retain(|bot| bot.id != "b2");
        store.save(&workspace)?;
        assert!(store.memory_list("b2")?.is_empty());
        assert_eq!(store.memory_list("b3")?.len(), 1);

        store.save(&Workspace::default())?;
        assert!(store.memory_list("b3")?.is_empty());
        Ok(())
    }

    #[test]
    fn search_uses_the_full_text_index_with_prefixes_and_ranks_titles_first() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1", "b2"])?;
        assert!(has_search_index(&*store.lock()?)?);
        store.memory_upsert(&note("b1", "Travel plans", "Flying to Lisbon in May"))?;
        store.memory_upsert(&note("b1", "Diet", "Vegetarian, likes Lisbon pastries"))?;
        store.memory_upsert(&note("b1", "Lisbon hotel", "Booked near the river"))?;
        store.memory_upsert(&note("b2", "Lisbon", "other bot"))?;

        let found = store.memory_search("b1", "lisbon", 10)?;
        assert_eq!(found.len(), 3);
        assert_eq!(found[0].title, "Lisbon hotel");
        assert_eq!(titles(&store.memory_search("b1", "veg", 10)?), ["Diet"]);
        assert_eq!(store.memory_search("b1", "lisbon", 2)?.len(), 2);
        assert_eq!(store.memory_search("b1", "lisbon", 0)?.len(), 0);
        assert!(store.memory_search("b1", "tokyo", 10)?.is_empty());
        assert_eq!(store.memory_search_all("lisbon", 10)?.len(), 4);
        assert_eq!(store.memory_search_all("other", 10)?[0].bot_id, "b2");
        assert_eq!(store.memory_search_all("", 10)?.len(), 4);

        let either = store.memory_search("b1", "river OR may", 10)?;
        let mut either = titles(&either);
        either.sort_unstable();
        assert_eq!(either, ["Lisbon hotel", "Travel plans"]);
        Ok(())
    }

    #[test]
    fn search_survives_fts_syntax_and_returns_recent_notes_for_empty_queries() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1"])?;
        store.memory_upsert(&note("b1", "Quotes", "She said \"hello\" (twice) AND left"))?;
        store.memory_upsert(&note("b1", "Later", "nothing"))?;
        for query in [
            "\"hello",
            "hello*",
            "NEAR(hello",
            "title:hello",
            "-hello",
            "^hello",
        ] {
            assert_eq!(
                titles(&store.memory_search("b1", query, 5)?),
                ["Quotes"],
                "{query}"
            );
        }
        assert_eq!(store.memory_search("b1", "  !!! ", 5)?.len(), 2);
        assert_eq!(store.memory_search("b1", "", 1)?.len(), 1);
        Ok(())
    }

    #[test]
    fn edits_and_deletes_update_the_index() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = store_with_bots(&dir, &["b1"])?;
        let mut saved = store.memory_upsert(&note("b1", "Pet", "A cat named Miso"))?;
        saved.body = "A dog named Pepper".into();
        store.memory_upsert(&saved)?;
        assert!(store.memory_search("b1", "miso", 5)?.is_empty());
        assert_eq!(store.memory_search("b1", "pepper", 5)?.len(), 1);
        store.memory_delete(&saved.id)?;
        assert!(store.memory_search("b1", "pepper", 5)?.is_empty());
        Ok(())
    }

    #[test]
    fn search_falls_back_to_like_and_the_index_is_rebuilt_on_open() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join(DB_FILE);
        {
            let store = store_with_bots(&dir, &["b1"])?;
            store.lock()?.execute_batch(
                "DROP TRIGGER memory_fts_insert; DROP TRIGGER memory_fts_delete;
                 DROP TRIGGER memory_fts_update; DROP TABLE memory_fts;",
            )?;
            store.memory_upsert(&note("b1", "Percent", "50% off_sale on books"))?;
            store.memory_upsert(&note("b1", "Plain", "five hundred"))?;
            assert!(!has_search_index(&*store.lock()?)?);
            assert_eq!(titles(&store.memory_search("b1", "book", 5)?), ["Percent"]);
            assert_eq!(
                titles(&store.memory_search("b1", "PERCENT", 5)?),
                ["Percent"]
            );
            assert_eq!(
                titles(&store.memory_search("b1", "off_sale", 5)?),
                ["Percent"]
            );
            assert!(store.memory_search("b1", "zebra", 5)?.is_empty());
            assert_eq!(store.memory_search("b1", "five books", 5)?.len(), 2);
        }
        let store = Store::open(&path)?;
        assert!(has_search_index(&*store.lock()?)?);
        assert_eq!(titles(&store.memory_search("b1", "books", 5)?), ["Percent"]);
        Ok(())
    }

    #[test]
    fn like_patterns_escape_wildcards() {
        assert_eq!(escape_like(r"50%_a\b"), r"50\%\_a\\b");
    }

    #[test]
    fn query_terms_split_dedupe_and_cap() {
        assert_eq!(query_terms("Café, café! naïve"), ["café", "naïve"]);
        let many = (0..40)
            .map(|i| format!("w{i}"))
            .collect::<Vec<_>>()
            .join(" ");
        assert_eq!(query_terms(&many).len(), MAX_QUERY_TERMS);
    }

    fn numbered(count: usize) -> Vec<MemoryNote> {
        (0..count)
            .map(|i| MemoryNote {
                id: format!("n{i}"),
                title: format!("Title {i}"),
                body: format!("Body\n  line {i}"),
                ..MemoryNote::default()
            })
            .collect()
    }

    #[test]
    fn prompt_block_lists_notes_compactly_in_order() {
        assert_eq!(prompt_block(&[], 10_000), "");
        let mut notes = numbered(2);
        notes.push(MemoryNote {
            id: "t".into(),
            title: "Only title".into(),
            ..MemoryNote::default()
        });
        notes.push(MemoryNote {
            id: "b".into(),
            body: "Only body".into(),
            ..MemoryNote::default()
        });
        assert_eq!(
            prompt_block(&notes, 10_000),
            format!(
                "{PROMPT_HEADER}- [n0] Title 0: Body line 0\n- [n1] Title 1: Body line 1\n\
                 - [t] Only title\n- [b] Only body\n"
            )
        );
    }

    #[test]
    fn prompt_block_never_exceeds_the_cap_and_counts_what_it_left_out() {
        let notes = numbered(50);
        let full = prompt_block(&notes, usize::MAX);
        assert!(!full.contains("more note"));
        for cap in 0..full.len() + 10 {
            let block = prompt_block(&notes, cap);
            assert!(block.len() <= cap, "cap {cap}: {} bytes", block.len());
            if !block.is_empty() {
                assert!(block.starts_with(PROMPT_HEADER));
                let shown = block.lines().filter(|line| line.starts_with("- [")).count();
                if shown < notes.len() {
                    assert!(
                        block.ends_with(&omitted_line(notes.len() - shown)),
                        "cap {cap}"
                    );
                }
            }
        }
        let partial = prompt_block(&notes, 400);
        assert!(partial.contains("- [n0]"));
        assert!(partial.contains("more notes not shown"));
        assert_eq!(prompt_block(&numbered(1), PROMPT_HEADER.len()), "");
    }
}
