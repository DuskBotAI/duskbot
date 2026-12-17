use std::{
    path::{Path, PathBuf},
    sync::Arc,
};

use anyhow::{anyhow, bail, Result};
use async_trait::async_trait;
use serde_json::{json, Value};
use silas_ai::tools::{Risk, ToolCall, ToolSpec};

use crate::{
    framework::{optional_text, text_arg, Connector, ConnectorStatus},
    gmail::{self, GmailAuth},
    jobs::{self, Board},
    mail::{self, Draft, MailEndpoints},
    calendar::{self, CalendarEndpoints, NewEvent},
    drive::{self, DriveEndpoints},
    sheets::{self, SheetRequest, SheetsEndpoints},
    tracker,
};

/// Reads the current Gmail connection; the keychain by default.
pub type GmailSource = Arc<dyn Fn() -> Result<Option<GmailAuth>> + Send + Sync>;

fn keychain_gmail() -> GmailSource {
    Arc::new(gmail::stored)
}

fn spec(name: &str, description: &str, parameters: Value, risk: Risk) -> ToolSpec {
    ToolSpec { name: name.into(), description: description.into(), parameters, risk }
}

fn no_arguments() -> Value {
    json!({"type": "object", "properties": {}})
}

fn unknown(call: &ToolCall) -> anyhow::Error {
    anyhow!("There is no tool named {}.", call.name)
}

pub struct GmailConnector {
    source: GmailSource,
    endpoints: MailEndpoints,
}

impl Default for GmailConnector {
    fn default() -> Self {
        Self::new()
    }
}

impl GmailConnector {
    pub const ID: &'static str = "gmail";

    pub fn new() -> Self {
        Self::with(keychain_gmail(), MailEndpoints::default())
    }

    pub fn with(source: GmailSource, endpoints: MailEndpoints) -> Self {
        Self { source, endpoints }
    }

    fn auth(&self) -> Result<GmailAuth> {
        (self.source)()?.ok_or_else(|| anyhow!("Gmail is not connected. Connect it in Connectors."))
    }

    fn draft(call: &ToolCall) -> Result<Draft> {
        Ok(Draft {
            to: text_arg(call, "to")?.to_owned(),
            cc: optional_text(call, "cc").unwrap_or("").to_owned(),
            bcc: optional_text(call, "bcc").unwrap_or("").to_owned(),
            subject: text_arg(call, "subject")?.to_owned(),
            body: call.arguments.get("body").and_then(Value::as_str).unwrap_or("").to_owned(),
        })
    }
}

fn email_parameters() -> Value {
    json!({
        "type": "object",
        "properties": {
            "to": {"type": "string", "description": "Recipients, comma separated."},
            "cc": {"type": "string", "description": "Copy recipients, comma separated."},
            "bcc": {"type": "string", "description": "Blind copy recipients, comma separated."},
            "subject": {"type": "string"},
            "body": {"type": "string", "description": "Plain text."}
        },
        "required": ["to", "subject", "body"]
    })
}

#[async_trait]
impl Connector for GmailConnector {
    fn id(&self) -> &str {
        Self::ID
    }

    fn name(&self) -> &str {
        "Gmail"
    }

    async fn status(&self) -> ConnectorStatus {
        match (self.source)() {
            Ok(Some(GmailAuth::AppPassword(a))) => ConnectorStatus::ok(format!("Connected as {} with an app password.", a.email)),
            Ok(Some(GmailAuth::OAuth(c))) if c.missing().is_empty() => ConnectorStatus::ok(format!("Connected as {}.", c.email)),
            Ok(Some(GmailAuth::OAuth(c))) if c.can_compose() => {
                ConnectorStatus::ok(format!("Connected as {}; reconnect with Google to add {}.", c.email, c.missing().join(", ")))
            }
            Ok(Some(GmailAuth::OAuth(c))) => {
                ConnectorStatus::ok(format!("Connected as {} for reading only; reconnect to draft and send.", c.email))
            }
            Ok(None) => ConnectorStatus::failed("Gmail is not connected."),
            Err(e) => ConnectorStatus::failed(e.to_string()),
        }
    }

