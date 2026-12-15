use tauri::{AppHandle, State};

use crate::state::{text, Res, Shared};
use crate::updates::{self, Update};

/// Starts the background update checks on first use and gives the update found so far, if any.
#[tauri::command]
pub async fn update_status(app: AppHandle, shared: State<'_, Shared>) -> Res<Option<Update>> {
    let state = shared.get()?;
    updates::start(&app, state.data_dir.clone());
    Ok(updates::available(&state.data_dir))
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
