use std::{
    collections::{BTreeMap, HashMap, HashSet},
    sync::Arc,
};

use anyhow::{anyhow, Result};
use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use silas_ai::tools::{Risk, ToolCall, ToolHost, ToolSpec};
use silas_core::connectors::{ConnectorConfig, ToolOverride, ToolRisk};

/// Longest tool name every supported provider accepts.
pub const MAX_TOOL_NAME: usize = 64;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ConnectorStatus {
    pub ok: bool,
    pub message: String,
}

impl ConnectorStatus {
    pub fn ok(message: impl Into<String>) -> Self {
        Self { ok: true, message: message.into() }
    }

    pub fn failed(message: impl Into<String>) -> Self {
        Self { ok: false, message: message.into() }
    }
}

/// An app or service whose actions a bot can call as tools.
#[async_trait]
pub trait Connector: Send + Sync {
    /// Stable id, used as the tool name prefix and the key of its `ConnectorConfig`.
    fn id(&self) -> &str;
    fn name(&self) -> &str;
    /// Checks the connection. Connectors that start a session (MCP) connect here, so the
    /// `specs` that follow are current.
    async fn status(&self) -> ConnectorStatus;
    /// The connector's tools under their own names.
    fn specs(&self) -> Vec<ToolSpec>;
    /// Runs one of the connector's tools; `call.name` is the connector's own tool name.
    async fn call(&self, call: &ToolCall) -> Result<String>;
}

/// One connector tool as the hub exposes it, enabled or not.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HubTool {
    pub connector_id: String,
    /// The connector's own tool name, the key of `ConnectorConfig::tool_overrides`.
    pub tool: String,
    /// The name the model sees: `<connector>__<tool>`.
    pub name: String,
    pub description: String,
    pub parameters: serde_json::Value,
    pub default_risk: Risk,
    pub risk: Risk,
    pub enabled: bool,
}

/// All tools of a set of connectors, namespaced and with the user's overrides applied.
pub struct ConnectorHub {
    connectors: Vec<Arc<dyn Connector>>,
    overrides: HashMap<String, BTreeMap<String, ToolOverride>>,
}

impl ConnectorHub {
    pub fn new(connectors: Vec<Arc<dyn Connector>>) -> Self {
        Self { connectors, overrides: HashMap::new() }
    }

    /// The connectors a bot may use: each needs an enabled config with its id that allows the
    /// bot; that config's tool overrides apply.
    pub fn for_bot(connectors: Vec<Arc<dyn Connector>>, configs: &[ConnectorConfig], bot_id: &str) -> Self {
        let allowed: HashMap<&str, &ConnectorConfig> =
            configs.iter().filter(|c| c.enabled && c.allows_bot(bot_id)).map(|c| (c.id.as_str(), c)).collect();
        let connectors: Vec<_> = connectors.into_iter().filter(|c| allowed.contains_key(c.id())).collect();
        let overrides = connectors
            .iter()
            .map(|c| (c.id().to_owned(), allowed[c.id()].tool_overrides.clone()))
            .collect();
        Self { connectors, overrides }
    }

    pub fn with_overrides(mut self, connector_id: &str, overrides: BTreeMap<String, ToolOverride>) -> Self {
        self.overrides.insert(connector_id.to_owned(), overrides);
        self
    }

    pub fn connectors(&self) -> &[Arc<dyn Connector>] {
        &self.connectors
    }

    /// Checks every connector at once, in order.
    pub async fn status_all(&self) -> Vec<(String, ConnectorStatus)> {
        let checks = self.connectors.iter().map(|c| async move { (c.id().to_owned(), c.status().await) });
        futures_util::future::join_all(checks).await
    }

    /// Every tool, disabled ones included, for the connectors screen.
    pub fn tools(&self) -> Vec<HubTool> {
        self.table().into_iter().map(|(tool, _)| tool).collect()
    }

    fn table(&self) -> Vec<(HubTool, usize)> {
        let mut used = HashSet::new();
        let mut table = Vec::new();
        for (index, connector) in self.connectors.iter().enumerate() {
            let overrides = self.overrides.get(connector.id());
            for spec in connector.specs() {
                let Some(name) = unique_name(connector.id(), &spec.name, &mut used) else { continue };
                let choice = overrides.and_then(|o| o.get(&spec.name)).copied().unwrap_or_default();
                let risk = match choice.risk {
                    Some(ToolRisk::Safe) => Risk::Safe,
                    Some(ToolRisk::Risky) => Risk::Risky,
                    None => spec.risk,
                };
                let tool = HubTool {
                    connector_id: connector.id().to_owned(),
                    tool: spec.name,
                    name,
                    description: format!("[{}] {}", connector.name(), spec.description),
                    parameters: spec.parameters,
                    default_risk: spec.risk,
                    risk,
                    enabled: choice.enabled,
                };
                table.push((tool, index));
            }
        }
        table
    }
}

