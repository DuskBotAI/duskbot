use std::{
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use anyhow::{anyhow, ensure, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use silas_connectors::vault::{self, Login};
use tokio::sync::{mpsc, oneshot, watch};
use url::Url;

use crate::{cdp::Cdp, launch};

const PAGE_SCRIPTS: &str = include_str!("page.js");

const OPENING: &str = "Opening the application…";
const ENDED: &str = "Browser session ended.";
const CLOSED: &str = "Browser connection closed.";
const SIGNING_IN: &str = "Signing in with your saved login…";
const OPENING_FORM: &str = "Opening the application form…";
const STILL_LOADING: &str = "The page is still loading. Check the browser, then select Resume.";
const UNREADABLE: &str = "I could not read this page. Please take over, then select Resume.";
const SIGN_IN_AGAIN: &str = "I used your saved login, but the website still needs you. Finish signing in in the browser, then select Resume.";
const APPLY_REQUESTED: &str = "Application action requested. Review the form in Chrome. If it opened in a new tab, continue there manually. You control final submission.";

/// Contact details filled into application forms when the fields are empty.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Contact {
    pub name: String,
    pub email: String,
}

/// What the browser session is doing, for the chat that started it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub message: String,
    /// Waiting for the person: Resume, Read jobs (and Open application form when `can_apply`).
    pub paused: bool,
    pub can_apply: bool,
    pub finished: bool,
}

impl Status {
    fn working(message: &str) -> Self {
        Self { message: message.to_owned(), paused: false, can_apply: false, finished: false }
    }
}

/// A job link read from the open page.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct PageJob {
    pub title: String,
    pub details: String,
    pub link: String,
}

enum Command {
    Resume,
    Apply,
    Read(oneshot::Sender<Vec<PageJob>>),
    Stop,
}

#[derive(Clone, Copy)]
pub(crate) struct Timing {
    pub call: Duration,
    pub load_poll: Duration,
    pub sign_in: Duration,
    pub form: Duration,
    pub apply: Duration,
}

impl Default for Timing {
    fn default() -> Self {
        Self {
            call: Duration::from_secs(10),
            load_poll: Duration::from_millis(200),
            sign_in: Duration::from_millis(3500),
            form: Duration::from_millis(1500),
            apply: Duration::from_millis(500),
        }
    }
}

struct Config {
    url: Url,
    contact: Contact,
    login: Option<Login>,
    timing: Timing,
}

enum Profile {
    Kept(PathBuf),
    Temporary(tempfile::TempDir),
}

impl Profile {
    fn path(&self) -> &Path {
        match self {
            Self::Kept(path) => path,
            Self::Temporary(dir) => dir.path(),
        }
    }
}

/// A browser window driven over the Chrome DevTools protocol for one job application. It pauses
/// for captchas and sign-in walls, signs in only with the vault login saved for the page's own
/// site, fills name and email, and never submits an application.
pub struct Session {
    chat_id: String,
    commands: mpsc::UnboundedSender<Command>,
    status: Arc<watch::Sender<Status>>,
    updates: watch::Receiver<Status>,
}

fn application_url(url: &str) -> Result<Url> {
    let parsed = Url::parse(url.trim()).map_err(|_| anyhow!("Enter an HTTPS application URL."))?;
    ensure!(
        parsed.scheme() == "https" && parsed.username().is_empty() && parsed.password().is_none() && parsed.host_str().is_some(),
        "Enter an HTTPS application URL."
    );
    Ok(parsed)
}

pub(crate) struct Driver {
    commands: mpsc::UnboundedReceiver<Command>,
    status: Arc<watch::Sender<Status>>,
}

impl Driver {
    fn working(&self, message: &str) {
        self.status.send_replace(Status::working(message));
    }

    fn paused(&self, message: &str, can_apply: bool) {
        self.status.send_replace(Status { message: message.to_owned(), paused: true, can_apply, finished: false });
    }

