mod bounds;
mod eval;
mod script;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, Weak};
use std::time::Duration;

use anyhow::{anyhow, bail, ensure, Context, Result};
use async_trait::async_trait;
use serde::Serialize;
use serde_json::Value;
use silas_browser::{BrowserTools, Control, PageDriver};
use silas_core::Store;
use tauri::webview::{NewWindowResponse, PageLoadEvent};
use tauri::{AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Webview, WebviewBuilder, WebviewUrl};
use tokio::sync::watch;
use tokio::time::{sleep, timeout, Instant};
use url::Url;

pub use bounds::{PaneBounds, Placement};
use script::Outcome;

use crate::state::{lock, new_id};
use crate::vault_gate::VaultGate;

const MAIN_WINDOW: &str = "main";
const LABEL_PREFIX: &str = "bot-browser-";
const BLANK: &str = "about:blank";
const EVAL_TIMEOUT: Duration = Duration::from_secs(30);
const STEP_TIMEOUT: Duration = Duration::from_secs(10);
const LOAD_TIMEOUT: Duration = Duration::from_secs(30);
const HISTORY_TIMEOUT: Duration = Duration::from_secs(6);
const POLL_EVERY: Duration = Duration::from_millis(30);

/// `browser:state`, sent whenever a bot's page or its control changes.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserState {
    pub bot_id: String,
    pub url: String,
    pub title: String,
    pub loading: bool,
    pub user_has_control: bool,
    pub bot_busy: bool,
    /// `captcha` or `sign_in` when the page needs the person.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub attention: Option<String>,
}

#[derive(Clone, Debug, Default)]
struct Page {
    url: String,
    title: String,
    loading: bool,
    attention: Option<String>,
    /// Finished loads so far; navigation waits for it to move.
    loads: u64,
}

pub fn webview_label(bot_id: &str) -> String {
    let safe: String = bot_id.chars().map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' }).collect();
    format!("{LABEL_PREFIX}{safe}")
}

/// Whether a bot's webview may load `url`. Only web pages: never the app's own origins, which would
/// reach Silas's commands, nor files or other schemes.
pub fn allowed_page(url: &Url, app_origin: Option<&Url>) -> bool {
    if url.as_str() == BLANK {
        return true;
    }
    if !matches!(url.scheme(), "http" | "https") {
        return false;
    }
    let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
    if host.ends_with(".localhost") {
        return false;
    }
    app_origin.is_none_or(|origin| url.origin() != origin.origin())
}

/// What the address bar's text opens: a web address, or a search for the words.
pub fn address(text: &str) -> Result<Url> {
    let text = text.trim();
    ensure!(!text.is_empty(), "Type an address first.");
    let looks_like_host = !text.contains(char::is_whitespace) && (text.contains('.') || text.starts_with("localhost"));
    let url = if text.contains("://") {
        Url::parse(text).context("That address is not valid.")?
    } else if looks_like_host {
        Url::parse(&format!("https://{text}")).context("That address is not valid.")?
    } else {
        let mut search = Url::parse("https://duckduckgo.com/").expect("static URL");
        search.query_pairs_mut().append_pair("q", text);
        search
    };
    ensure!(matches!(url.scheme(), "http" | "https"), "The browser opens http and https pages only.");
    Ok(url)
}

/// One bot's embedded browser: a child webview of the main window, created on first use, with its
/// own data directory so sign-ins persist per bot.
pub struct EmbeddedDriver {
    me: Weak<EmbeddedDriver>,
    app: AppHandle,
    bot_id: String,
    profile_dir: PathBuf,
    pub control: Arc<Control>,
    page: watch::Sender<Page>,
    placement: Mutex<Placement>,
    webview: tokio::sync::Mutex<Option<Webview>>,
}

impl EmbeddedDriver {
    fn new(app: AppHandle, data_dir: &Path, bot_id: &str) -> Arc<Self> {
        let driver = Arc::new_cyclic(|me| Self {
            me: me.clone(),
            app,
            bot_id: bot_id.to_owned(),
            profile_dir: data_dir.join("browser").join(webview_label(bot_id).trim_start_matches(LABEL_PREFIX)),
            control: Arc::new(Control::new()),
            page: watch::Sender::new(Page { url: BLANK.into(), ..Page::default() }),
            placement: Mutex::default(),
            webview: tokio::sync::Mutex::default(),
        });
        let mut changes = driver.control.subscribe();
        let weak = driver.me.clone();
        tauri::async_runtime::spawn(async move {
            while changes.changed().await.is_ok() {
                match weak.upgrade() {
                    Some(driver) => driver.emit_state(),
                    None => break,
                }
            }
        });
        driver
    }

