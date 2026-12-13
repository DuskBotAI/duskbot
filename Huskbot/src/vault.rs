use super::*;

const PREFIX: &str = if cfg!(feature = "silas") { "Silas/Vault/v1/" } else { "Huskbot/Vault/v1/" };

#[derive(Default)]
pub(super) struct Vault {
    loaded: bool,
    entries: Vec<(String, String)>,
    selected: Option<(String, String)>,
    site: String,
    user: String,
    password: String,
    revealed: Option<(String, std::time::Instant)>,
    confirm_delete: bool,
    feedback: String,
}

fn target(site: &str, user: &str) -> String {
    let encode = |s: &str| -> String { s.bytes().map(|b| format!("{b:02x}")).collect() };
    format!("{PREFIX}{}/{}", encode(site), encode(user))
}

fn labels(key: &str) -> Option<(String,String)> {
    let (site,user) = key.strip_prefix(PREFIX)?.split_once('/')?;
    fn decode(s: &str) -> Option<String> {
        if s.is_empty() || s.len() % 2 != 0 || !s.is_ascii() { return None; }
        let bytes = (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i+2],16).ok()).collect::<Option<Vec<_>>>()?;
        String::from_utf8(bytes).ok()
    }
    Some((decode(site)?,decode(user)?))
}

fn site_host(site: &str) -> &str {
    let site = site.trim();
    let site = site.strip_prefix("https://").or_else(|| site.strip_prefix("http://")).unwrap_or(site);
    let site = site.split(['/', '?', '#']).next().unwrap_or(site);
    site.strip_prefix("www.").unwrap_or(site)
}

fn serves(site: &str, host: &str) -> bool {
    let site = site_host(site);
    !site.is_empty() && site.contains('.') && (host == site || host.strip_suffix(site).is_some_and(|rest| rest.ends_with('.')))
}

/// The saved login for the website serving `host`, as (website, user, password).
#[cfg(windows)]
pub(super) fn login_for(host: &str) -> Option<(String, String, String)> {
    use crate::windows_api::{list_vault_targets, read_key};
    let mut entries: Vec<_> = list_vault_targets(PREFIX).ok()?.iter().filter_map(|name| labels(name)).collect();
    entries.sort();
    let (site, user) = entries.into_iter().find(|(site, _)| serves(site, &host.to_lowercase()))?;
    let password = read_key(&target(&site, &user)).ok()??;
    Some((site_host(&site).to_owned(), user, password))
}

#[cfg(not(windows))]
pub(super) fn login_for(_host: &str) -> Option<(String, String, String)> { None }