    async fn next(&mut self, cdp: &Cdp) -> Option<Command> {
        tokio::select! {
            command = self.commands.recv() => command,
            () = cdp.closed() => None,
        }
    }
}

fn script(call: &str) -> String {
    format!("(() => {{\n{PAGE_SCRIPTS}\nreturn {call};\n}})()")
}

async fn read_jobs(cdp: &Cdp, origin: &str) -> Vec<PageJob> {
    let found = cdp.evaluate(&script(&format!("listJobs({})", json!(origin))), false, true).await;
    found.ok().and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default()
}

async fn drive(cdp: &Cdp, config: &Config, driver: &mut Driver) -> Result<()> {
    let timing = config.timing;
    let origin = config.url.origin().ascii_serialization();
    let navigation = cdp.call("Page.navigate", json!({"url": config.url.as_str()})).await?;
    if let Some(error) = navigation.get("errorText").and_then(Value::as_str).filter(|e| !e.is_empty()) {
        return Err(anyhow!("Could not open the application: {error}"));
    }
    let profile = json!({"name": config.contact.name.trim(), "email": config.contact.email.trim()});
    let (mut sign_ins, mut link_opened, mut form_opened) = (0, false, false);
    loop {
        let mut loaded = false;
        for _ in 0..40 {
            let ready = cdp.evaluate("location.href !== 'about:blank' && document.readyState !== 'loading'", false, false).await?;
            if ready == Value::Bool(true) {
                loaded = true;
                break;
            }
            tokio::time::sleep(timing.load_poll).await;
        }
        if let Some(login) = config.login.as_ref().filter(|_| loaded && sign_ins < 2) {
            let login = json!({"site": login.site, "user": login.user, "password": login.password});
            let step = cdp.evaluate(&script(&format!("signIn({login})")), true, false).await?;
            let step = step.as_str().unwrap_or("");
            if step == "submitted" || (step == "opened" && !link_opened) {
                if step == "submitted" {
                    sign_ins += 1;
                } else {
                    link_opened = true;
                }
                driver.working(SIGNING_IN);
                tokio::time::sleep(timing.sign_in).await;
                continue;
            }
        }
        let mut status = STILL_LOADING.to_owned();
        if loaded {
            let found = cdp.evaluate(&script(&format!("inspectForm({profile}, {})", json!(origin))), false, true).await?;
            status = found.as_str().filter(|s| !s.is_empty()).unwrap_or(UNREADABLE).to_owned();
        }
        let handed_over = ["verification step", "Sign in yourself", "different website"].iter().any(|s| status.contains(s));
        let offer_apply = loaded && !handed_over && cdp.evaluate(&script("applicationEntry(false)"), false, false).await? == Value::Bool(true);
        if sign_ins > 0 && status.contains("Sign in yourself") {
            status = SIGN_IN_AGAIN.to_owned();
        }
        if offer_apply && !form_opened {
            form_opened = true;
            cdp.evaluate(&script("applicationEntry(true)"), true, false).await?;
            driver.working(OPENING_FORM);
            tokio::time::sleep(timing.form).await;
            continue;
        }
        driver.paused(&status, offer_apply);
        match driver.next(cdp).await {
            None | Some(Command::Stop) => return Ok(()),
            Some(Command::Read(reply)) => {
                let _ = reply.send(read_jobs(cdp, &origin).await);
            }
            Some(Command::Resume) => {}
            Some(Command::Apply) if offer_apply => {
                cdp.evaluate(&script("applicationEntry(true)"), true, false).await?;
                tokio::time::sleep(timing.apply).await;
                driver.paused(APPLY_REQUESTED, false);
                loop {
                    match driver.next(cdp).await {
                        Some(Command::Resume) => break,
                        Some(Command::Read(reply)) => {
                            let _ = reply.send(read_jobs(cdp, &origin).await);
                            driver.paused(APPLY_REQUESTED, false);
                        }
                        _ => return Ok(()),
                    }
                }
            }
            Some(Command::Apply) => return Ok(()),
        }
    }
}

