use serde::{Deserialize, Serialize};
use silas_core::about_you::{self, AboutSection, AboutYou};
use tauri::State;

use crate::commands::workspace::{ask_without_tools, helper_connection};
use crate::state::{text, Res, Shared};

const MAX_FILE_BYTES: u64 = 4 * 1024 * 1024;
const MAX_MODEL_CHARS: usize = 120_000;

#[tauri::command]
pub async fn about_you_get(shared: State<'_, Shared>) -> Res<AboutYou> {
    shared.get()?.store.about_you().map_err(text)
}

#[tauri::command]
pub async fn about_you_save(shared: State<'_, Shared>, about: AboutYou) -> Res<AboutYou> {
    shared.get()?.store.set_about_you(&about).map_err(text)
}

#[tauri::command]
pub async fn about_you_export_prompt() -> Res<String> {
    Ok(about_you::EXPORT_PROMPT.to_owned())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewFact {
    text: String,
    known: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewSection {
    title: String,
    facts: Vec<PreviewFact>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AboutPreview {
    sections: Vec<PreviewSection>,
    redacted_secrets: usize,
    warnings: Vec<String>,
}

/// Reads what another assistant wrote about the person, from pasted text or a file. Text in the
/// export format is read as it is; anything else is sorted by the first bot's AI, or kept line by
/// line when the AI can't be reached. Nothing is saved here.
#[tauri::command]
pub async fn about_you_preview(shared: State<'_, Shared>, pasted: Option<String>, path: Option<String>) -> Res<AboutPreview> {
    let state = shared.get()?;
    let raw = match (path, pasted) {
        (Some(path), _) => read_file(&path).await?,
        (None, Some(pasted)) => pasted,
        (None, None) => return Err("Paste what the other bot wrote, or choose its file.".into()),
    };
    let (clean, redacted) = about_you::prepare(&raw).map_err(text)?;
    let mut warnings = Vec::new();
    let sections = match about_you::parse(&clean) {
        Some(sections) => sections,
        None => {
            let material: String = clean.chars().take(MAX_MODEL_CHARS).collect();
            if material.len() < clean.len() {
                warnings.push("The text was long, so only its first part was read.".to_owned());
            }
            let (connection, model) = helper_connection(&state);
            let answer = ask_without_tools(&state, &connection, model, about_you::ORGANIZER_INSTRUCTIONS, &material).await;
            match answer.as_deref().map(about_you::parse) {
                Ok(Some(sections)) => sections,
                Ok(None) => {
                    warnings.push("Your AI couldn't sort this, so each line became a fact under Other.".to_owned());
                    about_you::plain_sections(&clean)
                }
                Err(reason) => {
                    warnings.push(format!("Couldn't reach your AI ({reason}), so each line became a fact under Other."));
                    about_you::plain_sections(&clean)
                }
            }
        }
    };
    if sections.is_empty() {
        return Err("No facts about you were found in that text.".into());
    }
    let current = state.store.about_you().map_err(text)?;
    Ok(AboutPreview {
        sections: sections
            .into_iter()
            .map(|section| PreviewSection {
                facts: section.facts.into_iter().map(|fact| PreviewFact { known: current.knows(&fact), text: fact }).collect(),
                title: section.title,
            })
            .collect(),
        redacted_secrets: redacted,
        warnings,
    })
}

async fn read_file(path: &str) -> Res<String> {
    let size = tokio::fs::metadata(path).await.map_err(|e| format!("Could not read {path}: {e}"))?.len();
    if size > MAX_FILE_BYTES {
        return Err("That file is over 4 MB. Choose the export text itself, or paste it.".into());
    }
    let bytes = tokio::fs::read(path).await.map_err(|e| format!("Could not read {path}: {e}"))?;
    String::from_utf8(bytes).map_err(|_| "That file isn't text. Choose a .txt, .md or .json file.".into())
}

#[derive(Deserialize)]
pub struct NewFacts {
    sections: Vec<AboutSection>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AboutAdded {
    about: AboutYou,
    before: AboutYou,
    added: usize,
}

/// Adds the facts the person kept in the preview, skipping ones already known.
#[tauri::command]
pub async fn about_you_add(shared: State<'_, Shared>, facts: NewFacts) -> Res<AboutAdded> {
    let state = shared.get()?;
    let before = state.store.about_you().map_err(text)?;
    let mut next = before.clone();
    let added = next.merge(&facts.sections);
    let about = state.store.set_about_you(&next).map_err(text)?;
    Ok(AboutAdded { about, before, added })
}
