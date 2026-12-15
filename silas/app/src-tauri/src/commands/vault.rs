use std::path::Path;

use anyhow::{bail, ensure, Result};
use serde::{Deserialize, Serialize};
use silas_connectors::vault::{self, Entry};
use silas_connectors::vault_import::{ExportFormat, ImportReport};
use silas_core::vault_access::{VaultAction, VaultGrant, VaultUse};
use tauri::State;

use crate::state::{text, AppState, Res, Shared};

const MAX_AUDIT: usize = 500;
const MAX_CSV_BYTES: usize = 8 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultLogin {
    host: String,
    username: String,
    has_totp: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TotpView {
    code: String,
    seconds_left: u64,
    period: u64,
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GrantView {
    site: String,
    user: String,
    bot_ids: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultUseView {
    at: i64,
    bot_id: String,
    site: String,
    user: String,
    action: VaultAction,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportView {
    format: ExportFormat,
    added: usize,
    replaced: usize,
    skipped: usize,
    duplicates: usize,
    with_totp: usize,
}

impl From<ImportReport> for ImportView {
    fn from(r: ImportReport) -> Self {
        Self { format: r.format, added: r.added, replaced: r.replaced, skipped: r.skipped, duplicates: r.duplicates, with_totp: r.with_totp }
    }
}

impl From<VaultGrant> for GrantView {
    fn from(g: VaultGrant) -> Self {
        Self { site: g.site, user: g.user, bot_ids: g.bot_ids }
    }
}

fn logins(data_dir: &Path) -> Res<Vec<VaultLogin>> {
    let entries = vault::list(data_dir).map_err(text)?;
    Ok(entries
        .into_iter()
        .map(|e| {
            let has_totp = vault::totp_info(data_dir, &e.site, &e.user).ok().flatten().is_some();
            VaultLogin { host: e.site, username: e.user, has_totp }
        })
        .collect())
}

/// The saved login named by the front end; commands never act on a login that is not in the vault.
fn saved(entries: &[Entry], site: &str, user: &str) -> Result<Entry> {
    let site = site.trim();
    let user = user.trim();
    match entries.iter().find(|e| e.site.eq_ignore_ascii_case(site) && e.user == user) {
        Some(entry) => Ok(entry.clone()),
        None => bail!("There is no saved login for {user} on {site}."),
    }
}

/// A grant for a saved login naming only bots that exist.
pub fn checked_grant(entries: &[Entry], bot_ids: &[String], request: GrantView) -> Result<VaultGrant> {
    let entry = saved(entries, &request.site, &request.user)?;
    for id in &request.bot_ids {
        ensure!(bot_ids.contains(id), "There is no bot with id {id}.");
    }
    Ok(VaultGrant { site: entry.site, user: entry.user, bot_ids: request.bot_ids })
}

fn bot_ids(state: &AppState) -> Vec<String> {
    state.ws().bots.iter().map(|b| b.id.clone()).collect()
}

fn grants(state: &AppState) -> Res<Vec<GrantView>> {
    Ok(state.store.vault_grants_list().map_err(text)?.into_iter().map(GrantView::from).collect())
}

#[tauri::command]
pub async fn vault_list(shared: State<'_, Shared>) -> Res<Vec<VaultLogin>> {
    logins(&shared.get()?.data_dir)
}

#[tauri::command]
pub async fn vault_save(shared: State<'_, Shared>, host: String, username: String, password: String) -> Res<Vec<VaultLogin>> {
    let state = shared.get()?;
    if password.is_empty() {
        return Err("Type a password.".into());
    }
    vault::save(&state.data_dir, host.trim(), username.trim(), &password, true).map_err(text)?;
    logins(&state.data_dir)
}

#[tauri::command]
pub async fn vault_remove(shared: State<'_, Shared>, host: String, username: String) -> Res<Vec<VaultLogin>> {
    let state = shared.get()?;
    let entries = vault::list(&state.data_dir).map_err(text)?;
    let entry = saved(&entries, &host, &username).map_err(text)?;
    vault::remove(&state.data_dir, &entry.site, &entry.user).map_err(text)?;
    state.store.vault_grants_delete(&entry.site, &entry.user).map_err(text)?;
    logins(&state.data_dir)
}

fn code_view(data_dir: &Path, entry: &Entry) -> Result<TotpView> {
    let period = vault::totp_info(data_dir, &entry.site, &entry.user)?.map_or(30, |info| info.period);
    let (code, seconds_left) = vault::totp_code(data_dir, &entry.site, &entry.user)?;
    Ok(TotpView { code, seconds_left, period })
}

#[tauri::command]
pub async fn vault_totp_save(shared: State<'_, Shared>, host: String, username: String, secret: String) -> Res<TotpView> {
    let state = shared.get()?;
    let entries = vault::list(&state.data_dir).map_err(text)?;
    let entry = saved(&entries, &host, &username).map_err(text)?;
    vault::totp_save(&state.data_dir, &entry.site, &entry.user, secret.trim()).map_err(text)?;
    code_view(&state.data_dir, &entry).map_err(text)
}

/// The person's own view of a code; bots get codes only through the browser and the audit log.
#[tauri::command]
pub async fn vault_totp_code(shared: State<'_, Shared>, host: String, username: String) -> Res<Option<TotpView>> {
    let state = shared.get()?;
    let entries = vault::list(&state.data_dir).map_err(text)?;
    let entry = saved(&entries, &host, &username).map_err(text)?;
    if vault::totp_info(&state.data_dir, &entry.site, &entry.user).map_err(text)?.is_none() {
        return Ok(None);
    }
    code_view(&state.data_dir, &entry).map(Some).map_err(text)
}

#[tauri::command]
pub async fn vault_reveal(shared: State<'_, Shared>, host: String, username: String) -> Res<String> {
    let state = shared.get()?;
    let entries = vault::list(&state.data_dir).map_err(text)?;
    let entry = saved(&entries, &host, &username).map_err(text)?;
    let password = vault::password(&state.data_dir, &entry.site, &entry.user).map_err(text)?.ok_or("This login has no saved password.")?;
    let used = VaultUse { at: 0, bot_id: String::new(), site: entry.site, user: entry.user, action: VaultAction::Reveal };
    state.store.vault_audit_append(&used).map_err(text)?;
    Ok(password)
}

#[tauri::command]
pub async fn vault_import_csv(shared: State<'_, Shared>, text: String, replace: bool) -> Res<ImportView> {
    let state = shared.get()?;
    if text.len() > MAX_CSV_BYTES {
        return Err("That file is too large for a password export.".into());
    }
    vault::import_csv(&state.data_dir, &text, replace).map(ImportView::from).map_err(crate::state::text)
}

#[tauri::command]
pub async fn vault_generate(length: usize, symbols: bool) -> Res<String> {
    Ok(vault::generate_password(length, symbols))
}

#[tauri::command]
pub async fn vault_grants_list(shared: State<'_, Shared>) -> Res<Vec<GrantView>> {
    let state = shared.get()?;
    grants(&state)
}

#[tauri::command]
pub async fn vault_grant_save(shared: State<'_, Shared>, grant: GrantView) -> Res<Vec<GrantView>> {
    let state = shared.get()?;
    let entries = vault::list(&state.data_dir).map_err(text)?;
    let grant = checked_grant(&entries, &bot_ids(&state), grant).map_err(text)?;
    state.store.vault_grants_upsert(&grant).map_err(text)?;
    grants(&state)
}

#[tauri::command]
pub async fn vault_audit_list(shared: State<'_, Shared>, limit: usize) -> Res<Vec<VaultUseView>> {
    let state = shared.get()?;
    let uses = state.store.vault_audit_list(limit.clamp(1, MAX_AUDIT)).map_err(text)?;
    Ok(uses.into_iter().map(|u| VaultUseView { at: u.at, bot_id: u.bot_id, site: u.site, user: u.user, action: u.action }).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(site: &str, user: &str) -> Entry {
        Entry { site: site.into(), user: user.into() }
    }

    #[test]
    fn grants_name_a_saved_login_and_known_bots_only() {
        let entries = [entry("jobs.example.org", "me@example.test")];
        let bots = ["b1".to_owned(), "b2".to_owned()];
        let request = |site: &str, ids: &[&str]| GrantView { site: site.into(), user: "me@example.test".into(), bot_ids: ids.iter().map(|s| (*s).to_owned()).collect() };

        let grant = checked_grant(&entries, &bots, request(" Jobs.Example.org ", &["b2"])).unwrap();
        assert_eq!((grant.site.as_str(), grant.bot_ids.as_slice()), ("jobs.example.org", ["b2".to_owned()].as_slice()));
        assert!(checked_grant(&entries, &bots, request("other.example.org", &["b1"])).is_err());
        assert!(checked_grant(&entries, &bots, request("jobs.example.org", &["ghost"])).is_err());
        assert!(checked_grant(&entries, &bots, request("jobs.example.org", &[])).unwrap().bot_ids.is_empty());
    }
}