async fn close_browser(cdp: &Cdp) {
    let _ = tokio::time::timeout(Duration::from_millis(900), cdp.call("Browser.close", json!({}))).await;
    cdp.close().await;
}

async fn run(exe: PathBuf, profile: Profile, config: Config, mut driver: Driver) -> Result<()> {
    let mut launched = launch::launch(&exe, profile.path(), &[]).await?;
    let result = async {
        let cdp = Cdp::connect(&launched.page, config.timing.call).await?;
        let result = drive(&cdp, &config, &mut driver).await;
        close_browser(&cdp).await;
        result
    }
    .await;
    let child = &mut launched.child;
    if matches!(profile, Profile::Kept(_)) {
        let _ = tokio::time::timeout(Duration::from_millis(1200), child.wait()).await;
    }
    if child.try_wait().ok().flatten().is_none() {
        let _ = child.start_kill();
        let _ = tokio::time::timeout(Duration::from_millis(1500), child.wait()).await;
    }
    drop(profile);
    result
}

impl Session {
    /// Launches Chrome (or Chrome or Edge when `profile_dir` is `None`, which uses a temporary
    /// profile) with remote debugging and opens `url`. With `vault_dir`, the vault login saved
    /// for the URL's own site is used when the page asks for a sign-in. Must be called inside a
    /// Tokio runtime; progress is reported through [`Session::poll`] and [`Session::changed`].
    pub async fn open(chat_id: &str, url: &str, profile_dir: Option<PathBuf>, contact: Contact, vault_dir: Option<&Path>) -> Result<Self> {
        let url = application_url(url)?;
        let exe = launch::find_browser(profile_dir.is_some()).ok_or_else(|| anyhow!("Install Chrome or Edge to open a browser session."))?;
        let login = vault_dir.and_then(|dir| vault::login_for(dir, url.host_str().unwrap_or("")));
        Self::launch_with(chat_id, exe, profile_dir, Config { url, contact, login, timing: Timing::default() })
    }

    fn launch_with(chat_id: &str, exe: PathBuf, profile_dir: Option<PathBuf>, config: Config) -> Result<Self> {
        let profile = match profile_dir {
            Some(dir) => {
                std::fs::create_dir_all(&dir)?;
                Profile::Kept(dir)
            }
            None => Profile::Temporary(tempfile::Builder::new().prefix("silas-browser-").tempdir()?),
        };
        Ok(Self::spawn(chat_id, move |driver| run(exe, profile, config, driver)))
    }

    fn spawn<F, Fut>(chat_id: &str, task: F) -> Self
    where
        F: FnOnce(Driver) -> Fut,
        Fut: std::future::Future<Output = Result<()>> + Send + 'static,
    {
        let (commands, receiver) = mpsc::unbounded_channel();
        let (status, updates) = watch::channel(Status::working(OPENING));
        let status = Arc::new(status);
        let work = task(Driver { commands: receiver, status: status.clone() });
        let report = status.clone();
        tokio::spawn(async move {
            let message = match work.await {
                Ok(()) => ENDED.to_owned(),
                Err(e) => e.to_string(),
            };
            report.send_replace(Status { message, paused: false, can_apply: false, finished: true });
        });
        Self { chat_id: chat_id.to_owned(), commands, status, updates }
    }

    pub fn chat_id(&self) -> &str {
        &self.chat_id
    }

    /// The latest status.
    pub fn poll(&self) -> Status {
        self.status.borrow().clone()
    }

    /// Waits for the status to change and returns it; returns the final status at once when the
    /// session has finished.
    pub async fn changed(&mut self) -> Status {
        if !self.updates.borrow().finished {
            let _ = self.updates.changed().await;
        }
        self.updates.borrow_and_update().clone()
    }

