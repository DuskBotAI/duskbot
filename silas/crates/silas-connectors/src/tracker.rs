use std::{
    collections::HashSet,
    path::{Path, PathBuf},
    sync::LazyLock,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use anyhow::{anyhow, bail, ensure, Context, Result};
use regex::Regex;
use serde::Deserialize;
use serde_json::Value;

use crate::jobs::{canonical_url, http_client, json_request, posting_identity, role_key, Job};

pub fn parse_csv(text: &str) -> Result<Vec<Vec<String>>> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let mut rows = Vec::new();
    let mut row = Vec::new();
    let mut field = String::new();
    let mut quoted = false;
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '"' {
            if quoted && chars.peek() == Some(&'"') {
                field.push('"');
                chars.next();
            } else if quoted || field.is_empty() {
                quoted = !quoted;
            } else {
                bail!("Unexpected quote in tracker CSV");
            }
        } else if !quoted && matches!(c, ',' | '\n' | '\r') {
            row.push(std::mem::take(&mut field));
            if c != ',' {
                rows.push(std::mem::take(&mut row));
                if c == '\r' && chars.peek() == Some(&'\n') {
                    chars.next();
                }
            }
        } else {
            field.push(c);
        }
    }
    ensure!(!quoted, "Unclosed quote in tracker CSV");
    if !row.is_empty() || !field.is_empty() {
        row.push(field);
        rows.push(row);
    }
    Ok(rows)
}

/// Applications already made, used to skip jobs that were applied for before.
#[derive(Debug, Default)]
pub struct Tracker {
    pub count: usize,
    pub blocked: usize,
    roles: HashSet<String>,
    refs: HashSet<String>,
    links: HashSet<String>,
    postings: HashSet<String>,
    excluded: Option<Box<Tracker>>,
    /// When the local copy was written, for a tracker read from a copy of a Google Sheet.
    pub copied: Option<SystemTime>,
}

impl Tracker {
    pub fn has(&self, job: &Job) -> bool {
        let posting = posting_identity(&job.url);
        self.links.contains(&job.url)
            || self.postings.contains(&posting)
            || self.roles.contains(&role_key(&job.company, &job.title))
            || self.refs.contains(&role_key(&job.company, &job.reference))
            || self.excluded.as_ref().is_some_and(|e| e.has(job))
    }
}

impl Tracker {
    /// The chat message confirming a connected tracker.
    pub fn summary(&self) -> String {
        let blocked = if self.blocked > 0 { format!(" {} blocked vacancy rows also indexed.", self.blocked) } else { String::new() };
        format!("Tracker connected. {} application rows.{blocked}", self.count)
    }

    /// The summary for a bot, which says when a local copy may be behind the live tracker.
    pub fn report(&self) -> String {
        let Some(at) = self.copied else { return self.summary() };
        let date = chrono::DateTime::<chrono::Local>::from(at).format("%-d %B %Y");
        format!(
            "{} These rows are a local copy saved on {date}: applications after that are only in the live tracker. Search memory for its link, or ask the bot that keeps it.",
            self.summary()
        )
    }
}

/// Indexes tracker rows whose first row holds the Company, Role title, Job ref and Apply URL
/// headings (in any order and case).
pub fn tracker_index(rows: &[Vec<String>]) -> Result<Tracker> {
    let (headers, entries) = rows.split_first().map(|(h, e)| (h.as_slice(), e)).unwrap_or((&[], &[]));
    let columns: Vec<String> = headers.iter().map(|h| h.trim().to_lowercase()).collect();
    let find = |name: &str| columns.iter().position(|c| c == name);
    let (Some(company), Some(title), Some(reference), Some(link)) =
        (find("company"), find("role title"), find("job ref"), find("apply url"))
    else {
        bail!("Tracker needs Company, Role title, Job ref and Apply URL columns");
    };
    let mut tracker = Tracker::default();
    let empty = String::new();
    for row in entries {
        let cell = |i: usize| row.get(i).unwrap_or(&empty);
        if !cell(company).is_empty() && !cell(title).is_empty() {
            tracker.roles.insert(role_key(cell(company), cell(title)));
        }
        if !cell(company).is_empty() && !cell(reference).is_empty() {
            tracker.refs.insert(role_key(cell(company), cell(reference)));
        }
        let url = canonical_url(cell(link));
        let posting = posting_identity(&url);
        if !url.is_empty() {
            tracker.links.insert(url);
        }
        if !posting.is_empty() {
            tracker.postings.insert(posting);
        }
        if !cell(company).is_empty() || !cell(title).is_empty() || !cell(link).is_empty() {
            tracker.count += 1;
        }
    }
    Ok(tracker)
}

