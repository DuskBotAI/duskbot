use std::{collections::HashMap, sync::{Arc, LazyLock}, time::Duration};

use anyhow::{anyhow, bail, ensure, Result};
use base64::Engine as _;
use regex::Regex;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};

use crate::gmail::{MailMessage, MailSearch};

const TIMEOUT: Duration = Duration::from_secs(20);

/// A Gmail address with a Google app password, used over IMAP.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AppPassword {
    pub email: String,
    #[serde(rename = "appPassword")]
    pub app_password: String,
}

impl std::fmt::Debug for AppPassword {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AppPassword").field("email", &self.email).finish_non_exhaustive()
    }
}

impl AppPassword {
    /// The address trimmed and the app password without the spaces Google shows in it.
    pub fn normalized(&self) -> Self {
        Self { email: self.email.trim().to_owned(), app_password: self.app_password.split_whitespace().collect() }
    }
}

/// An IMAP quoted string. Security invariant: a line break would end the command, and the rest of a bot's search
/// would run as commands that change the mailbox, so control characters become spaces.
fn quote(value: &str) -> String {
    let mut out = String::from("\"");
    for c in value.chars().map(|c| if c.is_control() { ' ' } else { c }) {
        if c == '\\' || c == '"' {
            out.push('\\');
        }
        out.push(c);
    }
    out.push('"');
    out
}

/// Decodes RFC 2047 encoded words in a header value.
pub fn decode_header(value: &str) -> String {
    static WORD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)=\?([^?]+)\?([bq])\?([^?]*)\?=").unwrap());
    static GAP: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\s+=\?").unwrap());
    let mut out = String::new();
    let mut at = 0;
    while let Some(caps) = WORD.captures_at(value, at) {
        let whole = caps.get(0).unwrap();
        out.push_str(&value[at..whole.start()]);
        out.push_str(&decode_word(&caps[1], &caps[2], &caps[3]).unwrap_or_else(|| whole.as_str().to_owned()));
        at = whole.end();
        if let Some(gap) = GAP.find(&value[at..]) {
            at += gap.end() - 2;
        }
    }
    out.push_str(&value[at..]);
    out.trim().to_owned()
}

fn decode_word(charset: &str, kind: &str, body: &str) -> Option<String> {
    let encoding = encoding_rs::Encoding::for_label(charset.as_bytes())?;
    let bytes = if kind.eq_ignore_ascii_case("b") {
        let engine = base64::engine::GeneralPurpose::new(
            &base64::alphabet::STANDARD,
            base64::engine::GeneralPurposeConfig::new().with_decode_padding_mode(base64::engine::DecodePaddingMode::Indifferent),
        );
        engine.decode(body).ok()?
    } else {
        let body = body.as_bytes();
        let mut bytes = Vec::with_capacity(body.len());
        let mut i = 0;
        while i < body.len() {
            match body[i] {
                b'_' => bytes.push(b' '),
                b'=' if i + 2 < body.len() && body[i + 1].is_ascii_hexdigit() && body[i + 2].is_ascii_hexdigit() => {
                    bytes.push(u8::from_str_radix(std::str::from_utf8(&body[i + 1..i + 3]).ok()?, 16).ok()?);
                    i += 2;
                }
                b => bytes.push(b),
            }
            i += 1;
        }
        bytes
    };
    Some(encoding.decode_without_bom_handling(&bytes).0.into_owned())
}

fn headers(block: &str) -> HashMap<String, String> {
    static FOLD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\r?\n[ \t]+").unwrap());
    let unfolded = FOLD.replace_all(block, " ");
    let mut found = HashMap::new();
    for line in unfolded.split('\n').map(|l| l.strip_suffix('\r').unwrap_or(l)) {
        if let Some(at) = line.find(':').filter(|&at| at > 0) {
            found.insert(line[..at].to_lowercase(), decode_header(&line[at + 1..]));
        }
    }
    found
}

struct Response {
    text: String,
    literals: Vec<Vec<u8>>,
}

#[derive(Debug)]
struct Refused(String);