    pub fn active(&self) -> bool {
        !self.status.borrow().finished
    }

    /// Whether a chat reply ("done", "resume" or "/resume") should resume this paused session.
    pub fn accepts_reply(&self, chat_id: &str, text: &str) -> bool {
        let status = self.status.borrow();
        chat_id == self.chat_id
            && status.paused
            && !status.finished
            && ["done", "resume", "/resume"].iter().any(|word| text.trim().eq_ignore_ascii_case(word))
    }

    fn send(&self, command: Command, message: &str) -> bool {
        let working = self.status.send_if_modified(|current| {
            if current.finished {
                return false;
            }
            *current = Status::working(message);
            true
        });
        if !working {
            return false;
        }
        if self.commands.send(command).is_ok() {
            return true;
        }
        self.status.send_replace(Status { message: CLOSED.into(), paused: false, can_apply: false, finished: true });
        false
    }

    /// Checks the page again after the person finished a step. Ignored unless paused.
    pub fn resume(&self) {
        if self.poll().paused {
            self.send(Command::Resume, "Checking this page…");
        }
    }

    /// Opens the application form on a job page that offers it. Ignored unless offered.
    pub fn apply(&self) {
        let status = self.poll();
        if status.paused && status.can_apply {
            self.send(Command::Apply, OPENING_FORM);
        }
    }

    /// Ends the session and closes the browser.
    pub fn stop(&self) {
        if self.active() {
            self.send(Command::Stop, "Closing the session…");
        }
    }

    /// Reads the job links on the open page into a numbered chat message (empty when none).
    pub async fn read_jobs(&self) -> Result<String> {
        ensure!(self.poll().paused, "Wait until the browser session pauses, then read the jobs.");
        let (reply, jobs) = oneshot::channel();
        if !self.send(Command::Read(reply), "Reading the jobs on this page…") {
            return Err(anyhow!(CLOSED));
        }
        let jobs = jobs.await.map_err(|_| anyhow!(CLOSED))?;
        Ok(crate::job_list(&jobs))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use futures_util::{SinkExt, StreamExt};
    use std::sync::Mutex;
    use tokio_tungstenite::tungstenite::Message;

    type Log = Arc<Mutex<Vec<String>>>;

    fn kind(expression: &str) -> &'static str {
        [
            ("document.readyState", "ready"),
            ("return signIn(", "signIn"),
            ("return inspectForm(", "inspect"),
            ("return applicationEntry(false)", "entry?"),
            ("return applicationEntry(true)", "entry!"),
            ("return listJobs(", "list"),
        ]
        .iter()
        .find(|(needle, _)| expression.contains(needle))
        .map(|(_, k)| *k)
        .unwrap_or("other")
    }

    /// A DevTools page target that answers each call with `respond(method, evaluated kind, params)`.
    async fn fake_page(respond: impl Fn(&str, &str, &Value) -> Value + Send + Sync + 'static) -> (String, Log) {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("ws://{}/devtools/page/1", listener.local_addr().unwrap());
        let log: Log = Arc::default();
        let seen = log.clone();
        tokio::spawn(async move {
            let (socket, _) = listener.accept().await.unwrap();
            let mut socket = tokio_tungstenite::accept_async(socket).await.unwrap();
            while let Some(Ok(Message::Text(text))) = socket.next().await {
                let call: Value = serde_json::from_str(&text).unwrap();
                let method = call["method"].as_str().unwrap().to_owned();
                let expression = call["params"]["expression"].as_str().unwrap_or("");
                let kind = kind(expression);
                seen.lock().unwrap().push(if method == "Runtime.evaluate" { kind.to_owned() } else { method.clone() });
                let result = respond(&method, kind, &call["params"]);
                let reply = if let Some(error) = result.get("error") {
                    json!({"id": call["id"], "error": {"message": error}})
                } else {
                    json!({"id": call["id"], "result": result})
                };
                if socket.send(Message::Text(reply.to_string())).await.is_err() || method == "Browser.close" {
                    break;
                }
            }
        });
        (url, log)
    }

