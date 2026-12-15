use std::{
    path::Path,
    time::{Duration, Instant},
};

use anyhow::{anyhow, bail, Result};
use async_trait::async_trait;
use serde_json::{json, Value};
use tokio::{process::Child, sync::Mutex};

use crate::{cdp::Cdp, driver::PageDriver, launch};

const CALL_TIMEOUT: Duration = Duration::from_secs(20);
const LOAD_TIMEOUT: Duration = Duration::from_secs(15);
const LOAD_POLL: Duration = Duration::from_millis(100);

const MARK_DOCUMENT: &str =
    "(() => { Object.defineProperty(window, '__silasLeaving', {value: true, configurable: true, enumerable: false}); return location.href; })()";
const DOCUMENT_STATE: &str = "({leaving: window.__silasLeaving === true, href: location.href, ready: document.readyState})";

/// How a `CdpDriver` starts its browser.
#[derive(Clone, Debug, Default)]
pub struct CdpLaunch {
    /// No window; for tests and background work.
    pub headless: bool,
    /// Extra command-line switches, such as `--no-sandbox` in a container.
    pub extra_args: Vec<String>,
}

/// A `PageDriver` for one page of a Chrome, Edge or Chromium process it launched with remote
/// debugging on a loopback port. The browser is stopped when the driver is closed or dropped.
pub struct CdpDriver {
    cdp: Cdp,
    child: Mutex<Option<Child>>,
}

impl CdpDriver {
    /// Starts the browser at `exe` with `profile_dir` as its profile (sign-ins persist there) and
    /// connects to its first blank page.
    pub async fn launch(exe: &Path, profile_dir: &Path, options: &CdpLaunch) -> Result<Self> {
        std::fs::create_dir_all(profile_dir)?;
        let mut args: Vec<&str> = options.extra_args.iter().map(String::as_str).collect();
        if options.headless {
            args.extend(["--headless=new", "--hide-scrollbars", "--mute-audio"]);
        }
        let launched = launch::launch(exe, profile_dir, &args).await?;
        let cdp = Cdp::connect(&launched.page, CALL_TIMEOUT).await?;
        Ok(Self { cdp, child: Mutex::new(Some(launched.child)) })
    }

    /// Sends a raw DevTools Protocol command to the page.
    pub async fn command(&self, method: &str, params: Value) -> Result<Value> {
        self.cdp.call(method, params).await
    }

    /// Closes the browser.
    pub async fn close(&self) {
        let _ = tokio::time::timeout(Duration::from_millis(900), self.cdp.call("Browser.close", json!({}))).await;
        self.cdp.close().await;
        if let Some(mut child) = self.child.lock().await.take() {
            if tokio::time::timeout(Duration::from_secs(2), child.wait()).await.is_err() {
                let _ = child.kill().await;
            }
        }
    }

    async fn mark_document(&self) -> Result<String> {
        Ok(self.cdp.evaluate_awaited(MARK_DOCUMENT).await?.as_str().unwrap_or_default().to_owned())
    }

    /// Waits until the document marked by `mark_document` was replaced or its address changed,
    /// and the new one finished loading. Gives up quietly after the load timeout.
    async fn wait_for_load(&self, before: &str) {
        let started = Instant::now();
        while started.elapsed() < LOAD_TIMEOUT {
            if let Ok(state) = self.cdp.evaluate_awaited(DOCUMENT_STATE).await {
                let moved = state["leaving"] != Value::Bool(true) || state["href"].as_str() != Some(before);
                let ready = state["ready"].as_str().unwrap_or("");
                if moved && (ready == "complete" || (ready == "interactive" && started.elapsed() > LOAD_TIMEOUT / 3)) {
                    return;
                }
            }
            tokio::time::sleep(LOAD_POLL).await;
        }
    }

    async fn history_step(&self, offset: i64) -> Result<()> {
        let history = self.cdp.call("Page.getNavigationHistory", json!({})).await?;
        let index = history["currentIndex"].as_i64().unwrap_or(0) + offset;
        let entry = usize::try_from(index)
            .ok()
            .and_then(|i| history["entries"].as_array()?.get(i).cloned())
            .ok_or_else(|| anyhow!(if offset < 0 { "There is no earlier page." } else { "There is no later page." }))?;
        let before = self.mark_document().await?;
        self.cdp.call("Page.navigateToHistoryEntry", json!({"entryId": entry["id"]})).await?;
        self.wait_for_load(&before).await;
        Ok(())
    }
}

#[async_trait]
impl PageDriver for CdpDriver {
    async fn eval(&self, script: &str) -> Result<Value> {
        self.cdp.evaluate_awaited(script).await
    }

    async fn navigate(&self, url: &str) -> Result<()> {
        let before = self.mark_document().await?;
        let navigation = self.cdp.call("Page.navigate", json!({"url": url})).await?;
        if let Some(error) = navigation.get("errorText").and_then(Value::as_str).filter(|e| !e.is_empty()) {
            bail!("Could not open {url}: {error}");
        }
        self.wait_for_load(&before).await;
        Ok(())
    }

    async fn current_url(&self) -> Result<String> {
        let href = self.cdp.evaluate_awaited("location.href").await?;
        Ok(href.as_str().unwrap_or_default().to_owned())
    }

    async fn go_back(&self) -> Result<()> {
        self.history_step(-1).await
    }

    async fn go_forward(&self) -> Result<()> {
        self.history_step(1).await
    }

    async fn reload(&self) -> Result<()> {
        let before = self.mark_document().await?;
        self.cdp.call("Page.reload", json!({})).await?;
        self.wait_for_load(&before).await;
        Ok(())
    }
}