/// The text of a JSON cell, empty for values JavaScript treats as false.
fn cell_text(value: &Value) -> String {
    match value {
        Value::String(s) => s.clone(),
        Value::Bool(true) => "true".into(),
        Value::Number(n) if n.as_f64() != Some(0.0) => n.to_string(),
        Value::Array(_) | Value::Object(_) => value.to_string(),
        _ => String::new(),
    }
}

fn json_rows(value: &Value) -> Option<Vec<Vec<String>>> {
    value
        .as_array()?
        .iter()
        .map(|row| row.as_array().map(|cells| cells.iter().map(cell_text).collect()))
        .collect()
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct TrackerConfig {
    pub mode: String,
    pub file: String,
    #[serde(default)]
    pub spreadsheet: Option<String>,
    #[serde(default)]
    pub tab: Option<String>,
}

struct Workspace {
    root: PathBuf,
}

impl Workspace {
    fn inside(&self, file: &str) -> Result<PathBuf> {
        let path = match std::fs::canonicalize(self.root.join(file)) {
            Ok(path) => path,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                let name = Path::new(file).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "file".into());
                bail!("Missing {name}. Select the workspace containing tracker.csv or a configured job-agent tracker.");
            }
            Err(e) => return Err(e.into()),
        };
        ensure!(path.starts_with(&self.root) && path.is_file(), "Tracker file must be inside the selected workspace.");
        Ok(path)
    }

    fn snapshot(&self, name: &str) -> Result<Option<Value>> {
        if !self.root.join(name).exists() {
            return Ok(None);
        }
        let text = std::fs::read_to_string(self.inside(name)?)?;
        Ok(Some(serde_json::from_str(text.strip_prefix('\u{feff}').unwrap_or(&text)).with_context(|| format!("Invalid {name}"))?))
    }
}

/// The application tracker of a job-search folder: `applications.json` (plus blocked rows of
/// `vacancy-tracker.json`), or the CSV or Google Sheet named in `config.json`, or `tracker.csv`.
pub async fn workspace_tracker(folder: &Path) -> Result<Tracker> {
    ensure!(folder.is_absolute(), "Select the full path to your job-search folder.");
    let root = std::fs::canonicalize(folder).context("Open the job-search folder")?;
    let workspace = Workspace { root };
    if let Some(applications) = workspace.snapshot("applications.json")? {
        let rows = json_rows(applications.get("rows").unwrap_or(&Value::Null)).ok_or_else(|| anyhow!("Invalid applications.json rows."))?;
        let headers = json_rows(&Value::Array(vec![applications.get("headers").cloned().unwrap_or(Value::Array(vec![]))])).unwrap_or_default();
        let mut applied = tracker_index(&[headers, rows].concat())?;
        applied.copied = std::fs::metadata(workspace.root.join("applications.json")).and_then(|m| m.modified()).ok();
        let Some(vacancies) = workspace.snapshot("vacancy-tracker.json")? else { return Ok(applied) };
        let headers: Vec<String> = vacancies.get("headers").and_then(Value::as_array).map(|h| h.iter().map(cell_text).collect()).unwrap_or_default();
        let columns: Option<Vec<usize>> = ["Employer", "Role", "Job ref", "URL", "Block re-apply"].iter().map(|h| headers.iter().position(|x| x == h)).collect();
        let rows = json_rows(vacancies.get("rows").unwrap_or(&Value::Null));
        let (Some(columns), Some(rows)) = (columns, rows) else { bail!("Invalid vacancy-tracker.json columns or rows.") };
        static BLOCK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^(true|yes|1)$").unwrap());
        let mut blocked = vec![["Company", "Role title", "Job ref", "Apply URL"].map(String::from).to_vec()];
        blocked.extend(
            rows.iter()
                .filter(|row| BLOCK.is_match(row.get(columns[4]).map(String::as_str).unwrap_or("")))
                .map(|row| columns[..4].iter().map(|&i| row.get(i).cloned().unwrap_or_default()).collect()),
        );
        let excluded = tracker_index(&blocked)?;
        applied.blocked = excluded.count;
        applied.excluded = Some(Box::new(excluded));
        return Ok(applied);
    }
    let config: Option<Value> = workspace.snapshot("config.json")?;
    let tracker = match config.as_ref().and_then(|c| c.get("tracker")) {
        Some(value) => TrackerConfig::deserialize(value).map_err(|_| anyhow!("Expected a CSV or Sheets tracker configuration."))?,
        None => TrackerConfig { mode: "csv".into(), file: "tracker.csv".into(), ..Default::default() },
    };
    ensure!(matches!(tracker.mode.as_str(), "csv" | "sheets"), "Expected a CSV or Sheets tracker configuration.");
    let file = workspace.inside(&tracker.file)?;
    read_tracker(&TrackerConfig { file: file.to_string_lossy().into_owned(), ..tracker }, &workspace.root, &Google::default()).await
}