    fn value(v: Value) -> Value {
        json!({"result": {"type": "x", "value": v}})
    }

    fn fast() -> Timing {
        let short = Duration::from_millis(5);
        Timing { call: Duration::from_secs(5), load_poll: short, sign_in: short, form: short, apply: short }
    }

    fn config(url: &str, login: Option<Login>) -> Config {
        Config { url: Url::parse(url).unwrap(), contact: Contact { name: "Ada Lovelace".into(), email: "ada@example.test".into() }, login, timing: fast() }
    }

    fn attach(page: String, config: Config) -> Session {
        Session::spawn("chat-1", move |mut driver| async move {
            let cdp = Cdp::connect(&page, config.timing.call).await?;
            let result = drive(&cdp, &config, &mut driver).await;
            close_browser(&cdp).await;
            result
        })
    }

    async fn until(session: &mut Session, done: impl Fn(&Status) -> bool) -> Status {
        tokio::time::timeout(Duration::from_secs(10), async {
            loop {
                let status = session.poll();
                if done(&status) {
                    return status;
                }
                session.changed().await;
            }
        })
        .await
        .expect("status in time")
    }

    fn sequence(items: &[&str]) -> Mutex<std::vec::IntoIter<String>> {
        Mutex::new(items.iter().map(|s| s.to_string()).collect::<Vec<_>>().into_iter())
    }

