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
    session: Option<Session>,
}

struct Session {
    chat: usize,
    input: ChildStdin,
    events: Receiver<String>,
    status: String,
    paused: bool,
    finished: bool,
}

// Plain-language shortcuts only match a complete request. Quoted commands and
// questions about applying should still go to the conversation model.
pub(super) fn application_request(text: &str) -> Option<&str> {
    let text = text.trim();
    let (verb, rest) = text.split_once(char::is_whitespace).unwrap_or((text, ""));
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
        let config = serde_json::json!({"url":url,"name":self.name.trim(),"email":self.email.trim()});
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
        self.session = Some(Session { chat, input, events, status:"Opening the application…".into(), paused:false, finished:false });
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
            ui.label("Fill these optional contact details on this website");
            ui.add(TextEdit::singleline(&mut self.name).hint_text("Full name"));
            ui.add(TextEdit::singleline(&mut self.email).hint_text("Email address"));
            ui.weak("Huskbot opens a separate browser window and pauses for verification. You control final submission.");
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
                    if let Some(message) = line.strip_prefix("PAUSED ") {
                        s.status = message.to_owned();
                        s.paused = true;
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
                    if ui.add_enabled(s.paused, Button::new("Resume")).clicked() {
                        s.resume();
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
