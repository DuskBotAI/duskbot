use serde::Deserialize;
use silas_connectors::vault::{self, Entry};
use url::Url;

/// A login the person typed in a bot's browser, as the page's capture script reports it.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct Typed {
    #[serde(default)]
    pub user: String,
    pub password: String,
    #[serde(default)]
    pub submitted: bool,
}

/// The capture script's answer: JSON text that is `null` while nothing was typed.
pub fn parse(answer: &str) -> Option<Typed> {
    serde_json::from_str::<Option<Typed>>(answer).ok().flatten().filter(|typed| !typed.password.is_empty())
}

const LOOPBACK: [&str; 3] = ["127.0.0.1", "localhost", "[::1]"];

/// The vault site of a page a login may be saved for: HTTPS, or plain HTTP on a loopback address.
pub fn site_of(url: &str) -> Option<String> {
    let url = Url::parse(url).ok()?;
    let host = url.host_str()?.to_lowercase();
    let secure = url.scheme() == "https" || (url.scheme() == "http" && LOOPBACK.contains(&host.as_str()));
    secure.then(|| vault::site_host(&host).to_owned()).filter(|site| !site.is_empty())
}

/// Who a typed password belongs to: the typed user name, or the only login already saved for the
/// site (a sign-in that asks for the password on its own page).
pub fn user_for(typed: &Typed, site: &str, saved: &[Entry]) -> Option<String> {
    let user = typed.user.trim();
    if !user.is_empty() {
        return Some(user.to_owned());
    }
    let mut for_site = saved.iter().filter(|entry| vault::site_host(&entry.site).eq_ignore_ascii_case(site));
    match (for_site.next(), for_site.next()) {
        (Some(only), None) => Some(only.user.clone()),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(site: &str, user: &str) -> Entry {
        Entry { site: site.into(), user: user.into() }
    }

    #[test]
    fn answers_are_read_only_with_a_password() {
        assert_eq!(parse("null"), None);
        assert_eq!(parse("not json"), None);
        assert_eq!(parse(r#"{"user":"a","password":"","submitted":true}"#), None);
        assert_eq!(
            parse(r#"{"user":"me@example.test","password":"pw","submitted":true}"#),
            Some(Typed { user: "me@example.test".into(), password: "pw".into(), submitted: true })
        );
    }

    #[test]
    fn logins_are_kept_only_for_secure_pages() {
        assert_eq!(site_of("https://www.Jobs.example.org/login?next=1").as_deref(), Some("jobs.example.org"));
        assert_eq!(site_of("http://127.0.0.1:8080/login").as_deref(), Some("127.0.0.1"));
        for page in ["http://jobs.example.org/login", "about:blank", "file:///tmp/a.html", "data:text/html,x"] {
            assert_eq!(site_of(page), None, "{page}");
        }
    }

    #[test]
    fn a_password_without_a_user_name_belongs_to_the_only_saved_login() {
        let typed = |user: &str| Typed { user: user.into(), password: "pw".into(), submitted: true };
        let saved = [entry("jobs.example.org", "me@example.test"), entry("other.example.net", "x")];
        assert_eq!(user_for(&typed(" new@example.test "), "jobs.example.org", &saved).as_deref(), Some("new@example.test"));
        assert_eq!(user_for(&typed(""), "jobs.example.org", &saved).as_deref(), Some("me@example.test"));
        assert_eq!(user_for(&typed(""), "unknown.example", &saved), None);
        let two = [entry("jobs.example.org", "a"), entry("www.jobs.example.org", "b")];
        assert_eq!(user_for(&typed(""), "jobs.example.org", &two), None);
    }
}
