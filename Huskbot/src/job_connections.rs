use super::*;
use serde_json::{json, Value};
use std::{fs, io::{BufRead, BufReader, Write}, path::Path, process::{Command, Stdio}};

const GMAIL: &str = if cfg!(feature = "silas") { "Silas/Connections/GmailReadonly" } else { "Huskbot/Connections/GmailReadonly" };

#[cfg(windows)]
fn credential() -> anyhow::Result<Option<String>> { crate::windows_api::read_key(GMAIL) }
#[cfg(not(windows))]
fn credential() -> anyhow::Result<Option<String>> { Ok(None) }

#[derive(Clone, Copy, Default, PartialEq)]
enum Section {
    #[default]
    Gmail, Chrome, LinkedIn, Seek, Web, Files, Group,
}

impl Section {
    fn title(self) -> &'static str {
        match self {
            Self::Gmail => "Gmail", Self::Chrome => "Google Chrome", Self::LinkedIn => "LinkedIn",
            Self::Seek => "SEEK", Self::Web => "Web search", Self::Files => "Files and workspace",
            Self::Group => "Job Hunt group",
        }
    }
}

#[derive(Default)]
pub(super) struct JobTools {
    folder: String,
    client_file: String,
    gmail_address: String,
    gmail_password: String,
    web_query: String,
    account: Option<String>,
    checked: bool,
    section: Section,
    group_index: Option<usize>,
    feedback: String,
    pending: Option<Receiver<Value>>,
    operation: String,
    setup: HashMap<usize, ChatSetup>,
    tracker_candidate: String,
    destination: Option<usize>,
    latest: Option<String>,
}

fn worker(args: Value, tx: &mpsc::Sender<Value>, ctx: &Context) -> anyhow::Result<()> {
    let dir = tempfile::tempdir()?;
    for (name, data) in [
        ("job_tools.mjs", include_str!("../connectors/job_tools.mjs")),
        ("jobs.mjs", include_str!("../connectors/jobs.mjs")),
        ("tracker.mjs", include_str!("../connectors/tracker.mjs")),
        ("gmail.mjs", include_str!("../connectors/gmail.mjs")),
        ("imap.mjs", include_str!("../connectors/imap.mjs")),
        ("boards.json", include_str!("../connectors/boards.json")),
    ] { fs::write(dir.path().join(name), data)?; }
    let node = std::env::var_os("ProgramFiles").map(PathBuf::from).map(|p|p.join("nodejs/node.exe"))
        .filter(|p|p.is_file()).unwrap_or_else(||"node".into());
    let mut cmd = Command::new(node);
    #[cfg(windows)] {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd.arg(dir.path().join("job_tools.mjs")).stdin(Stdio::piped())
        .stdout(Stdio::piped()).stderr(Stdio::null()).spawn()?;
    let mut input = child.stdin.take().unwrap();
    writeln!(input,"{args}")?;
    drop(input);
    let mut final_event = false;
    for line in BufReader::new(child.stdout.take().unwrap()).lines() {
        let event: Value = serde_json::from_str(&line?)?;
        final_event |= ["error","text","credential"].iter().any(|k|event.get(k).is_some());
        tx.send(event).map_err(|_|anyhow::anyhow!("App closed"))?;
        ctx.request_repaint();
    }
    let status = child.wait()?;
    anyhow::ensure!(final_event, "Connector stopped before returning results ({status}).");
    Ok(())
}

fn legacy_root() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE").map(|p|PathBuf::from(p).join(".duskbot"))
}

pub(super) fn discover_folder() -> Option<PathBuf> {
    let direct=std::path::absolute("/workspace/job-search").ok()?;
    if direct.is_dir() {return Some(direct);}
    let root=legacy_root()?.join("task-workspaces");
    let mut found=None;
    for bot in fs::read_dir(root).ok()?.flatten() {
        if !bot.file_type().is_ok_and(|f|f.is_dir()){continue;}
        let Ok(tasks)=fs::read_dir(bot.path()) else {continue;};
        for task in tasks.flatten() {
            let dir=task.path().join("job-search");
            if dir.join("applications.json").is_file(){
                if found.is_some(){return None;}
                found=Some(dir);
            }
        }
    }
    found
}

