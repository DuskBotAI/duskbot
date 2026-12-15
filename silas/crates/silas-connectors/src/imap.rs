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

fn quote(value: &str) -> String {
    let mut out = String::from("\"");
    for c in value.chars() {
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
    literals: Vec<String>,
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
            literals.push(String::from_utf8_lossy(&self.buffer[end + 2..end + 2 + size]).into_owned());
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
        let prefix = format!("{id} ");
        let mut untagged = Vec::new();
        loop {
            let item = self.next().await?;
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

async fn gmail_stream() -> Result<tokio_rustls::client::TlsStream<tokio::net::TcpStream>> {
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
    let tcp = tokio::time::timeout(TIMEOUT, tokio::net::TcpStream::connect(("imap.gmail.com", 993)))
        .await
        .map_err(|_| anyhow!("Gmail did not answer in time. Check your connection and try again."))??;
    let name = rustls::pki_types::ServerName::try_from("imap.gmail.com")?;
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
        let h = headers(literal);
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
    use tokio::{io::{AsyncBufReadExt, BufReader}, net::{TcpListener, TcpStream}};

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

    #[test]
    fn encoded_headers_are_decoded() {
        assert_eq!(decode_header("=?ISO-8859-1?Q?Caf=E9_role?="), "Café role");
        assert_eq!(decode_header("=?UTF-8?B?SGk=?=  =?UTF-8?Q?_there?= now"), "Hi there now");
        assert_eq!(decode_header(" =?unknown-charset?Q?x?= plain"), "=?unknown-charset?Q?x?= plain");
        assert!(!format!("{:?}", auth("me@gmail.com", "secret")).contains("secret"));
    }
}
