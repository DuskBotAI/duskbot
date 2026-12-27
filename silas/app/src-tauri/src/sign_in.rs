use std::path::PathBuf;
use std::sync::Arc;

use anyhow::{ensure, Result};
use serde::Serialize;
use silas_ai::ToolCall;
use silas_connectors::vault::{self, Entry, Login, Vault};
use silas_core::Store;
use tauri::{AppHandle, State};

use crate::browser::{typed, BotBrowser};
use crate::state::{lock, text, AppState, Res, Shared};
use crate::vault_gate::{self, Remembered, VaultGate};

pub const TOOL: &str = "browser_sign_in";

/// A login the bot needs from the person.
///
/// Security invariant: `site` is read from the page by Silas, never taken from the bot's arguments.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignIn {
    pub site: String,
    /// A user name to start from; empty when none is known.
    pub user: String,
    /// The site refused the login the bot already had.
    pub rejected: bool,
}

/// Finds out when a bot's `browser_sign_in` has no login to fill.
pub struct SignIns {
    pub browser: BotBrowser,
    pub data_dir: PathBuf,
    pub store: Arc<Store>,
    pub bot_id: String,
    pub sign_up_email: String,
}

impl SignIns {
    pub fn new(state: &AppState, browser: BotBrowser, bot_id: &str) -> Self {
        let sign_up_email = lock(&state.local).sign_up_email.clone();
        Self { browser, data_dir: state.data_dir.clone(), store: state.store.clone(), bot_id: bot_id.to_owned(), sign_up_email }
    }

    /// The login to ask the person for before `call` runs, or `None` when it can run as it is.
    pub fn wanted(&self, call: &ToolCall) -> Option<SignIn> {
        if call.name != TOOL || self.browser.driver.control.user_has_control() {
            return None;
        }
        let site = typed::site_of(&self.browser.driver.state().url)?;
        let rejected = call.arguments["rejected"].as_bool().unwrap_or(false);
        let gate = VaultGate::new(&self.data_dir, self.store.clone(), &self.bot_id);
        if !rejected && (gate.allows(&site) || self.browser.tools.has_login_once(&site)) {
            return None;
        }
        let user = gate.user(&site).or_else(|| known_user(&vault::list(&self.data_dir).unwrap_or_default(), &site));
        Some(SignIn { user: user.unwrap_or_else(|| self.sign_up_email.clone()), site, rejected })
    }
}

fn known_user(saved: &[Entry], site: &str) -> Option<String> {
    saved.iter().find(|entry| vault::serves(&entry.site, site)).map(|entry| entry.user.clone())
}

/// Takes the login the person typed for a waiting sign-in, then lets the bot fill it.
#[tauri::command]
pub async fn sign_in_submit(app: AppHandle, shared: State<'_, Shared>, request_id: String, username: String, password: String, save: bool) -> Res<()> {
    let state = shared.get()?;
    submit(&app, &state, &request_id, username.trim(), password, save).map_err(text)
}

fn submit(app: &AppHandle, state: &AppState, request_id: &str, user: &str, password: String, save: bool) -> Result<()> {
    ensure!(!user.is_empty(), "Type your email or username.");
    ensure!(!password.is_empty(), "Type your password.");
    let (bot_id, asked) = state.approvals.sign_in(request_id)?;
    let browser = state.embedded.get(app, &state.data_dir, &state.store, &bot_id);
    if save {
        let outcome = vault_gate::remember(&Vault::new(&state.data_dir), &state.store, &bot_id, &asked.site, user, &password)?;
        browser.tools.forget_login_once();
        if asked.rejected && user != asked.user {
            vault_gate::revoke(&state.store, &bot_id, &asked.site, &asked.user)?;
        }
        if outcome != Remembered::Unchanged {
            browser.driver.announce_saved(&asked.site, user, outcome == Remembered::Updated);
        }
    } else {
        browser.tools.use_login_once(Login { site: asked.site, user: user.to_owned(), password });
    }
    state.approvals.resolve(request_id, true).map(drop)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_login_saved_for_the_site_suggests_its_user_name() {
        let saved = [("other.example.net", "x"), ("example.org", "me@example.test")].map(|(site, user)| Entry { site: site.into(), user: user.into() });
        assert_eq!(known_user(&saved, "jobs.example.org").as_deref(), Some("me@example.test"));
        assert_eq!(known_user(&saved, "example.org.evil.test"), None);
    }
}
