use std::{
    collections::HashSet,
    path::Path,
    sync::LazyLock,
    time::Duration,
};

use anyhow::{anyhow, bail, Result};
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use url::Url;

use crate::{
    gmail::{self, MailMessage, MailSearch},
    tracker::{self, Tracker},
};

/// Builds a regex with the meaning the same pattern has in JavaScript with the `i` flag:
/// `\b` and `\d` are ASCII-only there.
pub(crate) fn js_regex(pattern: &str) -> Regex {
    let pattern = pattern.replace(r"\b", r"(?-u:\b)").replace(r"\d", "[0-9]");
    Regex::new(&format!("(?i){pattern}")).expect("valid pattern")
}

static FAMILIES: LazyLock<[(&str, Regex); 3]> = LazyLock::new(|| {
    [
        ("Data", js_regex(r"\b(data (analyst|engineer|scientist|intern|graduate)|data (engineering|analytics|science) (intern|graduate)|analytics? (engineer|analyst)|bi (analyst|developer)|business intelligence (analyst|developer))\b")),
        ("AI", js_regex(r"\b((ai|ml|machine learning|llm) (software )?(engineer|developer|analyst)|applied ai|forward[- ]deployed engineer|ai (intern|graduate)|software (engineer|developer)[\s(:,/–—-]+(?:(?:in|for)\s+)?(ai|ml|machine learning|llm))\b")),
        ("Software", js_regex(r"\b(software (engineer|developer|intern|graduate)|software engineering (intern|graduate)|((full[- ]?stack|back[- ]?end|front[- ]?end|platform) (software )?(engineer|developer))|developer (intern|graduate))\b")),
    ]
});
static SENIOR: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\b(senior|sr\.?|staff|principal|lead|manager|director|head|architect|vp)\b"));
static JUNIOR: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\b(junior|graduate|associate|entry[- ]level|intern(ship)?|early career|level (1|i))\b"));
static CITY: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\b(sydney|melbourne|brisbane|nsw|victoria|queensland|vic|qld)\b"));
static AUSTRALIA: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\b(australia|australian|au)\b"));
static REMOTE: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\bremote\b"));
static SYDNEY: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\bsydney\b"));
static PITCH: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\bpitch us a role\b"));
static MINIMUM_EXPERIENCE: LazyLock<Regex> = LazyLock::new(|| {
    js_regex(r"\b(\d{1,2})\s*(?:[-–]\s*\d{1,2})?\s*\+?\s*years?\s+(?:of\s+)?(?:(?:relevant|professional|commercial|industry|hands-on|practical|full[- ]time)\s+)*(?:experience|working|building)\b")
});
static UPPER_BOUND: LazyLock<Regex> = LazyLock::new(|| js_regex(r"\b(?:up to|less than|under|up to about)\s*$"));
static REQUIREMENT: LazyLock<Regex> = LazyLock::new(|| {
    js_regex(r"\b(?:citizenship|citizens only|permanent residency|permanent residents?|visa sponsorship|work rights|security clearance|closing date|applications close|apply by|application deadline)\b")
});

/// The longest prefix of `s` that is at most `units` UTF-16 code units long.
pub(crate) fn utf16_prefix(s: &str, units: usize) -> &str {
    let mut used = 0;
    for (at, c) in s.char_indices() {
        used += c.len_utf16();
        if used > units {
            return &s[..at];
        }
    }
    s
}

fn utf16_tail(s: &str, units: usize) -> &str {
    let mut used = 0;
    for (at, c) in s.char_indices().rev() {
        used += c.len_utf16();
        if used > units {
            return &s[at + c.len_utf8()..];
        }
    }
    s
}

