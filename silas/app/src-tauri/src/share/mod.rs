//! Puts the pages that the person shares online, on their own Cloudflare account.
//! Security invariant: only the person's own commands start a share. Bots have no tool for it, and a shared page shows
//! later versions only after the person asks for that.
mod cloudflare;
mod html;

use std::sync::{Arc, Mutex};
use std::time::Duration;

use anyhow::{bail, ensure, Context, Result};
use serde::{Deserialize, Serialize};
use silas_connectors::secret::{Keychain, SecretStore};
use silas_core::shares::Share;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Notify;

use crate::state::{lock, new_id, text, AppState, Res, Shared};
use cloudflare::{Account, Client, File};

const SECRET: &str = "Silas/Cloudflare";
const SETTINGS_KEY: &str = "cloudflare";
/// A bot often changes a page several times in one turn.
const SETTLE: Duration = Duration::from_secs(5);
const RETRY: Duration = Duration::from_secs(300);

#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
struct Saved {
    account: Option<Account>,
    /// This computer's own Worker, so two computers with one account don't replace each other's pages.
    worker: String,
    address: Option<String>,
}

#[derive(Default)]
pub struct Sharing {
    /// Each upload replaces all shared pages, so they go one at a time.
    turn: tokio::sync::Mutex<()>,
    problem: Mutex<Option<String>>,
    wake: Notify,
}