fn job_group(ws: &Workspace) -> Option<usize> {
    let is_group=|c:&Chat|c.is_group||!c.member_ids.is_empty();
    if let Some(i)=ws.chats.iter().position(|c|is_group(c)&&c.title.eq_ignore_ascii_case("Job Hunt")){return Some(i);}
    let groups: Vec<Value>=serde_json::from_reader(fs::File::open(legacy_root()?.join("groups.json")).ok()?).ok()?;
    let group=groups.iter().find(|g|g["name"].as_str().is_some_and(|n|n.trim().eq_ignore_ascii_case("Job Hunt")))?;
    ws.chats.iter().position(|c|is_group(c)&&(Some(c.id.as_str())==group["threadId"].as_str()
        || group["tasks"].as_array().is_some_and(|t|t.iter().any(|x|x["threadId"].as_str()==Some(&c.id)))))
}

pub(super) fn scan_request(value: &str) -> bool {
    matches!(value.trim().trim_end_matches(['.', '!']).to_ascii_lowercase().as_str(),
        "/jobscan" | "run job scan" | "run a job scan" | "run the job scan" | "run the full job scan" | "do a full job scan")
}

fn find_google_client(app_dir: Option<&Path>, downloads: Option<&Path>) -> Option<PathBuf> {
    let bundled = app_dir.map(|dir| dir.join("google-desktop-client.json"));
    if let Some(path) = bundled.filter(|p| p.is_file()) { return Some(path); }
    let mut candidates = fs::read_dir(downloads?).ok()?.flatten().filter_map(|entry| {
        let path = entry.path();
        let name = path.file_name()?.to_str()?;
        (name.starts_with("client_secret_") && name.ends_with(".apps.googleusercontent.com.json")
            && entry.file_type().ok()?.is_file()).then_some(path)
    });
    let only = candidates.next()?;
    candidates.next().is_none().then_some(only)
}

#[derive(Clone, Copy, PartialEq)]
enum Needed { Gmail, Folder }

struct ChatSetup {
    task: &'static str,
    needed: Needed,
    detail: String,
    folder: String,
}

pub(super) fn gmail_request(text: &str) -> bool {
    matches!(text.trim().trim_end_matches(['.','!']).to_ascii_lowercase().as_str(),
        "/gmail" | "check my gmail" | "check gmail" | "check my application confirmations"
        | "check gmail for application confirmations" | "check my gmail for application confirmations")
}

fn default_client() -> Option<PathBuf> {
    let exe=std::env::current_exe().ok();
    let downloads=std::env::var_os("USERPROFILE").map(|p|PathBuf::from(p).join("Downloads"));
    find_google_client(exe.as_deref().and_then(Path::parent), downloads.as_deref())
}

fn remember_client(path: PathBuf) -> PathBuf {
    let kept = std::env::current_exe().ok()
        .and_then(|exe| exe.parent().map(|dir| dir.join("google-desktop-client.json")));
    match kept {
        Some(kept) if kept != path && fs::copy(&path, &kept).is_ok() => kept,
        _ => path,
    }
}

fn gmail_password_form(ui: &mut Ui, idle: bool, address: &mut String, password: &mut String) -> bool {
    ui.horizontal_wrapped(|ui| {
        ui.label("1.");
        ui.hyperlink_to("Create a Google app password", "https://myaccount.google.com/apppasswords");
        ui.label("(Google asks for 2-Step Verification first).");
    });
    ui.label("2. Type your Gmail address and paste the 16-character password.");
    ui.add_enabled(idle, TextEdit::singleline(address).hint_text("you@gmail.com").desired_width(320.0));
    let mut field = TextEdit::singleline(password).password(true).hint_text("App password").desired_width(320.0).show(ui);
    field.state.clear_undoer();
    field.state.store(ui.ctx(), field.response.id);
    ui.weak("Silas only reads the subject and sender of application confirmations. The app password itself can open your whole mailbox, so it stays in Windows Credential Manager and you can revoke it in Google at any time.");
    let ready = idle && address.contains('@') && !password.trim().is_empty();
    ui.add_enabled(ready, Button::new(RichText::new("Connect Gmail").strong())).clicked()
}

