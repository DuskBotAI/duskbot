use super::*;
use std::{
    io::{BufRead, BufReader, Write},
    process::{ChildStdin, Command, Stdio},
};

#[derive(Default)]
pub(super) struct Browser {
    pub setup: Option<usize>,
    url: String,
    name: String,
    email: String,
    error: String,
    temporary: bool,
    session: Option<Session>,
}

struct Session {
    chat: usize,
    input: ChildStdin,
    events: Receiver<String>,
    status: String,
    paused: bool,
    can_apply: bool,
    finished: bool,
    jobs: Option<String>,
}

// Plain-language shortcuts only match a complete request. Quoted commands and
// questions about applying should still go to the conversation model.
pub(super) fn application_request(text: &str) -> Option<&str> {
    let text = text.trim();
    let (verb, rest) = text.split_once(char::is_whitespace).unwrap_or((text, ""));
    for (site,url) in ACCOUNT_SITES {
        if ["open","connect","sign in to"].iter().any(|v|text.eq_ignore_ascii_case(&format!("{v} {site}"))) {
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
        .iter().any(|phrase| request.eq_ignore_ascii_case(phrase)).then_some(url)
}

pub(super) const ACCOUNT_SITES: [(&str, &str); 2] = [
    ("LinkedIn", "https://www.linkedin.com/jobs/"),
    ("SEEK", "https://www.seek.com.au/"),
];

fn account_profile() -> anyhow::Result<PathBuf> {
    let local = std::env::var_os("LOCALAPPDATA").ok_or_else(|| anyhow::anyhow!("Local app data folder unavailable."))?;
    Ok(PathBuf::from(local).join(crate::brand::APP_NAME).join("ChromeProfile"))
}

pub(super) fn open_account_site(url: &str) -> anyhow::Result<()> {
    let exe = ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"].iter()
        .filter_map(std::env::var_os).map(|p| PathBuf::from(p).join("Google/Chrome/Application/chrome.exe"))
        .find(|p| p.is_file()).ok_or_else(|| anyhow::anyhow!("Google Chrome is not installed."))?;
    let mut profile_arg = std::ffi::OsString::from("--user-data-dir=");
    profile_arg.push(account_profile()?);
    Command::new(exe).arg(profile_arg).args(["--no-first-run","--no-default-browser-check",url]).spawn()?;
    Ok(())
}

impl Browser {
    pub fn open(&mut self, chat: usize, url: &str) {
        self.setup = Some(chat);
        self.url = url.to_owned();
        self.error.clear();
    }

    pub fn active(&self) -> bool {
        self.session.as_ref().is_some_and(|s| !s.finished)
    }

    fn start(&mut self, chat: usize, ctx: &Context) -> anyhow::Result<()> {
        anyhow::ensure!(!self.active(), "End the current session before starting another.");
        let url = self.url.trim();
        anyhow::ensure!(url.starts_with("https://"), "Enter the HTTPS link for the application.");
        let mut command = Command::new("node");
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            if let Some(exe) = std::env::var_os("ProgramFiles").map(PathBuf::from)
                .map(|p| p.join("nodejs/node.exe")).filter(|p| p.is_file()) {
                command = Command::new(exe);
            }
            command.creation_flags(0x08000000);
        }
        let mut child = command.arg("-e").arg(concat!(include_str!("browser_session.cjs"),
            "\nrun().catch(e=>{console.log('ERROR '+e.message);process.exitCode=1;});"))
            .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn()
            .map_err(|e| anyhow::anyhow!("Could not start the Node.js browser helper: {e}"))?;
        let mut input = child.stdin.take().unwrap();
        let output = child.stdout.take().unwrap();
        let profile_dir = if self.temporary { None } else { Some(account_profile()?) };
        let host = url.strip_prefix("https://").and_then(|rest| rest.split(['/', '?', '#']).next()).unwrap_or("");
        let login = super::vault::login_for(host)
            .map(|(site, user, password)| serde_json::json!({"site":site,"user":user,"password":password}));
        let config = serde_json::json!({"profileDir":profile_dir,"url":url,"name":self.name.trim(),"email":self.email.trim(),"login":login});
        writeln!(input, "{config}")?;
        let (tx, events) = mpsc::channel();
        let ctx = ctx.clone();
        thread::spawn(move || {
            for line in BufReader::new(output).lines().map_while(Result::ok) {
                if tx.send(line).is_err() { break; }
                ctx.request_repaint();
            }
            let _ = child.wait();
            drop(tx);
            ctx.request_repaint();
        });
        self.session = Some(Session { chat, input, events, status:"Opening the application…".into(), paused:false, can_apply:false, finished:false, jobs:None });
        Ok(())
    }

    pub fn setup_dialog(&mut self, ctx: &Context) {
        let Some(chat) = self.setup else { return };
        let mut start = false;
        let modal = egui::Modal::new(egui::Id::new("browser-setup")).show(ctx, |ui| {
            ui.set_width(360.0);
            ui.heading("Application browser");
            ui.label("Application URL");
            ui.text_edit_singleline(&mut self.url);
            ui.checkbox(&mut self.temporary, "Use a temporary browser profile");
            if !self.temporary { ui.weak("Opens already signed in. If the website asks again, your login from the Password vault is used. Close the connector Chrome windows before starting."); }
            if !self.temporary {
                let host=self.url.strip_prefix("https://").and_then(|rest|rest.split('/').next()).unwrap_or("");
                for (site,url) in ACCOUNT_SITES {
                    if Some(host.trim_start_matches("www."))==url.strip_prefix("https://www.").and_then(|r|r.split('/').next()) {
                        if ui.button(format!("Sign in to {site} on this device")).clicked() {
                            self.error=match open_account_site(url) {
                                Ok(())=>"After signing in, close the connector Chrome window and select Open application to continue.".into(),
                                Err(e)=>e.to_string()
                            };
                        }
                    }
                }
            }
            ui.label("Fill these optional contact details on this website");
            ui.add(TextEdit::singleline(&mut self.name).hint_text("Full name"));
            ui.add(TextEdit::singleline(&mut self.email).hint_text("Email address"));
            ui.weak(format!("{} opens a separate browser window and pauses for verification. You control final submission.", crate::brand::APP_NAME));
            if !self.error.is_empty() { ui.colored_label(WARNING, &self.error); }
            ui.horizontal(|ui| {
                start = ui.button("Open application").clicked();
                if ui.button("Cancel").clicked() { self.setup = None; }
            });
        });
        if start {
            match self.start(chat, ctx) {
                Ok(()) => self.setup = None,
                Err(e) => self.error = e.to_string(),
            }
        } else if modal.should_close() { self.setup = None; }
    }

    pub fn accepts_reply(&self, chat: usize, text: &str) -> bool {
        self.session.as_ref().is_some_and(|s| s.chat == chat && s.paused && !s.finished)
            && ["done", "resume", "/resume"].iter().any(|word| text.trim().eq_ignore_ascii_case(word))
    }

    pub fn resume(&mut self) {
        if let Some(s) = &mut self.session {
            s.resume();
        }
    }

    pub fn poll(&mut self) {
        let Some(s) = &mut self.session else { return };
        while !s.finished {
            match s.events.try_recv() {
                Ok(line) => {
                    if let Some(message) = line.strip_prefix("PAUSED ").or_else(||line.strip_prefix("APPLY ")) {
                        s.can_apply = line.starts_with("APPLY ");
                        s.status = message.to_owned();
                        s.paused = true;
                    } else if let Some(found) = line.strip_prefix("JOBS ") {
                        s.jobs = Some(job_list(found));
                    } else if let Some(message) = line.strip_prefix("STATUS ") {
                        s.status = message.to_owned();
                    } else if let Some(error) = line.strip_prefix("ERROR ") {
                        s.status = error.to_owned();
                        s.finished = true;
                    }
                }
                Err(TryRecvError::Empty) => break,
                Err(TryRecvError::Disconnected) => {
                    s.finished = true;
                    s.status = "Browser session ended.".into();
                }
            }
        }
    }

    pub fn take_jobs(&mut self) -> Option<(usize, String)> {
        let session = self.session.as_mut()?;
        Some((session.chat, session.jobs.take()?))
    }

    pub fn show(&mut self, ui: &mut Ui, chat: usize) {
        let Some(s) = self.session.as_mut().filter(|s| s.chat == chat) else { return };
        let mut dismiss = false;
        ui.group(|ui| {
            ui.strong("Application browser");
            ui.label(&s.status);
            ui.horizontal(|ui| {
                if s.finished {
                    dismiss = ui.button("Dismiss").clicked();
                } else {
                    if s.can_apply && s.paused && ui.button("Open application form").clicked() {
                        if writeln!(s.input, "apply").is_ok() {
                            s.paused=false;
                            s.can_apply=false;
                            s.status="Opening the application form…".into();
                        } else { s.finished=true; s.status="Browser connection closed.".into(); }
                    }
                    if ui.add_enabled(s.paused, Button::new("Resume")).clicked() {
                        s.resume();
                    }
                    if ui.add_enabled(s.paused, Button::new("Send this page's jobs to the chat"))
                        .on_hover_text("Copies the job titles, companies and links on the open page into your message box.").clicked() {
                        if writeln!(s.input, "read").is_ok() {
                            s.paused = false;
                            s.status = "Reading the jobs on this page…".into();
                        } else { s.finished = true; s.status = "Browser connection closed.".into(); }
                    }
                    if ui.button("End and close browser").clicked() {
                        let _ = writeln!(s.input, "stop");
                        s.paused = false;
                        s.status = "Closing the session…".into();
                    }
                }
            });
        });
        if dismiss { self.session = None; }
    }
}

#[cfg(test)]
mod tests {
    use super::application_request;

    #[test]
    fn jobs_read_from_the_page_become_a_numbered_message() {
        use super::job_list;
        let text = job_list(r#"[{"title":"Support Engineer","details":"Acme · Sydney","link":"https://www.linkedin.com/jobs/view/1"}]"#);
        assert_eq!(text, "Shortlist these jobs from the page I have open:\n1. Support Engineer · Acme · Sydney\n   https://www.linkedin.com/jobs/view/1\n");
        assert_eq!(job_list("[]"), "");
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
}


fn job_list(found: &str) -> String {
    #[derive(serde::Deserialize)]
    struct Job { title: String, details: String, link: String }
    let jobs: Vec<Job> = serde_json::from_str(found).unwrap_or_default();
    if jobs.is_empty() { return String::new(); }
    let mut text = String::from("Shortlist these jobs from the page I have open:\n");
    for (number, job) in jobs.iter().enumerate() {
        text.push_str(&format!("{}. {} · {}\n   {}\n", number + 1, job.title, job.details, job.link));
    }
    text
}

impl Session {
    fn resume(&mut self) {
        if writeln!(self.input, "resume").is_ok() {
            self.paused = false;
            self.status = "Checking this page…".into();
        } else {
            self.finished = true;
            self.status = "Browser connection closed.".into();
        }
    }
}
