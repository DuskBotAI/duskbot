use std::collections::BTreeMap;

use serde::Serialize;

use crate::mcp::{McpConfig, McpTransport};

/// A secret a preset needs before it can start.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PresetKey {
    pub key: String,
    pub label: String,
    /// Where to create the key.
    pub help_url: String,
}

/// A well-known MCP server set up in one step. Arguments and plain environment values may hold
/// `{placeholder}`s the user fills in, listed in `placeholders`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: String,
    pub name: String,
    pub description: String,
    pub config: McpConfig,
    pub keys: Vec<PresetKey>,
    pub placeholders: Vec<String>,
    pub docs_url: String,
    /// What must be installed on the computer, e.g. Node.js for `npx`.
    pub requires: String,
}

fn key(key: &str, label: &str, help_url: &str) -> PresetKey {
    PresetKey { key: key.into(), label: label.into(), help_url: help_url.into() }
}

fn npx(package: &str, extra: &[&str], env_keys: &[&str]) -> McpConfig {
    let args = ["-y", package].iter().chain(extra).map(|a| a.to_string()).collect();
    McpConfig { transport: McpTransport::Stdio { command: "npx".into(), args, env_keys: env_keys.iter().map(|k| k.to_string()).collect(), env: BTreeMap::new() } }
}

fn http(url: &str) -> McpConfig {
    McpConfig { transport: McpTransport::Http { url: url.into(), header_keys: vec!["Authorization".into()] } }
}

const NODE: &str = "Node.js (npx)";

/// The presets shown on the Connectors screen.
pub fn presets() -> Vec<Preset> {
    vec![
        Preset {
            id: "github".into(),
            name: "GitHub".into(),
            description: "Repositories, issues, pull requests and code search through GitHub's hosted MCP server.".into(),
            config: http("https://api.githubcopilot.com/mcp/"),
            keys: vec![key("Authorization", "Personal access token", "https://github.com/settings/personal-access-tokens/new")],
            placeholders: vec![],
            docs_url: "https://github.com/github/github-mcp-server".into(),
            requires: String::new(),
        },
        Preset {
            id: "notion".into(),
            name: "Notion".into(),
            description: "Search, read and edit the Notion pages shared with your integration.".into(),
            config: npx("@notionhq/notion-mcp-server", &[], &["NOTION_TOKEN"]),
            keys: vec![key("NOTION_TOKEN", "Internal integration secret", "https://www.notion.so/profile/integrations")],
            placeholders: vec![],
            docs_url: "https://github.com/makenotion/notion-mcp-server".into(),
            requires: NODE.into(),
        },
        Preset {
            id: "linear".into(),
            name: "Linear".into(),
            description: "Find, create and update Linear issues, projects and comments through Linear's hosted MCP server.".into(),
            config: http("https://mcp.linear.app/mcp"),
            keys: vec![key("Authorization", "Personal API key", "https://linear.app/settings/account/security")],
            placeholders: vec![],
            docs_url: "https://linear.app/docs/mcp".into(),
            requires: String::new(),
        },
        Preset {
            id: "slack".into(),
            name: "Slack".into(),
            description: "Read channels, threads and direct messages and search a Slack workspace. Posting stays off unless the server is told otherwise.".into(),
            config: npx("slack-mcp-server@latest", &["--transport", "stdio"], &["SLACK_MCP_XOXP_TOKEN"]),
            keys: vec![key("SLACK_MCP_XOXP_TOKEN", "User OAuth token (xoxp-)", "https://api.slack.com/apps")],
            placeholders: vec![],
            docs_url: "https://github.com/korotovsky/slack-mcp-server".into(),
            requires: NODE.into(),
        },
        Preset {
            id: "filesystem".into(),
            name: "Files".into(),
            description: "Read, search and write files inside one folder you choose.".into(),
            config: npx("@modelcontextprotocol/server-filesystem", &["{folder}"], &[]),
            keys: vec![],
            placeholders: vec!["folder".into()],
            docs_url: "https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem".into(),
            requires: NODE.into(),
        },
        Preset {
            id: "fetch".into(),
            name: "Fetch".into(),
            description: "Fetch a web page and return it as Markdown.".into(),
            config: McpConfig { transport: McpTransport::Stdio { command: "uvx".into(), args: vec!["mcp-server-fetch".into()], env_keys: vec![], env: BTreeMap::new() } },
            keys: vec![],
            placeholders: vec![],
            docs_url: "https://github.com/modelcontextprotocol/servers/tree/main/src/fetch".into(),
            requires: "uv (uvx); the reference fetch server is published on PyPI, not npm".into(),
        },
        Preset {
            id: "memory".into(),
            name: "Knowledge graph memory".into(),
            description: "A local knowledge graph of people, things and facts the bot can store and recall.".into(),
            config: npx("@modelcontextprotocol/server-memory", &[], &[]),
            keys: vec![],
            placeholders: vec![],
            docs_url: "https://github.com/modelcontextprotocol/servers/tree/main/src/memory".into(),
            requires: NODE.into(),
        },
        Preset {
            id: "brave-search".into(),
            name: "Brave Search".into(),
            description: "Web, news, image, video and local search with the Brave Search API.".into(),
            config: npx("@brave/brave-search-mcp-server", &[], &["BRAVE_API_KEY"]),
            keys: vec![key("BRAVE_API_KEY", "Brave Search API key", "https://api-dashboard.search.brave.com/app/keys")],
            placeholders: vec![],
            docs_url: "https://github.com/brave/brave-search-mcp-server".into(),
            requires: NODE.into(),
        },
        Preset {
            id: "google-drive".into(),
            name: "Google Drive".into(),
            description: "Search and read Google Drive files and Google Sheets. Signs in with your own Google Desktop OAuth client on first start.".into(),
            config: {
                let mut config = npx("@isaacphi/mcp-gdrive", &[], &["CLIENT_ID", "CLIENT_SECRET"]);
                if let McpTransport::Stdio { env, .. } = &mut config.transport {
                    env.insert("GDRIVE_CREDS_DIR".into(), "{credentials_folder}".into());
                }
                config
            },
            keys: vec![
                key("CLIENT_ID", "OAuth client ID (Desktop app)", "https://console.cloud.google.com/apis/credentials/oauthclient"),
                key("CLIENT_SECRET", "OAuth client secret", "https://console.cloud.google.com/apis/credentials"),
            ],
            placeholders: vec!["credentials_folder".into()],
            docs_url: "https://github.com/isaacphi/mcp-gdrive".into(),
            requires: NODE.into(),
        },
    ]
}