fn gmail_setup_steps(ui: &mut Ui) {
    ui.label("One-time Google setup (about two minutes). Silas remembers it afterwards:");
    ui.horizontal_wrapped(|ui| {
        ui.label("1.");
        ui.hyperlink_to("Turn on the Gmail API", "https://console.cloud.google.com/apis/library/gmail.googleapis.com");
    });
    ui.horizontal_wrapped(|ui| {
        ui.label("2.");
        ui.hyperlink_to("Create an OAuth client", "https://console.cloud.google.com/apis/credentials");
        ui.label("→ Create credentials → OAuth client ID → Desktop app → Download JSON.");
    });
    ui.label("3. Click Connect with Google. Silas finds the file in Downloads, or lets you pick it.");
    ui.weak("If Google says the app is in testing, add your own address as a test user on the consent screen.");
}

impl JobTools {
    pub(super) fn idle(&self) -> bool { self.pending.is_none() }
    pub(super) fn scanning_chat(&self, index: usize) -> bool { self.pending.is_some() && self.destination == Some(index) }
}

impl App {
    pub(super) fn chat_job(&mut self, task: &'static str, index: usize, ctx: &Context) {
        if !self.job_tools.idle() { return; }
        let missing_folder = task=="scan" && !Path::new(&self.workspace.job_folder).is_dir();
        let needed = if missing_folder {Some(Needed::Folder)}
            else if !matches!(credential(), Ok(Some(_))) {Some(Needed::Gmail)} else {None};
        if let Some(needed)=needed {
            self.job_tools.setup.insert(index,ChatSetup{task,needed,detail:String::new(),folder:String::new()});
        } else {
            self.job_tools.setup.remove(&index);
            self.start_job_tool(task,Some(index),ctx);
        }
    }

    pub(super) fn chat_connection_prompt(&mut self, ui:&mut Ui, index:usize) {
        let idle=self.job_tools.idle();
        let Some(form)=self.job_tools.setup.get_mut(&index) else {return;};
        let mut op=None;
        let mut cancel=false;
        ui.group(|ui|{
            match form.needed {
                Needed::Gmail => {
                    ui.strong("Connect Gmail on this device");
                    if gmail_password_form(ui,idle,&mut self.job_tools.gmail_address,&mut self.job_tools.gmail_password) {
                        op=Some("connect_password");
                    }
                    ui.collapsing("Use a Google client file instead (read-only access)",|ui|{
                        gmail_setup_steps(ui);
                        if ui.add_enabled(idle,Button::new("Connect with Google")).clicked() {
                            #[allow(unused_mut)]
                            let mut path=default_client();
                            #[cfg(windows)]
                            if path.is_none(){path=bot_panel::browse_file();}
                            if let Some(path)=path {
                                self.job_tools.client_file=remember_client(path).display().to_string();
                                op=Some("connect");
                            } else {form.detail="Choose a Google Desktop OAuth client JSON file to start sign-in.".into();}
                        }
                    });
                    if form.task=="scan" && ui.add_enabled(idle,Button::new("Scan without Gmail")).clicked(){op=Some("scan_offline_mail");}
                }
                Needed::Folder => {
                    ui.strong("Connect your job-search folder on this device");
                    ui.label("Select applications.json, tracker.csv, or config.json from your existing tracker folder.");
                    #[cfg(windows)]
                    if ui.add_enabled(idle,Button::new("Choose tracker file")).clicked() {
                        if let Some(path)=bot_panel::browse_file() {
                            if let Some(dir)=path.parent(){form.folder=dir.display().to_string();}
                        }
                    }
                    ui.add_enabled(idle,TextEdit::singleline(&mut form.folder).hint_text("Full job-search folder path"));
                    if ui.add_enabled(idle&&!form.folder.trim().is_empty(),Button::new("Connect and continue")).clicked(){
                        self.job_tools.folder=form.folder.clone();op=Some("tracker");
                    }
                }
            }
            if !form.detail.is_empty(){ui.label(&form.detail);}
            if idle {cancel=ui.small_button("Cancel request").clicked();}
            else {ui.label("Waiting for connection setup…");}
        });
        if cancel || op==Some("scan_offline_mail"){self.job_tools.setup.remove(&index);}
        if let Some(op)=op {self.start_job_tool(op,Some(index),ui.ctx());}
    }

