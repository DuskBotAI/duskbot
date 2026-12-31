use silas_ai::{Effect, Risk};
use silas_connectors::builtin::GoogleConnector;
use silas_connectors::framework::HubTool;

/// Words that name a change in the tools of added servers. Many servers don't say which of their
/// tools only read, so their risk alone would make every search look like a change.
const CHANGE_WORDS: [&str; 34] = [
    "add", "append", "archive", "assign", "book", "cancel", "clear", "close", "comment", "copy", "create", "delete", "edit", "insert", "merge", "move", "post", "publish", "push",
    "remove", "rename", "replace", "reply", "resolve", "restore", "schedule", "send", "set", "submit", "update", "upload", "upsert", "write", "save",
];

/// What a successful call of one of the app's own tools did.
pub fn app_tool(name: &str) -> Effect {
    let changes = |place: &str| Effect::Changes(place.to_owned());
    let shows = |place: &str| Effect::Shows(place.to_owned());
    match name {
        "files_write" | "create_document" => changes("files"),
        "files_read" => shows("files"),
        "page_save" | "page_edit" => changes("pages"),
        "page_read" => shows("pages"),
        "browser_click_sensitive" | "browser_sign_up" => changes("browser"),
        "browser_open" | "browser_snapshot" | "browser_read" | "browser_find" | "browser_list_jobs" => shows("browser"),
        "app_type" | "app_press" => changes("apps"),
        "app_read" | "app_screenshot" => shows("apps"),
        _ => Effect::Other,
    }
}

/// What a successful call of a connector's tool did. Google is one connector for several
/// products, and looking at one shows nothing about another.
pub fn connector_tool(tool: &HubTool) -> Effect {
    let own_name = tool.tool.as_str();
    let place = match own_name.split_once('_') {
        Some((product, _)) if tool.connector_id == GoogleConnector::ID => product.to_owned(),
        _ => tool.connector_id.clone(),
    };
    if own_name.ends_with("create_draft") || (tool.default_risk == Risk::Risky && names_a_change(own_name)) {
        Effect::Changes(place)
    } else {
        Effect::Shows(place)
    }
}

fn names_a_change(name: &str) -> bool {
    let mut spaced = String::new();
    for c in name.chars() {
        if c.is_ascii_uppercase() {
            spaced.push(' ');
        }
        spaced.push(c.to_ascii_lowercase());
    }
    spaced.split(|c: char| !c.is_ascii_alphanumeric()).any(|word| CHANGE_WORDS.contains(&word))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tool(connector: &str, name: &str, risk: Risk) -> HubTool {
        HubTool {
            connector_id: connector.into(),
            tool: name.into(),
            name: format!("{connector}__{name}"),
            description: String::new(),
            parameters: serde_json::json!({}),
            default_risk: risk,
            risk: Risk::Safe,
            enabled: true,
        }
    }

    #[test]
    fn a_change_is_shown_by_reading_the_same_place() {
        assert_eq!(app_tool("page_edit"), Effect::Changes("pages".into()));
        assert_eq!(app_tool("page_read"), Effect::Shows("pages".into()));
        assert_eq!(app_tool("create_document"), Effect::Changes("files".into()));
        for name in ["memory_save", "browser_type", "run_command", "ask_bot", "report_check"] {
            assert_eq!(app_tool(name), Effect::Other, "{name}");
        }
    }

    #[test]
    fn google_products_are_separate_places_and_a_draft_counts_as_a_change() {
        let google = |name, risk| connector_tool(&tool(GoogleConnector::ID, name, risk));
        assert_eq!(google("sheets_write", Risk::Risky), Effect::Changes("sheets".into()));
        assert_eq!(google("sheets_read", Risk::Safe), Effect::Shows("sheets".into()));
        assert_eq!(google("calendar_create_event", Risk::Risky), Effect::Changes("calendar".into()));
        assert_eq!(google("gmail_send", Risk::Risky), Effect::Changes("gmail".into()));
        assert_eq!(google("gmail_create_draft", Risk::Safe), Effect::Changes("gmail".into()));
    }

    #[test]
    fn an_added_servers_unmarked_search_is_not_a_change() {
        let notion = |name| connector_tool(&tool("notion", name, Risk::Risky));
        for name in ["search", "get-page", "listUpdates", "query_settings"] {
            assert_eq!(notion(name), Effect::Shows("notion".into()), "{name}");
        }
        for name in ["create-page", "updatePage", "API-post-page", "delete_block"] {
            assert_eq!(notion(name), Effect::Changes("notion".into()), "{name}");
        }
    }
}