fn decode_entities(text: &str) -> String {
    static ENTITY: LazyLock<Regex> = LazyLock::new(|| js_regex(r"&(#x[\da-f]+|#\d+|amp|lt|gt|nbsp|quot|apos);"));
    ENTITY
        .replace_all(text, |caps: &regex::Captures| {
            let entity = &caps[1];
            let code = if let Some(hex) = entity.strip_prefix("#x") {
                u32::from_str_radix(hex, 16).ok()
            } else {
                entity.strip_prefix('#').and_then(|d| d.parse::<u32>().ok())
            };
            if entity.starts_with('#') {
                if let Some(code) = code.filter(|c| *c > 0 && *c < 0x110000) {
                    return char::from_u32(code).unwrap_or('\u{fffd}').to_string();
                }
            }
            match entity {
                "amp" => "&",
                "lt" => "<",
                "gt" => ">",
                "nbsp" => " ",
                "quot" => "\"",
                "apos" => "'",
                _ => &caps[0],
            }
            .to_owned()
        })
        .into_owned()
}

/// Plain text of a job description that may contain HTML or entities.
pub fn clean_description(value: &str) -> String {
    static SCRIPT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?is)<script\b[^>]*>.*?</script>").unwrap());
    static STYLE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?is)<style\b[^>]*>.*?</style>").unwrap());
    static BLOCK: LazyLock<Regex> = LazyLock::new(|| js_regex(r"</?(?:p|div|li|ul|h[1-6]|br)\b[^>]*>"));
    static TAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<[^>]*>").unwrap());
    static SPACE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[^\S\n]+").unwrap());
    let text = decode_entities(utf16_prefix(value, 250_000));
    let text = remove_scripts_and_styles(&text, &SCRIPT, &STYLE);
    let text = BLOCK.replace_all(&text, "\n");
    let text = decode_entities(&TAG.replace_all(&text, " "));
    SPACE
        .replace_all(&text, " ")
        .split('\n')
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

// Elements are removed in document order, so a `<style>` inside a `<script>` (or the reverse)
// goes with its outer element.
fn remove_scripts_and_styles(text: &str, script: &Regex, style: &Regex) -> String {
    let mut out = String::with_capacity(text.len());
    let mut at = 0;
    loop {
        let next = [script.find_at(text, at), style.find_at(text, at)]
            .into_iter()
            .flatten()
            .min_by_key(|m| m.start());
        let Some(found) = next else { break };
        out.push_str(&text[at..found.start()]);
        at = found.end();
    }
    out.push_str(&text[at..]);
    out
}

/// An HTTPS posting URL without tracking parameters, fragment or trailing `/apply`, or empty.
pub fn canonical_url(value: &str) -> String {
    static DROP_PARAM: LazyLock<Regex> = LazyLock::new(|| js_regex(r"^(utm_.*|ref|source|trackingId|gh_src|embed|action)$"));
    static TRAILING: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"/apply/?$|/+$").unwrap());
    let Ok(mut url) = Url::parse(value) else { return String::new() };
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
        return String::new();
    }
    let Some(host) = url.host_str() else { return String::new() };
    let host = host.strip_prefix("www.").unwrap_or(host);
    let host = if host == "job-boards.greenhouse.io" { "boards.greenhouse.io" } else { host }.to_owned();
    if url.set_host(Some(&host)).is_err() {
        return String::new();
    }
    url.set_fragment(None);
    let path = TRAILING.replace_all(url.path(), "").into_owned();
    url.set_path(if path.is_empty() { "/" } else { &path });
    let mut pairs: Vec<(String, String)> = url
        .query_pairs()
        .filter(|(k, _)| !DROP_PARAM.is_match(k))
        .map(|(k, v)| (k.into_owned(), v.into_owned()))
        .collect();
    pairs.sort_by(|a, b| a.0.encode_utf16().cmp(b.0.encode_utf16()));
    if pairs.is_empty() {
        url.set_query(None);
    } else {
        let query = url::form_urlencoded::Serializer::new(String::new()).extend_pairs(&pairs).finish();
        url.set_query(Some(&query));
    }
    url.into()
}