    pub(super) fn start_job_tool(&mut self, op: &str, chat: Option<usize>, ctx: &Context) {
        if self.job_tools.pending.is_some() { return; }
        let folder = if op == "tracker" { self.job_tools.folder.trim() } else { &self.workspace.job_folder };
        if op=="tracker" { self.job_tools.tracker_candidate=folder.to_owned(); }
        let mut args = json!({"op":op, "folder":folder,"client":self.job_tools.client_file.trim().trim_matches('"')});
        if op=="connect_password" {
            args["email"]=json!(self.job_tools.gmail_address.trim());
            args["password"]=json!(std::mem::take(&mut self.job_tools.gmail_password));
        }
        let (tx,rx) = mpsc::channel();
        self.job_tools.pending = Some(rx);
        self.job_tools.operation = op.into();
        self.job_tools.destination = chat;
        if matches!(op,"scan"|"scan_offline_mail") { self.job_tools.latest = None; }
        self.job_tools.feedback = "Working…".into();
        let ctx = ctx.clone();
        thread::spawn(move || {
            let result = (|| -> anyhow::Result<()> {
                let mut args = args;
                if matches!(args["op"].as_str(), Some("scan" | "gmail")) {
                    if let Some(key) = credential()? { args["auth"] = serde_json::from_str(&key)?; }
                    anyhow::ensure!(args["op"] != "gmail" || !args["auth"].is_null(), "Connect Gmail first.");
                }
                worker(args,&tx,&ctx)
            })();
            if let Err(e) = result { let _ = tx.send(json!({"error":e.to_string()})); }
            drop(tx);
            ctx.request_repaint();
        });
    }

    pub(super) fn poll_job_tools(&mut self, ctx: &Context) {
        loop {
            let Some(rx) = &self.job_tools.pending else { return; };
            let event = match rx.try_recv() {
                Ok(e)=>e, Err(TryRecvError::Empty)=>return,
                Err(TryRecvError::Disconnected)=>{ self.job_tools.pending=None; return; }
            };
            if let Some(url) = event["oauth"].as_str() {
                if url.starts_with("https://accounts.google.com/o/oauth2/v2/auth?") {
                    ctx.open_url(egui::OpenUrl::new_tab(url));
                    self.job_tools.feedback = "Complete Google sign-in in your browser.".into();
                }
                continue;
            }
            #[cfg(windows)]
            if let Some(key) = event["credential"].as_str() {
                match crate::windows_api::save_key(GMAIL,key) {
                    Ok(())=>{
                        self.job_tools.checked=false; self.job_tools.feedback="Gmail connected.".into();
                        if let Some(i)=self.job_tools.destination.take() {
                            if let Some(form)=self.job_tools.setup.remove(&i){
                                self.job_tools.pending=None;self.start_job_tool(form.task,Some(i),ctx);return;
                            }
                        }
                    }
                    Err(e)=>{
                        self.job_tools.feedback=format!("Could not store Gmail authorization: {e}");
                        if let Some(i)=self.job_tools.destination.take() {
                            if let Some(form)=self.job_tools.setup.get_mut(&i){form.detail=self.job_tools.feedback.clone();}
                        }
                    }
                }
                continue;
            }
            let error = event["error"].as_str();
            let mut text = error.or_else(||event["text"].as_str()).unwrap_or("No result.").to_owned();
            if error.is_none() {
                if self.job_tools.operation=="tracker" {
                    let old=std::mem::replace(&mut self.workspace.job_folder,self.job_tools.tracker_candidate.clone());
                    if let Err(e)=storage::save(&self.data_path,&self.workspace) {
                        self.workspace.job_folder=old;text=format!("Could not save workspace connection: {e}");
                    } else if let Some(i)=self.job_tools.destination {
                        if let Some(form)=self.job_tools.setup.remove(&i){
                            self.job_tools.pending=None;self.job_tools.destination=None;
                            self.chat_job(form.task,i,ctx);return;
                        }
                    }
                }
                if matches!(self.job_tools.operation.as_str(),"scan"|"scan_offline_mail") {self.job_tools.latest=Some(text.clone());}
            }
            if let Some(i)=self.job_tools.destination.take() {
                if let Some(form)=self.job_tools.setup.get_mut(&i) {
                    form.detail=text.clone(); self.job_tools.feedback=text; continue;
                }
                if error.is_some() && (text.contains("HTTP 401") || text.contains("Google returned HTTP 400") || text.contains("Gmail refused")) {
                    let task=if self.job_tools.operation=="gmail" {"gmail"} else {"scan"};
                    self.job_tools.setup.insert(i,ChatSetup{task,needed:Needed::Gmail,detail:"Google authorization needs attention. Reconnect to continue.".into(),folder:String::new()});
                    continue;
                }
                let label = if self.job_tools.operation=="gmail" {"Gmail confirmations"} else {"Job scan"};
                self.save_reply(i,new_message("assistant",format!("{label}\n\n{text}")));
            }
            self.job_tools.feedback=text;
        }
    }