    fn specs(&self) -> Vec<ToolSpec> {
        vec![
            spec(
                "search",
                "Search Gmail with Gmail search syntax (from:, subject:, newer_than:7d, label:...). Returns id, date, sender and subject of the newest matches.",
                json!({
                    "type": "object",
                    "properties": {
                        "query": {"type": "string"},
                        "max_results": {"type": "integer", "minimum": 1, "maximum": 50, "description": "Default 10."}
                    },
                    "required": ["query"]
                }),
                Risk::Safe,
            ),
            spec(
                "read_message",
                "Read one email by the id from search: headers and plain-text body.",
                json!({"type": "object", "properties": {"id": {"type": "string"}}, "required": ["id"]}),
                Risk::Safe,
            ),
            spec("list_labels", "List the Gmail labels (mailboxes).", no_arguments(), Risk::Safe),
            spec("create_draft", "Save a plain-text email in Gmail Drafts without sending it.", email_parameters(), Risk::Safe),
            spec("send", "Send a plain-text email from the connected Gmail address.", email_parameters(), Risk::Risky),
        ]
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        let auth = self.auth()?;
        match call.name.as_str() {
            "search" => {
                let limit = call.arguments.get("max_results").and_then(Value::as_u64).unwrap_or(10).clamp(1, 50) as usize;
                let (found, more) = mail::search(&auth, text_arg(call, "query")?, limit, &self.endpoints).await?;
                Ok(serde_json::to_string(&json!({"messages": found, "more": more}))?)
            }
            "read_message" => Ok(serde_json::to_string(&mail::read(&auth, text_arg(call, "id")?, &self.endpoints).await?)?),
            "list_labels" => Ok(serde_json::to_string(&mail::labels(&auth, &self.endpoints).await?)?),
            "create_draft" => mail::create_draft(&auth, &Self::draft(call)?, &self.endpoints).await,
            "send" => mail::send(&auth, &Self::draft(call)?, &self.endpoints).await,
            _ => Err(unknown(call)),
        }
    }
}

/// Google Sheets the person can open, read with the Google sign-in saved for Gmail.
pub struct SheetsConnector {
    source: GmailSource,
    endpoints: SheetsEndpoints,
}

impl Default for SheetsConnector {
    fn default() -> Self {
        Self::new()
    }
}

impl SheetsConnector {
    pub const ID: &'static str = "sheets";

    pub fn new() -> Self {
        Self::with(keychain_gmail(), SheetsEndpoints::default())
    }

    pub fn with(source: GmailSource, endpoints: SheetsEndpoints) -> Self {
        Self { source, endpoints }
    }
}

#[async_trait]
impl Connector for SheetsConnector {
    fn id(&self) -> &str {
        Self::ID
    }

    fn name(&self) -> &str {
        "Google Sheets"
    }

    async fn status(&self) -> ConnectorStatus {
        let (auth, ready) = match signed_in(&self.source, gmail::SHEETS_SCOPE, "Google Sheets", |email| format!("Reads sheets {email} can open.")) {
            Ok(signed_in) => signed_in,
            Err(status) => return status,
        };
        answered(sheets::check(&auth, &self.endpoints).await, ready)
    }

    fn specs(&self) -> Vec<ToolSpec> {
        vec![spec(
            "read",
            "Read rows from a Google Sheet the person can open, given its docs.google.com/spreadsheets link. Reads the tab in the link (or the first tab) unless a tab is named. Returns the sheet title, its tab names and the rows as arrays of cell text.",
            json!({
                "type": "object",
                "properties": {
                    "link": {"type": "string", "description": "The Google Sheets link or spreadsheet id."},
                    "tab": {"type": "string", "description": "Tab name to read."},
                    "range": {"type": "string", "description": "A1 range inside the tab, such as A1:F200."},
                    "max_rows": {"type": "integer", "minimum": 1, "maximum": 1000, "description": "Default 300."}
                },
                "required": ["link"]
            }),
            Risk::Safe,
        )]
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        if call.name != "read" {
            return Err(unknown(call));
        }
        let auth = (self.source)()?.ok_or_else(|| anyhow!("Google is not connected. Connect Gmail with Google sign-in in Connectors."))?;
        let request = SheetRequest {
            link: text_arg(call, "link")?,
            tab: optional_text(call, "tab"),
            range: optional_text(call, "range"),
            max_rows: call.arguments.get("max_rows").and_then(Value::as_u64).unwrap_or(300).clamp(1, 1000) as usize,
        };
        Ok(serde_json::to_string(&sheets::read(&auth, &request, &self.endpoints).await?)?)
    }
}