impl std::fmt::Display for Refused {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Refused {}

struct Session<S> {
    stream: S,
    buffer: Vec<u8>,
    tag: u32,
}

impl<S: AsyncRead + AsyncWrite + Unpin> Session<S> {
    fn take(&mut self) -> Option<Response> {
        let mut at = 0;
        let mut text = String::new();
        let mut literals = Vec::new();
        loop {
            let end = at + self.buffer[at..].windows(2).position(|w| w == b"\r\n")?;
            let line: String = self.buffer[at..end].iter().map(|&b| b as char).collect();
            text.push_str(&line);
            let size = line
                .strip_suffix('}')
                .and_then(|l| l.rsplit_once('{'))
                .map(|(_, n)| n)
                .filter(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
                .and_then(|n| n.parse::<usize>().ok());
            let Some(size) = size else {
                self.buffer.drain(..end + 2);
                return Some(Response { text, literals });
            };
            if self.buffer.len() < end + 2 + size {
                return None;
            }
            literals.push(self.buffer[end + 2..end + 2 + size].to_vec());
            at = end + 2 + size;
        }
    }

    async fn next(&mut self) -> Result<Response> {
        loop {
            if let Some(response) = self.take() {
                return Ok(response);
            }
            let mut chunk = [0u8; 8192];
            let read = tokio::time::timeout(TIMEOUT, self.stream.read(&mut chunk))
                .await
                .map_err(|_| anyhow!("Gmail did not answer in time. Check your connection and try again."))??;
            if read == 0 {
                bail!("Gmail closed the connection.");
            }
            self.buffer.extend_from_slice(&chunk[..read]);
        }
    }

    async fn command(&mut self, text: &str) -> Result<Vec<Response>> {
        self.tag += 1;
        let id = format!("A{}", self.tag);
        self.stream.write_all(format!("{id} {text}\r\n").as_bytes()).await?;
        self.stream.flush().await?;
        self.finish(&id, None).await
    }

    /// Sends `text` ending in a `{n}` literal header, then `data` once the server asks for it.
    async fn command_with_literal(&mut self, text: &str, data: &[u8]) -> Result<Vec<Response>> {
        self.tag += 1;
        let id = format!("A{}", self.tag);
        self.stream.write_all(format!("{id} {text} {{{}}}\r\n", data.len()).as_bytes()).await?;
        self.stream.flush().await?;
        self.finish(&id, Some(data)).await
    }

    async fn finish(&mut self, id: &str, mut literal: Option<&[u8]>) -> Result<Vec<Response>> {
        let prefix = format!("{id} ");
        let mut untagged = Vec::new();
        loop {
            let item = self.next().await?;
            if item.text.starts_with('+') {
                if let Some(data) = literal.take() {
                    self.stream.write_all(data).await?;
                    self.stream.write_all(b"\r\n").await?;
                    self.stream.flush().await?;
                }
                continue;
            }
            let Some(status) = item.text.strip_prefix(&prefix) else {
                untagged.push(item);
                continue;
            };
            if !status.get(..2).is_some_and(|s| s.eq_ignore_ascii_case("OK")) || status[2..].starts_with(|c: char| c.is_alphanumeric() || c == '_') {
                return Err(Refused(status.to_owned()).into());
            }
            return Ok(untagged);
        }
    }
}

async fn signed_in<S, T, F>(auth: &AppPassword, stream: S, run: F) -> Result<T>
where
    S: AsyncRead + AsyncWrite + Unpin,
    F: for<'a> FnOnce(&'a mut Session<S>) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<T>> + Send + 'a>>,
{
    let mut imap = Session { stream, buffer: Vec::new(), tag: 0 };
    let greeting = imap.next().await?;
    ensure!(starts_with_ignore_case(&greeting.text, "* OK") && !greeting.text[4..].starts_with(|c: char| c.is_alphanumeric()), "Gmail refused the connection.");
    let login = format!("LOGIN {} {}", quote(&auth.email), quote(&auth.app_password));
    if let Err(e) = imap.command(&login).await {
        if e.is::<Refused>() {
            bail!("Gmail refused the address or app password. Create a new app password and paste it again; your normal Google password does not work here.");
        }
        return Err(e);
    }
    let result = run(&mut imap).await?;
    let _ = imap.command("LOGOUT").await;
    Ok(result)
}

fn starts_with_ignore_case(text: &str, prefix: &str) -> bool {
    text.get(..prefix.len()).is_some_and(|s| s.eq_ignore_ascii_case(prefix))
}

fn validated(auth: &AppPassword) -> Result<AppPassword> {
    static ADDRESS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[^\s@]+@[^\s@]+$").unwrap());
    let auth = auth.normalized();
    ensure!(ADDRESS.is_match(&auth.email), "Type your full Gmail address.");
    ensure!(!auth.app_password.is_empty(), "Paste the 16-character app password from Google.");
    Ok(auth)
}

/// A mail server address; `tls` means TLS from the first byte (IMAPS 993, SMTPS 465).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MailServer {
    pub host: String,
    pub port: u16,
    pub tls: bool,
}

