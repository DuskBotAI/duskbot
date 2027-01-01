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

pub use launch::{browser_candidates, find_browser};
pub use session::{Contact, PageJob, Session, Status};

/// Sites the person can sign in to once in the app's own browser profile.
pub const ACCOUNT_SITES: [(&str, &str); 2] = [("LinkedIn", "https://www.linkedin.com/jobs/"), ("SEEK", "https://www.seek.com.au/")];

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
}