#[async_trait]
impl ToolHost for ConnectorHub {
    fn specs(&self) -> Vec<ToolSpec> {
        self.table()
            .into_iter()
            .filter(|(t, _)| t.enabled)
            .map(|(t, _)| ToolSpec { name: t.name, description: t.description, parameters: t.parameters, risk: t.risk })
            .collect()
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        let (tool, index) = self
            .table()
            .into_iter()
            .find(|(t, _)| t.enabled && t.name == call.name)
            .ok_or_else(|| anyhow!("There is no tool named {}.", call.name))?;
        let inner = ToolCall { id: call.id.clone(), name: tool.tool, arguments: call.arguments.clone() };
        self.connectors[index].call(&inner).await
    }
}

fn clean(part: &str) -> String {
    let cleaned: String =
        part.chars().map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '_' }).collect();
    if cleaned.is_empty() { "_".into() } else { cleaned }
}

fn hashed(name: &str, connector: &str, tool: &str) -> String {
    let digest = Sha256::digest(format!("{connector}\0{tool}").as_bytes());
    let hash: String = digest.iter().take(4).map(|b| format!("{b:02x}")).collect();
    format!("{}_{hash}", &name[..name.len().min(MAX_TOOL_NAME - hash.len() - 1)])
}

/// `<connector>__<tool>` within the provider limits; a name that is too long, or taken by an
/// earlier tool, ends in a hash of the original pair instead.
pub fn tool_name(connector: &str, tool: &str) -> String {
    let name = format!("{}__{}", clean(connector), clean(tool));
    if name.len() <= MAX_TOOL_NAME { name } else { hashed(&name, connector, tool) }
}

fn unique_name(connector: &str, tool: &str, used: &mut HashSet<String>) -> Option<String> {
    let name = tool_name(connector, tool);
    if used.insert(name.clone()) {
        return Some(name);
    }
    let name = hashed(&format!("{}__{}", clean(connector), clean(tool)), connector, tool);
    used.insert(name.clone()).then_some(name)
}

/// The string argument `key` of a call, trimmed; an error names it when missing.
pub fn text_arg<'a>(call: &'a ToolCall, key: &str) -> Result<&'a str> {
    call.arguments
        .get(key)
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .ok_or_else(|| anyhow!("{} needs the \"{key}\" argument.", call.name))
}