impl MailServer {
    pub fn gmail_imap() -> Self {
        Self { host: "imap.gmail.com".into(), port: 993, tls: true }
    }

    pub fn gmail_smtp() -> Self {
        Self { host: "smtp.gmail.com".into(), port: 465, tls: true }
    }
}

pub(crate) trait MailStream: AsyncRead + AsyncWrite + Unpin + Send {}
impl<T: AsyncRead + AsyncWrite + Unpin + Send> MailStream for T {}

pub(crate) async fn open(server: &MailServer) -> Result<Box<dyn MailStream>> {
    if server.tls {
        return Ok(Box::new(tls_stream(&server.host, server.port).await?));
    }
    let tcp = tokio::time::timeout(TIMEOUT, tokio::net::TcpStream::connect((server.host.as_str(), server.port)))
        .await
        .map_err(|_| anyhow!("The mail server did not answer in time."))??;
    Ok(Box::new(tcp))
}

async fn gmail_stream() -> Result<tokio_rustls::client::TlsStream<tokio::net::TcpStream>> {
    tls_stream("imap.gmail.com", 993).await
}

async fn tls_stream(host: &str, port: u16) -> Result<tokio_rustls::client::TlsStream<tokio::net::TcpStream>> {
    use tokio_rustls::rustls;
    let roots = rustls::RootCertStore { roots: webpki_roots::TLS_SERVER_ROOTS.to_vec() };
    // rustls 0.23.48 deprecates the ring provider for lacking post-quantum key exchange; ring is
    // the backend reqwest already links, and Gmail IMAP negotiates classic groups.
    #[allow(deprecated)]
    let provider = rustls::crypto::ring::default_provider();
    let config = rustls::ClientConfig::builder_with_provider(Arc::new(provider))
        .with_safe_default_protocol_versions()?
        .with_root_certificates(roots)
        .with_no_client_auth();
    let tcp = tokio::time::timeout(TIMEOUT, tokio::net::TcpStream::connect((host, port)))
        .await
        .map_err(|_| anyhow!("Gmail did not answer in time. Check your connection and try again."))??;
    let name = rustls::pki_types::ServerName::try_from(host.to_owned())?;
    Ok(tokio_rustls::TlsConnector::from(Arc::new(config)).connect(name, tcp).await?)
}

/// Signs in to Gmail over IMAP and returns the trimmed address.
pub async fn check_app_password(auth: &AppPassword) -> Result<String> {
    let auth = validated(auth)?;
    check_app_password_on(&auth, gmail_stream().await?).await
}

/// Searches all mail with a Gmail search query and returns the subject and sender of the newest
/// `limit` matches, newest first.
pub async fn search_mail(auth: &AppPassword, query: &str, limit: usize) -> Result<MailSearch> {
    let auth = validated(auth)?;
    search_mail_on(&auth, query, limit, gmail_stream().await?).await
}

async fn check_app_password_on<S: AsyncRead + AsyncWrite + Unpin + Send>(auth: &AppPassword, stream: S) -> Result<String> {
    let auth = validated(auth)?;
    let email = auth.email.clone();
    signed_in(&auth, stream, |_| Box::pin(async move { Ok(email) })).await
}