/// The saved Google sign-in and the line to show once its API answers, or the status that says
/// what to connect first.
fn signed_in(source: &GmailSource, scope: &str, product: &str, ready: impl Fn(&str) -> String) -> Result<(GmailAuth, String), ConnectorStatus> {
    match source() {
        Ok(Some(GmailAuth::OAuth(c))) if c.allows(scope) => {
            let line = ready(&c.email);
            Ok((GmailAuth::OAuth(c), line))
        }
        Ok(Some(GmailAuth::OAuth(_))) => Err(ConnectorStatus::failed(format!("Reconnect with Google to allow {product}."))),
        Ok(Some(GmailAuth::AppPassword(_))) | Ok(None) => Err(ConnectorStatus::failed(format!("Connect with Google to use {product}."))),
        Err(e) => Err(ConnectorStatus::failed(e.to_string())),
    }
}

fn answered(check: Result<()>, ready: String) -> ConnectorStatus {
    match check {
        Ok(()) => ConnectorStatus::ok(ready),
        Err(e) => ConnectorStatus::failed(e.to_string()),
    }
}

fn google_auth(source: &GmailSource) -> Result<GmailAuth> {
    source()?.ok_or_else(|| anyhow!("Google is not connected. Connect with Google in Connectors."))
}

/// Google Drive files the person can open, including Docs, Sheets and Slides as text.
pub struct DriveConnector {
    source: GmailSource,
    endpoints: DriveEndpoints,
}

impl Default for DriveConnector {
    fn default() -> Self {
        Self::new()
    }
}

impl DriveConnector {
    pub const ID: &'static str = "drive";

    pub fn new() -> Self {
        Self::with(keychain_gmail(), DriveEndpoints::default())
    }

    pub fn with(source: GmailSource, endpoints: DriveEndpoints) -> Self {
        Self { source, endpoints }
    }
}

#[async_trait]
impl Connector for DriveConnector {
    fn id(&self) -> &str {
        Self::ID
    }

    fn name(&self) -> &str {
        "Google Drive"
    }

    async fn status(&self) -> ConnectorStatus {
        let (auth, ready) = match signed_in(&self.source, gmail::DRIVE_SCOPE, "Google Drive", |email| format!("Reads Drive files and Docs {email} can open.")) {
            Ok(signed_in) => signed_in,
            Err(status) => return status,
        };
        answered(drive::check(&auth, &self.endpoints).await, ready)
    }

    fn specs(&self) -> Vec<ToolSpec> {
        vec![
            spec(
                "search",
                "Search Google Drive for files the person can open, newest first. Plain words match names and contents; Drive query syntax (name contains 'cv', mimeType = 'application/vnd.google-apps.document') also works. Returns id, name, kind, modified time and link.",
                json!({
                    "type": "object",
                    "properties": {
                        "query": {"type": "string"},
                        "max_results": {"type": "integer", "minimum": 1, "maximum": 50, "description": "Default 10."}
                    },
                    "required": ["query"]
                }),
                Risk::Safe,
            ),
            spec(
                "read",
                "Read a Drive file's text by its link or id: Google Docs and Slides as plain text, Google Sheets as CSV of the first tab (use sheets__read for other tabs), and text files as they are.",
                json!({"type": "object", "properties": {"file": {"type": "string", "description": "A docs.google.com or drive.google.com link, or a file id from search."}}, "required": ["file"]}),
                Risk::Safe,
            ),
        ]
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        let auth = google_auth(&self.source)?;
        match call.name.as_str() {
            "search" => {
                let limit = call.arguments.get("max_results").and_then(Value::as_u64).unwrap_or(10) as usize;
                Ok(serde_json::to_string(&drive::search(&auth, text_arg(call, "query")?, limit, &self.endpoints).await?)?)
            }
            "read" => drive::read(&auth, text_arg(call, "file")?, &self.endpoints).await,
            _ => Err(unknown(call)),
        }
    }
}

/// The person's primary Google Calendar.
pub struct CalendarConnector {
    source: GmailSource,
    endpoints: CalendarEndpoints,
}