/// Google endpoints, replaceable in tests.
#[derive(Clone, Debug)]
pub struct Google {
    pub token_url: String,
    pub sheets_url: String,
}

impl Default for Google {
    fn default() -> Self {
        Self { token_url: "https://oauth2.googleapis.com/token".into(), sheets_url: "https://sheets.googleapis.com/v4/spreadsheets/".into() }
    }
}

#[derive(Deserialize)]
struct ServiceAccount {
    #[serde(rename = "type", default)]
    kind: String,
    #[serde(default)]
    client_email: String,
    #[serde(default)]
    private_key: String,
}

async fn tracker_token(client: &reqwest::Client, credentials: &ServiceAccount, google: &Google) -> Result<String> {
    ensure!(
        credentials.kind == "service_account" && !credentials.client_email.is_empty() && !credentials.private_key.is_empty(),
        "Tracker credential file must contain a Google service account key"
    );
    #[derive(serde::Serialize)]
    struct Claims<'a> {
        iss: &'a str,
        scope: &'a str,
        aud: &'a str,
        iat: u64,
        exp: u64,
    }
    let issued = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    let claims = Claims {
        iss: &credentials.client_email,
        scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
        aud: &google.token_url,
        iat: issued,
        exp: issued + 3600,
    };
    let key = jsonwebtoken::EncodingKey::from_rsa_pem(credentials.private_key.as_bytes()).context("Read the service account private key")?;
    let assertion = jsonwebtoken::encode(&jsonwebtoken::Header::new(jsonwebtoken::Algorithm::RS256), &claims, &key)?;
    let token = json_request(
        client.post(&google.token_url).form(&[("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer"), ("assertion", &assertion)]),
        Duration::from_secs(15),
    )
    .await?;
    token
        .get("access_token")
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty())
        .map(str::to_owned)
        .ok_or_else(|| anyhow!("Google did not return a tracker access token"))
}

/// The spreadsheet id in a Google Sheet URL or a bare id.
pub fn spreadsheet_id(locator: &str) -> Option<String> {
    static BARE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^([\w-]+)$").unwrap());
    static LINK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^https://docs\.google\.com/spreadsheets/d/([\w-]+)(?:[/?#]|$)").unwrap());
    let locator = locator.trim();
    BARE.captures(locator).or_else(|| LINK.captures(locator)).map(|c| c[1].to_owned()).filter(|id| id.is_ascii())
}