async fn search_mail_on<S: AsyncRead + AsyncWrite + Unpin + Send>(auth: &AppPassword, query: &str, limit: usize, stream: S) -> Result<MailSearch> {
    let auth = validated(auth)?;
    let query = query.to_owned();
    signed_in(&auth, stream, move |imap| Box::pin(async move { search(imap, &query, limit).await })).await
}

/// One message found by a search. `id` is Gmail's message id (hex), the same in IMAP and the API.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct MailSummary {
    pub id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub thread_id: String,
    pub date: String,
    pub from: String,
    pub subject: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub snippet: String,
}

static LIST: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"(?i)^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.+)$"#).unwrap());

/// Mailboxes as `(flags, quoted name)`.
async fn mailboxes<S: AsyncRead + AsyncWrite + Unpin>(imap: &mut Session<S>) -> Result<Vec<(String, String)>> {
    let boxes = imap.command(r#"LIST "" "*""#).await?;
    Ok(boxes.iter().filter_map(|b| LIST.captures(&b.text)).map(|m| (m[1].to_owned(), m[2].to_owned())).collect())
}

async fn special<S: AsyncRead + AsyncWrite + Unpin>(imap: &mut Session<S>, flag: &str, fallback: &str) -> Result<String> {
    let flag = Regex::new(&format!(r"(?i)\\{flag}(?-u:\b)")).expect("valid flag");
    Ok(mailboxes(imap).await?.into_iter().find(|(f, _)| flag.is_match(f)).map(|(_, n)| n).unwrap_or_else(|| fallback.to_owned()))
}

fn unquote(name: &str) -> String {
    name.strip_prefix('"').and_then(|n| n.strip_suffix('"')).map(|n| n.replace("\\\"", "\"").replace("\\\\", "\\")).unwrap_or_else(|| name.to_owned())
}

pub(crate) async fn summaries_on<S: AsyncRead + AsyncWrite + Unpin + Send>(auth: &AppPassword, query: &str, limit: usize, stream: S) -> Result<(Vec<MailSummary>, bool)> {
    static FETCH: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^\* ([0-9]+) FETCH(?-u:\b)").unwrap());
    static MSGID: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)X-GM-MSGID ([0-9]+)").unwrap());
    static THRID: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)X-GM-THRID ([0-9]+)").unwrap());
    let auth = validated(auth)?;
    let query = query.to_owned();
    signed_in(&auth, stream, move |imap| {
        Box::pin(async move {
            let all = special(imap, "All", "INBOX").await?;
            imap.command(&format!("EXAMINE {all}")).await?;
            let ids = search_ids(imap, &query).await?;
            let recent: Vec<u64> = ids[ids.len().saturating_sub(limit)..].iter().rev().copied().collect();
            if recent.is_empty() {
                return Ok((Vec::new(), false));
            }
            let list = recent.iter().map(u64::to_string).collect::<Vec<_>>().join(",");
            let fetched = imap.command(&format!("FETCH {list} (X-GM-MSGID X-GM-THRID BODY.PEEK[HEADER.FIELDS (SUBJECT FROM DATE)])")).await?;
            let mut by_sequence = HashMap::new();
            for item in fetched {
                let (Some(hit), Some(literal)) = (FETCH.captures(&item.text), item.literals.first()) else { continue };
                let h = headers(&String::from_utf8_lossy(literal));
                let hex = |re: &Regex| re.captures(&item.text).and_then(|c| c[1].parse::<u64>().ok()).map(|n| format!("{n:x}")).unwrap_or_default();
                let summary = MailSummary {
                    id: hex(&MSGID),
                    thread_id: hex(&THRID),
                    date: h.get("date").cloned().unwrap_or_default(),
                    from: h.get("from").cloned().unwrap_or_default(),
                    subject: h.get("subject").cloned().unwrap_or_default(),
                    snippet: String::new(),
                };
                if let Ok(sequence) = hit[1].parse::<u64>() {
                    by_sequence.insert(sequence, summary);
                }
            }
            Ok((recent.iter().filter_map(|id| by_sequence.remove(id)).collect(), ids.len() > limit))
        })
    })
    .await
}

