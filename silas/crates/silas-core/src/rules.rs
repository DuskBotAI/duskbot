//! Tool calls the person always allows a bot to make.

use anyhow::Result;
use rusqlite::params;
use serde::Serialize;

use crate::store::Store;

pub(crate) const TABLE: &str = "
CREATE TABLE allow_rules (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_id TEXT NOT NULL,
    tool TEXT NOT NULL,
    scope TEXT NOT NULL,
    UNIQUE (bot_id, tool, scope)
);
";

/// One tool, narrowed to `scope` when that is not empty, such as the people an email goes to.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rule {
    pub tool: String,
    pub scope: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedRule {
    pub id: i64,
    #[serde(flatten)]
    pub rule: Rule,
}

impl Store {
    pub fn rule_list(&self, bot_id: &str) -> Result<Vec<SavedRule>> {
        let connection = self.lock()?;
        let mut statement = connection.prepare("SELECT seq, tool, scope FROM allow_rules WHERE bot_id = ?1 ORDER BY seq")?;
        let rules = statement
            .query_map([bot_id], |row| Ok(SavedRule { id: row.get(0)?, rule: Rule { tool: row.get(1)?, scope: row.get(2)? } }))?
            .collect::<rusqlite::Result<_>>()?;
        Ok(rules)
    }

    pub fn rule_add(&self, bot_id: &str, rule: &Rule) -> Result<()> {
        self.lock()?.execute("INSERT OR IGNORE INTO allow_rules (bot_id, tool, scope) VALUES (?1, ?2, ?3)", params![bot_id, rule.tool, rule.scope])?;
        Ok(())
    }

    pub fn rule_remove(&self, id: i64) -> Result<bool> {
        Ok(self.lock()?.execute("DELETE FROM allow_rules WHERE seq = ?1", [id])? > 0)
    }

    /// Whether the person always allows exactly this for the bot.
    pub fn rule_allows(&self, bot_id: &str, rule: &Rule) -> Result<bool> {
        Ok(self.lock()?.query_row(
            "SELECT EXISTS (SELECT 1 FROM allow_rules WHERE bot_id = ?1 AND tool = ?2 AND scope = ?3)",
            params![bot_id, rule.tool, rule.scope],
            |row| row.get(0),
        )?)
    }
}

#[cfg(test)]
mod tests {
    use crate::model::Bot;

    use super::*;

    #[test]
    fn a_rule_covers_one_bot_one_tool_and_one_scope() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::open(&dir.path().join("silas.db")).unwrap();
        let mail = |to: &str| Rule { tool: "google__gmail_send".into(), scope: to.into() };
        store.upsert_bot(&Bot { id: "a".into(), name: "A".into(), ..Bot::default() }).unwrap();
        store.rule_add("a", &mail("sam@example.com")).unwrap();
        store.rule_add("a", &mail("sam@example.com")).unwrap();
        assert!(store.rule_allows("a", &mail("sam@example.com")).unwrap());
        for (bot, rule) in [("b", mail("sam@example.com")), ("a", mail("eve@example.com")), ("a", mail("")), ("a", Rule { tool: "rename_chat".into(), scope: "sam@example.com".into() })] {
            assert!(!store.rule_allows(bot, &rule).unwrap());
        }
        store.upsert_bot(&Bot { id: "a".into(), name: "Renamed".into(), ..Bot::default() }).unwrap();
        let saved = store.rule_list("a").unwrap();
        assert_eq!(saved.len(), 1, "changing the bot keeps its rules");
        assert!(store.rule_remove(saved[0].id).unwrap() && !store.rule_allows("a", &mail("sam@example.com")).unwrap());
        store.rule_add("a", &mail("")).unwrap();
        store.delete_bot("a").unwrap();
        assert!(store.rule_list("a").unwrap().is_empty());
    }
}
