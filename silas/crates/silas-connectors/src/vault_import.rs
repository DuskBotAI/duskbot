use std::collections::BTreeSet;

use anyhow::{bail, Result};
use serde::{Deserialize, Serialize};

use crate::secret::SecretStore;
use crate::totp::Totp;
use crate::vault::{site_host, Vault};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExportFormat {
    #[default]
    Chrome,
    Firefox,
    Bitwarden,
    OnePassword,
}

/// The outcome of a CSV import. `skipped` rows were not logins or lacked a website, user name
/// or password; `duplicates` were already saved (or repeated in the file) and left unchanged.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ImportReport {
    pub format: ExportFormat,
    pub added: usize,
    pub replaced: usize,
    pub skipped: usize,
    pub duplicates: usize,
    pub with_totp: usize,
}

struct Columns {
    format: ExportFormat,
    url: usize,
    user: usize,
    password: usize,
    totp: Option<usize>,
    kind: Option<usize>,
}

fn find(header: &[String], names: &[&str]) -> Option<usize> {
    header.iter().position(|column| names.contains(&column.as_str()))
}

fn columns(header: &[String]) -> Result<Columns> {
    let header: Vec<String> = header.iter().map(|h| h.trim().to_lowercase()).collect();
    let has = |name: &str| header.iter().any(|h| h == name);
    let format = if has("login_uri") && has("login_password") {
        ExportFormat::Bitwarden
    } else if has("url") && has("password") && (has("httprealm") || has("formactionorigin") || has("guid")) {
        ExportFormat::Firefox
    } else if has("title") && has("password") && (has("url") || has("website") || has("urls")) {
        ExportFormat::OnePassword
    } else if has("name") && has("url") && has("username") && has("password") {
        ExportFormat::Chrome
    } else {
        bail!("This CSV is not a Chrome, Edge, Firefox, Bitwarden or 1Password password export.");
    };
    let (url, user, password) = match format {
        ExportFormat::Bitwarden => (find(&header, &["login_uri"]), find(&header, &["login_username"]), find(&header, &["login_password"])),
        _ => (
            find(&header, &["url", "website", "urls"]),
            find(&header, &["username", "user name", "login", "email"]),
            find(&header, &["password"]),
        ),
    };
    let (Some(url), Some(user), Some(password)) = (url, user, password) else {
        bail!("This password export has no website, user name or password column.");
    };
    Ok(Columns {
        format,
        url,
        user,
        password,
        totp: find(&header, &["login_totp", "otpauth", "one-time password", "totp"]),
        kind: (format == ExportFormat::Bitwarden).then(|| find(&header, &["type"])).flatten(),
    })
}

/// The website a row's URL points to, or `None` for apps (`android://`) and local pages.
fn site_of(url: &str) -> Option<String> {
    let first = url.split([',', '\n']).map(str::trim).find(|u| !u.is_empty())?;
    let lower = first.to_lowercase();
    let has_scheme = lower.contains("://");
    if has_scheme && !(lower.starts_with("http://") || lower.starts_with("https://")) {
        return None;
    }
    let host = site_host(&lower);
    let host = host.rsplit('@').next().unwrap_or(host);
    let host = host.split(':').next().unwrap_or(host);
    (host.contains('.') && !host.starts_with('.') && !host.ends_with('.') && host.len() <= 253).then(|| host.to_owned())
}

pub(crate) fn import<S: SecretStore>(vault: &Vault<S>, csv_text: &str, replace: bool) -> Result<ImportReport> {
    let mut records = parse_csv(csv_text)?.into_iter();
    let Some(header) = records.next() else {
        bail!("This CSV file is empty.");
    };
    let columns = columns(&header)?;
    let mut report = ImportReport { format: columns.format, ..ImportReport::default() };
    let mut seen = BTreeSet::new();
    let field = |record: &[String], index: usize| record.get(index).cloned().unwrap_or_default();
    for record in records {
        if columns.kind.is_some_and(|kind| !field(&record, kind).trim().eq_ignore_ascii_case("login")) {
            report.skipped += 1;
            continue;
        }
        let password = field(&record, columns.password);
        let user = field(&record, columns.user).trim().to_owned();
        let Some(site) = site_of(&field(&record, columns.url)) else {
            report.skipped += 1;
            continue;
        };
        if user.is_empty() || password.is_empty() || user.len() > 256 {
            report.skipped += 1;
            continue;
        }
        if !seen.insert((site.clone(), user.clone())) {
            report.duplicates += 1;
            continue;
        }
        match vault.password(&site, &user)? {
            Some(existing) if existing == password || !replace => {
                report.duplicates += 1;
                continue;
            }
            Some(_) => {
                vault.save(&site, &user, &password, true)?;
                report.replaced += 1;
            }
            None => {
                vault.save(&site, &user, &password, false)?;
                report.added += 1;
            }
        }
        let totp = columns.totp.map(|index| field(&record, index)).filter(|t| !t.trim().is_empty());
        if let Some(totp) = totp.filter(|t| Totp::parse(t).is_ok()) {
            vault.totp_save(&site, &user, &totp)?;
            report.with_totp += 1;
        }
    }
    Ok(report)
}

