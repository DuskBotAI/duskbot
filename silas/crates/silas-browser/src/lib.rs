pub mod agent;
mod cdp;
mod cdp_driver;
pub mod control;
pub mod driver;
mod launch;
mod session;

pub use agent::BrowserTools;
pub use cdp_driver::{CdpDriver, CdpLaunch};
pub use control::{Control, ControlState};
pub use driver::PageDriver;

pub use launch::{browser_candidates, find_browser, open_account_site, AccountBrowser};
pub use session::{Contact, PageJob, Session, Status};

/// Sites the person can sign in to once in the app's own browser profile.
pub const ACCOUNT_SITES: [(&str, &str); 2] = [("LinkedIn", "https://www.linkedin.com/jobs/"), ("SEEK", "https://www.seek.com.au/")];

/// The application URL in a complete plain-language request such as "Apply to this job: URL",
/// "/apply URL" or "open LinkedIn". Empty when the request names no URL. Questions about
/// applying and longer messages are left to the conversation model.
pub fn application_request(text: &str) -> Option<&str> {
    let text = text.trim();
    let (verb, rest) = text.split_once(char::is_whitespace).unwrap_or((text, ""));
    for (site, url) in ACCOUNT_SITES {
        if ["open", "connect", "sign in to"].iter().any(|v| text.eq_ignore_ascii_case(&format!("{v} {site}"))) {
            return Some(url);
        }
    }
    if verb.eq_ignore_ascii_case("/apply") {
        return Some(rest.trim());
    }
    let (request, url) = match text.rsplit_once(char::is_whitespace) {
        Some((prefix, url)) if url.starts_with("https://") => (prefix.trim_end(), url),
        _ => (text, ""),
    };
    let request = request.trim_end_matches(':').trim_end();
    ["apply to this job", "apply for this job", "open application browser"]
        .iter()
        .any(|phrase| request.eq_ignore_ascii_case(phrase))
        .then_some(url)
}

/// The account site whose sign-in button fits an application URL, as (name, URL).
pub fn account_site_for(url: &str) -> Option<(&'static str, &'static str)> {
    let host = url.strip_prefix("https://").and_then(|rest| rest.split('/').next()).unwrap_or("");
    ACCOUNT_SITES
        .into_iter()
        .find(|(_, site)| Some(host.trim_start_matches("www.")) == site.strip_prefix("https://www.").and_then(|r| r.split('/').next()))
}

/// A chat message asking the model to shortlist the jobs read from a page; empty for no jobs.
pub fn job_list(jobs: &[PageJob]) -> String {
    if jobs.is_empty() {
        return String::new();
    }
    let mut text = String::from("Shortlist these jobs from the page I have open:\n");
    for (number, job) in jobs.iter().enumerate() {
        text.push_str(&format!("{}. {} · {}\n   {}\n", number + 1, job.title, job.details, job.link));
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jobs_read_from_the_page_become_a_numbered_message() {
        let jobs: Vec<PageJob> =
            serde_json::from_str(r#"[{"title":"Support Engineer","details":"Acme · Sydney","link":"https://www.linkedin.com/jobs/view/1"}]"#).unwrap();
        assert_eq!(job_list(&jobs), "Shortlist these jobs from the page I have open:\n1. Support Engineer · Acme · Sydney\n   https://www.linkedin.com/jobs/view/1\n");
        assert_eq!(job_list(&[]), "");
    }

    #[test]
    fn explicit_application_requests_work_with_or_without_a_model() {
        let link = "https://example.org/jobs/1";
        for command in [format!("/apply\t{link}"), format!("Apply to this job: {link}")] {
            assert_eq!(application_request(&command), Some(link));
        }
        assert_eq!(application_request("Apply for this job"), Some(""));
        assert_eq!(application_request("How do I apply to this job?"), None);
        assert_eq!(application_request("/apply-later"), None);
    }

    #[test]
    fn linkedin_and_seek_requests_open_their_job_sites() {
        assert_eq!(application_request("open LinkedIn"), Some("https://www.linkedin.com/jobs/"));
        assert_eq!(application_request("Sign in to seek"), Some("https://www.seek.com.au/"));
        assert_eq!(application_request("open LinkedIn please"), None);
        assert_eq!(account_site_for("https://linkedin.com/jobs/view/1"), Some(ACCOUNT_SITES[0]));
        assert_eq!(account_site_for("https://www.seek.com.au/job/1"), Some(ACCOUNT_SITES[1]));
        assert_eq!(account_site_for("https://example.org/"), None);
    }
}
