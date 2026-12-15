use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use silas_browser::{Contact, Session, Status};
use silas_connectors::gmail::{self, GmailAuth, GoogleClient};
use silas_connectors::imap::{self, AppPassword};
use silas_connectors::{jobs, vault};
use silas_core::profile;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_opener::OpenerExt;

use crate::dto::{BrowserEvent, BrowserStatusView, CheckOutcome, ReplyDone};
use crate::state::{lock, new_message, text, AppState, BrowserEntry, Res, Shared};

#[derive(Serialize)]
pub struct VaultLogin {
    host: String,
    username: String,
}

fn logins(data_dir: &Path) -> Res<Vec<VaultLogin>> {
    Ok(vault::list(data_dir).map_err(text)?.into_iter().map(|e| VaultLogin { host: e.site, username: e.user }).collect())
}

#[tauri::command]
pub async fn vault_list(shared: State<'_, Shared>) -> Res<Vec<VaultLogin>> {
    logins(&shared.get()?.data_dir)
}

#[tauri::command]
pub async fn vault_save(shared: State<'_, Shared>, host: String, username: String, password: String) -> Res<Vec<VaultLogin>> {
    let state = shared.get()?;
    vault::save(&state.data_dir, host.trim(), username.trim(), &password, true).map_err(text)?;
    logins(&state.data_dir)
}

#[tauri::command]
pub async fn vault_remove(shared: State<'_, Shared>, host: String, username: String) -> Res<Vec<VaultLogin>> {
    let state = shared.get()?;
    vault::remove(&state.data_dir, &host, &username).map_err(text)?;
    logins(&state.data_dir)
}

fn status_view(chat_id: &str, url: &str, status: &Status) -> BrowserStatusView {
    let state = if status.finished {
        "finished"
    } else if status.paused {
        "needs_you"
    } else {
        "running"
    };
    let title = url::Url::parse(url).ok().and_then(|u| u.host_str().map(str::to_owned)).unwrap_or_default();
    BrowserStatusView {
        chat_id: chat_id.to_owned(),
        state,
        url: url.to_owned(),
        title,
        detail: status.message.clone(),
        can_apply: status.can_apply,
    }
}

fn contact(state: &AppState) -> Contact {
    let name = profile::read(&state.data_dir).ok().flatten().map(|p| p.display_name).unwrap_or_default();
    let email = gmail::stored().ok().flatten().map(|auth| auth.email().to_owned()).unwrap_or_default();
    Contact { name, email }
}

pub fn session(state: &AppState, chat_id: &str) -> Res<BrowserEntry> {
    lock(&state.browsers).get(chat_id).cloned().ok_or_else(|| "Open the application browser first.".to_owned())
}

fn watch(app: AppHandle, chat_id: String, url: String, session: Arc<Session>) {
    tokio::spawn(async move {
        let mut last = None;
        loop {
            let status = session.poll();
            if last.as_ref() != Some(&status) {
                let view = status_view(&chat_id, &url, &status);
                let _ = app.emit("browser:status", BrowserEvent { chat_id: chat_id.clone(), status: view });
                if status.finished {
                    break;
                }
                last = Some(status);
            }
            tokio::time::sleep(Duration::from_millis(400)).await;
        }
    });
}

pub async fn open_browser(app: &AppHandle, state: &AppState, chat_id: &str, url: &str) -> anyhow::Result<BrowserStatusView> {
    if let Some(previous) = lock(&state.browsers).remove(chat_id) {
        previous.session.stop();
    }
    let profile_dir = Some(state.data_dir.join("browser-profile"));
    let opened = Arc::new(Session::open(chat_id, url, profile_dir, contact(state), Some(&state.data_dir)).await?);
    lock(&state.browsers).insert(chat_id.to_owned(), BrowserEntry { session: opened.clone(), url: url.to_owned() });
    let view = status_view(chat_id, url, &opened.poll());
    watch(app.clone(), chat_id.to_owned(), url.to_owned(), opened);
    Ok(view)
}