/// A board-specific identity for a posting (Greenhouse job id, Ashby or Lever UUID), or empty.
pub fn posting_identity(value: &str) -> String {
    static GREENHOUSE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"/jobs/([0-9]+)$").unwrap());
    static UUID: LazyLock<Regex> = LazyLock::new(|| {
        js_regex(r"/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})$")
    });
    let canonical = canonical_url(value);
    let Ok(url) = Url::parse(&canonical) else { return String::new() };
    let host = url.host_str().unwrap_or("");
    let greenhouse = url.query_pairs().find(|(k, _)| k == "gh_jid").map(|(_, v)| v.into_owned()).or_else(|| {
        (host == "boards.greenhouse.io").then(|| GREENHOUSE.captures(url.path()).map(|c| c[1].to_owned())).flatten()
    });
    if let Some(id) = greenhouse.filter(|id| !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())) {
        return format!("greenhouse:{id}");
    }
    if host == "jobs.ashbyhq.com" || host == "jobs.lever.co" {
        if let Some(id) = UUID.captures(url.path()) {
            return format!("{host}:{}", id[1].to_lowercase());
        }
    }
    String::new()
}

pub(crate) fn normalize(value: &str) -> String {
    static OTHER: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[^a-z0-9]+").unwrap());
    OTHER.replace_all(&value.to_lowercase().replace('&', " and "), " ").trim().to_owned()
}

pub fn role_key(company: &str, title: &str) -> String {
    format!("{}|{}", normalize(company), normalize(title))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BoardType {
    Ashby,
    Greenhouse,
    Lever,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Board {
    pub company: String,
    #[serde(rename = "type")]
    pub kind: BoardType,
    pub slug: String,
}

impl Board {
    pub fn endpoint(&self) -> String {
        match self.kind {
            BoardType::Ashby => format!("https://api.ashbyhq.com/posting-api/job-board/{}", self.slug),
            BoardType::Greenhouse => format!("https://boards-api.greenhouse.io/v1/boards/{}/jobs?content=true", self.slug),
            BoardType::Lever => format!("https://api.lever.co/v0/postings/{}?mode=json", self.slug),
        }
    }
}

/// The employer boards shipped with the app.
pub fn boards() -> Vec<Board> {
    #[derive(Deserialize)]
    struct File {
        boards: Vec<Board>,
    }
    serde_json::from_str::<File>(include_str!("boards.json")).expect("valid boards.json").boards
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Job {
    pub key: String,
    pub title: String,
    pub locations: String,
    pub link: String,
    pub url: String,
    pub company: String,
    pub description: String,
    pub published: Option<String>,
    pub reference: String,
}

pub(crate) fn http_client() -> reqwest::Client {
    reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .expect("HTTP client")
}

pub(crate) async fn json_request(request: reqwest::RequestBuilder, timeout: Duration) -> Result<Value> {
    let response = request.timeout(timeout).send().await?;
    let status = response.status();
    if !status.is_success() {
        bail!("HTTP {}", status.as_u16());
    }
    Ok(response.json().await?)
}

fn present<'a>(item: &'a Value, key: &str) -> Option<&'a Value> {
    item.get(key).filter(|v| !v.is_null())
}

fn text<'a>(item: &'a Value, key: &str) -> Option<&'a str> {
    present(item, key).and_then(Value::as_str)
}

fn first_text<'a>(item: &'a Value, keys: &[&str]) -> Option<&'a str> {
    keys.iter().find_map(|k| present(item, k)).and_then(Value::as_str)
}

pub async fn read_board(client: &reqwest::Client, board: &Board) -> Result<Vec<Job>> {
    read_board_at(client, board, &board.endpoint()).await
}

pub async fn read_board_at(client: &reqwest::Client, board: &Board, endpoint: &str) -> Result<Vec<Job>> {
    let data = json_request(client.get(endpoint), Duration::from_secs(15)).await?;
    let postings = match board.kind {
        BoardType::Lever => data.as_array(),
        _ => data.get("jobs").and_then(Value::as_array),
    }
    .ok_or_else(|| anyhow!("Unexpected job board response"))?;
    Ok(postings.iter().filter(|item| item.get("isListed") != Some(&Value::Bool(false))).filter_map(|item| posting(board, item)).collect())
}