impl Default for CalendarConnector {
    fn default() -> Self {
        Self::new()
    }
}

impl CalendarConnector {
    pub const ID: &'static str = "calendar";

    pub fn new() -> Self {
        Self::with(keychain_gmail(), CalendarEndpoints::default())
    }

    pub fn with(source: GmailSource, endpoints: CalendarEndpoints) -> Self {
        Self { source, endpoints }
    }
}

#[async_trait]
impl Connector for CalendarConnector {
    fn id(&self) -> &str {
        Self::ID
    }

    fn name(&self) -> &str {
        "Google Calendar"
    }

    async fn status(&self) -> ConnectorStatus {
        let (auth, ready) = match signed_in(&self.source, gmail::CALENDAR_SCOPE, "Google Calendar", |email| format!("Reads and adds events on {email}'s calendar.")) {
            Ok(signed_in) => signed_in,
            Err(status) => return status,
        };
        answered(calendar::check(&auth, &self.endpoints).await, ready)
    }

    fn specs(&self) -> Vec<ToolSpec> {
        let time = "2026-12-20T09:00 (this computer's time zone), an RFC 3339 time, or a date like 2026-12-20 for all day.";
        vec![
            spec(
                "list_events",
                "List events on the person's primary Google Calendar, soonest first. Defaults to the next 7 days.",
                json!({
                    "type": "object",
                    "properties": {
                        "from": {"type": "string", "description": format!("Start of the range: {time}")},
                        "to": {"type": "string", "description": "End of the range, in the same forms."},
                        "query": {"type": "string", "description": "Words to match in titles, descriptions and places."},
                        "max_results": {"type": "integer", "minimum": 1, "maximum": 100, "description": "Default 25."}
                    }
                }),
                Risk::Safe,
            ),
            spec(
                "create_event",
                "Add an event to the person's primary Google Calendar. Without an end it lasts an hour, or the whole day for a date.",
                json!({
                    "type": "object",
                    "properties": {
                        "title": {"type": "string"},
                        "start": {"type": "string", "description": time},
                        "end": {"type": "string"},
                        "description": {"type": "string"},
                        "location": {"type": "string"}
                    },
                    "required": ["title", "start"]
                }),
                Risk::Risky,
            ),
        ]
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        let auth = google_auth(&self.source)?;
        match call.name.as_str() {
            "list_events" => {
                let limit = call.arguments.get("max_results").and_then(Value::as_u64).unwrap_or(25) as usize;
                let found = calendar::list(
                    &auth,
                    optional_text(call, "from"),
                    optional_text(call, "to"),
                    optional_text(call, "query"),
                    limit,
                    &self.endpoints,
                )
                .await?;
                Ok(serde_json::to_string(&found)?)
            }
            "create_event" => {
                let new = NewEvent {
                    title: text_arg(call, "title")?,
                    start: text_arg(call, "start")?,
                    end: optional_text(call, "end"),
                    description: optional_text(call, "description"),
                    location: optional_text(call, "location"),
                };
                let made = calendar::create(&auth, &new, &self.endpoints).await?;
                Ok(format!("Added \"{}\" from {} to {} to the calendar. {}", made.title, made.start, made.end, made.link).trim_end().to_owned())
            }
            _ => Err(unknown(call)),
        }
    }
}

/// Employer job boards, checked against the tracker in a job-search folder.
pub struct JobsConnector {
    folder: PathBuf,
    gmail: Option<GmailSource>,
    boards: Vec<Board>,
    endpoints: Vec<String>,
}

impl JobsConnector {
    pub const ID: &'static str = "jobs";

    /// Scans the shipped boards; with `check_gmail`, skips roles confirmed in the connected Gmail.
    pub fn new(folder: PathBuf, check_gmail: bool) -> Self {
        let boards = jobs::boards();
        let endpoints = boards.iter().map(Board::endpoint).collect();
        Self { folder, gmail: check_gmail.then(keychain_gmail), boards, endpoints }
    }

    pub fn with_boards(mut self, boards: Vec<Board>, endpoints: Vec<String>, gmail: Option<GmailSource>) -> Self {
        self.boards = boards;
        self.endpoints = endpoints;
        self.gmail = gmail;
        self
    }