    pub fn state(&self) -> BrowserState {
        let page = self.page.borrow().clone();
        let control = self.control.state();
        BrowserState {
            bot_id: self.bot_id.clone(),
            url: if page.url == BLANK { String::new() } else { page.url },
            title: page.title,
            loading: page.loading,
            user_has_control: control.user_has_control,
            bot_busy: control.bot_busy,
            attention: page.attention,
        }
    }

    pub fn emit_state(&self) {
        let _ = self.app.emit("browser:state", self.state());
    }

    fn app_origin(&self) -> Option<Url> {
        self.app.config().build.dev_url.clone()
    }

    fn room(&self) -> Option<(f64, f64)> {
        let window = self.app.get_window(MAIN_WINDOW)?;
        let size = window.inner_size().ok()?.to_logical::<f64>(window.scale_factor().ok()?);
        Some((size.width, size.height))
    }

    /// Moves the webview over the pane's rectangle, or hides it. Creates the webview the first time
    /// the pane is shown.
    pub async fn place(&self, bounds: PaneBounds) -> Result<()> {
        let placement = bounds.placement(self.room());
        *lock(&self.placement) = placement;
        let slot = self.webview.lock().await;
        match (slot.as_ref(), placement) {
            (Some(webview), Placement::Shown { x, y, width, height }) => {
                webview.set_position(LogicalPosition::new(x, y))?;
                webview.set_size(LogicalSize::new(width, height))?;
                webview.show()?;
            }
            (Some(webview), Placement::Hidden) => webview.hide()?,
            (None, Placement::Shown { .. }) => {
                drop(slot);
                self.webview().await?;
            }
            (None, Placement::Hidden) => {}
        }
        Ok(())
    }

    pub async fn hide(&self) -> Result<()> {
        *lock(&self.placement) = Placement::Hidden;
        if let Some(webview) = self.webview.lock().await.as_ref() {
            webview.hide()?;
        }
        Ok(())
    }

    pub async fn focus(&self) -> Result<()> {
        if let Some(webview) = self.webview.lock().await.as_ref() {
            webview.set_focus()?;
        }
        Ok(())
    }

    async fn webview(&self) -> Result<Webview> {
        let mut slot = self.webview.lock().await;
        if let Some(webview) = slot.as_ref() {
            return Ok(webview.clone());
        }
        let builder = self.builder()?;
        let window = self.app.get_window(MAIN_WINDOW).context("The Silas window is not open.")?;
        let placement = *lock(&self.placement);
        let created = tauri::async_runtime::spawn_blocking(move || {
            let (position, size) = match placement {
                Placement::Shown { x, y, width, height } => (LogicalPosition::new(x, y), LogicalSize::new(width, height)),
                Placement::Hidden => (LogicalPosition::new(0.0, 0.0), LogicalSize::new(1.0, 1.0)),
            };
            let webview = window.add_child(builder, position, size)?;
            if placement == Placement::Hidden {
                webview.hide()?;
            }
            anyhow::Ok(webview)
        })
        .await
        .map_err(|error| anyhow!("The browser could not start: {error}"))??;
        *slot = Some(created.clone());
        Ok(created)
    }