/// The preset's config with each `{placeholder}` replaced, or `None` when one is missing.
pub fn fill(preset: &Preset, values: &BTreeMap<String, String>) -> Option<McpConfig> {
    let mut config = preset.config.clone();
    if let McpTransport::Stdio { args, env, .. } = &mut config.transport {
        for text in args.iter_mut().chain(env.values_mut()) {
            for name in &preset.placeholders {
                let token = format!("{{{name}}}");
                if text.contains(&token) {
                    let value = values.get(name).map(|v| v.trim()).filter(|v| !v.is_empty())?;
                    *text = text.replace(&token, value);
                }
            }
        }
    }
    Some(config)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn presets_are_complete_and_distinct() {
        let all = presets();
        assert_eq!(all.len(), 9);
        assert_eq!(all.iter().map(|p| p.id.as_str()).collect::<HashSet<_>>().len(), all.len());
        for preset in &all {
            let needed: HashSet<&str> = preset.config.secret_keys().iter().map(String::as_str).collect();
            let described: HashSet<&str> = preset.keys.iter().map(|k| k.key.as_str()).collect();
            assert_eq!(needed, described, "{}", preset.id);
            assert!(preset.docs_url.starts_with("https://"));
            assert!(preset.keys.iter().all(|k| k.help_url.starts_with("https://")));
        }
    }

    #[test]
    fn placeholders_are_filled_or_refused() {
        let files = presets().into_iter().find(|p| p.id == "filesystem").unwrap();
        assert!(fill(&files, &BTreeMap::new()).is_none());
        let filled = fill(&files, &BTreeMap::from([("folder".to_string(), "/home/me/notes".to_string())])).unwrap();
        let McpTransport::Stdio { args, .. } = filled.transport else { panic!() };
        assert_eq!(args, ["-y", "@modelcontextprotocol/server-filesystem", "/home/me/notes"]);
        let drive = presets().into_iter().find(|p| p.id == "google-drive").unwrap();
        let filled = fill(&drive, &BTreeMap::from([("credentials_folder".to_string(), "/c".to_string())])).unwrap();
        let McpTransport::Stdio { env, .. } = filled.transport else { panic!() };
        assert_eq!(env["GDRIVE_CREDS_DIR"], "/c");
    }
}