/// Reads a CSV tracker, or the Applications tab (columns C to G) of a Google Sheet with a service
/// account key file. `file` is resolved against `directory`.
pub async fn read_tracker(tracker: &TrackerConfig, directory: &Path, google: &Google) -> Result<Tracker> {
    if tracker.mode == "csv" {
        let text = tokio::fs::read_to_string(directory.join(&tracker.file)).await?;
        return tracker_index(&parse_csv(&text)?);
    }
    let id = spreadsheet_id(tracker.spreadsheet.as_deref().unwrap_or(""));
    let (true, Some(id)) = (tracker.mode == "sheets", id) else {
        bail!("Set tracker.spreadsheet to your existing Google Sheet URL or ID, or select CSV mode");
    };
    let credentials: ServiceAccount = serde_json::from_str(&tokio::fs::read_to_string(directory.join(&tracker.file)).await?)?;
    let client = http_client();
    let token = tracker_token(&client, &credentials, google).await?;
    let tab = tracker.tab.as_deref().unwrap_or("Applications").replace('\'', "''");
    let request = client
        .get(format!("{}{id}", google.sheets_url))
        .query(&[("ranges", format!("'{tab}'!C:G").as_str()), ("fields", "sheets(data(rowData(values(formattedValue,hyperlink))))")])
        .bearer_auth(token);
    let sheet = json_request(request, Duration::from_secs(15)).await?;
    let rows = sheet
        .pointer("/sheets/0/data/0/rowData")
        .and_then(Value::as_array)
        .ok_or_else(|| anyhow!("Applications tracker range is unavailable"))?;
    let rows: Vec<Vec<String>> = rows
        .iter()
        .map(|row| {
            row.get("values")
                .and_then(Value::as_array)
                .map(|cells| {
                    cells
                        .iter()
                        .enumerate()
                        .map(|(i, cell)| {
                            let value = if i == 4 { cell.get("hyperlink").filter(|v| !v.is_null()).or(cell.get("formattedValue")) } else { cell.get("formattedValue") };
                            value.map(cell_text).unwrap_or_default()
                        })
                        .collect()
                })
                .unwrap_or_default()
        })
        .collect();
    tracker_index(&rows)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::jobs::shortlist;
    use crate::gmail::MailMessage;
    use serde_json::json;

    const TEST_KEY: &str = include_str!("../tests/test_service_account_key.pem");
    const TEST_PUBLIC_KEY: &str = include_str!("../tests/test_service_account_public.pem");

    #[test]
    fn csv_handles_quotes_newlines_and_errors() {
        let rows = parse_csv("\u{feff}a,\"b,\"\"c\"\"\"\r\n\"multi\nline\",x\n\nlast").unwrap();
        assert_eq!(rows, vec![vec!["a", "b,\"c\""], vec!["multi\nline", "x"], vec![""], vec!["last"]]);
        assert_eq!(parse_csv("a,b\n").unwrap(), vec![vec!["a", "b"]]);
        assert!(parse_csv("a\"b").unwrap_err().to_string().contains("Unexpected quote"));
        assert!(parse_csv("\"open").unwrap_err().to_string().contains("Unclosed quote"));
    }

    fn job(company: &str, reference: &str) -> Job {
        Job {
            company: company.into(),
            title: "Data Analyst".into(),
            locations: "Sydney".into(),
            description: "Graduate opportunity".into(),
            reference: reference.into(),
            url: format!("https://example.com/{reference}"),
            ..Default::default()
        }
    }

    #[tokio::test]
    async fn tracker_combines_application_history_and_explicit_vacancy_blocks_and_keeps_eligible_leads() {
        let dir = tempfile::tempdir().unwrap();
        let file = |name: &str, value: Value| std::fs::write(dir.path().join(name), value.to_string()).unwrap();
        file("applications.json", json!({"headers":["Company","Role title","Job ref","Apply URL"],"rows":[["Past","Data Analyst","a","https://example.com/a"]]}));
        file("vacancy-tracker.json", json!({"headers":["Employer","Role","Job ref","URL","Block re-apply"],"rows":[
            ["Blocked","Data Analyst","b","https://example.com/b","TRUE"],["Lead","Data Analyst","c","https://example.com/c",false]]}));
        let tracker = workspace_tracker(dir.path()).await.unwrap();
        let all = [job("Past", "a"), job("Blocked", "b"), job("Lead", "c"), job("Lead", "c"), job("Other", "d")];
        let mail = [MailMessage { subject: "Your application to Other for Data Analyst".into(), from: "recruitment".into() }];
        let kept: Vec<_> = shortlist(&all, &tracker, &mail).into_iter().map(|j| j.job.company).collect();
        assert_eq!(kept, ["Lead"]);
        assert_eq!((tracker.count, tracker.blocked), (1, 1));
        assert_eq!(tracker.summary(), "Tracker connected. 1 application rows. 1 blocked vacancy rows also indexed.");
        assert!(tracker.report().contains("local copy saved on"), "{}", tracker.report());
    }

    #[tokio::test]
    async fn missing_tracker_fails_before_any_roles_can_be_presented_as_duplicate_checked() {
        let dir = tempfile::tempdir().unwrap();
        let error = workspace_tracker(dir.path()).await.unwrap_err().to_string();
        assert!(error.starts_with("Missing tracker.csv."), "{error}");
        assert!(workspace_tracker(Path::new("relative")).await.is_err());
    }

    #[tokio::test]
    async fn csv_tracker_from_config_must_stay_inside_the_workspace() {
        let dir = tempfile::tempdir().unwrap();
        let outside = tempfile::tempdir().unwrap();
        std::fs::write(outside.path().join("t.csv"), "Company,Role title,Job ref,Apply URL\n").unwrap();
        let config = json!({"tracker":{"mode":"csv","file":outside.path().join("t.csv")}});
        std::fs::write(dir.path().join("config.json"), config.to_string()).unwrap();
        let error = workspace_tracker(dir.path()).await.unwrap_err().to_string();
        assert!(error.contains("inside the selected workspace"), "{error}");
        std::fs::write(dir.path().join("mine.csv"), "Apply URL,Company,Job ref,Role title\nhttps://boards.greenhouse.io/x/jobs/7,X,r1,Dev\n").unwrap();
        std::fs::write(dir.path().join("config.json"), json!({"tracker":{"mode":"csv","file":"mine.csv"}}).to_string()).unwrap();
        let tracker = workspace_tracker(dir.path()).await.unwrap();
        assert_eq!(tracker.count, 1);
        let other = Job { company: "Y".into(), title: "Z".into(), url: "https://job-boards.greenhouse.io/x/jobs/7/apply".into(), ..Default::default() };
        assert!(tracker.has(&Job { url: crate::jobs::canonical_url(&other.url), ..other }));
        assert!(tracker.has(&Job { company: "x".into(), reference: "R1".into(), ..Default::default() }));
    }

    #[test]
    fn spreadsheet_ids_come_from_links_or_bare_ids() {
        assert_eq!(spreadsheet_id("https://docs.google.com/spreadsheets/d/abc-123_X/edit#gid=0").as_deref(), Some("abc-123_X"));
        assert_eq!(spreadsheet_id(" abc "), Some("abc".into()));
        assert_eq!(spreadsheet_id("https://evil.example/spreadsheets/d/abc"), None);
    }

    #[tokio::test]
    async fn sheet_tracker_signs_a_service_account_token_and_reads_hyperlinks() {
        let dir = tempfile::tempdir().unwrap();
        let key = json!({"type":"service_account","client_email":"bot@project.iam.gserviceaccount.com","private_key":TEST_KEY});
        std::fs::write(dir.path().join("key.json"), key.to_string()).unwrap();
        let base = crate::test_http::serve(|req| {
            if req.target == "/token" {
                assert_eq!(req.method, "POST");
                let form: std::collections::HashMap<String, String> = url::form_urlencoded::parse(req.body.as_bytes()).into_owned().collect();
                assert_eq!(form["grant_type"], "urn:ietf:params:oauth:grant-type:jwt-bearer");
                let mut validation = jsonwebtoken::Validation::new(jsonwebtoken::Algorithm::RS256);
                validation.validate_aud = false;
                let decoded = jsonwebtoken::decode::<Value>(
                    &form["assertion"],
                    &jsonwebtoken::DecodingKey::from_rsa_pem(TEST_PUBLIC_KEY.as_bytes()).unwrap(),
                    &validation,
                )
                .expect("valid RS256 signature");
                assert_eq!(decoded.claims["iss"], "bot@project.iam.gserviceaccount.com");
                assert_eq!(decoded.claims["scope"], "https://www.googleapis.com/auth/spreadsheets.readonly");
                assert!(decoded.claims["aud"].as_str().unwrap().ends_with("/token"));
                return (200, json!({"access_token":"sheet-token"}).to_string());
            }
            assert!(req.target.starts_with("/sheets/sheet-id?ranges=%27My+Tab%27%21C%3AG"), "{}", req.target);
            assert!(req.headers.to_lowercase().contains("authorization: bearer sheet-token"));
            let row = |cells: Value| json!({"values": cells});
            (200, json!({"sheets":[{"data":[{"rowData":[
                row(json!([{"formattedValue":"Company"},{"formattedValue":"Role title"},{"formattedValue":"Job ref"},{"formattedValue":"Notes"},{"formattedValue":"Apply URL"}])),
                row(json!([{"formattedValue":"Acme"},{"formattedValue":"Data Analyst"},{},{},{"formattedValue":"Apply","hyperlink":"https://example.com/linked"}])),
                {}
            ]}]}]}).to_string())
        })
        .await;
        let google = Google { token_url: format!("{base}/token"), sheets_url: format!("{base}/sheets/") };
        let config = TrackerConfig { mode: "sheets".into(), file: "key.json".into(), spreadsheet: Some("https://docs.google.com/spreadsheets/d/sheet-id/edit".into()), tab: Some("My Tab".into()) };
        let tracker = read_tracker(&config, dir.path(), &google).await.unwrap();
        assert_eq!(tracker.count, 1);
        assert!(tracker.has(&Job { url: "https://example.com/linked".into(), ..Default::default() }));
        let bad = TrackerConfig { spreadsheet: Some("nope nope".into()), ..config };
        assert!(read_tracker(&bad, dir.path(), &google).await.unwrap_err().to_string().contains("Set tracker.spreadsheet"));
    }
}
