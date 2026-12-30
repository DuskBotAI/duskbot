use serde::Deserialize;
use silas_core::memory::MemoryNote;
use silas_core::skills::{self, Skill};
use tauri::State;

use crate::dto::MemoryView;
use crate::state::{text, AppState, Res, Shared};

fn known_bot(state: &AppState, bot_id: &str) -> Res<()> {
    if state.ws().bots.iter().any(|b| b.id == bot_id) {
        Ok(())
    } else {
        Err("This bot no longer exists.".into())
    }
}

#[tauri::command]
pub async fn memory_list(shared: State<'_, Shared>, bot_id: String) -> Res<Vec<MemoryView>> {
    let state = shared.get()?;
    Ok(state.store.memory_list(&bot_id).map_err(text)?.into_iter().map(MemoryView::from).collect())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryDraft {
    bot_id: String,
    id: String,
    title: String,
    body: String,
}

#[tauri::command]
pub async fn memory_save(shared: State<'_, Shared>, note: MemoryDraft) -> Res<MemoryView> {
    let state = shared.get()?;
    known_bot(&state, &note.bot_id)?;
    if note.body.trim().is_empty() {
        return Err("Write the note first.".into());
    }
    let created_at = match note.id.trim() {
        "" => 0,
        id => state.store.memory_get(id).map_err(text)?.ok_or("This note no longer exists.")?.created_at,
    };
    let saved = state
        .store
        .memory_upsert(&MemoryNote {
            id: note.id.trim().to_owned(),
            bot_id: note.bot_id,
            title: note.title.trim().to_owned(),
            body: note.body.trim().to_owned(),
            created_at,
            updated_at: 0,
        })
        .map_err(text)?;
    Ok(saved.into())
}

#[tauri::command]
pub async fn memory_delete(shared: State<'_, Shared>, id: String) -> Res<bool> {
    shared.get()?.store.memory_delete(&id).map_err(text)
}

#[tauri::command]
pub async fn skills_list(shared: State<'_, Shared>, bot_id: String) -> Res<Vec<Skill>> {
    let state = shared.get()?;
    known_bot(&state, &bot_id)?;
    skills::list(&state.data_dir, &bot_id).map_err(text)
}

/// The skills Silas brings for every bot that can load them.
#[tauri::command]
pub async fn playbooks_list() -> Res<Vec<Skill>> {
    Ok(crate::playbooks::all())
}

/// A non-empty `previous_slug` keeps that skill's file, so renaming a skill never leaves a copy.
#[tauri::command]
pub async fn skill_save(shared: State<'_, Shared>, bot_id: String, skill: Skill, previous_slug: String) -> Res<Skill> {
    let state = shared.get()?;
    known_bot(&state, &bot_id)?;
    if skill.name.trim().is_empty() || skill.body.trim().is_empty() {
        return Err("Give the skill a name and some text.".into());
    }
    let is_new = previous_slug.trim().is_empty();
    let slug = if is_new { skills::sanitize_slug(&skill.name) } else { previous_slug };
    if is_new && skills::get(&state.data_dir, &bot_id, &slug).map_err(text)?.is_some() {
        return Err("A skill with this name already exists. Choose another name.".into());
    }
    skills::save(&state.data_dir, &bot_id, &Skill { slug, ..skill }).map_err(text)
}

#[tauri::command]
pub async fn skill_delete(shared: State<'_, Shared>, bot_id: String, slug: String) -> Res<bool> {
    let state = shared.get()?;
    skills::delete(&state.data_dir, &bot_id, &slug).map_err(text)
}
