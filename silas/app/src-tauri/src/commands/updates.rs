use tauri::{AppHandle, State};

use crate::state::{text, Res, Shared};
use crate::updates::{self, Overview, Update};

/// Starts the background update checks on first use and gives the update found so far, if any.
#[tauri::command]
pub async fn update_status(app: AppHandle, shared: State<'_, Shared>) -> Res<Option<Update>> {
    let state = shared.get()?;
    updates::start(&app, state.data_dir.clone());
    Ok(updates::available(&state.data_dir))
}

/// This copy's version and the newest release found so far, for Settings.
#[tauri::command]
pub async fn update_overview(app: AppHandle, shared: State<'_, Shared>) -> Res<Overview> {
    let state = shared.get()?;
    updates::start(&app, state.data_dir.clone());
    Ok(updates::overview(&state.data_dir))
}

#[tauri::command]
pub async fn update_check(app: AppHandle, shared: State<'_, Shared>) -> Res<Overview> {
    let state = shared.get()?;
    updates::start(&app, state.data_dir.clone());
    Ok(updates::check_now(&app, &state.data_dir).await)
}

#[tauri::command]
pub async fn update_dismiss(shared: State<'_, Shared>, version: String) -> Res<()> {
    let state = shared.get()?;
    updates::dismiss(&state.data_dir, &version).map_err(text)
}

#[tauri::command]
pub async fn update_install(app: AppHandle, shared: State<'_, Shared>, version: String) -> Res<()> {
    let state = shared.get()?;
    updates::install(&app, &state.data_dir, &version).await.map_err(text)
}
