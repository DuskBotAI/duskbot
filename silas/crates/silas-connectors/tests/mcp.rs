mod support {
    pub mod mcp_server;
}

use std::{
    collections::BTreeMap,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::Duration,
};

use serde_json::{json, Value};
use silas_ai::tools::{Risk, ToolCall, ToolHost};
use silas_connectors::{
    framework::{Connector, ConnectorHub},
    mcp::{secret_name, McpConfig, McpConnector, McpTransport},
    secret::SecretStore,
};
use support::mcp_server::TestServer;

#[derive(Default)]
struct Secrets(Mutex<BTreeMap<String, String>>);

impl SecretStore for Secrets {
    fn read(&self, name: &str) -> anyhow::Result<Option<String>> {
        Ok(self.0.lock().unwrap().get(name).cloned())
    }
    fn write(&self, name: &str, secret: &str) -> anyhow::Result<()> {
        self.0.lock().unwrap().insert(name.into(), secret.into());
        Ok(())
    }
    fn delete(&self, name: &str) -> anyhow::Result<()> {
        self.0.lock().unwrap().remove(name);
        Ok(())
    }
}

fn server_binary() -> PathBuf {
    static PATH: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
    PATH.get_or_init(|| {
        let output = std::process::Command::new(env!("CARGO"))
            .args(["build", "-p", "silas-connectors", "--example", "mcp_test_server", "--message-format=json"])
            .stderr(std::process::Stdio::inherit())
            .output()
            .unwrap();
        assert!(output.status.success());
        String::from_utf8(output.stdout)
            .unwrap()
            .lines()
            .filter_map(|line| serde_json::from_str::<Value>(line).ok())
            .find(|message| message["target"]["name"] == "mcp_test_server" && message["executable"].is_string())
            .map(|message| PathBuf::from(message["executable"].as_str().unwrap()))
            .expect("cargo reports the example's executable")
    })
    .clone()
}

fn call(name: &str, arguments: Value) -> ToolCall {
    ToolCall { id: "1".into(), name: name.into(), arguments }
}

fn stdio(env_keys: &[&str]) -> McpConfig {
    McpConfig {
        transport: McpTransport::Stdio {
            command: server_binary().to_string_lossy().into_owned(),
            args: vec![],
            env_keys: env_keys.iter().map(|k| k.to_string()).collect(),
            env: BTreeMap::from([("PLAIN_SETTING".to_string(), "plain".to_string())]),
        },
    }
}

fn connector(config: McpConfig, secrets: Arc<Secrets>) -> McpConnector {
    McpConnector::with_secrets("test", "Test server", config, secrets)
}

#[tokio::test]
async fn stdio_server_tools_are_listed_across_pages_and_called_with_their_risk() {
    let secrets = Arc::new(Secrets::default());
    let server = connector(stdio(&["SERVER_TOKEN"]), secrets.clone());
    let status = server.status().await;
    assert!(!status.ok && status.message.contains("SERVER_TOKEN"), "{status:?}");
    secrets.write(&secret_name("test", "SERVER_TOKEN"), "from-keychain").unwrap();

    std::env::set_var("SILAS_TEST_API_KEY", "leaked");
    let status = server.status().await;
    assert!(status.ok, "{status:?}");
    assert_eq!(status.message, "Connected. 10 tools.");
    let specs = server.specs();
    let risk = |name: &str| specs.iter().find(|s| s.name == name).unwrap().risk;
    assert_eq!((risk("echo"), risk("add"), risk("delete_everything")), (Risk::Safe, Risk::Risky, Risk::Risky));
    assert_eq!(specs[0].parameters["type"], "object");

    let hub = ConnectorHub::new(vec![Arc::new(server) as Arc<dyn Connector>]);
    assert_eq!(hub.call(&call("test__echo", json!({"text": "hi"}))).await.unwrap(), "hi");
    assert_eq!(hub.call(&call("test__add", json!({"a": 2, "b": 3}))).await.unwrap(), "5");
    let env = |name: &'static str| {
        let hub = &hub;
        async move { hub.call(&call("test__env", json!({ "name": name }))).await }
    };
    assert_eq!(env("SERVER_TOKEN").await.unwrap(), "from-keychain");
    assert_eq!(env("PLAIN_SETTING").await.unwrap(), "plain");
    assert_eq!(env("SILAS_TEST_API_KEY").await.unwrap(), "(unset)");
    assert_ne!(env("PATH").await.unwrap(), "(unset)");
    assert_eq!(
        hub.call(&call("test__picture", json!({}))).await.unwrap(),
        "a picture\n[Image: image/png, about 9 bytes, not shown]"
    );
    assert_eq!(hub.call(&call("test__fail", json!({}))).await.unwrap_err().to_string(), "it failed");
}

