use anyhow::{ensure, Context, Result};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::memory::now_ms;
use crate::store::Store;

/// Which bots may use one vault login. `site` and `user` name the login as the vault lists it;
/// an empty `bot_ids` means no bot may use it.
#[derive(Clone, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(default)]
pub struct VaultGrant {
    pub site: String,
    pub user: String,
    pub bot_ids: Vec<String>,
}

impl VaultGrant {
    pub fn allows_bot(&self, bot_id: &str) -> bool {
        self.bot_ids.iter().any(|id| id == bot_id)
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum VaultAction {
    #[default]
    Fill,
    Totp,
    Reveal,
}

impl VaultAction {
    fn as_str(self) -> &'static str {
        match self {
            VaultAction::Fill => "fill",
            VaultAction::Totp => "totp",
            VaultAction::Reveal => "reveal",
        }
    }
}

/// One use of a vault login, at Unix milliseconds `at`. `bot_id` is empty when the user acted.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct VaultUse {
    pub at: i64,
    pub bot_id: String,
    pub site: String,
    pub user: String,
    pub action: VaultAction,
}

const MAX_AUDIT_ROWS: i64 = 10_000;

fn login_key(site: &str, user: &str) -> (String, String) {
    (site.trim().to_lowercase(), user.trim().to_owned())
}

impl Store {
    pub fn vault_grants_list(&self) -> Result<Vec<VaultGrant>> {
        let connection = self.lock()?;
        let mut statement = connection
            .prepare("SELECT site, user, bot_ids FROM vault_access ORDER BY site, user")?;
        let mut rows = statement.query([])?;
        let mut grants = Vec::new();
        while let Some(row) = rows.next()? {
            let bot_ids: String = row.get(2)?;
            grants.push(VaultGrant {
                site: row.get(0)?,
                user: row.get(1)?,
                bot_ids: serde_json::from_str(&bot_ids).context("Read stored vault grant")?,
            });
        }
        Ok(grants)
    }

    /// The grant for one login; a login without a stored grant allows no bot.
    pub fn vault_grants_get(&self, site: &str, user: &str) -> Result<VaultGrant> {
        let (site, user) = login_key(site, user);
        let connection = self.lock()?;
        let bot_ids: Option<String> = connection
            .query_row(
                "SELECT bot_ids FROM vault_access WHERE site = ?1 AND user = ?2",
                [&site, &user],
                |row| row.get(0),
            )
            .optional()?;
        Ok(VaultGrant {
            bot_ids: bot_ids
                .map(|text| serde_json::from_str(&text))
                .transpose()
                .context("Read stored vault grant")?
                .unwrap_or_default(),
            site,
            user,
        })
    }

    /// Saves the bots allowed to use a login, replacing the earlier list, and returns it as
    /// stored (site lowercased, names trimmed, bots sorted without repeats).
    pub fn vault_grants_upsert(&self, grant: &VaultGrant) -> Result<VaultGrant> {
        let (site, user) = login_key(&grant.site, &grant.user);
        ensure!(
            !site.is_empty() && !user.is_empty(),
            "A vault grant needs the website and user name"
        );
        let mut bot_ids: Vec<String> = grant
            .bot_ids
            .iter()
            .map(|id| id.trim().to_owned())
            .filter(|id| !id.is_empty())
            .collect();
        bot_ids.sort();
        bot_ids.dedup();
        let connection = self.lock()?;
        connection.execute(
            "INSERT INTO vault_access (site, user, bot_ids) VALUES (?1, ?2, ?3)
             ON CONFLICT(site, user) DO UPDATE SET bot_ids = excluded.bot_ids",
            params![site, user, serde_json::to_string(&bot_ids)?],
        )?;
        Ok(VaultGrant {
            site,
            user,
            bot_ids,
        })
    }

    /// Returns whether a grant existed.
    pub fn vault_grants_delete(&self, site: &str, user: &str) -> Result<bool> {
        let (site, user) = login_key(site, user);
        let connection = self.lock()?;
        Ok(connection.execute(
            "DELETE FROM vault_access WHERE site = ?1 AND user = ?2",
            [&site, &user],
        )? > 0)
    }