    async fn collect(&self) -> Result<jobs::ScanResult> {
        let inbox = match self.gmail.as_ref().map(|s| s()).transpose()?.flatten() {
            Some(auth) => Some(gmail::search_confirmations_with(&auth, &MailEndpoints::default().google).await?),
            None => None,
        };
        jobs::collect(&self.folder, inbox, &self.boards, &self.endpoints).await
    }
}

#[async_trait]
impl Connector for JobsConnector {
    fn id(&self) -> &str {
        Self::ID
    }

    fn name(&self) -> &str {
        "Job boards"
    }

    async fn status(&self) -> ConnectorStatus {
        folder_status(&self.folder, format!("{} employer boards.", self.boards.len()))
    }

    fn specs(&self) -> Vec<ToolSpec> {
        vec![
            spec(
                "scan",
                "Scan the employer job boards and report matching roles not yet applied for (checked against the tracker and Gmail confirmations).",
                no_arguments(),
                Risk::Safe,
            ),
            spec(
                "shortlist",
                "Scan the employer job boards and return the matching roles as JSON, best first, with family, years of experience asked, score and requirements.",
                json!({
                    "type": "object",
                    "properties": {
                        "family": {"type": "string", "enum": ["Data", "AI", "Software"]},
                        "junior_only": {"type": "boolean"},
                        "limit": {"type": "integer", "minimum": 1, "maximum": 50, "description": "Default 20."}
                    }
                }),
                Risk::Safe,
            ),
        ]
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        match call.name.as_str() {
            "scan" => Ok(self.collect().await?.report()),
            "shortlist" => {
                let found = self.collect().await?.found;
                let family = optional_text(call, "family");
                let junior = call.arguments.get("junior_only").and_then(Value::as_bool).unwrap_or(false);
                let limit = call.arguments.get("limit").and_then(Value::as_u64).unwrap_or(20).clamp(1, 50) as usize;
                let roles: Vec<Value> = found
                    .into_iter()
                    .filter(|e| family.is_none_or(|f| e.family.eq_ignore_ascii_case(f)) && (!junior || e.likely_junior))
                    .take(limit)
                    .map(|e| {
                        json!({
                            "title": e.job.title, "company": e.job.company, "locations": e.job.locations, "url": e.job.url,
                            "family": e.family, "years": e.years, "likelyJunior": e.likely_junior, "score": e.score,
                            "requirements": e.requirements,
                        })
                    })
                    .collect();
                Ok(serde_json::to_string(&roles)?)
            }
            _ => Err(unknown(call)),
        }
    }
}

fn folder_status(folder: &Path, ok: String) -> ConnectorStatus {
    if folder.as_os_str().is_empty() {
        ConnectorStatus::failed("Choose your job-search folder.")
    } else if !folder.is_dir() {
        ConnectorStatus::failed(format!("{} is not a folder.", folder.display()))
    } else {
        ConnectorStatus::ok(ok)
    }
}

/// The application tracker of a job-search folder.
pub struct TrackerConnector {
    folder: PathBuf,
}

impl TrackerConnector {
    pub const ID: &'static str = "tracker";

    pub fn new(folder: PathBuf) -> Self {
        Self { folder }
    }
}

#[async_trait]
impl Connector for TrackerConnector {
    fn id(&self) -> &str {
        Self::ID
    }

    fn name(&self) -> &str {
        "Application tracker"
    }

    async fn status(&self) -> ConnectorStatus {
        let status = folder_status(&self.folder, String::new());
        if !status.ok {
            return status;
        }
        match tracker::workspace_tracker(&self.folder).await {
            Ok(t) => ConnectorStatus::ok(t.summary()),
            Err(e) => ConnectorStatus::failed(e.to_string()),
        }
    }

    fn specs(&self) -> Vec<ToolSpec> {
        vec![
            spec("read", "Read the application tracker: how many applications and blocked vacancies it holds.", no_arguments(), Risk::Safe),
            spec(
                "check",
                "Check whether a role was already applied for (matched by URL, company and title, or company and job reference).",
                json!({
                    "type": "object",
                    "properties": {
                        "company": {"type": "string"},
                        "title": {"type": "string"},
                        "url": {"type": "string"},
                        "reference": {"type": "string"}
                    }
                }),
                Risk::Safe,
            ),
        ]
    }

