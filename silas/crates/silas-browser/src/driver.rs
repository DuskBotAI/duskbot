use anyhow::Result;
use async_trait::async_trait;
use serde_json::Value;

/// One browser page a bot drives: the embedded webview in the app, or Chrome over the DevTools
/// protocol.
#[async_trait]
pub trait PageDriver: Send + Sync {
    /// Evaluates a JavaScript expression in the page's main frame and returns its JSON value. A
    /// Promise is awaited. `undefined` and values that are not JSON become `Null`; a thrown error
    /// is an `Err`.
    async fn eval(&self, script: &str) -> Result<Value>;
    /// Opens `url` and returns once the new document has loaded or a timeout passed.
    async fn navigate(&self, url: &str) -> Result<()>;
    async fn current_url(&self) -> Result<String>;
    async fn go_back(&self) -> Result<()>;
    async fn go_forward(&self) -> Result<()>;
    async fn reload(&self) -> Result<()>;
}
