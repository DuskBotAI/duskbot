use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};

use rmcp::{
    model::{
        CallToolRequestParams, CallToolResponse, CallToolResult, ListToolsResult, PaginatedRequestParams, ServerCapabilities,
        ServerConfig, Tool,
    },
    service::RequestContext,
    ErrorData, RoleServer, ServerHandler,
};
use serde_json::{json, Value};

const PAGE: usize = 3;

#[derive(Clone, Default)]
pub struct TestServer {
    grown: Arc<AtomicBool>,
}

fn tool(name: &str, read_only: Option<bool>, properties: Value) -> Tool {
    let mut value = json!({
        "name": name,
        "description": format!("Test tool {name}"),
        "inputSchema": {"type": "object", "properties": properties},
    });
    if let Some(read_only) = read_only {
        value["annotations"] = json!({"readOnlyHint": read_only});
    }
    serde_json::from_value(value).unwrap()
}

fn result(value: Value) -> Result<CallToolResponse, ErrorData> {
    Ok(serde_json::from_value::<CallToolResult>(value).unwrap().into())
}

fn text(value: impl Into<String>) -> Result<CallToolResponse, ErrorData> {
    result(json!({"content": [{"type": "text", "text": value.into()}]}))
}

impl TestServer {
    fn tools(&self) -> Vec<Tool> {
        let mut tools = vec![
            tool("echo", Some(true), json!({"text": {"type": "string"}})),
            tool("add", None, json!({"a": {"type": "number"}, "b": {"type": "number"}})),
            tool("delete_everything", Some(false), json!({})),
            tool("fail", Some(true), json!({})),
            tool("sleep", Some(true), json!({"ms": {"type": "integer"}})),
            tool("crash", Some(true), json!({})),
            tool("crash_risky", None, json!({})),
            tool("env", Some(true), json!({"name": {"type": "string"}})),
            tool("picture", Some(true), json!({})),
            tool("grow", None, json!({})),
        ];
        if self.grown.load(Ordering::SeqCst) {
            tools.push(tool("extra", Some(true), json!({})));
        }
        tools
    }
}

impl ServerHandler for TestServer {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().enable_tool_list_changed().build())
    }

    async fn list_tools(
        &self,
        request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListToolsResult, ErrorData> {
        let start: usize = request.and_then(|r| r.cursor).and_then(|c| c.parse().ok()).unwrap_or(0);
        let tools = self.tools();
        let end = (start + PAGE).min(tools.len());
        let mut page = json!({"tools": tools[start..end]});
        if end < tools.len() {
            page["nextCursor"] = json!(end.to_string());
        }
        Ok(serde_json::from_value(page).unwrap())
    }

    async fn call_tool(
        &self,
        request: CallToolRequestParams,
        context: RequestContext<RoleServer>,
    ) -> Result<CallToolResponse, ErrorData> {
        let args = Value::Object(request.arguments.clone().unwrap_or_default());
        match request.name.as_ref() {
            "echo" => text(args["text"].as_str().unwrap_or("")),
            "add" => text((args["a"].as_f64().unwrap_or(0.0) + args["b"].as_f64().unwrap_or(0.0)).to_string()),
            "delete_everything" => text("deleted"),
            "fail" => result(json!({"content": [{"type": "text", "text": "it failed"}], "isError": true})),
            "sleep" => {
                tokio::time::sleep(std::time::Duration::from_millis(args["ms"].as_u64().unwrap_or(0))).await;
                text("awake")
            }
            "crash" | "crash_risky" => {
                eprintln!("test server crashing on purpose");
                std::process::exit(3)
            }
            "env" => text(std::env::var(args["name"].as_str().unwrap_or("")).unwrap_or_else(|_| "(unset)".into())),
            "picture" => result(json!({"content": [
                {"type": "text", "text": "a picture"},
                {"type": "image", "mimeType": "image/png", "data": "iVBORw0KGgo="}
            ]})),
            "grow" => {
                self.grown.store(true, Ordering::SeqCst);
                let _ = context.peer.notify_tool_list_changed().await;
                text("grown")
            }
            "extra" => text("extra ran"),
            other => Err(ErrorData::invalid_params(format!("unknown tool {other}"), None)),
        }
    }
}
