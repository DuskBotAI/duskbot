use std::fmt::Write as _;

use anyhow::{bail, ensure, Context, Result};
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use uuid::Uuid;

use crate::memory::now_ms;
use crate::store::Store;

pub(crate) const UPGRADE_TO_V7: &str = "
CREATE TABLE pages (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    bot_id TEXT NOT NULL,
    title TEXT NOT NULL,
    blocks TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE TABLE page_versions (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    blocks TEXT NOT NULL
);
CREATE INDEX page_versions_page ON page_versions(page_id, seq);
";

const MAX_BLOCKS: usize = 60;
const MAX_ROWS: usize = 500;
const MAX_COLUMNS: usize = 12;
const MAX_ITEMS: usize = 200;
const MAX_STATS: usize = 12;
const MAX_POINTS: usize = 60;
const MAX_SERIES: usize = 5;
const MAX_TITLE_CHARS: usize = 120;
const MAX_PAGE_BYTES: usize = 512 * 1024;
const KEPT_VERSIONS: i64 = 20;

/// One part of a page, as stored, sent to the screens and written by bots.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
pub enum Block {
    Heading {
        text: String,
    },
    /// Markdown.
    Text {
        text: String,
    },
    Stats {
        stats: Vec<Stat>,
    },
    Table {
        #[serde(default)]
        title: String,
        columns: Vec<String>,
        #[serde(default)]
        rows: Vec<Vec<String>>,
    },
    Chart {
        #[serde(default)]
        title: String,
        kind: ChartKind,
        labels: Vec<String>,
        series: Vec<Series>,
    },
    /// The person ticks its items themselves.
    Checklist {
        #[serde(default)]
        title: String,
        items: Vec<Item>,
    },
    /// Runs one of the bot's routines when the person presses it.
    Button {
        label: String,
        routine: String,
    },
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Stat {
    pub label: String,
    pub value: String,
    #[serde(default)]
    pub note: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ChartKind {
    Bar,
    Line,
    /// Parts of one whole.
    Share,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Series {
    #[serde(default)]
    pub name: String,
    pub values: Vec<f64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Item {
    pub text: String,
    #[serde(default)]
    pub done: bool,
}

/// Times are Unix milliseconds.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub id: String,
    /// The bot that made it.
    pub bot_id: String,
    pub title: String,
    pub blocks: Vec<Block>,
    pub created_at: i64,
    pub updated_at: i64,
    /// An earlier version is kept, so the last change can be undone.
    pub can_undo: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PageSummary {
    pub id: String,
    pub bot_id: String,
    pub title: String,
    pub updated_at: i64,
}

/// One change to a page. Blocks and rows count from 1.
#[derive(Clone, Debug, PartialEq)]
pub enum Edit {
    ReplaceBlock(usize, Block),
    /// Puts the block before the one with this number, or at the end.
    InsertBlock(Option<usize>, Block),
    RemoveBlock(usize),
    AddRows(usize, Vec<Vec<String>>),
    ReplaceRow(usize, usize, Vec<String>),
    RemoveRow(usize, usize),
}

/// Turns the numbers and booleans models write where text belongs into text, and the other way round.
fn tidy(value: &mut Value) {
    let as_text = |cell: &mut Value| match cell {
        Value::Number(_) | Value::Bool(_) => *cell = Value::String(cell.to_string()),
        Value::Null => *cell = Value::String(String::new()),
        _ => {}
    };
    let Value::Object(block) = value else { return };
    block.retain(|_, field| !field.is_null());
    for key in ["columns", "labels"] {
        block.get_mut(key).and_then(Value::as_array_mut).into_iter().flatten().for_each(as_text);
    }
    for row in block.get_mut("rows").and_then(Value::as_array_mut).into_iter().flatten() {
        row.as_array_mut().into_iter().flatten().for_each(as_text);
    }
    for stat in block.get_mut("stats").and_then(Value::as_array_mut).into_iter().flatten() {
        ["value", "label", "note"].iter().for_each(|key| {
            stat.get_mut(*key).into_iter().for_each(as_text);
        });
    }
    for item in block.get_mut("items").and_then(Value::as_array_mut).into_iter().flatten() {
        if item.is_string() {
            *item = serde_json::json!({ "text": item.take() });
        }
    }
    for series in block.get_mut("series").and_then(Value::as_array_mut).into_iter().flatten() {
        for point in series.get_mut("values").and_then(Value::as_array_mut).into_iter().flatten() {
            let number = point.as_str().and_then(|text| text.trim().replace(',', "").parse::<f64>().ok());
            if let Some(number) = number.and_then(serde_json::Number::from_f64) {
                *point = Value::Number(number);
            }
        }
    }
}

pub fn parse_block(value: &Value) -> Result<Block> {
    let mut value = value.clone();
    tidy(&mut value);
    let mut block: Block = serde_json::from_value(value)?;
    if let Block::Table { columns, rows, .. } = &mut block {
        rows.iter_mut().for_each(|row| fit_row(row, columns.len()));
    }
    check_block(&block)?;
    Ok(block)
}

pub fn parse_blocks(value: &Value) -> Result<Vec<Block>> {
    let blocks = value.as_array().context("\"blocks\" must be a list of blocks.")?;
    blocks.iter().enumerate().map(|(i, block)| parse_block(block).with_context(|| format!("Block {} is wrong", i + 1))).collect()
}

pub fn parse_rows(value: &Value) -> Result<Vec<Vec<String>>> {
    let mut table = serde_json::json!({ "rows": value });
    tidy(&mut table);
    serde_json::from_value(table["rows"].take()).context("\"rows\" must be a list of rows, each a list of texts.")
}

/// Fills a short row with empty cells; a long one is left for the check to refuse.
fn fit_row(row: &mut Vec<String>, columns: usize) {
    while row.len() < columns {
        row.push(String::new());
    }
}

fn check_block(block: &Block) -> Result<()> {
    match block {
        Block::Heading { text } | Block::Text { text } => ensure!(!text.trim().is_empty(), "It has no text."),
        Block::Stats { stats } => ensure!((1..=MAX_STATS).contains(&stats.len()), "Give 1 to {MAX_STATS} stats."),
        Block::Table { columns, rows, .. } => {
            ensure!((1..=MAX_COLUMNS).contains(&columns.len()), "Give a table 1 to {MAX_COLUMNS} columns.");
            ensure!(rows.len() <= MAX_ROWS, "A table holds at most {MAX_ROWS} rows.");
            if let Some(at) = rows.iter().position(|row| row.len() != columns.len()) {
                bail!("Row {} has {} cells, but the table has {} columns.", at + 1, rows[at].len(), columns.len());
            }
        }
        Block::Chart { kind, labels, series, .. } => {
            ensure!((1..=MAX_POINTS).contains(&labels.len()), "Give a chart 1 to {MAX_POINTS} labels.");
            ensure!((1..=MAX_SERIES).contains(&series.len()), "Give a chart 1 to {MAX_SERIES} series.");
            for one in series {
                ensure!(one.values.len() == labels.len(), "The series {:?} has {} values for {} labels.", one.name, one.values.len(), labels.len());
            }
            if *kind == ChartKind::Share {
                let values = &series[0].values;
                ensure!(series.len() == 1, "A share chart shows one series.");
                ensure!(labels.len() <= MAX_SERIES, "A share chart shows at most {MAX_SERIES} parts: group the small ones as Other.");
                ensure!(values.iter().all(|v| *v >= 0.0) && values.iter().sum::<f64>() > 0.0, "The parts of a share chart are positive numbers.");
            } else {
                ensure!(series.len() == 1 || series.iter().all(|s| !s.name.trim().is_empty()), "Name each series.");
            }
        }
        Block::Checklist { items, .. } => {
            ensure!((1..=MAX_ITEMS).contains(&items.len()), "Give a checklist 1 to {MAX_ITEMS} items.");
        }
        Block::Button { label, routine } => ensure!(!label.trim().is_empty() && !routine.trim().is_empty(), "Give the button a label and a routine."),
    }
    Ok(())
}

fn clean_title(title: &str) -> Result<String> {
    let title: String = title.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(MAX_TITLE_CHARS).collect();
    ensure!(!title.is_empty(), "Give the page a title.");
    Ok(title)
}

fn check_page(blocks: &[Block]) -> Result<String> {
    ensure!((1..=MAX_BLOCKS).contains(&blocks.len()), "A page holds 1 to {MAX_BLOCKS} blocks.");
    let text = serde_json::to_string(blocks)?;
    ensure!(text.len() <= MAX_PAGE_BYTES, "This page is too long. Split it into two pages.");
    Ok(text)
}

fn block_at(blocks: &mut [Block], number: usize) -> Result<&mut Block> {
    let count = blocks.len();
    number.checked_sub(1).and_then(|i| blocks.get_mut(i)).with_context(|| format!("There is no block {number}: the page has {count}."))
}

fn table_at(blocks: &mut [Block], number: usize) -> Result<(usize, &mut Vec<Vec<String>>)> {
    let Block::Table { columns, rows, .. } = block_at(blocks, number)? else { bail!("Block {number} is not a table.") };
    Ok((columns.len(), rows))
}

/// The number of the table, on a page that has exactly one.
pub fn only_table(blocks: &[Block]) -> Option<usize> {
    let mut tables = blocks.iter().enumerate().filter(|(_, block)| matches!(block, Block::Table { .. })).map(|(i, _)| i + 1);
    tables.next().filter(|_| tables.next().is_none())
}

/// Whether two rows seem to be about the same thing: their first cells match, or one is the start of the other ("Globex" and "Globex Corp").
fn same_start(old: &[String], new: &[String]) -> bool {
    let words = |row: &[String]| row.first().map(|cell| cell.split_whitespace().map(str::to_lowercase).collect::<Vec<_>>()).unwrap_or_default();
    let (old, new) = (words(old), words(new));
    !old.is_empty() && !new.is_empty() && (old.starts_with(&new) || new.starts_with(&old))
}

/// Makes one edit and says what changed, with the old and new text of a row, so that a bot that hit the wrong row sees it.
pub fn apply(blocks: &mut Vec<Block>, edit: Edit) -> Result<String> {
    let shown = |cells: &[String]| serde_json::json!(cells).to_string();
    let row_index = |rows: &[Vec<String>], row: usize| row.checked_sub(1).filter(|i| *i < rows.len()).with_context(|| format!("There is no row {row}: the table has {}.", rows.len()));
    let (touched, change) = match edit {
        Edit::ReplaceBlock(number, block) => {
            *block_at(blocks, number)? = block;
            (number, format!("Replaced block {number}."))
        }
        Edit::InsertBlock(before, block) => {
            let at = before.unwrap_or(blocks.len() + 1);
            ensure!((1..=blocks.len() + 1).contains(&at), "There is no block {at}: the page has {}.", blocks.len());
            blocks.insert(at - 1, block);
            (at, format!("Added block {at}."))
        }
        Edit::RemoveBlock(number) => {
            block_at(blocks, number)?;
            blocks.remove(number - 1);
            return Ok(format!("Removed block {number}; the page now has {}.", blocks.len()));
        }
        Edit::AddRows(number, mut added) => {
            let (columns, rows) = table_at(blocks, number)?;
            added.iter_mut().for_each(|row| fit_row(row, columns));
            let first = rows.len() + 1;
            let alike: Vec<String> = added.iter().filter_map(|new| {
                let at = rows.iter().position(|old| same_start(old, new))?;
                Some(format!(" Row {} already is {}: if that is the same entry, change that row and remove the new one.", at + 1, shown(&rows[at])))
            }).collect();
            let change = format!("Added {} to the end of block {number}, from row {first} on; the rows before are unchanged.{}", if added.len() == 1 { "1 row".to_owned() } else { format!("{} rows", added.len()) }, alike.concat());
            rows.append(&mut added);
            (number, change)
        }
        Edit::ReplaceRow(number, row, mut cells) => {
            let (columns, rows) = table_at(blocks, number)?;
            let at = row_index(rows, row)?;
            fit_row(&mut cells, columns);
            let change = format!("Row {row} of block {number} was {} and is now {}.", shown(&rows[at]), shown(&cells));
            rows[at] = cells;
            (number, change)
        }
        Edit::RemoveRow(number, row) => {
            let (_, rows) = table_at(blocks, number)?;
            let at = row_index(rows, row)?;
            let removed = rows.remove(at);
            (number, format!("Removed row {row} of block {number}, which was {}; the table now has {} rows.", shown(&removed), rows.len()))
        }
    };
    check_block(block_at(blocks, touched)?)?;
    Ok(change)
}

/// Numbered blocks and rows of a page, the way a bot reads and then edits it, from `block` and
/// its `row` on. Past `max_bytes` it stops between rows and says where to go on reading.
pub fn outline(page: &Page, block: usize, row: usize, max_bytes: usize) -> String {
    let mut text = format!("Page {:?} (id {}), {} blocks\n", page.title, page.id, page.blocks.len());
    for (i, shown) in page.blocks.iter().enumerate().skip(block.saturating_sub(1)) {
        let number = i + 1;
        let first = if number == block { row.max(1) } else { 1 };
        let mut parts = Vec::new();
        match shown {
            Block::Table { title, columns, rows } => {
                parts.push((first, format!("\nBlock {number}, table {title:?} with {} rows, columns: {}\n", rows.len(), serde_json::json!(columns))));
                parts.extend(rows.iter().enumerate().skip(first - 1).map(|(r, cells)| (r + 1, format!("row {}: {}\n", r + 1, serde_json::json!(cells)))));
            }
            other => parts.push((1, format!("\nBlock {number}: {}\n", serde_json::to_string(other).unwrap_or_default()))),
        }
        for (row, part) in parts {
            if text.len() + part.len() > max_bytes {
                let _ = write!(text, "\n[There is more. Go on with page_read, block {number}, row {row}.]");
                return text;
            }
            text.push_str(&part);
        }
    }
    text
}

const COLUMNS: &str = "id, bot_id, title, blocks, created_at, updated_at, EXISTS (SELECT 1 FROM page_versions v WHERE v.page_id = pages.id)";

fn page_from_row(row: &Row<'_>) -> rusqlite::Result<(Page, String)> {
    let page = Page { id: row.get(0)?, bot_id: row.get(1)?, title: row.get(2)?, blocks: Vec::new(), created_at: row.get(4)?, updated_at: row.get(5)?, can_undo: row.get(6)? };
    Ok((page, row.get(3)?))
}

fn get(connection: &Connection, id: &str) -> Result<Option<Page>> {
    let found = connection.query_row(&format!("SELECT {COLUMNS} FROM pages WHERE id = ?1"), [id], page_from_row).optional()?;
    found.map(|(page, blocks)| Ok(Page { blocks: serde_json::from_str(&blocks).context("Read the stored page")?, ..page })).transpose()
}

impl Store {
    /// Every page, most recently updated first.
    pub fn page_list(&self) -> Result<Vec<PageSummary>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare("SELECT id, bot_id, title, updated_at FROM pages ORDER BY updated_at DESC, seq DESC")?;
        let pages = statement
            .query_map([], |row| Ok(PageSummary { id: row.get(0)?, bot_id: row.get(1)?, title: row.get(2)?, updated_at: row.get(3)? }))?
            .collect::<rusqlite::Result<_>>()?;
        Ok(pages)
    }

    pub fn page_get(&self, id: &str) -> Result<Option<Page>> {
        get(&*self.lock()?, id)
    }

    pub fn page_create(&self, bot_id: &str, title: &str, blocks: &[Block]) -> Result<Page> {
        let (title, blocks) = (clean_title(title)?, check_page(blocks)?);
        let (id, now) = (Uuid::new_v4().to_string(), now_ms());
        let connection = self.lock()?;
        connection.execute(
            "INSERT INTO pages (id, bot_id, title, blocks, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
            params![id, bot_id, title, blocks, now],
        )?;
        get(&connection, &id)?.context("The saved page vanished")
    }

    /// Changes a page in one step and keeps the version before it.
    pub fn page_change(&self, id: &str, change: impl FnOnce(&mut String, &mut Vec<Block>) -> Result<()>) -> Result<Page> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let before = get(&transaction, id)?.context("This page no longer exists.")?;
        let (mut title, mut blocks) = (before.title.clone(), before.blocks.clone());
        change(&mut title, &mut blocks)?;
        let (title, text) = (clean_title(&title)?, check_page(&blocks)?);
        if title != before.title || blocks != before.blocks {
            transaction.execute("INSERT INTO page_versions (page_id, title, blocks) VALUES (?1, ?2, ?3)", params![id, before.title, serde_json::to_string(&before.blocks)?])?;
            transaction.execute(
                "DELETE FROM page_versions WHERE page_id = ?1 AND seq NOT IN (SELECT seq FROM page_versions WHERE page_id = ?1 ORDER BY seq DESC LIMIT ?2)",
                params![id, KEPT_VERSIONS],
            )?;
            transaction.execute("UPDATE pages SET title = ?2, blocks = ?3, updated_at = ?4 WHERE id = ?1", params![id, title, text, later(before.updated_at)])?;
        }
        let after = get(&transaction, id)?.context("The saved page vanished")?;
        transaction.commit()?;
        Ok(after)
    }

    /// Puts back the version before the last change.
    pub fn page_undo(&self, id: &str) -> Result<Page> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let current = get(&transaction, id)?.context("This page no longer exists.")?;
        let (seq, title, blocks): (i64, String, String) = transaction
            .query_row("SELECT seq, title, blocks FROM page_versions WHERE page_id = ?1 ORDER BY seq DESC LIMIT 1", [id], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
            .optional()?
            .context("There is no earlier version of this page.")?;
        transaction.execute("UPDATE pages SET title = ?2, blocks = ?3, updated_at = ?4 WHERE id = ?1", params![id, title, blocks, later(current.updated_at)])?;
        transaction.execute("DELETE FROM page_versions WHERE seq = ?1", [seq])?;
        let after = get(&transaction, id)?.context("The saved page vanished")?;
        transaction.commit()?;
        Ok(after)
    }

    /// Ticks or unticks a checklist item, numbered from 0. `text` is the item the person saw, so a
    /// tick never lands on another item after a bot changed the page.
    pub fn page_tick(&self, id: &str, block: usize, item: usize, text: &str, done: bool) -> Result<Page> {
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let mut page = get(&transaction, id)?.context("This page no longer exists.")?;
        let found = match page.blocks.get_mut(block) {
            Some(Block::Checklist { items, .. }) => items.get_mut(item).filter(|i| i.text == text),
            _ => None,
        };
        found.context("This list has just changed. Try again.")?.done = done;
        page.updated_at = later(page.updated_at);
        transaction.execute("UPDATE pages SET blocks = ?2, updated_at = ?3 WHERE id = ?1", params![id, serde_json::to_string(&page.blocks)?, page.updated_at])?;
        transaction.commit()?;
        Ok(page)
    }

    /// Returns whether the page existed.
    pub fn page_delete(&self, id: &str) -> Result<bool> {
        Ok(self.lock()?.execute("DELETE FROM pages WHERE id = ?1", [id])? > 0)
    }
}

/// Now, or just after `before`, so a screen can tell which of two versions is newer.
fn later(before: i64) -> i64 {
    now_ms().max(before.saturating_add(1))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn store() -> (tempfile::TempDir, Store) {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::open(&dir.path().join("silas.db")).unwrap();
        (dir, store)
    }

    fn tracker() -> Vec<Block> {
        parse_blocks(&json!([
            { "type": "table", "title": "Applications", "columns": ["Company", "Status"], "rows": [["Healthily", "Applied"], ["Acme"]] },
            { "type": "checklist", "items": ["Call Acme", { "text": "Send CV", "done": true }] }
        ]))
        .unwrap()
    }

    #[test]
    fn numbers_and_short_rows_from_a_model_are_accepted() {
        let blocks = parse_blocks(&json!([
            { "type": "stats", "stats": [{ "label": "Applied", "value": 12, "note": null }] },
            { "type": "table", "title": null, "columns": ["Year", "Pay"], "rows": [[2026, 95000.5], ["2025"]] },
            { "type": "chart", "kind": "bar", "labels": [1, 2], "series": [{ "values": ["1,200", 3] }] }
        ]))
        .unwrap();
        assert!(matches!(&blocks[0], Block::Stats { stats } if stats[0].value == "12" && stats[0].note.is_empty()));
        assert!(matches!(&blocks[1], Block::Table { rows, .. } if rows == &[vec!["2026".to_owned(), "95000.5".into()], vec!["2025".into(), String::new()]]));
        assert!(matches!(&blocks[2], Block::Chart { series, .. } if series[0].values == [1200.0, 3.0]));
    }

    #[test]
    fn a_wrong_block_is_named_and_explained() {
        let error = |block: Value| format!("{:#}", parse_blocks(&json!([{ "type": "heading", "text": "Hi" }, block])).unwrap_err());
        assert!(error(json!({ "type": "table", "columns": ["A"], "rows": [["1", "2"]] })).contains("Block 2 is wrong: Row 1 has 2 cells, but the table has 1 columns"));
        assert!(error(json!({ "type": "chart", "kind": "line", "labels": ["a", "b"], "series": [{ "name": "x", "values": [1] }] })).contains("1 values for 2 labels"));
        assert!(error(json!({ "type": "chart", "kind": "share", "labels": ["a"], "series": [{ "values": [-1] }] })).contains("positive"));
        assert!(error(json!({ "type": "video", "url": "x" })).contains("video"));
    }

    #[test]
    fn a_new_row_that_looks_like_an_old_one_is_pointed_out() {
        let table = || vec![parse_block(&json!({ "type": "table", "columns": ["Company", "Status"], "rows": [["Globex Corp", "Applied"], ["Acme", "Applied"]] })).unwrap()];
        let add = |company: &str| apply(&mut table(), Edit::AddRows(1, vec![vec![company.into(), "Interview".into()]])).unwrap();
        assert!(add("globex").contains(r#"Row 1 already is ["Globex Corp","Applied"]"#));
        assert!(!add("Glob").contains("already"));
        assert!(!add("Initech").contains("already"));
    }

    #[test]
    fn edits_change_one_block_or_row() {
        let mut blocks = tracker();
        apply(&mut blocks, Edit::AddRows(1, vec![vec!["Globex".into()]])).unwrap();
        assert_eq!(only_table(&blocks), Some(1));
        let change = apply(&mut blocks, Edit::ReplaceRow(1, 2, vec!["Acme".into(), "Interview".into()])).unwrap();
        assert_eq!(change, r#"Row 2 of block 1 was ["Acme",""] and is now ["Acme","Interview"]."#);
        let change = apply(&mut blocks, Edit::RemoveRow(1, 1)).unwrap();
        assert!(change.starts_with("Removed row 1 of block 1, which was ["), "{change}");
        apply(&mut blocks, Edit::InsertBlock(Some(1), Block::Heading { text: "Jobs".into() })).unwrap();
        apply(&mut blocks, Edit::RemoveBlock(3)).unwrap();
        assert_eq!(blocks.len(), 2);
        assert!(matches!(&blocks[1], Block::Table { rows, .. } if rows == &[vec!["Acme".to_owned(), "Interview".into()], vec!["Globex".into(), String::new()]]));
        assert!(apply(&mut blocks, Edit::AddRows(1, Vec::new())).unwrap_err().to_string().contains("not a table"));
        assert!(apply(&mut blocks, Edit::RemoveRow(2, 9)).unwrap_err().to_string().contains("no row 9"));
        assert!(apply(&mut blocks, Edit::RemoveBlock(0)).is_err());
    }

    #[test]
    fn a_change_keeps_the_version_before_it_until_undone() {
        let (_dir, store) = store();
        let page = store.page_create("b", "  Job   tracker ", &tracker()).unwrap();
        assert_eq!((page.title.as_str(), page.can_undo), ("Job tracker", false));
        assert!(store.page_undo(&page.id).is_err());
        let changed = store.page_change(&page.id, |_, blocks| apply(blocks, Edit::RemoveBlock(2)).map(drop)).unwrap();
        assert!(changed.can_undo && changed.blocks.len() == 1 && changed.updated_at > page.updated_at);
        let same = store.page_change(&page.id, |_, _| Ok(())).unwrap();
        assert_eq!(same, changed, "saving the same content adds no version");
        assert!(store.page_change(&page.id, |_, blocks| apply(blocks, Edit::RemoveBlock(1)).map(drop)).is_err(), "a page is never left empty");
        let undone = store.page_undo(&page.id).unwrap();
        assert_eq!((undone.blocks.len(), undone.can_undo), (2, false));
        assert_eq!(store.page_get(&page.id).unwrap().unwrap(), undone);
    }

    #[test]
    fn only_the_latest_versions_are_kept_and_go_with_the_page() {
        let (_dir, store) = store();
        let page = store.page_create("b", "Notes", &tracker()).unwrap();
        for n in 0..KEPT_VERSIONS + 5 {
            store.page_change(&page.id, |title, _| { *title = format!("Notes {n}"); Ok(()) }).unwrap();
        }
        let count = || -> i64 { store.lock().unwrap().query_row("SELECT COUNT(*) FROM page_versions", [], |row| row.get(0)).unwrap() };
        assert_eq!(count(), KEPT_VERSIONS);
        assert!(store.page_delete(&page.id).unwrap() && !store.page_delete(&page.id).unwrap());
        assert_eq!((count(), store.page_list().unwrap().len()), (0, 0));
    }

    #[test]
    fn a_tick_lands_only_on_the_item_the_person_saw() {
        let (_dir, store) = store();
        let page = store.page_create("b", "Jobs", &tracker()).unwrap();
        let ticked = store.page_tick(&page.id, 1, 0, "Call Acme", true).unwrap();
        assert!(matches!(&ticked.blocks[1], Block::Checklist { items, .. } if items.iter().all(|i| i.done)));
        assert!(store.page_tick(&page.id, 1, 0, "Send CV", true).is_err());
        assert!(store.page_tick(&page.id, 0, 0, "Call Acme", true).is_err());
    }

    #[test]
    fn the_outline_numbers_blocks_and_rows() {
        let (_dir, store) = store();
        let page = store.page_create("b", "Jobs", &tracker()).unwrap();
        let text = outline(&page, 1, 1, 4_000);
        assert!(text.contains("Block 1, table \"Applications\" with 2 rows") && text.contains("row 2: [\"Acme\",\"\"]") && text.contains("Block 2: {\"type\":\"checklist\""));
        let start = outline(&page, 1, 1, text.find("row 2:").unwrap() + 3);
        assert!(start.contains("row 1") && start.contains("block 1, row 2.]"), "{start}");
        let rest = outline(&page, 1, 2, 4_000);
        assert!(!rest.contains("row 1:") && rest.contains("row 2:") && rest.contains("Block 2"));
    }
}