/// Splits RFC 4180 CSV text into records: comma-separated fields, `"` quoting with `""` for a
/// quote, CRLF or LF line ends (also inside quoted fields). Blank lines and a UTF-8 BOM are
/// ignored.
pub fn parse_csv(text: &str) -> Result<Vec<Vec<String>>> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let mut records = Vec::new();
    let mut record = Vec::new();
    let mut field = String::new();
    let mut chars = text.chars().peekable();
    let mut quoted = false;
    let mut field_started = false;
    while let Some(c) = chars.next() {
        if quoted {
            match c {
                '"' if chars.peek() == Some(&'"') => {
                    chars.next();
                    field.push('"');
                }
                '"' => quoted = false,
                _ => field.push(c),
            }
            continue;
        }
        match c {
            '"' if !field_started => {
                quoted = true;
                field_started = true;
            }
            ',' => {
                record.push(std::mem::take(&mut field));
                field_started = false;
            }
            '\r' if chars.peek() == Some(&'\n') => {}
            '\n' | '\r' => {
                if field_started || !record.is_empty() {
                    record.push(std::mem::take(&mut field));
                    records.push(std::mem::take(&mut record));
                }
                field_started = false;
            }
            _ => {
                field.push(c);
                field_started = true;
            }
        }
    }
    if quoted {
        bail!("This CSV file ends inside a quoted field.");
    }
    if field_started || !record.is_empty() {
        record.push(field);
        records.push(record);
    }
    Ok(records)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::secret::MemoryStore;

    fn vault(dir: &tempfile::TempDir) -> Vault<MemoryStore> {
        Vault::with_store(dir.path(), MemoryStore::default())
    }

    const CHROME: &str = "name,url,username,password,note\r\n\
        github.com,https://github.com/login,octo,\"p,a\"\"ss\",\"multi\r\nline\"\r\n\
        app,android://hash@com.example.app/,me,pw,\r\n\
        empty,https://example.org/,,pw,\r\n\
        github.com,https://github.com/session,octo,other,\r\n";

    const FIREFOX: &str = "\"url\",\"username\",\"password\",\"httpRealm\",\"formActionOrigin\",\"guid\",\"timeCreated\",\"timeLastUsed\",\"timePasswordChanged\"\n\
        \"https://accounts.firefox.com\",\"fox@example.test\",\"f1\",,\"https://accounts.firefox.com\",\"{a}\",\"1\",\"1\",\"1\"\n\
        \"chrome://FirefoxAccounts\",\"fox@example.test\",\"x\",\"Firefox Accounts credentials\",,\"{b}\",\"1\",\"1\",\"1\"\n";

    const BITWARDEN: &str = "folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n\
        ,,login,Seek,,,0,\"https://www.seek.com.au/,https://talent.seek.com.au\",me@example.test,bw-pass,JBSWY3DPEHPK3PXP\n\
        ,,note,Secret note,hello,,0,,,,\n\
        Work,1,login,Bad totp,,,0,https://jira.example.com,dev,jira-pass,not a secret!\n";

    const ONEPASSWORD: &str = "Title,Url,Username,Password,OTPAuth,Favorite,Archived,Tags,Notes\n\
        LinkedIn,https://www.linkedin.com/,me@example.test,op-pass,otpauth://totp/LinkedIn:me?secret=JBSWY3DPEHPK3PXP&issuer=LinkedIn,false,false,,\n\
        Wifi,,,router-pass,,false,false,,\n";

    #[test]
    fn rfc_4180_quoting_and_line_ends() {
        let records = parse_csv("\u{feff}a,\"b,c\",\"d\"\"e\"\r\n\r\n\"multi\nline\",,\n\"\"\n").unwrap();
        assert_eq!(
            records,
            [vec!["a", "b,c", "d\"e"], vec!["multi\nline", "", ""], vec![""]]
                .map(|r| r.into_iter().map(String::from).collect::<Vec<_>>())
        );
        assert!(parse_csv("a,\"open").is_err());
        assert_eq!(parse_csv("x,y").unwrap(), [vec!["x".to_owned(), "y".to_owned()]]);
    }

    #[test]
    fn chrome_and_edge_exports_import_websites_only() {
        let dir = tempfile::tempdir().unwrap();
        let vault = vault(&dir);
        let report = vault.import_csv(CHROME, false).unwrap();
        assert_eq!(report, ImportReport { format: ExportFormat::Chrome, added: 1, skipped: 2, duplicates: 1, ..Default::default() });
        assert_eq!(vault.password("github.com", "octo").unwrap().as_deref(), Some("p,a\"ss"));
        let edge = "name,url,username,password\nbank,https://bank.example.com,me,b\n";
        assert_eq!(vault.import_csv(edge, false).unwrap().added, 1);
    }

    #[test]
    fn firefox_exports_skip_browser_internal_entries() {
        let dir = tempfile::tempdir().unwrap();
        let vault = vault(&dir);
        let report = vault.import_csv(FIREFOX, false).unwrap();
        assert_eq!((report.format, report.added, report.skipped), (ExportFormat::Firefox, 1, 1));
        assert_eq!(vault.password("accounts.firefox.com", "fox@example.test").unwrap().as_deref(), Some("f1"));
    }

    #[test]
    fn bitwarden_exports_bring_their_one_time_codes() {
        let dir = tempfile::tempdir().unwrap();
        let vault = vault(&dir);
        let report = vault.import_csv(BITWARDEN, false).unwrap();
        assert_eq!(
            report,
            ImportReport { format: ExportFormat::Bitwarden, added: 2, skipped: 1, with_totp: 1, ..Default::default() }
        );
        assert_eq!(vault.password("seek.com.au", "me@example.test").unwrap().as_deref(), Some("bw-pass"));
        assert!(vault.totp("seek.com.au", "me@example.test").unwrap().is_some());
        assert!(vault.totp("jira.example.com", "dev").unwrap().is_none());
    }

    #[test]
    fn onepassword_exports_import_and_never_overwrite_without_replace() {
        let dir = tempfile::tempdir().unwrap();
        let vault = vault(&dir);
        vault.save("linkedin.com", "me@example.test", "mine", false).unwrap();
        let report = vault.import_csv(ONEPASSWORD, false).unwrap();
        assert_eq!(
            report,
            ImportReport { format: ExportFormat::OnePassword, duplicates: 1, skipped: 1, ..Default::default() }
        );
        assert_eq!(vault.password("linkedin.com", "me@example.test").unwrap().as_deref(), Some("mine"));
        assert!(vault.totp("linkedin.com", "me@example.test").unwrap().is_none());

        let report = vault.import_csv(ONEPASSWORD, true).unwrap();
        assert_eq!((report.replaced, report.with_totp), (1, 1));
        assert_eq!(vault.password("linkedin.com", "me@example.test").unwrap().as_deref(), Some("op-pass"));
        assert_eq!(vault.totp("linkedin.com", "me@example.test").unwrap().unwrap().issuer, "LinkedIn");
        assert_eq!(vault.import_csv(ONEPASSWORD, true).unwrap().duplicates, 1);
    }

    #[test]
    fn unknown_or_empty_files_are_refused() {
        let dir = tempfile::tempdir().unwrap();
        let vault = vault(&dir);
        assert!(vault.import_csv("", false).is_err());
        assert!(vault.import_csv("a,b,c\n1,2,3\n", false).unwrap_err().to_string().contains("not a Chrome"));
        assert!(vault.list().unwrap().is_empty());
    }

    #[test]
    fn sites_come_from_web_urls_only() {
        assert_eq!(site_of("https://user@Example.com:8443/x").as_deref(), Some("example.com"));
        assert_eq!(site_of("www.example.com/login").as_deref(), Some("example.com"));
        assert_eq!(site_of("android://abc@com.app/"), None);
        assert_eq!(site_of("http://localhost:3000"), None);
        assert_eq!(site_of(""), None);
    }
}