    /// Records a use of a login; `at` 0 means now. Only the newest 10 000 uses are kept.
    pub fn vault_audit_append(&self, entry: &VaultUse) -> Result<VaultUse> {
        let (site, user) = login_key(&entry.site, &entry.user);
        let stored = VaultUse {
            at: if entry.at > 0 { entry.at } else { now_ms() },
            bot_id: entry.bot_id.trim().to_owned(),
            site,
            user,
            action: entry.action,
        };
        let connection = self.lock()?;
        connection.execute(
            "INSERT INTO vault_audit (at, bot_id, site, user, action) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                stored.at,
                stored.bot_id,
                stored.site,
                stored.user,
                stored.action.as_str()
            ],
        )?;
        connection.execute(
            "DELETE FROM vault_audit WHERE seq <= (SELECT MAX(seq) FROM vault_audit) - ?1",
            [MAX_AUDIT_ROWS],
        )?;
        Ok(stored)
    }

    /// The newest `limit` uses, newest first.
    pub fn vault_audit_list(&self, limit: usize) -> Result<Vec<VaultUse>> {
        let limit = i64::try_from(limit).unwrap_or(i64::MAX);
        let connection = self.lock()?;
        let mut statement = connection.prepare(
            "SELECT at, bot_id, site, user, action FROM vault_audit
             ORDER BY at DESC, seq DESC LIMIT ?1",
        )?;
        let mut rows = statement.query([limit])?;
        let mut uses = Vec::new();
        while let Some(row) = rows.next()? {
            let action: String = row.get(4)?;
            uses.push(VaultUse {
                at: row.get(0)?,
                bot_id: row.get(1)?,
                site: row.get(2)?,
                user: row.get(3)?,
                action: serde_json::from_value(serde_json::Value::String(action))
                    .context("Read stored vault action")?,
            });
        }
        Ok(uses)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::DB_FILE;
    use serde_json::json;

    #[test]
    fn grants_normalize_replace_and_delete() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = Store::open(&dir.path().join(DB_FILE))?;
        assert!(!store.vault_grants_get("x.com", "me")?.allows_bot("b1"));
        let saved = store.vault_grants_upsert(&VaultGrant {
            site: " LinkedIn.com ".into(),
            user: " me@example.test ".into(),
            bot_ids: vec!["b2".into(), "b1".into(), "b2".into(), " ".into()],
        })?;
        assert_eq!(saved.site, "linkedin.com");
        assert_eq!(saved.user, "me@example.test");
        assert_eq!(saved.bot_ids, ["b1", "b2"]);
        store.vault_grants_upsert(&VaultGrant {
            site: "a.com".into(),
            user: "u".into(),
            bot_ids: vec![],
        })?;
        assert_eq!(store.vault_grants_list()?.len(), 2);
        assert_eq!(store.vault_grants_list()?[1], saved);
        assert!(store
            .vault_grants_get("LINKEDIN.com", "me@example.test")?
            .allows_bot("b1"));
        assert!(!store.vault_grants_get("a.com", "u")?.allows_bot("b1"));

        store.vault_grants_upsert(&VaultGrant {
            bot_ids: vec!["b3".into()],
            ..saved.clone()
        })?;
        assert_eq!(
            store
                .vault_grants_get("linkedin.com", "me@example.test")?
                .bot_ids,
            ["b3"]
        );
        assert!(store.vault_grants_delete("linkedin.com", "me@example.test")?);
        assert!(!store.vault_grants_delete("linkedin.com", "me@example.test")?);
        assert!(store.vault_grants_upsert(&VaultGrant::default()).is_err());
        Ok(())
    }

    #[test]
    fn audit_lists_newest_first_with_limit() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = Store::open(&dir.path().join(DB_FILE))?;
        for (at, action) in [
            (10, VaultAction::Fill),
            (30, VaultAction::Reveal),
            (20, VaultAction::Totp),
        ] {
            store.vault_audit_append(&VaultUse {
                at,
                bot_id: "b1".into(),
                site: "X.com".into(),
                user: "me".into(),
                action,
            })?;
        }
        let now = store.vault_audit_append(&VaultUse::default())?;
        assert!(now.at > 30);
        let listed = store.vault_audit_list(3)?;
        assert_eq!(
            listed.iter().map(|u| u.at).collect::<Vec<_>>(),
            [now.at, 30, 20]
        );
        assert_eq!(listed[1].action, VaultAction::Reveal);
        assert_eq!(listed[1].site, "x.com");
        assert!(store.vault_audit_list(0)?.is_empty());
        assert_eq!(
            serde_json::to_value(&listed[2])?,
            json!({ "at": 20, "bot_id": "b1", "site": "x.com", "user": "me", "action": "totp" })
        );
        Ok(())
    }

    #[test]
    fn audit_keeps_only_the_newest_rows() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = Store::open(&dir.path().join(DB_FILE))?;
        store.lock()?.execute_batch(&format!(
            "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < {MAX_AUDIT_ROWS})
             INSERT INTO vault_audit (at, bot_id, site, user, action) SELECT i, '', 's', 'u', 'fill' FROM n;"
        ))?;
        store.vault_audit_append(&VaultUse {
            at: MAX_AUDIT_ROWS + 1,
            ..VaultUse::default()
        })?;
        let count: i64 =
            store
                .lock()?
                .query_row("SELECT COUNT(*), MIN(at) FROM vault_audit", [], |row| {
                    assert_eq!(row.get::<_, i64>(1)?, 2);
                    row.get(0)
                })?;
        assert_eq!(count, MAX_AUDIT_ROWS);
        Ok(())
    }
}