impl Sharing {
    /// A page has a new version, which goes to its link if the person asked for that.
    pub fn page_changed(&self) {
        self.wake.notify_one();
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareView {
    page_id: String,
    link: String,
    page_updated_at: i64,
    live: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SharingView {
    account: Option<String>,
    /// The account's name under workers.dev.
    address: Option<String>,
    problem: Option<String>,
    shares: Vec<ShareView>,
}

fn saved(state: &AppState) -> Result<Saved> {
    state.store.setting_get(SETTINGS_KEY)
}

fn view(state: &AppState) -> Result<SharingView> {
    let saved = saved(state)?;
    let host = format!("https://{}.{}.workers.dev", saved.worker, saved.address.as_deref().unwrap_or_default());
    let shares = state.store.share_list()?.into_iter();
    Ok(SharingView {
        account: saved.account.map(|a| a.name),
        address: saved.address,
        problem: lock(&state.sharing.problem).clone(),
        shares: shares.map(|s| ShareView { page_id: s.page_id, link: format!("{host}/{}", s.slug), page_updated_at: s.page_updated_at, live: s.live }).collect(),
    })
}

async fn blocking<T: Send + 'static>(job: impl FnOnce() -> Result<T> + Send + 'static) -> Result<T> {
    tokio::task::spawn_blocking(job).await.context("The keychain request stopped.")?
}

#[cfg(debug_assertions)]
fn api_base() -> String {
    std::env::var("SILAS_CLOUDFLARE_API").unwrap_or_else(|_| cloudflare::API.to_owned())
}

#[cfg(not(debug_assertions))]
fn api_base() -> String {
    cloudflare::API.to_owned()
}

async fn client() -> Result<Client> {
    let token = blocking(|| Keychain.read(SECRET)).await?.ok_or(cloudflare::Refusal::Token)?;
    Client::new(&api_base(), &token)
}

/// Makes these the only shared pages, online and then on this computer.
async fn publish(state: &AppState, shares: &[Share]) -> Result<()> {
    let saved = saved(state)?;
    let account = saved.account.context("Connect your Cloudflare account first.")?;
    let client = client().await?;
    let done = if shares.is_empty() {
        client.remove(&account.id, &saved.worker).await
    } else {
        ensure!(saved.address.is_some(), "Choose your address first.");
        let files: Vec<File<'_>> = shares.iter().map(|s| File { slug: &s.slug, html: &s.html }).collect();
        client.publish(&account.id, &saved.worker, &files).await
    };
    *lock(&state.sharing.problem) = done.as_ref().err().map(|error| format!("{error:#}"));
    done
}

/// Shares a page as the person saw it, or replaces what its link shows.
async fn share(state: &AppState, id: &str, seen: i64) -> Result<()> {
    let _turn = state.sharing.turn.lock().await;
    let page = state.store.page_get(id)?.context("This page was deleted.")?;
    ensure!(page.updated_at == seen, "This page has just changed. Look at it again before you share it.");
    let mut shares = state.store.share_list()?;
    let earlier = shares.iter().position(|s| s.page_id == id).map(|at| shares.remove(at));
    let (slug, live) = earlier.map_or_else(|| (new_id().replace('-', ""), false), |s| (s.slug, s.live));
    let share = Share { page_id: page.id.clone(), slug, html: html::render(&page), page_updated_at: page.updated_at, live };
    shares.push(share.clone());
    publish(state, &shares).await?;
    state.store.share_put(&share)
}

/// Takes a page offline if it is shared.
pub async fn take_down(state: &AppState, id: &str) -> Result<()> {
    let _turn = state.sharing.turn.lock().await;
    let mut shares = state.store.share_list()?;
    let before = shares.len();
    shares.retain(|s| s.page_id != id);
    if shares.len() == before {
        return Ok(());
    }
    publish(state, &shares).await.context("The page is still online, because Silas couldn't take it down")?;
    state.store.share_delete(id)
}

/// Publishes the latest version of the pages whose links the person keeps up to date.
async fn refresh(state: &AppState) -> Result<bool> {
    let _turn = state.sharing.turn.lock().await;
    let mut shares = state.store.share_list()?;
    let mut changed = Vec::new();
    for share in shares.iter_mut().filter(|s| s.live) {
        let Some(page) = state.store.page_get(&share.page_id)?.filter(|page| page.updated_at != share.page_updated_at) else { continue };
        *share = Share { html: html::render(&page), page_updated_at: page.updated_at, ..share.clone() };
        changed.push(share.clone());
    }
    if changed.is_empty() {
        return Ok(false);
    }
    publish(state, &shares).await?;
    for share in &changed {
        state.store.share_put(share)?;
    }
    Ok(true)
}

fn announce(app: &AppHandle) {
    let _ = app.emit("page:shared", ());
}

pub async fn run(app: AppHandle, state: Arc<AppState>) {
    loop {
        let done = refresh(&state).await;
        if !matches!(done, Ok(false)) {
            announce(&app);
        }
        if done.is_err() {
            let _ = tokio::time::timeout(RETRY, state.sharing.wake.notified()).await;
        } else {
            state.sharing.wake.notified().await;
        }
        tokio::time::sleep(SETTLE).await;
    }
}

fn answer(app: &AppHandle, state: &AppState, done: Result<()>) -> Res<SharingView> {
    announce(app);
    done.map_err(|error| format!("{error:#}"))?;
    view(state).map_err(text)
}

#[tauri::command]
pub async fn page_shares(shared: State<'_, Shared>) -> Res<SharingView> {
    view(&*shared.get()?).map_err(text)
}

/// `seen` is the `updatedAt` of the version that the person looks at.
#[tauri::command]
pub async fn page_share(app: AppHandle, shared: State<'_, Shared>, id: String, seen: i64) -> Res<SharingView> {
    let state = shared.get()?;
    let done = share(&state, &id, seen).await;
    answer(&app, &state, done)
}

#[tauri::command]
pub async fn page_share_live(app: AppHandle, shared: State<'_, Shared>, id: String, live: bool) -> Res<SharingView> {
    let state = shared.get()?;
    let done = set_live(&state, &id, live).await;
    state.sharing.wake.notify_one();
    answer(&app, &state, done)
}

async fn set_live(state: &AppState, id: &str, live: bool) -> Result<()> {
    let _turn = state.sharing.turn.lock().await;
    let share = state.store.share_list()?.into_iter().find(|s| s.page_id == id).context("This page isn't shared any more.")?;
    state.store.share_put(&Share { live, ..share })
}

#[tauri::command]
pub async fn page_unshare(app: AppHandle, shared: State<'_, Shared>, id: String) -> Res<SharingView> {
    let state = shared.get()?;
    let done = take_down(&state, &id).await;
    answer(&app, &state, done)
}

/// Connects the account of this token. When it can use several, returns them instead, to choose one.
#[tauri::command]
pub async fn cloudflare_connect(app: AppHandle, shared: State<'_, Shared>, token: String, account: Option<String>) -> Res<Vec<Account>> {
    let state = shared.get()?;
    let choices = connect(&state, token.trim(), account).await.map_err(text)?;
    state.sharing.wake.notify_one();
    announce(&app);
    Ok(choices)
}

async fn connect(state: &AppState, token: &str, wanted: Option<String>) -> Result<Vec<Account>> {
    ensure!(token.len() >= 30 && token.bytes().all(|b| b.is_ascii_graphic()), "That doesn't look like a Cloudflare token. Copy it again from the page where you made it.");
    let _turn = state.sharing.turn.lock().await;
    let client = Client::new(&api_base(), token)?;
    let mut accounts = client.accounts().await?;
    if let Some(wanted) = wanted {
        accounts.retain(|a| a.id == wanted);
    }
    let account = match accounts.len() {
        0 => bail!("This token can't use any Cloudflare account. Make a new one with the button and paste it here."),
        1 => accounts.remove(0),
        _ => return Ok(accounts),
    };
    let before = saved(state)?;
    let same = before.account.as_ref().is_some_and(|a| a.id == account.id);
    ensure!(same || state.store.share_list()?.is_empty(), "Your shared pages are on another Cloudflare account. Disconnect that one first.");
    let address = client.address(&account.id).await?;
    let token = token.to_owned();
    blocking(move || Keychain.write(SECRET, &token)).await?;
    let worker = if same { before.worker } else { format!("silas-pages-{}", &new_id()[..8]) };
    state.store.setting_set(SETTINGS_KEY, &Saved { account: Some(account), worker, address })?;
    *lock(&state.sharing.problem) = None;
    Ok(Vec::new())
}

fn is_address(name: &str) -> bool {
    (1..=63).contains(&name.len()) && !name.starts_with('-') && !name.ends_with('-') && name.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// Gives a new account its name under workers.dev.
#[tauri::command]
pub async fn cloudflare_address_set(app: AppHandle, shared: State<'_, Shared>, name: String) -> Res<SharingView> {
    let state = shared.get()?;
    let done = set_address(&state, name.trim().to_ascii_lowercase()).await;
    answer(&app, &state, done)
}

async fn set_address(state: &AppState, name: String) -> Result<()> {
    ensure!(is_address(&name), "Use only letters, numbers and dashes, with no dash at either end.");
    let _turn = state.sharing.turn.lock().await;
    let mut saved = saved(state)?;
    let account = saved.account.as_ref().context("Connect your Cloudflare account first.")?;
    let client = client().await?;
    // Changing an address breaks every link under the old one, also those of the person's other projects.
    saved.address = match client.address(&account.id).await? {
        Some(existing) => Some(existing),
        None => {
            client.set_address(&account.id, &name).await?;
            Some(name)
        }
    };
    state.store.setting_set(SETTINGS_KEY, &saved)
}

/// Takes all pages offline and forgets the account. Returns the name of what stayed online if Cloudflare no longer
/// accepts the token.
#[tauri::command]
pub async fn cloudflare_disconnect(app: AppHandle, shared: State<'_, Shared>) -> Res<Option<String>> {
    let state = shared.get()?;
    let left = disconnect(&state).await.map_err(text)?;
    announce(&app);
    Ok(left)
}

async fn disconnect(state: &AppState) -> Result<Option<String>> {
    let _turn = state.sharing.turn.lock().await;
    let left = if state.store.share_list()?.is_empty() {
        None
    } else {
        match publish(state, &[]).await {
            Err(error) if cloudflare::is_refused(&error) => Some(saved(state)?.worker),
            done => {
                done?;
                None
            }
        }
    };
    blocking(|| Keychain.delete(SECRET)).await?;
    state.store.share_clear()?;
    state.store.setting_set(SETTINGS_KEY, &Saved::default())?;
    *lock(&state.sharing.problem) = None;
    Ok(left)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn addresses_follow_cloudflares_rules() {
        assert!(is_address("avery-pages"));
        for wrong in ["", "-a", "a-", "a.b", "Avery", "a b"] {
            assert!(!is_address(wrong), "{wrong}");
        }
    }
}