    fn builder(&self) -> Result<WebviewBuilder<tauri::Wry>> {
        let origin = self.app_origin();
        let (on_load, on_title, on_popup) = (self.me.clone(), self.me.clone(), self.me.clone());
        let builder = WebviewBuilder::new(webview_label(&self.bot_id), WebviewUrl::External(Url::parse(BLANK)?))
            .on_navigation(move |url| allowed_page(url, origin.as_ref()))
            .on_page_load(move |_, payload| {
                if let Some(driver) = on_load.upgrade() {
                    driver.page_event(payload.url().as_str(), payload.event());
                }
            })
            .on_document_title_changed(move |_, title| {
                if let Some(driver) = on_title.upgrade() {
                    driver.page.send_modify(|page| page.title = title);
                    driver.emit_state();
                }
            })
            .on_new_window(move |url, _| {
                if let Some(driver) = on_popup.upgrade() {
                    tauri::async_runtime::spawn(async move {
                        let _ = driver.open(url).await;
                    });
                }
                NewWindowResponse::Deny
            });
        #[cfg(not(target_os = "macos"))]
        let builder = builder.data_directory(self.profile_dir.clone());
        #[cfg(target_os = "macos")]
        let builder = builder.data_store_identifier(store_identifier(&self.bot_id));
        Ok(builder)
    }

    fn page_event(&self, url: &str, event: PageLoadEvent) {
        let finished = event == PageLoadEvent::Finished;
        self.page.send_modify(|page| {
            if page.url != url {
                page.attention = None;
                page.title.clear();
            }
            page.url = url.to_owned();
            page.loading = !finished;
            if finished {
                page.loads += 1;
            }
        });
        self.emit_state();
        if finished {
            if let Some(driver) = self.me.upgrade() {
                tauri::async_runtime::spawn(async move { driver.check_attention().await });
            }
        }
    }

    async fn check_attention(&self) {
        let found = match self.eval(script::ATTENTION).await {
            Ok(Value::String(kind)) => Some(kind),
            _ => None,
        };
        if self.page.borrow().attention != found {
            self.page.send_modify(|page| page.attention = found);
            self.emit_state();
        }
    }

    /// Starts loading `url` without waiting for it.
    pub async fn open(&self, url: Url) -> Result<()> {
        ensure!(allowed_page(&url, self.app_origin().as_ref()), "The browser opens web pages only.");
        let webview = self.webview().await?;
        self.page.send_modify(|page| {
            page.loading = true;
            page.url = url.to_string();
        });
        self.emit_state();
        webview.navigate(url)?;
        Ok(())
    }

    pub async fn history(&self, step: i32) -> Result<()> {
        self.webview().await?.eval(format!("history.go({step})"))?;
        Ok(())
    }

    pub async fn reload_page(&self) -> Result<()> {
        self.webview().await?.reload()?;
        Ok(())
    }

    async fn wait_for_load(&self, after: u64, limit: Duration) {
        let mut page = self.page.subscribe();
        let _ = timeout(limit, page.wait_for(|page| page.loads > after)).await;
    }

    fn loads(&self) -> u64 {
        self.page.borrow().loads
    }

    async fn evaluate(webview: &Webview, script: String) -> Result<String> {
        let answer = eval::evaluate(webview, script)?;
        timeout(STEP_TIMEOUT, answer)
            .await
            .map_err(|_| anyhow!("The page did not answer within {} seconds.", STEP_TIMEOUT.as_secs()))?
            .map_err(|_| anyhow!("The browser closed before the page answered."))?
    }
}

#[cfg(target_os = "macos")]
fn store_identifier(bot_id: &str) -> [u8; 16] {
    uuid::Uuid::parse_str(bot_id).map(|id| *id.as_bytes()).unwrap_or_else(|_| {
        let mut hash = 0xcbf2_9ce4_8422_2325_u64;
        let mut bytes = [0u8; 16];
        for (index, byte) in bot_id.bytes().chain(bot_id.bytes().rev()).enumerate() {
            hash = (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3);
            bytes[index % 16] ^= hash.to_le_bytes()[index % 8];
        }
        bytes
    })
}

#[async_trait]
impl PageDriver for EmbeddedDriver {
    async fn eval(&self, expression: &str) -> Result<Value> {
        let webview = self.webview().await?;
        let id = new_id();
        let deadline = Instant::now() + EVAL_TIMEOUT;
        let mut envelope = Self::evaluate(&webview, script::start(&id, expression)).await?;
        loop {
            match script::outcome(&envelope)? {
                Outcome::Done(result) => return result,
                Outcome::Lost => bail!("The page changed before the script finished."),
                Outcome::Pending => {}
            }
            ensure!(Instant::now() < deadline, "The page script took longer than {} seconds.", EVAL_TIMEOUT.as_secs());
            sleep(POLL_EVERY).await;
            envelope = Self::evaluate(&webview, script::poll(&id)).await?;
        }
    }