async fn search_ids<S: AsyncRead + AsyncWrite + Unpin>(imap: &mut Session<S>, query: &str) -> Result<Vec<u64>> {
    let found = imap.command(&format!("SEARCH X-GM-RAW {}", quote(query))).await?;
    Ok(numbers_after(&found, "* SEARCH"))
}

fn numbers_after(responses: &[Response], prefix: &str) -> Vec<u64> {
    responses
        .iter()
        .filter(|f| starts_with_ignore_case(&f.text, prefix) && !f.text[prefix.len()..].starts_with(|c: char| c.is_alphanumeric()))
        .flat_map(|f| f.text[prefix.len()..].split(' ').filter_map(|n| n.parse::<u64>().ok()).filter(|&n| n != 0).collect::<Vec<_>>())
        .collect()
}

/// The full RFC 5322 source of the message with Gmail id `id` (hex), if it exists.
pub(crate) async fn raw_message_on<S: AsyncRead + AsyncWrite + Unpin + Send>(auth: &AppPassword, id: &str, stream: S) -> Result<Option<Vec<u8>>> {
    let Ok(number) = u64::from_str_radix(id.trim(), 16) else { bail!("Unknown message id {id}.") };
    let auth = validated(auth)?;
    signed_in(&auth, stream, move |imap| {
        Box::pin(async move {
            let all = special(imap, "All", "INBOX").await?;
            imap.command(&format!("EXAMINE {all}")).await?;
            let found = imap.command(&format!("UID SEARCH X-GM-MSGID {number}")).await?;
            let Some(uid) = numbers_after(&found, "* SEARCH").first().copied() else { return Ok(None) };
            let fetched = imap.command(&format!("UID FETCH {uid} (BODY.PEEK[])")).await?;
            Ok(fetched.into_iter().find_map(|f| f.literals.into_iter().next()))
        })
    })
    .await
}

/// Names of the selectable mailboxes, which Gmail shows as labels.
pub(crate) async fn labels_on<S: AsyncRead + AsyncWrite + Unpin + Send>(auth: &AppPassword, stream: S) -> Result<Vec<String>> {
    let auth = validated(auth)?;
    signed_in(&auth, stream, |imap| {
        Box::pin(async move {
            Ok(mailboxes(imap).await?.into_iter().filter(|(f, _)| !f.to_ascii_lowercase().contains("\\noselect")).map(|(_, n)| unquote(&n)).collect())
        })
    })
    .await
}

/// Saves `message` in the Drafts mailbox.
pub(crate) async fn append_draft_on<S: AsyncRead + AsyncWrite + Unpin + Send>(auth: &AppPassword, message: &[u8], stream: S) -> Result<()> {
    let auth = validated(auth)?;
    let message = message.to_vec();
    signed_in(&auth, stream, move |imap| {
        Box::pin(async move {
            let drafts = special(imap, "Drafts", "\"[Gmail]/Drafts\"").await?;
            imap.command_with_literal(&format!("APPEND {drafts} (\\Draft \\Seen)"), &message).await?;
            Ok(())
        })
    })
    .await
}

