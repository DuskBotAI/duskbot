use std::collections::BTreeMap;

use anyhow::{bail, ensure, Context, Result};
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::memory::now_ms;
use crate::store::Store;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ConnectorKind {
    #[default]
    Builtin,
    Mcp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ToolRisk {
    Safe,
    Risky,
}

/// The user's choice for one tool of a connector. `risk: None` keeps the connector's own rating.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct ToolOverride {
    pub enabled: bool,
    pub risk: Option<ToolRisk>,
}

impl Default for ToolOverride {
    fn default() -> Self {
        Self {
            enabled: true,
            risk: None,
        }
    }
}

/// A configured connector. `bot_ids` empty means every bot may use it. `tool_overrides` is keyed
/// by the connector's own tool name (without the `<connector>__` prefix). `config` holds the
/// connector's settings, never secrets: those stay in the OS keychain. `created_at` is Unix
/// milliseconds.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ConnectorConfig {
    pub id: String,
    pub kind: ConnectorKind,
    pub name: String,
    pub enabled: bool,
    pub bot_ids: Vec<String>,
    pub tool_overrides: BTreeMap<String, ToolOverride>,
    pub config: serde_json::Value,
    pub created_at: i64,
}

impl ConnectorConfig {
    pub fn allows_bot(&self, bot_id: &str) -> bool {
        self.bot_ids.is_empty() || self.bot_ids.iter().any(|id| id == bot_id)
    }
}

const COLUMNS: &str = "id, kind, name, enabled, bot_ids, tool_overrides, config, created_at";

const SECRET_KEYS: &[&str] = &[
    "password",
    "passwd",
    "secret",
    "clientsecret",
    "token",
    "accesstoken",
    "refreshtoken",
    "apikey",
    "authorization",
    "bearer",
    "privatekey",
];

impl Store {
    /// Connectors in the order they were first saved.
    pub fn connector_list(&self) -> Result<Vec<ConnectorConfig>> {
        let connection = self.lock()?;
        let mut statement =
            connection.prepare(&format!("SELECT {COLUMNS} FROM connectors ORDER BY seq"))?;
        let mut rows = statement.query([])?;
        let mut connectors = Vec::new();
        while let Some(row) = rows.next()? {
            connectors.push(read_connector(row)?);
        }
        Ok(connectors)
    }

    pub fn connector_get(&self, id: &str) -> Result<Option<ConnectorConfig>> {
        let connection = self.lock()?;
        get_connector(&connection, id)
    }

    /// Inserts or replaces a connector and returns it as stored. An empty `id` gets a new one;
    /// `created_at` is kept from the stored connector, or set now when it is 0. Refuses a
    /// `config` that carries a secret-looking value such as `"token": "..."`.
    pub fn connector_upsert(&self, connector: &ConnectorConfig) -> Result<ConnectorConfig> {
        let name = connector.name.trim();
        ensure!(!name.is_empty(), "A connector needs a name");
        if let Some(key) = secret_key(&connector.config) {
            bail!("Connector settings cannot hold the secret \"{key}\"; keep it in the keychain");
        }
        let id = if connector.id.trim().is_empty() {
            Uuid::new_v4().to_string()
        } else {
            connector.id.trim().to_owned()
        };
        let mut bot_ids = connector.bot_ids.clone();
        bot_ids.sort();
        bot_ids.dedup();
        let mut connection = self.lock()?;
        let transaction = connection.transaction()?;
        let stored_created: Option<i64> = transaction
            .query_row(
                "SELECT created_at FROM connectors WHERE id = ?1",
                [&id],
                |row| row.get(0),
            )
            .optional()?;
        let created_at = stored_created.unwrap_or(if connector.created_at > 0 {
            connector.created_at
        } else {
            now_ms()
        });
        transaction.execute(
            "INSERT INTO connectors (id, kind, name, enabled, bot_ids, tool_overrides, config, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, name = excluded.name,
               enabled = excluded.enabled, bot_ids = excluded.bot_ids,
               tool_overrides = excluded.tool_overrides, config = excluded.config",
            params![
                id,
                kind_text(connector.kind),
                name,
                connector.enabled,
                serde_json::to_string(&bot_ids)?,
                serde_json::to_string(&connector.tool_overrides)?,
                serde_json::to_string(&connector.config)?,
                created_at,
            ],
        )?;
        let stored = get_connector(&transaction, &id)?.context("The saved connector vanished")?;
        transaction.commit()?;
        Ok(stored)
    }

    /// Returns whether the connector existed.
    pub fn connector_delete(&self, id: &str) -> Result<bool> {
        let connection = self.lock()?;
        Ok(connection.execute("DELETE FROM connectors WHERE id = ?1", [id])? > 0)
    }
}

fn kind_text(kind: ConnectorKind) -> &'static str {
    match kind {
        ConnectorKind::Builtin => "builtin",
        ConnectorKind::Mcp => "mcp",
    }
}

fn get_connector(connection: &Connection, id: &str) -> Result<Option<ConnectorConfig>> {
    let mut statement =
        connection.prepare_cached(&format!("SELECT {COLUMNS} FROM connectors WHERE id = ?1"))?;
    let mut rows = statement.query([id])?;
    rows.next()?.map(read_connector).transpose()
}