#[tauri::command]
pub async fn browser_open(app: AppHandle, shared: State<'_, Shared>, chat_id: String, url: String) -> Res<BrowserStatusView> {
    let state = shared.get()?;
    open_browser(&app, &state, &chat_id, url.trim()).await.map_err(text)
}

#[tauri::command]
pub async fn browser_resume(shared: State<'_, Shared>, chat_id: String) -> Res<BrowserStatusView> {
    let state = shared.get()?;
    let entry = session(&state, &chat_id)?;
    entry.session.resume();
    Ok(status_view(&chat_id, &entry.url, &entry.session.poll()))
}

#[tauri::command]
pub async fn browser_apply(shared: State<'_, Shared>, chat_id: String) -> Res<BrowserStatusView> {
    let state = shared.get()?;
    let entry = session(&state, &chat_id)?;
    entry.session.apply();
    Ok(status_view(&chat_id, &entry.url, &entry.session.poll()))
}

#[tauri::command]
pub async fn browser_read_jobs(app: AppHandle, shared: State<'_, Shared>, chat_id: String) -> Res<()> {
    let state = shared.get()?;
    let entry = session(&state, &chat_id)?;
    let found = entry.session.read_jobs().await.map_err(text)?;
    let body = if found.trim().is_empty() { "No job links on this page.".to_owned() } else { found };
    let message = state.append(&chat_id, new_message("app", body)).map_err(text)?;
    let message = crate::dto::message_view(&message, &[]);
    let _ = app.emit("reply:done", ReplyDone { chat_id, bot_id: None, message: Some(message), actions: Vec::new(), more: false });
    Ok(())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GmailConnect {
    mode: String,
    address: Option<String>,
    password: Option<String>,
    client_file: Option<String>,
}

#[tauri::command]
pub async fn gmail_connect(app: AppHandle, request: GmailConnect) -> Res<CheckOutcome> {
    let auth = match request.mode.as_str() {
        "password" => {
            let password = AppPassword {
                email: request.address.unwrap_or_default(),
                app_password: request.password.unwrap_or_default(),
            }
            .normalized();
            match imap::check_app_password(&password).await {
                Ok(_) => GmailAuth::AppPassword(password),
                Err(error) => return Ok(CheckOutcome::failed(text(error))),
            }
        }
        "oauth" => {
            let file = PathBuf::from(request.client_file.ok_or("Choose your Google desktop client file.")?);
            let client = GoogleClient::from_file(&file).map_err(text)?;
            let authorization = gmail::connect(&client).await.map_err(text)?;
            app.opener().open_url(authorization.url.clone(), None::<&str>).map_err(|e| e.to_string())?;
            match authorization.finish().await {
                Ok(credential) => GmailAuth::OAuth(credential),
                Err(error) => return Ok(CheckOutcome::failed(text(error))),
            }
        }
        other => return Err(format!("Unknown Gmail connection {other}.")),
    };
    gmail::store(&auth).map_err(text)?;
    Ok(CheckOutcome::ok(format!("Gmail connected as {}.", auth.email())))
}

#[tauri::command]
pub async fn jobs_scan(app: AppHandle, shared: State<'_, Shared>, chat_id: Option<String>) -> Res<CheckOutcome> {
    let state = shared.get()?;
    let folder = state.ws().job_folder.clone();
    if folder.is_empty() {
        return Ok(CheckOutcome::failed("Choose your job tracker folder first."));
    }
    let auth = gmail::stored().ok().flatten();
    let report = match jobs::scan(Path::new(&folder), auth.as_ref()).await {
        Ok(report) => report,
        Err(error) => return Ok(CheckOutcome::failed(text(error))),
    };
    if let Some(chat_id) = chat_id {
        let message = state.append(&chat_id, new_message("app", report.clone())).map_err(text)?;
        let message = crate::dto::message_view(&message, &[]);
        let _ = app.emit("reply:done", ReplyDone { chat_id, bot_id: None, message: Some(message), actions: Vec::new(), more: false });
    }
    let summary = report.lines().next().unwrap_or("Scan finished.").to_owned();
    Ok(CheckOutcome::ok(summary))
}