fn posting(board: &Board, item: &Value) -> Option<Job> {
    let (title, mut locations, link, description, published): (_, Vec<Option<&str>>, _, String, _) = match board.kind {
        BoardType::Ashby => {
            let mut locations = vec![text(item, "location")];
            if let Some(more) = item.get("secondaryLocations").and_then(Value::as_array) {
                locations.extend(more.iter().map(|x| text(x, "location")));
            }
            let description = first_text(item, &["descriptionPlain", "descriptionHtml"]).unwrap_or("").to_owned();
            (text(item, "title"), locations, first_text(item, &["applyUrl", "jobUrl"]), description, text(item, "publishedAt"))
        }
        BoardType::Greenhouse => {
            let location = item.get("location").and_then(|l| text(l, "name"));
            let description = text(item, "content").unwrap_or("").to_owned();
            (text(item, "title"), vec![location], text(item, "absolute_url"), description, text(item, "first_published"))
        }
        BoardType::Lever => {
            let categories = item.get("categories");
            let mut locations = vec![categories.and_then(|c| text(c, "location"))];
            if let Some(all) = categories.and_then(|c| c.get("allLocations")).and_then(Value::as_array) {
                locations.extend(all.iter().map(Value::as_str));
            }
            let mut parts = vec![first_text(item, &["descriptionPlain", "description"]).unwrap_or("")];
            if let Some(lists) = item.get("lists").and_then(Value::as_array) {
                parts.extend(lists.iter().map(|l| text(l, "content").unwrap_or("")));
            }
            (text(item, "text"), locations, first_text(item, &["applyUrl", "hostedUrl"]), parts.join("\n"), None)
        }
    };
    let title = title?.trim();
    let link = link?;
    let url = canonical_url(link);
    if title.is_empty() || url.is_empty() {
        return None;
    }
    let remote = item.get("isRemote") == Some(&Value::Bool(true))
        || item.get("workplaceType").and_then(Value::as_str).is_some_and(|w| w.eq_ignore_ascii_case("remote"));
    if remote && !locations.iter().any(|l| REMOTE.is_match(l.unwrap_or(""))) {
        locations.push(Some("Remote"));
    }
    let key: String = Sha256::digest(url.as_bytes()).iter().map(|b| format!("{b:02x}")).collect::<String>()[..16].to_owned();
    let published = published.filter(|p| valid_date(p)).map(|p| utf16_prefix(p, 10).to_owned());
    let reference = ["id", "requisition_id"]
        .iter()
        .find_map(|k| present(item, k))
        .map(|v| match v {
            Value::String(s) => s.clone(),
            other => other.to_string(),
        })
        .unwrap_or_default();
    Some(Job {
        key,
        title: title.to_owned(),
        locations: locations.into_iter().flatten().filter(|l| !l.is_empty()).collect::<Vec<_>>().join(" / "),
        link: link.to_owned(),
        url,
        company: board.company.clone(),
        description: clean_description(&description),
        published,
        reference,
    })
}

