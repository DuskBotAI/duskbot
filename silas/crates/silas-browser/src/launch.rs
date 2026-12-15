use std::{
    ffi::OsString,
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};

use anyhow::{anyhow, bail, Result};
use serde_json::Value;
use tokio::{
    io::{AsyncBufReadExt, BufReader},
    process::{Child, Command},
    sync::watch,
};

/// Chrome (and, when `chrome_only` is false, Edge) executables to try on this system, in order.
pub fn browser_candidates(chrome_only: bool) -> Vec<PathBuf> {
    let mut found = Vec::new();
    if cfg!(windows) {
        let roots: Vec<PathBuf> = ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"]
            .iter()
            .filter_map(std::env::var_os)
            .map(PathBuf::from)
            .collect();
        let mut names = vec!["Google/Chrome/Application/chrome.exe"];
        if !chrome_only {
            names.push("Microsoft/Edge/Application/msedge.exe");
        }
        for name in names {
            found.extend(roots.iter().map(|root| root.join(name)));
        }
    } else if cfg!(target_os = "macos") {
        let home = std::env::var_os("HOME").map(PathBuf::from);
        let mut apps = vec!["Google Chrome.app/Contents/MacOS/Google Chrome", "Chromium.app/Contents/MacOS/Chromium"];
        if !chrome_only {
            apps.push("Microsoft Edge.app/Contents/MacOS/Microsoft Edge");
        }
        for app in apps {
            found.push(Path::new("/Applications").join(app));
            found.extend(home.iter().map(|h| h.join("Applications").join(app)));
        }
    } else {
        let mut names = vec!["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
        if !chrome_only {
            names.extend(["microsoft-edge", "microsoft-edge-stable"]);
        }
        let path = std::env::var_os("PATH").unwrap_or_default();
        let dirs: Vec<PathBuf> = std::env::split_paths(&path).collect();
        for name in names {
            found.extend(dirs.iter().map(|d| d.join(name)));
        }
    }
    found
}

pub fn find_browser(chrome_only: bool) -> Option<PathBuf> {
    browser_candidates(chrome_only).into_iter().find(|p| p.is_file())
}

/// An installed browser an account site can open in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AccountBrowser {
    Chrome,
    Edge,
}

impl AccountBrowser {
    pub fn name(self) -> &'static str {
        match self {
            Self::Chrome => "Chrome",
            Self::Edge => "Microsoft Edge",
        }
    }

    fn is_edge(path: &Path) -> bool {
        path.to_string_lossy().to_ascii_lowercase().contains("edge")
    }

    pub fn find(self) -> Option<PathBuf> {
        match self {
            Self::Chrome => find_browser(true),
            Self::Edge => browser_candidates(false).into_iter().find(|p| Self::is_edge(p) && p.is_file()),
        }
    }
}

/// Opens a site in `browser` with the app's own profile so the person can sign in once; no
/// remote debugging is enabled.
pub fn open_account_site(url: &str, browser: AccountBrowser, profile_dir: &Path) -> Result<()> {
    let exe = browser.find().ok_or_else(|| anyhow!("{} is not installed.", browser.name()))?;
    std::fs::create_dir_all(profile_dir)?;
    let mut profile = OsString::from("--user-data-dir=");
    profile.push(profile_dir);
    std::process::Command::new(exe)
        .arg(profile)
        .args(["--no-first-run", "--no-default-browser-check", url])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()?;
    Ok(())
}

/// The debugging port announced by a browser on stderr, only for the loopback address.
pub(crate) fn devtools_port(line: &str) -> Option<u16> {
    let rest = line.strip_prefix("DevTools listening on ws://127.0.0.1:")?;
    let (port, path) = rest.split_once('/')?;
    path.starts_with("devtools/browser/").then_some(())?;
    port.parse().ok()
}

/// The websocket URL of the blank page target the browser opened.
pub(crate) fn blank_page(targets: &Value) -> Option<String> {
    targets
        .as_array()?
        .iter()
        .find(|t| t.get("type").and_then(Value::as_str) == Some("page") && t.get("url").and_then(Value::as_str) == Some("about:blank"))?
        .get("webSocketDebuggerUrl")?
        .as_str()
        .map(str::to_owned)
}

pub(crate) fn local_client() -> reqwest::Client {
    reqwest::Client::builder().no_proxy().build().expect("HTTP client")
}