    pub(super) fn connector_sections(&mut self, ui: &mut Ui) {
        ui.heading("Connectors");
        for section in [Section::Gmail, Section::Chrome, Section::LinkedIn, Section::Seek, Section::Web, Section::Files, Section::Group] {
            ui.selectable_value(&mut self.job_tools.section, section, section.title());
        }
        ui.separator();
        if ui.button("Password vault").clicked() { self.change_view(View::Vault); }
    }

    pub(super) fn job_connections(&mut self, ui: &mut Ui) {
        if !self.job_tools.checked {
            self.job_tools.account=match credential() {
                Ok(key)=>key.and_then(|k|serde_json::from_str::<Value>(&k).ok()).and_then(|v|v["email"].as_str().map(str::to_owned)),
                Err(e)=>{self.job_tools.feedback=format!("Credential store unavailable: {e}");None}
            };
            self.job_tools.group_index=job_group(&self.workspace);
            self.job_tools.checked=true;
        }
        if self.job_tools.folder.is_empty() {
            self.job_tools.folder=if self.workspace.job_folder.is_empty() {
                let mut dirs=vec![PathBuf::from("/workspace/job-search")];
                if let Some(d)=std::env::var_os("HROK_JOB_AGENT_DIR"){dirs.push(d.into());}
                if let Some(d)=std::env::var_os("LOCALAPPDATA"){dirs.push(PathBuf::from(d).join("hrok-job-agent"));}
                dirs.into_iter().find(|p|p.is_dir()).and_then(|p|p.canonicalize().ok())
                    .unwrap_or_else(||std::env::current_dir().unwrap_or_default().ancestors().last().unwrap_or(Path::new("/")).join("workspace/job-search")).display().to_string()
            } else { self.workspace.job_folder.clone() };
        }
        let idle=self.job_tools.pending.is_none();
        ScrollArea::vertical().show(ui,|ui|{
            ui.heading(self.job_tools.section.title());
            ui.separator();
            match self.job_tools.section {
                Section::Gmail => {
                    if ui.button("Open Gmail in my browser").clicked() {
                        ui.ctx().open_url(egui::OpenUrl::new_tab("https://mail.google.com/"));
                    }
            if let Some(email)=&self.job_tools.account {
                ui.label(format!("Connected: {email}"));
                if ui.add_enabled(idle,Button::new("Check confirmations")).clicked(){self.start_job_tool("gmail",None,ui.ctx());}
                #[cfg(windows)]
                if ui.add_enabled(idle,Button::new("Disconnect Gmail on this device")).clicked(){
                    match crate::windows_api::remove_key(GMAIL) {
                        Ok(())=>{self.job_tools.account=None; self.job_tools.feedback="Gmail disconnected.".into();}
                        Err(e)=>self.job_tools.feedback=e.to_string(),
                    }
                }
            } else {
                ui.weak("Let the bot check application confirmations in your inbox.");
                if gmail_password_form(ui,idle,&mut self.job_tools.gmail_address,&mut self.job_tools.gmail_password) {
                    self.start_job_tool("connect_password",None,ui.ctx());
                }
                ui.collapsing("Use a Google client file instead (read-only access)",|ui|{
                    gmail_setup_steps(ui);
                    if ui.add_enabled(idle,Button::new("Connect with Google")).clicked() {
                        #[allow(unused_mut)]
                        let mut path=default_client();
                        #[cfg(windows)]
                        if path.is_none(){path=bot_panel::browse_file();}
                        if let Some(path)=path {
                            self.job_tools.client_file=remember_client(path).display().to_string();
                            self.start_job_tool("connect",None,ui.ctx());
                        } else {
                            self.job_tools.feedback="No Google client file was chosen. Finish step 2, then click Connect with Google again.".into();
                        }
                    }
                });
            }
            }
            Section::Chrome => {
            ui.label("Connector accounts use a dedicated Chrome profile on this laptop. Sign in once there to reuse the account for applications.");
            if ui.button("Open connector Chrome").clicked() {
                self.job_tools.feedback = match browser::open_account_site("chrome://newtab/") {
                    Ok(()) => "Opened the connector Chrome profile.".into(), Err(e) => e.to_string()
                };
            }
            }
            Section::LinkedIn | Section::Seek => {
                let (site,url) = browser::ACCOUNT_SITES[if self.job_tools.section == Section::LinkedIn {0} else {1}];
                ui.horizontal_wrapped(|ui| {
                    if ui.button(format!("Open {site} in my browser")).clicked() {
                        ui.ctx().open_url(egui::OpenUrl::new_tab(url));
                    }
                    if ui.button(format!("Open {site} for assisted applications")).clicked() {
                        self.job_tools.feedback = match browser::open_account_site(url) {
                            Ok(()) => format!("Opened {site} in the connector profile. Sign in there."),
                            Err(e) => e.to_string(),
                        };
                    }
                });
            ui.weak(format!("To apply, close the connector Chrome windows and enter /apply followed by the listing URL in chat. It opens signed in and goes to the application form. If {site} asks you to sign in again, your saved login is used. You review and submit the application."));
            if ui.button(format!("Save my {site} login in the Password vault")).clicked() { self.change_view(View::Vault); }
            }
            Section::Web => {
            ui.label("The scan reads live employer boards. Open web search for wider discovery.");
            ui.horizontal_wrapped(|ui| {
                ui.add(TextEdit::singleline(&mut self.job_tools.web_query).hint_text("Role, company or location"));
                if ui.add_enabled(!self.job_tools.web_query.trim().is_empty(),Button::new("Search in browser")).clicked() {
                    let query:String=self.job_tools.web_query.trim().bytes().map(|b|format!("%{b:02X}")).collect();
                    ui.ctx().open_url(egui::OpenUrl::new_tab(format!("https://www.google.com/search?q={query}")));
                }
            });
            }
            Section::Files => {
            ui.label("Reads applications.json and blocked vacancies, a tracker.csv, or a configured job-agent tracker.");
            if !self.workspace.job_folder.is_empty() {ui.label(format!("Connected folder: {}",self.workspace.job_folder));}
            ui.add_enabled(idle,TextEdit::singleline(&mut self.job_tools.folder).desired_width(420.0));
            if ui.add_enabled(idle,Button::new("Check and connect folder")).clicked() {self.start_job_tool("tracker",None,ui.ctx());}
            }
            Section::Group => {
            let group=self.job_tools.group_index;
            if let Some(i)=group {
                ui.label("Share a finished scan with this local group when you choose.");
                if ui.button("Open Job Hunt").clicked(){self.select_scope(ChatScope::Groups);self.select_chat(i);self.change_view(View::Chats);}
                if ui.add_enabled(self.job_tools.latest.is_some(),Button::new("Share latest scan to Job Hunt")).clicked(){
                    let report=self.job_tools.latest.as_ref().unwrap().clone();
                    self.workspace.chats[i].messages.push(new_message("app",report));
                    match storage::save(&self.data_path,&self.workspace) {
                        Ok(())=>{self.job_tools.latest=None;self.search_dirty=true;self.job_tools.feedback="Scan shared to the local Job Hunt group.".into();}
                        Err(e)=>{self.workspace.chats[i].messages.pop();self.job_tools.feedback=e.to_string();}
                    }
                }
            } else {ui.weak("No Job Hunt group in this workspace. Group sharing is off.");}
            }
            }
            ui.separator();
            if ui.add_enabled(idle&&!self.workspace.job_folder.is_empty(),Button::new("Run job scan")).clicked(){self.start_job_tool("scan",None,ui.ctx());}
            if !idle {ui.spinner();}
            ui.label(&self.job_tools.feedback);
        });
    }
}


#[cfg(test)]
mod client_tests {
    use super::*;

    #[test]
    fn discovers_a_single_download_and_prefers_the_configured_app_client() {
        let dir = tempfile::tempdir().unwrap();
        let file = |name: &str| dir.path().join(name);
        let one=file("client_secret_alpha.apps.googleusercontent.com.json");
        fs::write(&one,"{}").unwrap();
        assert_eq!(find_google_client(None,Some(dir.path())),Some(one));
        fs::write(file("client_secret_beta.apps.googleusercontent.com.json"),"{}").unwrap();
        assert!(find_google_client(None,Some(dir.path())).is_none());
        let app_client=file("google-desktop-client.json");
        fs::write(&app_client,"{}").unwrap();
        assert_eq!(find_google_client(Some(dir.path()),Some(dir.path())),Some(app_client));
    }
}