    async fn navigate(&self, url: &str) -> Result<()> {
        let url = Url::parse(url.trim()).context("That address is not valid.")?;
        let before = self.loads();
        self.open(url).await?;
        self.wait_for_load(before, LOAD_TIMEOUT).await;
        Ok(())
    }

    async fn current_url(&self) -> Result<String> {
        match self.webview.lock().await.as_ref() {
            Some(webview) => Ok(webview.url()?.to_string()),
            None => Ok(BLANK.into()),
        }
    }

    async fn go_back(&self) -> Result<()> {
        let before = self.loads();
        self.history(-1).await?;
        self.wait_for_load(before, HISTORY_TIMEOUT).await;
        Ok(())
    }

    async fn go_forward(&self) -> Result<()> {
        let before = self.loads();
        self.history(1).await?;
        self.wait_for_load(before, HISTORY_TIMEOUT).await;
        Ok(())
    }

    async fn reload(&self) -> Result<()> {
        let before = self.loads();
        self.reload_page().await?;
        self.wait_for_load(before, LOAD_TIMEOUT).await;
        Ok(())
    }
}

/// One bot's embedded browser and the tools that drive it. The tools live as long as the browser so
/// a password filled by `browser_sign_in` stays redacted in later turns.
#[derive(Clone)]
pub struct BotBrowser {
    pub driver: Arc<EmbeddedDriver>,
    pub tools: Arc<BrowserTools>,
}

/// Every bot's embedded browser, by bot id.
#[derive(Default)]
pub struct EmbeddedBrowsers(Mutex<HashMap<String, BotBrowser>>);

impl EmbeddedBrowsers {
    pub fn get(&self, app: &AppHandle, data_dir: &Path, store: &Arc<Store>, bot_id: &str) -> BotBrowser {
        lock(&self.0)
            .entry(bot_id.to_owned())
            .or_insert_with(|| {
                let driver = EmbeddedDriver::new(app.clone(), data_dir, bot_id);
                let (logins, totp) = VaultGate::new(data_dir, store.clone(), bot_id).lookups();
                let tools = BrowserTools::with_logins(driver.clone(), driver.control.clone(), logins).with_totp(totp);
                BotBrowser { driver, tools: Arc::new(tools) }
            })
            .clone()
    }

    pub fn others(&self, bot_id: &str) -> Vec<Arc<EmbeddedDriver>> {
        lock(&self.0).iter().filter(|(id, _)| id.as_str() != bot_id).map(|(_, browser)| browser.driver.clone()).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    #[test]
    fn bot_pages_never_reach_the_app_or_local_files() {
        let dev = url("http://127.0.0.1:5173");
        for page in ["https://jobs.example.org/1", "http://example.org/", BLANK] {
            assert!(allowed_page(&url(page), Some(&dev)), "{page}");
        }
        for page in [
            "http://127.0.0.1:5173/index.html",
            "http://tauri.localhost/",
            "https://tauri.localhost/",
            "http://ipc.localhost/workspace_load",
            "tauri://localhost/",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "data:text/html,hi",
        ] {
            assert!(!allowed_page(&url(page), Some(&dev)), "{page}");
        }
        assert!(allowed_page(&url("http://localhost:8080/fixture.html"), None));
        assert!(allowed_page(&url("http://127.0.0.1:5174/"), Some(&dev)));
    }

    #[test]
    fn the_address_bar_opens_addresses_and_searches_words() {
        assert_eq!(address("example.org/jobs").unwrap().as_str(), "https://example.org/jobs");
        assert_eq!(address(" http://localhost:8080/a ").unwrap().as_str(), "http://localhost:8080/a");
        assert_eq!(address("staff engineer remote").unwrap().as_str(), "https://duckduckgo.com/?q=staff+engineer+remote");
        assert!(address("file:///etc/passwd").is_err());
        assert!(address("  ").is_err());
    }

    #[test]
    fn webview_labels_are_safe_and_per_bot() {
        assert_eq!(webview_label("2f1c-aa"), "bot-browser-2f1c-aa");
        assert_eq!(webview_label("a/b c"), "bot-browser-a_b_c");
    }
}