impl Vault {
    #[cfg(windows)]
    pub(super) fn show(&mut self, ui: &mut Ui) {
        use crate::windows_api::{list_vault_targets, read_key, remove_key, save_key};
        if !self.loaded {
            match list_vault_targets(PREFIX) {
                Ok(names) => { self.entries = names.iter().filter_map(|n|labels(n)).collect(); self.entries.sort(); }
                Err(e) => self.feedback = format!("Could not open the Windows vault: {e}"),
            }
            self.loaded = true;
        }
        ui.heading("Password vault");
        ui.weak("Website logins saved in Windows Credential Manager for your Windows account on this device.");
        ScrollArea::vertical().show(ui, |ui| {
            if ui.button("New login").clicked() { *self = Self::default(); }
            let mut choice = None;
            for entry in &self.entries {
                if ui.selectable_label(self.selected.as_ref()==Some(entry),format!("{}  ·  {}",entry.0,entry.1)).clicked() {
                    choice=Some(entry.clone());
                }
            }
            if let Some((site,user))=choice {
                self.selected=Some((site.clone(),user.clone()));
                self.site=site; self.user=user; self.password.clear();
                self.revealed=None; self.confirm_delete=false; self.feedback.clear();
            }
            ui.separator();
            let editing=self.selected.is_some();
            ui.label("Website");
            ui.add_enabled(!editing,TextEdit::singleline(&mut self.site).hint_text("e.g. linkedin.com").char_limit(256));
            ui.label("Username or email");
            ui.add_enabled(!editing,TextEdit::singleline(&mut self.user).char_limit(256));
            ui.label(if editing {"New password"} else {"Password"});
            let mut field=TextEdit::singleline(&mut self.password).password(true).id_salt("vault-password").show(ui);
            field.state.clear_undoer();
            field.state.store(ui.ctx(),field.response.id);
            let site=self.site.trim().to_lowercase();
            let user=self.user.trim().to_owned();
            let key=target(&site,&user);
            if ui.add_enabled(!site.is_empty() && !user.is_empty() && !self.password.is_empty(),
                Button::new(if editing {"Update password"} else {"Save login"})).clicked() {
                let result=(|| -> anyhow::Result<()> {
                    if !editing { anyhow::ensure!(read_key(&key)?.is_none(),"This login already exists. Select it to update its password."); }
                    save_key(&key,&self.password)
                })();
                match result {
                    Ok(())=>{ self.selected=Some((site.clone(),user));self.site=site;self.password.clear();
                        self.loaded=false;self.revealed=None;self.confirm_delete=false;self.feedback="Login saved on this device.".into(); }
                    Err(e)=>self.feedback=e.to_string(),
                }
            }
            if editing {
                if self.revealed.as_ref().is_some_and(|(_,until)|std::time::Instant::now()>=*until){self.revealed=None;}
                if let Some((secret,until))=&self.revealed {
                    ui.monospace(secret);
                    ui.ctx().request_repaint_after(until.saturating_duration_since(std::time::Instant::now()));
                    if ui.button("Hide password").clicked(){self.revealed=None;}
                } else if ui.button("Show saved password for 10 seconds").clicked() {
                    match read_key(&key) {
                        Ok(Some(value))=>self.revealed=Some((value,std::time::Instant::now()+Duration::from_secs(10))),
                        Ok(None)=>{self.loaded=false;self.feedback="This login is no longer saved.".into();}
                        Err(e)=>self.feedback=e.to_string(),
                    }
                }
                if !self.confirm_delete {
                    if ui.button("Remove login").clicked(){self.confirm_delete=true;self.revealed=None;}
                } else {
                    ui.label("Remove this saved password from this device?");
                    ui.horizontal(|ui|{
                        if ui.button("Delete password").clicked(){
                            match remove_key(&key) {
                                Ok(())=>{*self=Self::default();self.feedback="Login removed.".into();}
                                Err(e)=>self.feedback=e.to_string(),
                            }
                        }
                        if ui.button("Cancel").clicked(){self.confirm_delete=false;}
                    });
                }
            }
            if !self.feedback.is_empty(){ui.label(&self.feedback);}
        });
    }

    #[cfg(not(windows))]
    pub(super) fn show(&mut self,ui:&mut Ui){ui.label("The local password vault requires Windows.");}
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn saved_login_is_only_offered_to_its_own_website() {
        assert!(serves("linkedin.com", "www.linkedin.com"));
        assert!(serves("https://www.linkedin.com/login", "www.linkedin.com"));
        assert!(!serves("linkedin.com", "notlinkedin.com"));
        assert!(!serves("linkedin.com", "linkedin.com.evil.example"));
        assert!(!serves("com", "www.linkedin.com"));
    }

    #[test]
    fn credential_names_keep_accounts_distinct_and_round_trip() {
        assert_ne!(target("seek.com.au","Atlas"),target("seek.com.au","atlas"));
        assert_eq!(labels(&target("例.jp","a/b@example.com")),Some(("例.jp".into(),"a/b@example.com".into())));
        assert_eq!(labels("PersonalBot/API/OpenAI"),None);
        assert_eq!(labels(&format!("{PREFIX}abc/ff")),None);
    }
}