fn valid_date(value: &str) -> bool {
    static DATE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])").unwrap());
    DATE.is_match(value)
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Evidence {
    pub label: String,
    pub keywords: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct EvidenceMatch {
    #[serde(flatten)]
    pub evidence: Evidence,
    pub hits: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Evaluation {
    #[serde(flatten)]
    pub job: Job,
    pub family: &'static str,
    pub years: u32,
    #[serde(rename = "likelyJunior")]
    pub likely_junior: bool,
    pub score: i32,
    pub matches: Vec<EvidenceMatch>,
    pub requirements: Vec<String>,
}

/// Classifies a job for an early-career search in Sydney, Melbourne or Brisbane (or remote in
/// Australia). Returns `None` for roles outside the Data, AI and Software families, senior roles,
/// or roles asking for four or more years of experience.
pub fn evaluate(job: &Job, evidence: &[Evidence]) -> Option<Evaluation> {
    let subject = format!("{} {}", job.title, job.locations);
    if !CITY.is_match(&subject) && !(AUSTRALIA.is_match(&subject) && REMOTE.is_match(&subject)) {
        return None;
    }
    let family = FAMILIES.iter().find(|(_, p)| p.is_match(&job.title))?.0;
    if SENIOR.is_match(&job.title) || PITCH.is_match(&job.title) {
        return None;
    }
    let description = &job.description;
    let years = MINIMUM_EXPERIENCE
        .captures_iter(description)
        .filter(|c| {
            let start = c.get(0).unwrap().start();
            !UPPER_BOUND.is_match(utf16_tail(&description[..start], 50))
        })
        .filter_map(|c| c[1].parse::<u32>().ok())
        .max()
        .unwrap_or(0);
    let requirements = description
        .split('\n')
        .filter(|l| REQUIREMENT.is_match(l))
        .take(5)
        .map(|l| utf16_prefix(l, 380).to_owned())
        .collect();
    if years >= 4 {
        return None;
    }
    let content = format!(" {} ", normalize(&format!("{} {}", job.title, description)));
    let mut matches: Vec<EvidenceMatch> = evidence
        .iter()
        .map(|item| {
            let mut seen = HashSet::new();
            let hits = item
                .keywords
                .iter()
                .filter(|w| seen.insert(w.as_str()))
                .filter(|w| content.contains(&format!(" {} ", normalize(w))))
                .cloned()
                .collect();
            EvidenceMatch { evidence: item.clone(), hits }
        })
        .filter(|m: &EvidenceMatch| !m.hits.is_empty())
        .collect();
    matches.sort_by_key(|m| std::cmp::Reverse(m.hits.len()));
    matches.truncate(3);
    let likely_junior = JUNIOR.is_match(&job.title) || years == 1 || years == 2;
    let distinct_hits = matches.iter().flat_map(|m| m.hits.iter()).collect::<HashSet<_>>().len();
    let score = if likely_junior { 20 } else { 0 } + if SYDNEY.is_match(&subject) { 5 } else { 0 }
        + distinct_hits.min(12) as i32
        - if years == 3 { 8 } else { 0 };
    Some(Evaluation { job: job.clone(), family, years, likely_junior, score, matches, requirements })
}

fn mail_words(value: &str) -> String {
    static OTHER: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[^a-z0-9]+").unwrap());
    format!(" {} ", OTHER.replace_all(&value.to_lowercase(), " ").trim())
}

/// Matching roles, best first, without roles already tracked, confirmed by email or repeated.
pub fn shortlist(jobs: &[Job], tracker: &Tracker, messages: &[MailMessage]) -> Vec<Evaluation> {
    let mut evaluated: Vec<Evaluation> = jobs.iter().filter_map(|j| evaluate(j, &[])).collect();
    evaluated.sort_by_key(|e| std::cmp::Reverse(e.score));
    let mut seen = HashSet::new();
    let mut results = Vec::new();
    for job in evaluated {
        let role = role_key(&job.job.company, &job.job.title);
        let company = mail_words(&job.job.company);
        let title = mail_words(&job.job.title);
        let confirmed = messages.iter().any(|m| {
            mail_words(&format!("{} {}", m.subject, m.from)).contains(&company) && mail_words(&m.subject).contains(&title)
        });
        if tracker.has(&job.job) || confirmed || seen.contains(&role) || seen.contains(&job.job.url) {
            continue;
        }
        seen.insert(role);
        seen.insert(job.job.url.clone());
        results.push(job);
    }
    results
}

/// The chat message summarising a board scan.
pub fn scan_report(total_boards: usize, unavailable: &[String], tracker: &Tracker, inbox: Option<&MailSearch>, jobs: &[Evaluation]) -> String {
    let gmail = match inbox {
        Some(inbox) => format!("{} recent confirmation candidates checked (up to 100, past year).", inbox.messages.len()),
        None => "disconnected; confirmations were not checked.".to_owned(),
    };
    let mut parts = vec![format!(
        "Employer boards: {}/{}. Tracker: {} rows. Gmail: {gmail}",
        total_boards - unavailable.len(),
        total_boards,
        tracker.count
    )];
    if !unavailable.is_empty() {
        parts.push(format!("Unavailable: {}", unavailable.join(", ")));
    }
    parts.push(if jobs.is_empty() {
        "No matching roles found.".to_owned()
    } else {
        format!("Live board matches after duplicate checks: {}", jobs.len())
    });
    parts.extend(jobs.iter().take(20).map(|j| format!("{} — {} · {}\n{}", j.job.title, j.job.company, j.job.locations, j.job.url)));
    parts.join("\n\n")
}

/// Reads the tracker in `folder`, checks Gmail confirmations when connected, scans every
/// employer board and reports the remaining matches.
pub async fn scan(folder: &Path, gmail_auth: Option<&gmail::GmailAuth>) -> Result<String> {
    let boards = boards();
    let endpoints: Vec<String> = boards.iter().map(Board::endpoint).collect();
    let inbox = match gmail_auth {
        Some(auth) => Some(gmail::search_confirmations(auth).await?),
        None => None,
    };
    scan_with(folder, inbox, &boards, &endpoints).await
}

pub(crate) async fn scan_with(folder: &Path, inbox: Option<MailSearch>, boards: &[Board], endpoints: &[String]) -> Result<String> {
    Ok(collect(folder, inbox, boards, endpoints).await?.report())
}

/// One board scan: the remaining matches and what was checked to find them.
pub struct ScanResult {
    pub total_boards: usize,
    pub unavailable: Vec<String>,
    pub tracker: Tracker,
    pub inbox: Option<MailSearch>,
    pub found: Vec<Evaluation>,
}

impl ScanResult {
    pub fn report(&self) -> String {
        scan_report(self.total_boards, &self.unavailable, &self.tracker, self.inbox.as_ref(), &self.found)
    }
}

/// Reads the tracker in `folder` and every board at its endpoint, and shortlists the matches.
pub async fn collect(folder: &Path, inbox: Option<MailSearch>, boards: &[Board], endpoints: &[String]) -> Result<ScanResult> {
    let tracker = tracker::workspace_tracker(folder).await?;
    let client = http_client();
    let batches = futures_util::future::join_all(boards.iter().zip(endpoints).map(|(b, e)| read_board_at(&client, b, e))).await;
    let unavailable: Vec<String> =
        boards.iter().zip(&batches).filter(|(_, r)| r.is_err()).map(|(b, _)| b.company.clone()).collect();
    if unavailable.len() == boards.len() {
        bail!("All employer boards were unreachable. Try again when online.");
    }
    let jobs: Vec<Job> = batches.into_iter().flatten().flatten().collect();
    let messages = inbox.as_ref().map(|i| i.messages.as_slice()).unwrap_or(&[]);
    let found = shortlist(&jobs, &tracker, messages);
    Ok(ScanResult { total_boards: boards.len(), unavailable, tracker, inbox, found })
}

/// Whether a chat message asks for a job scan.
pub fn scan_request(value: &str) -> bool {
    matches!(
        value.trim().trim_end_matches(['.', '!']).to_ascii_lowercase().as_str(),
        "/jobscan" | "run job scan" | "run a job scan" | "run the job scan" | "run the full job scan" | "do a full job scan"
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn job(title: &str, locations: &str, description: &str) -> Job {
        Job { title: title.into(), locations: locations.into(), description: description.into(), company: "Acme".into(), url: "https://example.com/1".into(), ..Default::default() }
    }

    #[test]
    fn canonical_urls_drop_tracking_and_identify_postings() {
        assert_eq!(
            canonical_url("https://www.job-boards.greenhouse.io/acme/jobs/123/apply/?utm_source=x&b=2&a=1&gh_src=z#top"),
            "https://boards.greenhouse.io/acme/jobs/123?a=1&b=2"
        );
        assert_eq!(canonical_url("https://example.com"), "https://example.com/");
        assert_eq!(canonical_url("https://example.com/a///?ref=x"), "https://example.com/a");
        assert_eq!(canonical_url("http://example.com/a"), "");
        assert_eq!(canonical_url("https://user:pw@example.com/a"), "");
        assert_eq!(canonical_url("not a url"), "");
        assert_eq!(posting_identity("https://job-boards.greenhouse.io/acme/jobs/123"), "greenhouse:123");
        assert_eq!(posting_identity("https://acme.example/careers?gh_jid=987"), "greenhouse:987");
        assert_eq!(
            posting_identity("https://jobs.lever.co/acme/1A2B3C4D-1111-2222-3333-444455556666/apply"),
            "jobs.lever.co:1a2b3c4d-1111-2222-3333-444455556666"
        );
        assert_eq!(posting_identity("https://example.com/jobs/1"), "");
        assert_eq!(role_key(" R&D Co. ", "Data Analyst (Grad)"), "r and d co|data analyst grad");
    }

    #[test]
    fn descriptions_lose_markup_scripts_and_entities() {
        let html = "<p>Hello&nbsp;<b>world</b></p><script>alert(1)</script><STYLE>x{}</style><ul><li>One &amp;amp; two</li><li>&#x41;&#66;&bogus;</li></ul>";
        assert_eq!(clean_description(html), "Hello world\nOne & two\nAB&bogus;");
        assert_eq!(clean_description("&lt;p&gt;Escaped&lt;/p&gt;   text"), "Escaped\ntext");
    }

    #[test]
    fn classification_keeps_junior_australian_data_ai_and_software_roles() {
        let graduate = evaluate(&job("Graduate Data Analyst", "Sydney, NSW", "Visa sponsorship is not available\nGreat team"), &[]).unwrap();
        assert_eq!((graduate.family, graduate.likely_junior, graduate.score), ("Data", true, 25));
        assert_eq!(graduate.requirements, ["Visa sponsorship is not available"]);
        assert_eq!(evaluate(&job("Software Engineer - AI", "Melbourne", ""), &[]).unwrap().family, "AI");
        assert_eq!(evaluate(&job("Backend Engineer", "Brisbane", ""), &[]).unwrap().family, "Software");
        assert!(evaluate(&job("Software Engineer", "Australia (Remote)", ""), &[]).is_some());
        assert!(evaluate(&job("Software Engineer", "Australia", ""), &[]).is_none());
        assert!(evaluate(&job("Software Engineer", "London", ""), &[]).is_none());
        assert!(evaluate(&job("Senior Software Engineer", "Sydney", ""), &[]).is_none());
        assert!(evaluate(&job("Sr. Data Engineer", "Sydney", ""), &[]).is_none());
        assert!(evaluate(&job("Product Designer", "Sydney", ""), &[]).is_none());
        assert!(evaluate(&job("Software Engineer", "Sydney", "You have 5+ years of commercial experience"), &[]).is_none());
        assert_eq!(evaluate(&job("Software Engineer", "Sydney", "Up to 6 years experience"), &[]).unwrap().years, 0);
        let three = evaluate(&job("Software Engineer", "Melbourne", "3 years of experience"), &[]).unwrap();
        assert_eq!((three.years, three.score), (3, -8));
        let two = evaluate(&job("Software Engineer", "Melbourne", "1-2 years professional experience"), &[]).unwrap();
        assert!(two.likely_junior);
        let evidence = [Evidence { label: "SQL project".into(), keywords: vec!["sql".into(), "python".into(), "sql".into()] }];
        let matched = evaluate(&job("Data Analyst", "Melbourne", "SQL and Python daily"), &evidence).unwrap();
        assert_eq!(matched.matches[0].hits, ["sql", "python"]);
        assert_eq!(matched.score, 2);
    }

    #[test]
    fn shipped_boards_are_embedded() {
        let boards = boards();
        assert_eq!(boards.len(), 14);
        assert_eq!(boards[10].kind, BoardType::Lever);
        assert_eq!(boards[0].endpoint(), "https://api.ashbyhq.com/posting-api/job-board/lorikeet");
    }

    #[tokio::test]
    async fn boards_are_read_from_each_api_shape() {
        let base = crate::test_http::serve(|req| {
            let body = match req.target.as_str() {
                "/ashby" => json!({"jobs":[
                    {"id":"a1","title":" Data Analyst ","location":"Sydney","secondaryLocations":[{"location":"Melbourne"}],"applyUrl":"https://jobs.ashbyhq.com/acme/0e1f/apply?utm_source=x","descriptionHtml":"<p>Hi</p>","publishedAt":"2026-01-02T03:04:05Z","isRemote":true},
                    {"id":"a2","title":"Hidden","isListed":false,"applyUrl":"https://example.com/2"},
                    {"id":"a3","title":"No link"}]}),
                "/greenhouse" => json!({"jobs":[{"id":42,"title":"Software Engineer","location":{"name":"Brisbane"},"absolute_url":"https://job-boards.greenhouse.io/acme/jobs/42","content":"&lt;p&gt;Body&lt;/p&gt;","first_published":"not a date"}]}),
                "/lever" => json!([{"id":"l1","text":"ML Engineer","categories":{"location":"Sydney","allLocations":["Sydney","Remote"]},"hostedUrl":"https://jobs.lever.co/acme/l1","descriptionPlain":"Intro","lists":[{"content":"<li>One</li>"}],"workplaceType":"remote"}]),
                _ => return (404, String::new()),
            };
            (200, body.to_string())
        })
        .await;
        let client = http_client();
        let board = |kind| Board { company: "Acme".into(), kind, slug: "acme".into() };
        let ashby = read_board_at(&client, &board(BoardType::Ashby), &format!("{base}/ashby")).await.unwrap();
        assert_eq!(ashby.len(), 1);
        assert_eq!(ashby[0].title, "Data Analyst");
        assert_eq!(ashby[0].locations, "Sydney / Melbourne / Remote");
        assert_eq!(ashby[0].url, "https://jobs.ashbyhq.com/acme/0e1f");
        assert_eq!(ashby[0].published.as_deref(), Some("2026-01-02"));
        assert_eq!(ashby[0].description, "Hi");
        assert_eq!(ashby[0].key.len(), 16);
        let greenhouse = read_board_at(&client, &board(BoardType::Greenhouse), &format!("{base}/greenhouse")).await.unwrap();
        assert_eq!((greenhouse[0].reference.as_str(), greenhouse[0].description.as_str(), greenhouse[0].published.clone()), ("42", "Body", None));
        assert_eq!(greenhouse[0].url, "https://boards.greenhouse.io/acme/jobs/42");
        let lever = read_board_at(&client, &board(BoardType::Lever), &format!("{base}/lever")).await.unwrap();
        assert_eq!((lever[0].locations.as_str(), lever[0].description.as_str()), ("Sydney / Sydney / Remote", "Intro\nOne"));
        let missing = read_board_at(&client, &board(BoardType::Lever), &format!("{base}/missing")).await.unwrap_err();
        assert_eq!(missing.to_string(), "HTTP 404");
    }

    #[test]
    fn scan_requests_are_recognised() {
        assert!(scan_request(" Run the job scan! "));
        assert!(scan_request("/jobscan"));
        assert!(!scan_request("run the job scan tomorrow"));
    }

    #[tokio::test]
    async fn scan_reports_coverage_and_skips_unreachable_boards() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("tracker.csv"), "Company,Role title,Job ref,Apply URL\nAcme,Data Analyst,,\n").unwrap();
        let base = crate::test_http::serve(|req| match req.target.as_str() {
            "/good" => (200, json!({"jobs":[
                {"id":"1","title":"Data Analyst","location":"Sydney","applyUrl":"https://example.com/1"},
                {"id":"2","title":"Graduate Software Engineer","location":"Sydney","applyUrl":"https://example.com/2"}]}).to_string()),
            _ => (500, String::new()),
        })
        .await;
        let boards = [
            Board { company: "Acme".into(), kind: BoardType::Ashby, slug: "a".into() },
            Board { company: "Down".into(), kind: BoardType::Ashby, slug: "b".into() },
        ];
        let endpoints = [format!("{base}/good"), format!("{base}/bad")];
        let text = scan_with(dir.path(), None, &boards, &endpoints).await.unwrap();
        assert_eq!(
            text,
            "Employer boards: 1/2. Tracker: 1 rows. Gmail: disconnected; confirmations were not checked.\n\nUnavailable: Down\n\nLive board matches after duplicate checks: 1\n\nGraduate Software Engineer — Acme · Sydney\nhttps://example.com/2"
        );
        let error = scan_with(dir.path(), None, &boards[1..], &endpoints[1..]).await.unwrap_err();
        assert!(error.to_string().contains("All employer boards were unreachable"));
    }
}