pub fn optional_text<'a>(call: &'a ToolCall, key: &str) -> Option<&'a str> {
    call.arguments.get(key).and_then(serde_json::Value::as_str).map(str::trim).filter(|v| !v.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};
    use silas_core::connectors::ConnectorKind;
    use std::sync::Mutex;

    struct Fake {
        id: String,
        tools: Vec<(String, Risk)>,
        calls: Mutex<Vec<(String, Value)>>,
    }

    fn fake(id: &str, tools: &[(&str, Risk)]) -> Arc<Fake> {
        Arc::new(Fake {
            id: id.into(),
            tools: tools.iter().map(|(n, r)| (n.to_string(), *r)).collect(),
            calls: Mutex::default(),
        })
    }

    #[async_trait]
    impl Connector for Fake {
        fn id(&self) -> &str {
            &self.id
        }
        fn name(&self) -> &str {
            "Fake"
        }
        async fn status(&self) -> ConnectorStatus {
            ConnectorStatus::ok(format!("{} tools", self.tools.len()))
        }
        fn specs(&self) -> Vec<ToolSpec> {
            self.tools
                .iter()
                .map(|(name, risk)| ToolSpec { name: name.clone(), description: format!("does {name}"), parameters: json!({"type":"object"}), risk: *risk })
                .collect()
        }
        async fn call(&self, call: &ToolCall) -> Result<String> {
            self.calls.lock().unwrap().push((call.name.clone(), call.arguments.clone()));
            Ok(format!("{} ran {}", self.id, call.name))
        }
    }

    fn call(name: &str) -> ToolCall {
        ToolCall { id: "c1".into(), name: name.into(), arguments: json!({"q": 1}) }
    }

    #[tokio::test]
    async fn tools_are_namespaced_and_calls_reach_the_right_connector_under_its_own_name() {
        let mail = fake("gmail", &[("search", Risk::Safe), ("send", Risk::Risky)]);
        let hub = ConnectorHub::new(vec![mail.clone(), fake("my server", &[("search", Risk::Safe)])]);
        let specs = hub.specs();
        let names: Vec<&str> = specs.iter().map(|s| s.name.as_str()).collect();
        assert_eq!(names, ["gmail__search", "gmail__send", "my_server__search"]);
        assert_eq!(specs[1].risk, Risk::Risky);
        assert_eq!(specs[0].description, "[Fake] does search");
        assert_eq!(hub.call(&call("gmail__send")).await.unwrap(), "gmail ran send");
        assert_eq!(mail.calls.lock().unwrap()[0], ("send".to_string(), json!({"q": 1})));
        assert_eq!(hub.call(&call("my_server__search")).await.unwrap(), "my server ran search");
        assert!(hub.call(&call("search")).await.unwrap_err().to_string().contains("no tool named search"));
        assert_eq!(hub.status_all().await[0], ("gmail".to_string(), ConnectorStatus::ok("2 tools")));
    }

    #[tokio::test]
    async fn overrides_disable_tools_and_change_their_risk() {
        let overrides = BTreeMap::from([
            ("send".to_string(), ToolOverride { enabled: true, risk: Some(ToolRisk::Safe) }),
            ("search".to_string(), ToolOverride { enabled: false, risk: None }),
            ("labels".to_string(), ToolOverride { enabled: true, risk: Some(ToolRisk::Risky) }),
        ]);
        let hub = ConnectorHub::new(vec![fake("gmail", &[("search", Risk::Safe), ("send", Risk::Risky), ("labels", Risk::Safe)])])
            .with_overrides("gmail", overrides);
        let specs = hub.specs();
        let summary: Vec<(&str, Risk)> = specs.iter().map(|s| (s.name.as_str(), s.risk)).collect();
        assert_eq!(summary, [("gmail__send", Risk::Safe), ("gmail__labels", Risk::Risky)]);
        assert!(hub.call(&call("gmail__search")).await.is_err());
        let all = hub.tools();
        assert_eq!(all.len(), 3);
        assert!(!all[0].enabled);
        assert_eq!((all[1].default_risk, all[1].risk, all[1].tool.as_str()), (Risk::Risky, Risk::Safe, "send"));
    }

    #[test]
    fn bots_only_get_enabled_connectors_granted_to_them() {
        let config = |id: &str, enabled: bool, bots: &[&str]| ConnectorConfig {
            id: id.into(),
            kind: ConnectorKind::Mcp,
            name: id.into(),
            enabled,
            bot_ids: bots.iter().map(|b| b.to_string()).collect(),
            tool_overrides: BTreeMap::from([("b".to_string(), ToolOverride { enabled: false, risk: None })]),
            ..Default::default()
        };
        let connectors: Vec<Arc<dyn Connector>> = vec![
            fake("all", &[("a", Risk::Safe), ("b", Risk::Safe)]),
            fake("mine", &[("a", Risk::Safe)]),
            fake("theirs", &[("a", Risk::Safe)]),
            fake("off", &[("a", Risk::Safe)]),
            fake("unconfigured", &[("a", Risk::Safe)]),
        ];
        let configs = [config("all", true, &[]), config("mine", true, &["bot-1"]), config("theirs", true, &["bot-2"]), config("off", false, &[])];
        let hub = ConnectorHub::for_bot(connectors, &configs, "bot-1");
        let names: Vec<String> = hub.specs().into_iter().map(|s| s.name).collect();
        assert_eq!(names, ["all__a", "mine__a"]);
    }

    #[test]
    fn long_and_colliding_names_stay_valid_and_distinct() {
        let long = "a".repeat(80);
        let name = tool_name("github", &long);
        assert_eq!(name.len(), MAX_TOOL_NAME);
        assert!(name.starts_with("github__aaa"));
        assert_ne!(name, tool_name("github", &format!("{long}b")));
        assert_eq!(tool_name("my.server", "do/thing ü"), "my_server__do_thing__");

        let hub = ConnectorHub::new(vec![fake("a.b", &[("x", Risk::Safe)]), fake("a_b", &[("x", Risk::Risky), ("x", Risk::Safe)])]);
        let tools = hub.tools();
        let names: HashSet<&str> = tools.iter().map(|t| t.name.as_str()).collect();
        assert_eq!(tools.len(), 2, "an exact duplicate inside one connector is dropped");
        assert_eq!(names.len(), 2);
        assert_eq!(tools[0].name, "a_b__x");
        assert!(tools[1].name.starts_with("a_b__x_") && tools[1].name.len() <= MAX_TOOL_NAME);
        assert!(tools.iter().all(|t| t.name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')));
    }
}