async fn search<S: AsyncRead + AsyncWrite + Unpin>(imap: &mut Session<S>, query: &str, limit: usize) -> Result<MailSearch> {
    static LIST: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"(?i)^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.+)$"#).unwrap());
    static ALL: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)\\All(?-u:\b)").unwrap());
    static FETCH: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?i)^\* ([0-9]+) FETCH(?-u:\b)").unwrap());
    let boxes = imap.command(r#"LIST "" "*""#).await?;
    let all = boxes
        .iter()
        .filter_map(|b| LIST.captures(&b.text))
        .find(|m| ALL.is_match(&m[1]))
        .map(|m| m[2].to_owned());
    imap.command(&format!("EXAMINE {}", all.as_deref().unwrap_or("INBOX"))).await?;
    let found = imap.command(&format!("SEARCH X-GM-RAW {}", quote(query))).await?;
    let ids: Vec<u64> = found
        .iter()
        .filter(|f| starts_with_ignore_case(&f.text, "* SEARCH") && !f.text[8..].starts_with(|c: char| c.is_alphanumeric()))
        .flat_map(|f| f.text.split(' ').skip(2).filter_map(|n| n.parse::<u64>().ok()).filter(|&n| n != 0).collect::<Vec<_>>())
        .collect();
    let recent: Vec<u64> = ids[ids.len().saturating_sub(limit)..].iter().rev().copied().collect();
    if recent.is_empty() {
        return Ok(MailSearch { messages: Vec::new(), more: false });
    }
    let list = recent.iter().map(u64::to_string).collect::<Vec<_>>().join(",");
    let fetched = imap.command(&format!("FETCH {list} (BODY.PEEK[HEADER.FIELDS (SUBJECT FROM)])")).await?;
    let mut by_sequence = HashMap::new();
    for item in fetched {
        let (Some(hit), Some(literal)) = (FETCH.captures(&item.text), item.literals.first()) else { continue };
        let h = headers(&String::from_utf8_lossy(literal));
        let message = MailMessage {
            subject: h.get("subject").cloned().unwrap_or_default(),
            from: h.get("from").cloned().unwrap_or_default(),
        };
        if let Ok(sequence) = hit[1].parse::<u64>() {
            by_sequence.insert(sequence, message);
        }
    }
    Ok(MailSearch { messages: recent.iter().filter_map(|id| by_sequence.remove(id)).collect(), more: ids.len() > limit })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::{io::{AsyncBufReadExt, AsyncReadExt, BufReader}, net::{TcpListener, TcpStream}};

    async fn fake_gmail(password: &'static str) -> std::net::SocketAddr {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        tokio::spawn(async move {
            while let Ok((socket, _)) = listener.accept().await {
                tokio::spawn(async move {
                    let (read, mut write) = socket.into_split();
                    write.write_all(b"* OK Gimap ready\r\n").await.unwrap();
                    let mut lines = BufReader::new(read).lines();
                    while let Ok(Some(line)) = lines.next_line().await {
                        let mut words = line.split(' ');
                        let (tag, verb) = (words.next().unwrap_or(""), words.next().unwrap_or(""));
                        let mut out = String::new();
                        match verb {
                            "LOGIN" => {
                                let ok = line.ends_with(&format!("\"{password}\""));
                                out = if ok { format!("{tag} OK signed in\r\n") } else { format!("{tag} NO [AUTHENTICATIONFAILED] Invalid credentials\r\n") };
                                write.write_all(out.as_bytes()).await.unwrap();
                                continue;
                            }
                            "LIST" => out.push_str("* LIST (\\HasNoChildren) \"/\" \"INBOX\"\r\n* LIST (\\All \\HasNoChildren) \"/\" \"[Gmail]/All Mail\"\r\n"),
                            "EXAMINE" if !line.contains("\"[Gmail]/All Mail\"") => {
                                write.write_all(format!("{tag} NO wrong mailbox\r\n").as_bytes()).await.unwrap();
                                continue;
                            }
                            "SEARCH" => out.push_str("* SEARCH 4 9\r\n"),
                            "FETCH" => {
                                let first = "Subject: =?UTF-8?B?VGhhbmsgeW91IGZvciBhcHBseWluZyDigJMgQWNtZQ==?=\r\nFrom: Acme <jobs@acme.test>\r\n\r\n";
                                let second = "Subject: A1 OK not a tagged line\r\nFrom: hr@beta.test\r\n\r\n";
                                out.push_str(&format!("* 9 FETCH (BODY[HEADER.FIELDS (SUBJECT FROM)] {{{}}}\r\n{second})\r\n", second.len()));
                                out.push_str(&format!("* 4 FETCH (BODY[HEADER.FIELDS (SUBJECT FROM)] {{{}}}\r\n{first})\r\n", first.len()));
                            }
                            _ => {}
                        }
                        out.push_str(&format!("{tag} OK done\r\n"));
                        write.write_all(out.as_bytes()).await.unwrap();
                    }
                });
            }
        });
        address
    }

    fn auth(email: &str, app_password: &str) -> AppPassword {
        AppPassword { email: email.into(), app_password: app_password.into() }
    }

    #[tokio::test]
    async fn gmail_app_password_signs_in_reads_the_newest_confirmations_first_and_reports_a_refused_password_plainly() {
        let address = fake_gmail("abcdefghijklmnop").await;
        let open = || TcpStream::connect(address);
        assert_eq!(check_app_password_on(&auth(" me@gmail.com ", "abcd efgh ijkl mnop"), open().await.unwrap()).await.unwrap(), "me@gmail.com");
        let found = search_mail_on(&auth("me@gmail.com", "abcdefghijklmnop"), "newer_than:1y \"applied\"", 100, open().await.unwrap()).await.unwrap();
        assert_eq!(
            found.messages,
            [
                MailMessage { subject: "A1 OK not a tagged line".into(), from: "hr@beta.test".into() },
                MailMessage { subject: "Thank you for applying – Acme".into(), from: "Acme <jobs@acme.test>".into() },
            ]
        );
        assert!(!found.more);
        let limited = search_mail_on(&auth("me@gmail.com", "abcdefghijklmnop"), "x", 1, open().await.unwrap()).await.unwrap();
        assert_eq!((limited.messages.len(), limited.more), (1, true));
        let refused = check_app_password_on(&auth("me@gmail.com", "wrong"), open().await.unwrap()).await.unwrap_err();
        assert!(refused.to_string().contains("refused the address or app password"));
        let invalid = check_app_password(&auth("me", "x")).await.unwrap_err();
        assert!(invalid.to_string().contains("full Gmail address"));
    }

    async fn fake_mailbox(appended: std::sync::Arc<std::sync::Mutex<Vec<String>>>) -> std::net::SocketAddr {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        tokio::spawn(async move {
            while let Ok((socket, _)) = listener.accept().await {
                let appended = appended.clone();
                tokio::spawn(async move {
                    let (read, mut write) = socket.into_split();
                    write.write_all(b"* OK ready\r\n").await.unwrap();
                    let mut reader = BufReader::new(read);
                    let mut line = String::new();
                    while reader.read_line(&mut line).await.unwrap_or(0) > 0 {
                        let text = line.trim_end().to_owned();
                        line.clear();
                        let tag = text.split(' ').next().unwrap_or("").to_owned();
                        let mut out = String::new();
                        if text.contains(" LIST ") {
                            out.push_str("* LIST (\\HasNoChildren) \"/\" \"INBOX\"\r\n* LIST (\\Noselect) \"/\" \"[Gmail]\"\r\n");
                            out.push_str("* LIST (\\All) \"/\" \"[Gmail]/All Mail\"\r\n* LIST (\\Drafts) \"/\" \"[Gmail]/Entw&APw-rfe\"\r\n* LIST () \"/\" \"Jobs\"\r\n");
                        } else if text.contains(" UID SEARCH X-GM-MSGID 255") {
                            out.push_str("* SEARCH 77\r\n");
                        } else if text.contains(" UID SEARCH") {
                            out.push_str("* SEARCH\r\n");
                        } else if text.contains(" SEARCH ") {
                            out.push_str("* SEARCH 2 5\r\n");
                        } else if text.contains(" UID FETCH 77 ") {
                            let body = "From: Acme <jobs@acme.test>\r\nSubject: Offer\r\n\r\nWelcome aboard.\r\n";
                            out.push_str(&format!("* 5 FETCH (UID 77 BODY[] {{{}}}\r\n{body})\r\n", body.len()));
                        } else if text.contains(" FETCH 5,2 ") {
                            for (n, id, subject) in [(5, 255u64, "Offer"), (2, 16, "Hello")] {
                                let head = format!("Subject: {subject}\r\nFrom: a@b.test\r\nDate: Mon, 1 Dec 2026 09:00:00 +0000\r\n\r\n");
                                out.push_str(&format!("* {n} FETCH (X-GM-MSGID {id} X-GM-THRID 1 BODY[HEADER.FIELDS (SUBJECT FROM DATE)] {{{}}}\r\n{head})\r\n", head.len()));
                            }
                        } else if let Some(size) = text.strip_suffix('}').and_then(|t| t.rsplit_once('{')).and_then(|(_, n)| n.parse::<usize>().ok()) {
                            write.write_all(b"+ go ahead\r\n").await.unwrap();
                            let mut data = vec![0u8; size + 2];
                            reader.read_exact(&mut data).await.unwrap();
                            appended.lock().unwrap().push(format!("{text}\n{}", String::from_utf8_lossy(&data[..size])));
                        }
                        out.push_str(&format!("{tag} OK done\r\n"));
                        write.write_all(out.as_bytes()).await.unwrap();
                    }
                });
            }
        });
        address
    }

    #[tokio::test]
    async fn messages_are_listed_by_gmail_id_read_in_full_and_drafts_appended() {
        let appended = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let address = fake_mailbox(appended.clone()).await;
        let open = || TcpStream::connect(address);
        let me = auth("me@gmail.com", "pw");
        let (found, more) = summaries_on(&me, "x", 2, open().await.unwrap()).await.unwrap();
        assert!(!more);
        assert_eq!(found.iter().map(|m| (m.id.as_str(), m.subject.as_str())).collect::<Vec<_>>(), [("ff", "Offer"), ("10", "Hello")]);
        assert_eq!(found[0].date, "Mon, 1 Dec 2026 09:00:00 +0000");
        let raw = raw_message_on(&me, "ff", open().await.unwrap()).await.unwrap().unwrap();
        assert!(String::from_utf8(raw).unwrap().ends_with("Welcome aboard.\r\n"));
        assert!(raw_message_on(&me, "ab", open().await.unwrap()).await.unwrap().is_none());
        assert!(raw_message_on(&me, "not hex", open().await.unwrap()).await.is_err());
        assert_eq!(labels_on(&me, open().await.unwrap()).await.unwrap(), ["INBOX", "[Gmail]/All Mail", "[Gmail]/Entw&APw-rfe", "Jobs"]);
        append_draft_on(&me, b"Subject: Draft\r\n\r\nHi", open().await.unwrap()).await.unwrap();
        let saved = appended.lock().unwrap().clone();
        assert_eq!(saved, ["A3 APPEND \"[Gmail]/Entw&APw-rfe\" (\\Draft \\Seen) {20}\nSubject: Draft\r\n\r\nHi"]);
    }

    #[tokio::test]
    async fn a_search_query_cannot_add_commands_of_its_own() {
        let (ours, theirs) = tokio::io::duplex(4096);
        let server = tokio::spawn(async move {
            let (read, mut write) = tokio::io::split(theirs);
            write.write_all(b"* OK ready\r\n").await.unwrap();
            let mut lines = BufReader::new(read).lines();
            let mut verbs = Vec::new();
            while let Ok(Some(line)) = lines.next_line().await {
                let mut words = line.split(' ');
                let tag = words.next().unwrap_or("").to_owned();
                verbs.push(words.next().unwrap_or("").to_owned());
                write.write_all(format!("{tag} OK done\r\n").as_bytes()).await.unwrap();
            }
            verbs
        });
        let query = "invoice\"\r\nA9 SELECT INBOX\nA10 STORE 1:* +FLAGS (\\Deleted)\rA11 EXPUNGE";
        summaries_on(&auth("me@gmail.com", "pw"), query, 5, ours).await.unwrap();
        assert_eq!(server.await.unwrap(), ["LOGIN", "LIST", "EXAMINE", "SEARCH", "LOGOUT"]);
    }

    #[test]
    fn encoded_headers_are_decoded() {
        assert_eq!(decode_header("=?ISO-8859-1?Q?Caf=E9_role?="), "Café role");
        assert_eq!(decode_header("=?UTF-8?B?SGk=?=  =?UTF-8?Q?_there?= now"), "Hi there now");
        assert_eq!(decode_header(" =?unknown-charset?Q?x?= plain"), "=?unknown-charset?Q?x?= plain");
        assert!(!format!("{:?}", auth("me@gmail.com", "secret")).contains("secret"));
    }
}