fn read_connector(row: &Row<'_>) -> Result<ConnectorConfig> {
    let kind: String = row.get(1)?;
    let bot_ids: String = row.get(4)?;
    let overrides: String = row.get(5)?;
    let config: String = row.get(6)?;
    Ok(ConnectorConfig {
        id: row.get(0)?,
        kind: serde_json::from_value(serde_json::Value::String(kind))
            .context("Read stored connector kind")?,
        name: row.get(2)?,
        enabled: row.get(3)?,
        bot_ids: serde_json::from_str(&bot_ids).context("Read stored connector bots")?,
        tool_overrides: serde_json::from_str(&overrides)
            .context("Read stored connector tool overrides")?,
        config: serde_json::from_str(&config).context("Read stored connector settings")?,
        created_at: row.get(7)?,
    })
}

fn secret_key(value: &serde_json::Value) -> Option<String> {
    match value {
        serde_json::Value::Object(map) => map.iter().find_map(|(key, value)| {
            let normalized: String = key
                .chars()
                .filter(|c| c.is_ascii_alphanumeric())
                .map(|c| c.to_ascii_lowercase())
                .collect();
            let holds_text = value.as_str().is_some_and(|text| !text.trim().is_empty());
            if holds_text && SECRET_KEYS.contains(&normalized.as_str()) {
                Some(key.clone())
            } else {
                secret_key(value)
            }
        }),
        serde_json::Value::Array(items) => items.iter().find_map(secret_key),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::DB_FILE;
    use serde_json::json;

    fn github() -> ConnectorConfig {
        ConnectorConfig {
            kind: ConnectorKind::Mcp,
            name: " GitHub ".into(),
            enabled: true,
            bot_ids: vec!["b2".into(), "b1".into(), "b2".into()],
            tool_overrides: BTreeMap::from([(
                "create_issue".into(),
                ToolOverride {
                    enabled: false,
                    risk: Some(ToolRisk::Risky),
                },
            )]),
            config: json!({ "transport": { "stdio": { "command": "npx", "args": ["-y", "x"], "env_keys": ["GITHUB_TOKEN"] } } }),
            ..ConnectorConfig::default()
        }
    }

    #[test]
    fn connectors_round_trip_keep_created_at_and_delete() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = Store::open(&dir.path().join(DB_FILE))?;
        assert!(store.connector_list()?.is_empty());
        let saved = store.connector_upsert(&github())?;
        assert!(!saved.id.is_empty());
        assert!(saved.created_at > 0);
        assert_eq!(saved.name, "GitHub");
        assert_eq!(saved.bot_ids, ["b1", "b2"]);
        assert_eq!(saved.tool_overrides, github().tool_overrides);
        assert_eq!(saved.config, github().config);

        let gmail = store.connector_upsert(&ConnectorConfig {
            id: "gmail".into(),
            name: "Gmail".into(),
            created_at: 7,
            ..ConnectorConfig::default()
        })?;
        assert_eq!(gmail.created_at, 7);
        assert_eq!(gmail.kind, ConnectorKind::Builtin);

        let mut renamed = saved.clone();
        renamed.name = "GitHub work".into();
        renamed.created_at = 1;
        renamed.enabled = false;
        let renamed = store.connector_upsert(&renamed)?;
        assert_eq!(renamed.created_at, saved.created_at);
        assert!(!renamed.enabled);
        assert_eq!(
            store
                .connector_list()?
                .iter()
                .map(|c| c.name.as_str())
                .collect::<Vec<_>>(),
            ["GitHub work", "Gmail"]
        );
        assert_eq!(store.connector_get(&saved.id)?, Some(renamed));
        assert!(store.connector_delete(&saved.id)?);
        assert!(!store.connector_delete(&saved.id)?);
        assert_eq!(store.connector_get(&saved.id)?, None);
        Ok(())
    }

    #[test]
    fn connector_settings_refuse_secrets_and_names_are_required() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let store = Store::open(&dir.path().join(DB_FILE))?;
        for config in [
            json!({ "api_key": "sk-123" }),
            json!({ "http": { "headers": [{ "Authorization": "Bearer x" }] } }),
            json!({ "Client-Secret": "abc" }),
        ] {
            let error = store
                .connector_upsert(&ConnectorConfig {
                    name: "X".into(),
                    config,
                    ..ConnectorConfig::default()
                })
                .unwrap_err();
            assert!(error.to_string().contains("keychain"), "{error}");
        }
        store.connector_upsert(&ConnectorConfig {
            name: "Ok".into(),
            config: json!({ "token_url": "https://x", "header_keys": ["token"], "token": "" }),
            ..ConnectorConfig::default()
        })?;
        assert!(store.connector_upsert(&ConnectorConfig::default()).is_err());
        Ok(())
    }

    #[test]
    fn serde_shape_matches_the_contract() -> Result<()> {
        let value = serde_json::to_value(ConnectorConfig {
            id: "c".into(),
            ..github()
        })?;
        assert_eq!(value["kind"], "mcp");
        assert_eq!(
            value["tool_overrides"]["create_issue"],
            json!({ "enabled": false, "risk": "risky" })
        );
        let parsed: ConnectorConfig = serde_json::from_value(json!({
            "id": "c", "kind": "builtin", "name": "Jobs", "tool_overrides": { "scan": { "risk": "safe" } }
        }))?;
        assert!(parsed.bot_ids.is_empty());
        assert!(parsed.allows_bot("anyone"));
        assert_eq!(
            parsed.tool_overrides["scan"],
            ToolOverride {
                enabled: true,
                risk: Some(ToolRisk::Safe)
            }
        );
        assert!(!github().allows_bot("b3"));
        assert!(github().allows_bot("b1"));
        Ok(())
    }
}