/// Polls the DevTools HTTP endpoint on `port` for the blank page target.
pub(crate) async fn find_blank_page(client: &reqwest::Client, port: u16) -> Option<String> {
    let response = client.get(format!("http://127.0.0.1:{port}/json/list")).timeout(Duration::from_secs(1)).send().await.ok()?;
    blank_page(&response.json().await.ok()?)
}

pub(crate) struct Launched {
    pub child: Child,
    pub page: String,
}

/// Starts the browser with its own profile and remote debugging on a loopback port chosen by
/// the browser, and waits for its blank page target.
pub(crate) async fn launch(exe: &Path, profile_dir: &Path, extra_args: &[&str]) -> Result<Launched> {
    let mut profile = OsString::from("--user-data-dir=");
    profile.push(profile_dir);
    let mut child = Command::new(exe)
        .arg(profile)
        .args(extra_args)
        .args([
            "--remote-debugging-address=127.0.0.1",
            "--remote-debugging-port=0",
            "--no-first-run",
            "--no-default-browser-check",
            "--new-window",
            "about:blank",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map_err(|_| anyhow!("Close all connector Chrome windows, then start the application browser again."))?;
    let (port_tx, mut port) = watch::channel(None);
    let stderr = child.stderr.take().expect("piped stderr");
    tokio::spawn(async move {
        let mut lines = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            if let Some(found) = devtools_port(&line) {
                let _ = port_tx.send(Some(found));
            }
        }
    });
    let client = local_client();
    for _ in 0..100 {
        if child.try_wait()?.is_some() {
            bail!("Close all connector Chrome windows, then start the application browser again.");
        }
        let current = *port.borrow_and_update();
        if let Some(found) = current {
            if let Some(page) = find_blank_page(&client, found).await {
                return Ok(Launched { child, page });
            }
        }
        tokio::time::sleep(Duration::from_millis(150)).await;
    }
    let _ = child.kill().await;
    bail!("Could not connect to the application window.")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_the_announced_loopback_endpoint_is_used() {
        assert_eq!(devtools_port("DevTools listening on ws://127.0.0.1:45321/devtools/browser/abc-123"), Some(45321));
        assert_eq!(devtools_port("DevTools listening on ws://0.0.0.0:45321/devtools/browser/abc"), None);
        assert_eq!(devtools_port("[123:ERROR] DevTools listening on ws://127.0.0.1:1/devtools/browser/x"), None);
        assert_eq!(devtools_port("DevTools listening on ws://127.0.0.1:1/devtools/page/x"), None);
        let targets = json!([
            {"type":"service_worker","url":"about:blank","webSocketDebuggerUrl":"ws://sw"},
            {"type":"page","url":"chrome://newtab/","webSocketDebuggerUrl":"ws://newtab"},
            {"type":"page","url":"about:blank","webSocketDebuggerUrl":"ws://blank"}
        ]);
        assert_eq!(blank_page(&targets).as_deref(), Some("ws://blank"));
        assert_eq!(blank_page(&json!({})), None);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn chrome_is_preferred_and_edge_only_offered_without_a_profile() {
        let candidates = browser_candidates(true);
        assert!(candidates.iter().all(|p| !p.to_string_lossy().contains("edge")));
        assert!(browser_candidates(false).iter().any(|p| p.ends_with("microsoft-edge")));
        assert!(candidates.first().is_some_and(|p| p.ends_with("google-chrome")) || std::env::var_os("PATH").is_none());
    }

    #[tokio::test]
    async fn blank_page_is_found_through_the_devtools_endpoint() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        tokio::spawn(async move {
            use tokio::io::{AsyncReadExt, AsyncWriteExt};
            while let Ok((mut socket, _)) = listener.accept().await {
                let mut buffer = [0u8; 2048];
                let n = socket.read(&mut buffer).await.unwrap();
                assert!(String::from_utf8_lossy(&buffer[..n]).starts_with("GET /json/list "));
                let body = r#"[{"type":"page","url":"about:blank","webSocketDebuggerUrl":"ws://127.0.0.1/devtools/page/1"}]"#;
                let reply = format!("HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}", body.len());
                socket.write_all(reply.as_bytes()).await.unwrap();
            }
        });
        assert_eq!(find_blank_page(&local_client(), port).await.as_deref(), Some("ws://127.0.0.1/devtools/page/1"));
    }
}