    async fn call(&self, call: &ToolCall) -> Result<String> {
        let tracked = tracker::workspace_tracker(&self.folder).await?;
        match call.name.as_str() {
            "read" => Ok(tracked.summary()),
            "check" => {
                let field = |k| optional_text(call, k).unwrap_or("").to_owned();
                let job = jobs::Job {
                    company: field("company"),
                    title: field("title"),
                    url: jobs::canonical_url(&field("url")),
                    reference: field("reference"),
                    ..Default::default()
                };
                if job.url.is_empty() && (job.company.is_empty() || (job.title.is_empty() && job.reference.is_empty())) {
                    bail!("check needs a url, or a company with a title or reference.");
                }
                Ok(if tracked.has(&job) { "Already in the tracker." } else { "Not in the tracker." }.to_owned())
            }
            _ => Err(unknown(call)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        framework::ConnectorHub,
        imap::{AppPassword, MailServer},
    };
    use silas_ai::tools::ToolHost;

    fn call(name: &str, arguments: Value) -> ToolCall {
        ToolCall { id: "1".into(), name: name.into(), arguments }
    }

    #[tokio::test]
    async fn gmail_tools_report_a_missing_connection_and_their_risks() {
        let gmail = GmailConnector::with(Arc::new(|| Ok(None)), MailEndpoints::default());
        assert!(!gmail.status().await.ok);
        let risks: Vec<(String, Risk)> = gmail.specs().into_iter().map(|s| (s.name, s.risk)).collect();
        assert_eq!(risks.iter().filter(|(_, r)| *r == Risk::Risky).map(|(n, _)| n.as_str()).collect::<Vec<_>>(), ["send"]);
        let error = gmail.call(&call("search", json!({"query": "x"}))).await.unwrap_err();
        assert!(error.to_string().contains("not connected"));
    }

    #[tokio::test]
    async fn gmail_send_through_the_hub_reaches_smtp_and_checks_arguments() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let received = Arc::new(std::sync::Mutex::new(String::new()));
        let log = received.clone();
        tokio::spawn(async move {
            use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
            let (socket, _) = listener.accept().await.unwrap();
            let (read, mut write) = socket.into_split();
            let mut lines = BufReader::new(read).lines();
            write.write_all(b"220 hi\r\n").await.unwrap();
            let mut data = false;
            while let Ok(Some(line)) = lines.next_line().await {
                log.lock().unwrap().push_str(&format!("{line}\n"));
                let reply: &[u8] = match () {
                    _ if data && line == "." => {
                        data = false;
                        b"250 ok\r\n"
                    }
                    _ if data => continue,
                    _ if line.starts_with("EHLO") => b"250-x\r\n250 AUTH PLAIN\r\n",
                    _ if line.starts_with("AUTH") => b"235 ok\r\n",
                    _ if line.starts_with("DATA") => {
                        data = true;
                        b"354 go\r\n"
                    }
                    _ if line.starts_with("QUIT") => b"221 bye\r\n",
                    _ => b"250 ok\r\n",
                };
                write.write_all(reply).await.unwrap();
            }
        });
        let auth = GmailAuth::AppPassword(AppPassword { email: "me@gmail.com".into(), app_password: "pw".into() });
        let endpoints = MailEndpoints { smtp: MailServer { host: "127.0.0.1".into(), port, tls: false }, ..Default::default() };
        let gmail: Arc<dyn Connector> = Arc::new(GmailConnector::with(Arc::new(move || Ok(Some(auth.clone()))), endpoints));
        let hub = ConnectorHub::new(vec![gmail]);
        assert_eq!(hub.specs().iter().find(|s| s.name == "gmail__send").unwrap().risk, Risk::Risky);
        let missing = hub.call(&call("gmail__send", json!({"to": "a@b.co", "body": "x"}))).await.unwrap_err();
        assert!(missing.to_string().contains("\"subject\""));
        let said = hub.call(&call("gmail__send", json!({"to": "a@b.co", "subject": "Hi", "body": "Hello"}))).await.unwrap();
        assert_eq!(said, "Sent \"Hi\" to a@b.co.");
        assert!(received.lock().unwrap().contains("RCPT TO:<a@b.co>"));
    }

    #[tokio::test]
    async fn tracker_and_jobs_tools_read_the_job_search_folder() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(
            dir.path().join("tracker.csv"),
            "Company,Role title,Job ref,Apply URL\nAcme,Graduate Data Analyst,R1,https://jobs.lever.co/acme/1\n",
        )
        .unwrap();
        let tracker = TrackerConnector::new(dir.path().to_path_buf());
        assert_eq!(tracker.status().await, ConnectorStatus::ok("Tracker connected. 1 application rows."));
        assert_eq!(tracker.call(&call("read", json!({}))).await.unwrap(), "Tracker connected. 1 application rows.");
        let check = |args| {
            let tracker = &tracker;
            async move { tracker.call(&call("check", args)).await }
        };
        assert_eq!(check(json!({"company": "ACME", "title": "graduate data analyst"})).await.unwrap(), "Already in the tracker.");
        assert_eq!(check(json!({"company": "Acme", "title": "Chef"})).await.unwrap(), "Not in the tracker.");
        assert!(check(json!({"company": "Acme"})).await.is_err());
        assert!(!TrackerConnector::new(dir.path().join("missing")).status().await.ok);

        let base = crate::test_http::serve(|req| match req.target.as_str() {
            "/lever" => (
                200,
                json!([
                    {"text": "Graduate Data Analyst", "categories": {"location": "Sydney"}, "hostedUrl": "https://jobs.lever.co/acme/1", "id": "1"},
                    {"text": "Junior Software Engineer", "categories": {"location": "Melbourne"}, "hostedUrl": "https://jobs.lever.co/acme/2", "id": "2"},
                    {"text": "Graduate Data Engineer", "categories": {"location": "Brisbane"}, "hostedUrl": "https://jobs.lever.co/acme/3", "id": "3"}
                ])
                .to_string(),
            ),
            _ => (500, String::new()),
        })
        .await;
        let board = |company: &str| Board { company: company.into(), kind: jobs::BoardType::Lever, slug: "acme".into() };
        let jobs = JobsConnector::new(dir.path().to_path_buf(), false).with_boards(
            vec![board("Acme"), board("Down")],
            vec![format!("{base}/lever"), format!("{base}/down")],
            None,
        );
        assert!(jobs.status().await.ok);
        let report = jobs.call(&call("scan", json!({}))).await.unwrap();
        assert!(report.starts_with("Employer boards: 1/2. Tracker: 1 rows."), "{report}");
        assert!(report.contains("Unavailable: Down") && report.contains("Junior Software Engineer") && !report.contains("Graduate Data Analyst"));
        let list: Vec<Value> = serde_json::from_str(&jobs.call(&call("shortlist", json!({"family": "data"}))).await.unwrap()).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0]["title"], "Graduate Data Engineer");
        assert_eq!(list[0]["family"], "Data");
        let one: Vec<Value> = serde_json::from_str(&jobs.call(&call("shortlist", json!({"limit": 1}))).await.unwrap()).unwrap();
        assert_eq!(one.len(), 1);
    }

    #[tokio::test]
    async fn a_google_connector_is_green_only_when_its_api_answers() {
        let base = crate::test_http::serve(|req| match req.target.as_str() {
            "/token" => (200, json!({"access_token": "tok"}).to_string()),
            t if t.starts_with("/on/") => (200, json!({"items": []}).to_string()),
            _ => (403, json!({"error": {"message": "Google Calendar API has not been used in project 1 before or it is disabled."}}).to_string()),
        })
        .await;
        let auth = GmailAuth::OAuth(gmail::OAuthCredential {
            google_id: "id".into(),
            google_secret: "secret".into(),
            google_token: "refresh".into(),
            email: "me@gmail.com".into(),
            scope: gmail::CALENDAR_SCOPE.into(),
        });
        let calendar = |path: &str| {
            let auth = auth.clone();
            let google = gmail::Endpoints { authorize: String::new(), token: format!("{base}/token"), api: String::new() };
            CalendarConnector::with(Arc::new(move || Ok(Some(auth.clone()))), CalendarEndpoints { google, api: format!("{base}/{path}/") })
        };
        assert_eq!(calendar("on").status().await, ConnectorStatus::ok("Reads and adds events on me@gmail.com's calendar."));
        let off = calendar("off").status().await;
        assert!(!off.ok && off.message.contains("apis/library/calendar-json.googleapis.com"), "{}", off.message);
    }

}