#[tokio::test]
async fn unknown_tools_slow_tools_and_crashes_are_reported_and_the_server_comes_back() {
    let server = connector(stdio(&[]), Arc::default()).with_call_timeout(Duration::from_millis(500));
    assert!(server.status().await.ok);
    let unknown = server.call(&call("nope", json!({}))).await.unwrap_err().to_string();
    assert!(unknown.contains("unknown tool nope"), "{unknown}");
    let slow = server.call(&call("sleep", json!({"ms": 5000}))).await.unwrap_err().to_string();
    assert_eq!(slow, "Test server did not finish sleep within 500ms.");
    assert_eq!(server.call(&call("sleep", json!({"ms": 10}))).await.unwrap(), "awake");

    let crashed = server.call(&call("crash_risky", json!({}))).await.unwrap_err().to_string();
    assert!(crashed.contains("stopped while running crash_risky; it has been restarted"), "{crashed}");
    assert_eq!(server.call(&call("echo", json!({"text": "back"}))).await.unwrap(), "back");

    let again = server.call(&call("crash", json!({}))).await.unwrap_err().to_string();
    assert!(again.starts_with("Test server stopped again while running crash.") && again.contains("crashing on purpose"), "{again}");
    assert_eq!(server.call(&call("echo", json!({"text": "still here"}))).await.unwrap(), "still here");
    server.shutdown().await;
}

#[tokio::test]
async fn tool_list_changes_are_picked_up() {
    let server = connector(stdio(&[]), Arc::default());
    assert!(server.status().await.ok);
    assert!(!server.specs().iter().any(|s| s.name == "extra"));
    assert_eq!(server.call(&call("grow", json!({}))).await.unwrap(), "grown");
    for _ in 0..50 {
        if server.specs().iter().any(|s| s.name == "extra") {
            break;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    assert!(server.specs().iter().any(|s| s.name == "extra" && s.risk == Risk::Safe));
    assert_eq!(server.call(&call("extra", json!({}))).await.unwrap(), "extra ran");
}

#[tokio::test]
async fn missing_commands_fail_with_a_plain_status() {
    let config = McpConfig {
        transport: McpTransport::Stdio { command: "silas-no-such-mcp-server".into(), args: vec![], env_keys: vec![], env: BTreeMap::new() },
    };
    let status = connector(config, Arc::default()).status().await;
    assert!(!status.ok);
    assert!(status.message.contains("Start silas-no-such-mcp-server"), "{status:?}");
}

async fn http_server(token: &'static str) -> String {
    use axum::{extract::Request, http::StatusCode, middleware::Next, response::Response};
    use rmcp::transport::streamable_http_server::{
        session::local::LocalSessionManager, StreamableHttpServerConfig, StreamableHttpService,
    };
    let service = StreamableHttpService::new(
        || Ok(TestServer::default()),
        Arc::new(LocalSessionManager::default()),
        StreamableHttpServerConfig::default(),
    );
    let check = move |request: Request, next: Next| async move {
        let expected = format!("Bearer {token}");
        if request.headers().get("authorization").and_then(|v| v.to_str().ok()) != Some(expected.as_str()) {
            return Err(StatusCode::UNAUTHORIZED);
        }
        Ok::<Response, StatusCode>(next.run(request).await)
    };
    let app = axum::Router::new().nest_service("/mcp", service).layer(axum::middleware::from_fn(check));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await });
    format!("http://{address}/mcp")
}

#[tokio::test]
async fn http_servers_get_the_bearer_header_from_the_keychain() {
    let url = http_server("secret-token").await;
    let config = McpConfig { transport: McpTransport::Http { url, header_keys: vec!["Authorization".into()] } };
    let secrets = Arc::new(Secrets::default());
    secrets.write(&secret_name("remote", "Authorization"), "wrong").unwrap();
    let refused = McpConnector::with_secrets("remote", "Remote", config.clone(), secrets.clone()).status().await;
    assert!(!refused.ok, "{refused:?}");

    secrets.write(&secret_name("remote", "Authorization"), "secret-token").unwrap();
    let remote = McpConnector::with_secrets("remote", "Remote", config, secrets).with_call_timeout(Duration::from_millis(500));
    let status = remote.status().await;
    assert!(status.ok, "{status:?}");
    assert_eq!(remote.specs().len(), 10);
    assert_eq!(remote.call(&call("echo", json!({"text": "over http"}))).await.unwrap(), "over http");
    assert_eq!(remote.call(&call("fail", json!({}))).await.unwrap_err().to_string(), "it failed");
    assert!(remote.call(&call("sleep", json!({"ms": 3000}))).await.unwrap_err().to_string().contains("did not finish sleep"));
    assert_eq!(remote.call(&call("grow", json!({}))).await.unwrap(), "grown");
    for _ in 0..50 {
        if remote.specs().iter().any(|s| s.name == "extra") {
            break;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    assert!(remote.specs().iter().any(|s| s.name == "extra"));
}