    #[tokio::test]
    async fn session_fills_pauses_reads_jobs_and_hands_back_verification() {
        let inspections = sequence(&[
            "Filled 1 contact field(s). Your turn.",
            "Filled 1 contact field(s). Your turn.",
            "I need your help with a verification step. Complete it in the open browser, then type done in this chat or select Resume.",
        ]);
        let (page, log) = fake_page(move |method, kind, params| match (method, kind) {
            ("Page.navigate", _) => {
                assert_eq!(params["url"], "https://jobs.example/apply/1?ref=chat");
                json!({"frameId": "f"})
            }
            (_, "ready") => value(json!(true)),
            (_, "inspect") => {
                let expression = params["expression"].as_str().unwrap();
                assert!(expression.contains(r#"inspectForm({"email":"ada@example.test","name":"Ada Lovelace"}, "https://jobs.example")"#), "{expression}");
                assert_eq!(params["returnByValue"], true);
                value(json!(inspections.lock().unwrap().next().unwrap()))
            }
            (_, "entry?") => value(json!(false)),
            (_, "list") => value(json!([{"title":"Support Engineer","details":"Acme · Sydney","link":"https://jobs.example/job/1"}])),
            _ => json!({}),
        })
        .await;
        let mut session = attach(page, config("https://jobs.example/apply/1?ref=chat", None));
        assert_eq!(session.poll().message, OPENING);
        let paused = until(&mut session, |s| s.paused).await;
        assert_eq!((paused.message.as_str(), paused.can_apply), ("Filled 1 contact field(s). Your turn.", false));
        assert!(session.accepts_reply("chat-1", " Done "));
        assert!(!session.accepts_reply("chat-2", "done"));
        assert!(!session.accepts_reply("chat-1", "done please"));
        session.apply();
        assert!(session.poll().paused, "apply is ignored when the page offers no application");

        let jobs = session.read_jobs().await.unwrap();
        assert_eq!(jobs, "Shortlist these jobs from the page I have open:\n1. Support Engineer · Acme · Sydney\n   https://jobs.example/job/1\n");
        until(&mut session, |s| s.paused).await;
        session.resume();
        let verification = until(&mut session, |s| s.paused).await;
        assert!(verification.message.contains("verification step"));
        session.stop();
        let ended = until(&mut session, |s| s.finished).await;
        assert_eq!(ended.message, ENDED);
        assert!(!session.active());
        let log = log.lock().unwrap().clone();
        assert!(!log.contains(&"signIn".to_owned()), "no login was given: {log:?}");
        assert_eq!(log.iter().filter(|k| *k == "entry?").count(), 2, "{log:?}");
        assert_eq!(log.last().map(String::as_str), Some("Browser.close"));
    }

    #[tokio::test]
    async fn saved_login_is_tried_then_the_form_opens_once_and_apply_waits_for_the_person() {
        let sign_ins = sequence(&["submitted", "none", "none", "none", "none", "none"]);
        let inspections = sequence(&[
            "Sign in yourself in the browser, then return to the job listing and select Resume.",
            "Your turn. Review this page.",
            "Your turn. Review this page.",
            "Your turn. Review this page.",
        ]);
        let (page, log) = fake_page(move |method, kind, params| match (method, kind) {
            ("Page.navigate", _) => json!({"frameId": "f"}),
            (_, "ready") => value(json!(true)),
            (_, "signIn") => {
                assert!(params["expression"].as_str().unwrap().contains(r#"signIn({"password":"saved-secret","site":"linkedin.com","user":"me@example.test"})"#));
                assert_eq!(params["userGesture"], true);
                value(json!(sign_ins.lock().unwrap().next().unwrap()))
            }
            (_, "inspect") => value(json!(inspections.lock().unwrap().next().unwrap())),
            (_, "entry?") => value(json!(true)),
            (_, "entry!") => {
                assert_eq!(params["userGesture"], true);
                value(json!(true))
            }
            _ => json!({}),
        })
        .await;
        let login = Login { site: "linkedin.com".into(), user: "me@example.test".into(), password: "saved-secret".into() };
        let mut session = attach(page, config("https://www.linkedin.com/jobs/view/1", Some(login)));
        let first = until(&mut session, |s| s.paused).await;
        assert_eq!((first.message.as_str(), first.can_apply), (SIGN_IN_AGAIN, false));
        session.resume();
        let offered = until(&mut session, |s| s.paused).await;
        assert_eq!((offered.message.as_str(), offered.can_apply), ("Your turn. Review this page.", true));
        assert_eq!(log.lock().unwrap().iter().filter(|k| *k == "entry!").count(), 1, "the form opens by itself once");
        session.apply();
        let requested = until(&mut session, |s| s.paused).await;
        assert_eq!((requested.message.as_str(), requested.can_apply), (APPLY_REQUESTED, false));
        assert_eq!(log.lock().unwrap().iter().filter(|k| *k == "entry!").count(), 2);
        session.resume();
        assert!(until(&mut session, |s| s.paused).await.can_apply);
        let mut updates = session.updates.clone();
        drop(session);
        let ended = tokio::time::timeout(Duration::from_secs(5), updates.wait_for(|s| s.finished)).await.unwrap().unwrap().clone();
        assert_eq!(ended.message, ENDED);
        let log = log.lock().unwrap().clone();
        assert_eq!(log.iter().filter(|k| *k == "signIn").count(), 5, "{log:?}");
    }

    #[tokio::test]
    async fn navigation_errors_and_browser_errors_end_the_session_plainly() {
        let (page, _) = fake_page(|method, _, _| match method {
            "Page.navigate" => json!({"frameId": "f", "errorText": "net::ERR_NAME_NOT_RESOLVED"}),
            _ => json!({}),
        })
        .await;
        let mut session = attach(page, config("https://jobs.example/", None));
        let ended = until(&mut session, |s| s.finished).await;
        assert_eq!(ended.message, "Could not open the application: net::ERR_NAME_NOT_RESOLVED");
        session.resume();
        assert_eq!(session.poll().message, ended.message);

        let (page, _) = fake_page(|method, _, _| match method {
            "Page.navigate" => json!({"error": "Cannot navigate to invalid URL"}),
            _ => json!({}),
        })
        .await;
        let mut session = attach(page, config("https://jobs.example/", None));
        assert_eq!(until(&mut session, |s| s.finished).await.message, "Cannot navigate to invalid URL");
    }

    #[tokio::test]
    async fn a_closed_browser_ends_a_paused_session() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let page = format!("ws://{}/devtools/page/1", listener.local_addr().unwrap());
        tokio::spawn(async move {
            let (socket, _) = listener.accept().await.unwrap();
            let mut socket = tokio_tungstenite::accept_async(socket).await.unwrap();
            while let Some(Ok(Message::Text(text))) = socket.next().await {
                let call: Value = serde_json::from_str(&text).unwrap();
                let expression = call["params"]["expression"].as_str().unwrap_or("");
                let result = match kind(expression) {
                    "ready" => value(json!(true)),
                    "inspect" => value(json!("Your turn.")),
                    "entry?" => value(json!(false)),
                    _ => json!({}),
                };
                socket.send(Message::Text(json!({"id": call["id"], "result": result}).to_string())).await.unwrap();
                if kind(expression) == "entry?" {
                    break;
                }
            }
            socket.close(None).await.unwrap();
        });
        let mut session = attach(page, config("https://jobs.example/", None));
        let ended = until(&mut session, |s| s.finished).await;
        assert_eq!(ended.message, ENDED);
    }

    #[test]
    fn only_https_application_urls_open() {
        assert!(application_url("https://jobs.example/1").is_ok());
        for bad in ["http://jobs.example/1", "https://user:pw@jobs.example/", "file:///etc/passwd", "jobs.example"] {
            assert_eq!(application_url(bad).unwrap_err().to_string(), "Enter an HTTPS application URL.");
        }
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn launch_uses_its_own_profile_and_the_announced_debugging_port() {
        use std::os::unix::fs::PermissionsExt;
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let (page, log) = fake_page(|method, kind, _| match (method, kind) {
            ("Page.navigate", _) => json!({"frameId": "f"}),
            (_, "ready") => value(json!(true)),
            (_, "inspect") => value(json!("Your turn.")),
            (_, "entry?") => value(json!(false)),
            _ => json!({}),
        })
        .await;
        let http = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = http.local_addr().unwrap().port();
        tokio::spawn(async move {
            while let Ok((mut socket, _)) = http.accept().await {
                let mut buffer = [0u8; 2048];
                let _ = socket.read(&mut buffer).await;
                let body = json!([{"type":"page","url":"about:blank","webSocketDebuggerUrl":page}]).to_string();
                let reply = format!("HTTP/1.1 200 OK\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}", body.len());
                let _ = socket.write_all(reply.as_bytes()).await;
            }
        });
        let dir = tempfile::tempdir().unwrap();
        let args = dir.path().join("args.txt");
        let exe = dir.path().join("fake-chrome");
        std::fs::write(
            &exe,
            format!("#!/bin/sh\necho \"$@\" > '{}'\necho 'DevTools listening on ws://127.0.0.1:{port}/devtools/browser/test' >&2\nexec sleep 30\n", args.display()),
        )
        .unwrap();
        std::fs::set_permissions(&exe, std::fs::Permissions::from_mode(0o755)).unwrap();
        let profile = dir.path().join("profile");
        let mut session = Session::launch_with("chat-1", exe, Some(profile.clone()), config("https://jobs.example/", None)).unwrap();
        assert_eq!(until(&mut session, |s| s.paused).await.message, "Your turn.");
        let args = std::fs::read_to_string(&args).unwrap();
        assert!(args.starts_with(&format!("--user-data-dir={} --remote-debugging-address=127.0.0.1 --remote-debugging-port=0", profile.display())), "{args}");
        assert!(args.trim_end().ends_with("about:blank"));
        session.stop();
        assert_eq!(until(&mut session, |s| s.finished).await.message, ENDED);
        assert!(log.lock().unwrap().contains(&"Browser.close".to_owned()));
    }
}
