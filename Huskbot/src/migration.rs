use super::*;
use crate::model::{Bot, Chat, Message, MigrationRecord, Workspace};
use serde_json::Value;
use std::{fs, path::Path};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum SourceKind {
    #[default]
    ChatGpt,
    Claude,
    Paste,
}

impl SourceKind {
    pub fn label(self) -> &'static str {
        match self {
            Self::ChatGpt => "ChatGPT export",
            Self::Claude => "Claude export",
            Self::Paste => "Other apps / paste",
        }
    }
}

#[derive(Clone, Debug, Default)]
pub struct Preview {
    pub source: SourceKind,
    pub chats: Vec<Chat>,
    pub bots: Vec<Bot>,
    pub detected_apps: Vec<&'static str>,
    pub redacted_secrets: usize,
    pub warnings: Vec<String>,
}

#[derive(Default)]
pub(super) struct Wizard {
    source: SourceKind,
    file_path: String,
    paste_title: String,
    paste_text: String,
    preview: Option<Preview>,
    include_chats: bool,
    include_bots: bool,
    last_applied: Option<String>,
    feedback: Option<(String, bool)>,
}

impl Wizard {
    pub(super) fn new() -> Self {
        Self { include_chats: true, include_bots: true, ..Self::default() }
    }
}

pub fn redact_secrets(input: &str) -> (String, usize) {
    let mut out = String::with_capacity(input.len());
    let mut count = 0usize;
    for token in input.split_inclusive(|c: char| c.is_whitespace() || matches!(c, '"' | '\'' | ',' | ';' | ')' | ']')) {
        let trimmed = token.trim_end_matches(|c: char| c.is_whitespace() || matches!(c, '"' | '\'' | ',' | ';' | ')' | ']'));
        let suffix = &token[trimmed.len()..];
        let is_secret = (trimmed.starts_with("sk-") && trimmed.len() >= 18)
            || (trimmed.starts_with("ghp_") && trimmed.len() >= 20)
            || (trimmed.starts_with("github_pat_") && trimmed.len() >= 24)
            || ((trimmed.starts_with("xoxb-") || trimmed.starts_with("xoxp-")) && trimmed.len() >= 18)
            || (trimmed.starts_with("AIza") && trimmed.len() >= 28);
        if is_secret {
            out.push_str("[REDACTED_SECRET]");
            out.push_str(suffix);
            count += 1;
        } else {
            out.push_str(token);
        }
    }
    (out, count)
}

pub fn detect_apps(text: &str) -> Vec<&'static str> {
    let lower = text.to_ascii_lowercase();
    let checks: &[(&str, &[&str])] = &[
        ("Gmail", &["gmail", "google mail", "inbox"]),
        ("Google Calendar", &["google calendar", "calendar invite"]),
        ("LinkedIn", &["linkedin"]),
        ("SEEK", &["seek.com", "seek jobs", "seek application"]),
        ("GitHub", &["github", "pull request"]),
        ("Slack", &["slack", "#general"]),
        ("Notion", &["notion.so", "notion page"]),
    ];
    checks
        .iter()
        .filter(|(_, needles)| needles.iter().any(|needle| lower.contains(needle)))
        .map(|(label, _)| *label)
        .collect()
}

pub fn parse_export(source: SourceKind, raw: &str, paste_title: &str) -> anyhow::Result<Preview> {
    let mut preview = Preview { source, ..Preview::default() };
    let mut combined_text = String::new();
    match source {
        SourceKind::ChatGpt => {
            let value: Value = serde_json::from_str(raw)
                .map_err(|e| anyhow::anyhow!("Could not parse ChatGPT JSON export: {e}"))?;
            parse_chatgpt_value(&value, &mut preview, &mut combined_text);
        }
        SourceKind::Claude => {
            let value: Value = serde_json::from_str(raw)
                .map_err(|e| anyhow::anyhow!("Could not parse Claude JSON export: {e}"))?;
            parse_claude_value(&value, &mut preview, &mut combined_text);
        }
        SourceKind::Paste => {
            let trimmed = raw.trim();
            anyhow::ensure!(!trimmed.is_empty(), "Paste notes or instructions first.");
            let (clean, redacted) = redact_secrets(trimmed);
            preview.redacted_secrets += redacted;
            combined_text.push_str(&clean);
            let title = if paste_title.trim().is_empty() {
                "Imported notes".to_owned()
            } else {
                paste_title.trim().to_owned()
            };
            preview.chats.push(Chat {
                id: format!("mig-chat-{}", Uuid::new_v4()),
                title: title.clone(),
                bot_id: None,
                is_group: false,
                member_ids: Vec::new(),
                messages: vec![Message {
                    id: Uuid::new_v4().to_string(),
                    role: "user".into(),
                    kind: "text".into(),
                    text: clean.clone(),
                    at: now_ms(),
                }],
            });
            preview.bots.push(Bot {
                id: format!("mig-bot-{}", Uuid::new_v4()),
                name: title,
                title: "Imported preset".into(),
                description: "Imported via Move to Silas".into(),
                instructions: clean,
                ..Bot::default()
            });
        }
    }
    preview.detected_apps = detect_apps(&combined_text);
    if preview.chats.is_empty() && preview.bots.is_empty() {
        preview.warnings.push("No conversations or presets were found in this input.".into());
    }
    Ok(preview)
}

fn parse_chatgpt_value(value: &Value, preview: &mut Preview, combined: &mut String) {
    let conversations = value
        .as_array()
        .or_else(|| value.get("conversations").and_then(Value::as_array));
    if let Some(items) = conversations {
        for item in items.iter().take(25) {
            let title = item
                .get("title")
                .and_then(Value::as_str)
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("ChatGPT conversation")
                .to_owned();
            let mut messages = Vec::new();
            if let Some(mapping) = item.get("mapping").and_then(Value::as_object) {
                for node in mapping.values() {
                    let Some(msg) = node.get("message") else { continue };
                    let role = msg.pointer("/author/role").and_then(Value::as_str).unwrap_or("");
                    if !matches!(role, "user" | "assistant") {
                        continue;
                    }
                    let parts = msg.pointer("/content/parts").and_then(Value::as_array);
                    let text = parts
                        .map(|arr| {
                            arr.iter()
                                .filter_map(Value::as_str)
                                .collect::<Vec<_>>()
                                .join("\n")
                        })
                        .unwrap_or_default();
                    if text.trim().is_empty() {
                        continue;
                    }
                    let (clean, redacted) = redact_secrets(&text);
                    preview.redacted_secrets += redacted;
                    combined.push_str(&clean);
                    combined.push('\n');
                    messages.push(Message {
                        id: Uuid::new_v4().to_string(),
                        role: role.into(),
                        kind: "text".into(),
                        text: clean,
                        at: now_ms(),
                    });
                }
            }
            if !messages.is_empty() {
                preview.chats.push(Chat {
                    id: format!("mig-chat-{}", Uuid::new_v4()),
                    title,
                    bot_id: None,
                    is_group: false,
                    member_ids: Vec::new(),
                    messages,
                });
            }
        }
    }
    if let Some(gpts) = value.get("gpts").and_then(Value::as_array) {
        for gpt in gpts.iter().take(20) {
            let name = gpt
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or("Imported GPT")
                .trim()
                .to_owned();
            let instructions = gpt.get("instructions").and_then(Value::as_str).unwrap_or("");
            if instructions.trim().is_empty() {
                continue;
            }
            let (clean, redacted) = redact_secrets(instructions);
            preview.redacted_secrets += redacted;
            combined.push_str(&clean);
            preview.bots.push(Bot {
                id: format!("mig-bot-{}", Uuid::new_v4()),
                name,
                title: "Imported GPT".into(),
                description: gpt.get("description").and_then(Value::as_str).unwrap_or("").into(),
                instructions: clean,
                ..Bot::default()
            });
        }
    }
    if let Some(ci) = value.get("custom_instructions") {
        let about = ci.get("about_user_message").and_then(Value::as_str).unwrap_or("");
        let style = ci.get("about_model_message").and_then(Value::as_str).unwrap_or("");
        let merged = [about, style].into_iter().filter(|s| !s.trim().is_empty()).collect::<Vec<_>>().join("\n\n");
        if !merged.is_empty() {
            let (clean, redacted) = redact_secrets(&merged);
            preview.redacted_secrets += redacted;
            combined.push_str(&clean);
            preview.bots.push(Bot {
                id: format!("mig-bot-{}", Uuid::new_v4()),
                name: "ChatGPT Custom Instructions".into(),
                title: "Imported persona".into(),
                instructions: clean,
                ..Bot::default()
            });
        }
    }
}

fn parse_claude_value(value: &Value, preview: &mut Preview, combined: &mut String) {
    let conversations = value
        .as_array()
        .or_else(|| value.get("conversations").and_then(Value::as_array));
    if let Some(items) = conversations {
        for item in items.iter().take(25) {
            let title = item
                .get("name")
                .or_else(|| item.get("title"))
                .and_then(Value::as_str)
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("Claude conversation")
                .to_owned();
            let mut messages = Vec::new();
            if let Some(list) = item.get("chat_messages").and_then(Value::as_array) {
                for msg in list {
                    let sender = msg.get("sender").and_then(Value::as_str).unwrap_or("");
                    let role = match sender {
                        "human" | "user" => "user",
                        "assistant" => "assistant",
                        _ => continue,
                    };
                    let text = msg.get("text").and_then(Value::as_str).unwrap_or("");
                    if text.trim().is_empty() {
                        continue;
                    }
                    let (clean, redacted) = redact_secrets(text);
                    preview.redacted_secrets += redacted;
                    combined.push_str(&clean);
                    combined.push('\n');
                    messages.push(Message {
                        id: Uuid::new_v4().to_string(),
                        role: role.into(),
                        kind: "text".into(),
                        text: clean,
                        at: now_ms(),
                    });
                }
            }
            if !messages.is_empty() {
                preview.chats.push(Chat {
                    id: format!("mig-chat-{}", Uuid::new_v4()),
                    title,
                    bot_id: None,
                    is_group: false,
                    member_ids: Vec::new(),
                    messages,
                });
            }
        }
    }
    if let Some(projects) = value.get("projects").and_then(Value::as_array) {
        for project in projects.iter().take(20) {
            let name = project.get("name").and_then(Value::as_str).unwrap_or("Claude Project").trim().to_owned();
            let prompt = project.get("prompt_template").and_then(Value::as_str).unwrap_or("");
            if prompt.trim().is_empty() {
                continue;
            }
            let (clean, redacted) = redact_secrets(prompt);
            preview.redacted_secrets += redacted;
            combined.push_str(&clean);
            preview.bots.push(Bot {
                id: format!("mig-bot-{}", Uuid::new_v4()),
                name,
                title: "Imported Claude project".into(),
                description: project.get("description").and_then(Value::as_str).unwrap_or("").into(),
                instructions: clean,
                ..Bot::default()
            });
        }
    }
}

pub fn apply_preview(
    workspace: &mut Workspace,
    preview: &Preview,
    include_chats: bool,
    include_bots: bool,
) -> MigrationRecord {
    let default_bot_id = workspace.bots.first().map(|b| b.id.clone());
    let mut bot_ids = Vec::new();
    let mut chat_ids = Vec::new();
    if include_bots {
        for bot in &preview.bots {
            bot_ids.push(bot.id.clone());
            workspace.bots.push(bot.clone());
        }
    }
    if include_chats {
        for chat in &preview.chats {
            let mut copy = chat.clone();
            if copy.bot_id.is_none() {
                copy.bot_id = default_bot_id.clone();
            }
            chat_ids.push(copy.id.clone());
            workspace.chats.push(copy);
        }
    }
    let record = MigrationRecord {
        id: format!("mig-{}", Uuid::new_v4()),
        source: preview.source.label().to_owned(),
        at: now_ms(),
        bot_ids,
        chat_ids,
        redacted_secrets: preview.redacted_secrets,
        undone: false,
    };
    workspace.migrations.insert(0, record.clone());
    workspace.migrations.truncate(20);
    record
}

pub fn undo_migration(workspace: &mut Workspace, migration_id: &str) -> Option<(usize, usize)> {
    let record = workspace.migrations.iter_mut().find(|r| r.id == migration_id && !r.undone)?;
    let bot_set: HashSet<String> = record.bot_ids.iter().cloned().collect();
    let chat_set: HashSet<String> = record.chat_ids.iter().cloned().collect();
    let bots_before = workspace.bots.len();
    let chats_before = workspace.chats.len();
    workspace.bots.retain(|b| !bot_set.contains(&b.id));
    workspace.chats.retain(|c| !chat_set.contains(&c.id));
    record.undone = true;
    Some((bots_before - workspace.bots.len(), chats_before - workspace.chats.len()))
}

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}

impl App {
    pub(super) fn render_migration(&mut self, ui: &mut Ui) {
        section_title(ui, "MOVE TO SILAS", "Import from ChatGPT, Claude, or other apps");
        ui.label(
            RichText::new("Preview everything before applying. All imports are journaled and undoable, and Silas never reads other apps’ credential vaults.")
                .color(MUTED),
        );
        ui.add_space(10.0);

        ui.horizontal_wrapped(|ui| {
            for src in [SourceKind::ChatGpt, SourceKind::Claude, SourceKind::Paste] {
                let selected = self.migration.source == src;
                let btn = Button::new(RichText::new(src.label()).color(if selected { BACKGROUND } else { TEXT }))
                    .fill(if selected { ACCENT } else { SURFACE })
                    .corner_radius(16);
                if ui.add(btn).clicked() {
                    self.migration.source = src;
                    self.migration.preview = None;
                    self.migration.feedback = None;
                }
            }
        });
        ui.add_space(10.0);

        if self.migration.source == SourceKind::Paste {
            ui.label("Title");
            ui.add(TextEdit::singleline(&mut self.migration.paste_title).hint_text("e.g. Writing assistant rules").desired_width(360.0));
            ui.label("Paste instructions, notes, or transcripts");
            ui.add(
                TextEdit::multiline(&mut self.migration.paste_text)
                    .desired_rows(6)
                    .desired_width(540.0)
                    .hint_text("Paste text here…"),
            );
            if ui.button("Preview import").clicked() {
                match parse_export(SourceKind::Paste, &self.migration.paste_text, &self.migration.paste_title) {
                    Ok(preview) => {
                        self.migration.preview = Some(preview);
                        self.migration.feedback = None;
                    }
                    Err(e) => self.migration.feedback = Some((format!("{e:#}"), true)),
                }
            }
        } else {
            ui.label("Export JSON file path (conversations.json, gpts.json, projects.json)");
            ui.horizontal(|ui| {
                ui.add(TextEdit::singleline(&mut self.migration.file_path).desired_width(380.0).hint_text("Path to JSON export"));
                #[cfg(windows)]
                if ui.button("Browse…").clicked() {
                    if let Some(p) = bot_panel::browse_file() {
                        self.migration.file_path = p.display().to_string();
                    }
                }
            });
            if ui.button("Preview export").clicked() {
                let path = Path::new(self.migration.file_path.trim().trim_matches('"'));
                match fs::read_to_string(path)
                    .map_err(|e| anyhow::anyhow!("Could not read {}: {e}", path.display()))
                    .and_then(|raw| parse_export(self.migration.source, &raw, ""))
                {
                    Ok(preview) => {
                        self.migration.preview = Some(preview);
                        self.migration.feedback = None;
                    }
                    Err(e) => self.migration.feedback = Some((format!("{e:#}"), true)),
                }
            }
        }

        if let Some(preview) = self.migration.preview.clone() {
            ui.add_space(10.0);
            panel_frame(SURFACE, Margin::same(14))
                .stroke(Stroke::new(1.0_f32, BORDER))
                .corner_radius(14)
                .show(ui, |ui| {
                    ui.heading(format!("Preview · {}", preview.source.label()));
                    ui.checkbox(
                        &mut self.migration.include_chats,
                        format!("Import {} conversation(s)", preview.chats.len()),
                    );
                    ui.checkbox(
                        &mut self.migration.include_bots,
                        format!("Import {} bot preset(s)", preview.bots.len()),
                    );
                    if preview.redacted_secrets > 0 {
                        ui.colored_label(
                            ACCENT,
                            format!("Redacted {} potential secret(s) before import.", preview.redacted_secrets),
                        );
                    }
                    for warn in &preview.warnings {
                        ui.colored_label(WARNING, warn);
                    }
                    if !preview.detected_apps.is_empty() {
                        ui.add_space(6.0);
                        ui.strong("Detected connected apps (re-enter credentials safely in Silas):");
                        ui.label(RichText::new(preview.detected_apps.join(" · ")).color(MUTED));
                        ui.horizontal_wrapped(|ui| {
                            if ui.button("Open Account connections").clicked() {
                                self.change_view(View::Connections);
                            }
                            if ui.button("Open Password vault").clicked() {
                                self.change_view(View::Vault);
                            }
                        });
                    }
                    ui.add_space(8.0);
                    let can_apply = (self.migration.include_chats && !preview.chats.is_empty())
                        || (self.migration.include_bots && !preview.bots.is_empty());
                    if ui.add_enabled(can_apply, Button::new("Apply migration")).clicked() {
                        let record = apply_preview(
                            &mut self.workspace,
                            &preview,
                            self.migration.include_chats,
                            self.migration.include_bots,
                        );
                        match storage::save(&self.data_path, &self.workspace) {
                            Ok(()) => {
                                self.rebuild_workspace_indexes();
                                self.migration.last_applied = Some(record.id.clone());
                                self.migration.feedback = Some((
                                    format!(
                                        "Imported {} chat(s) and {} bot preset(s). You can undo anytime below.",
                                        record.chat_ids.len(),
                                        record.bot_ids.len()
                                    ),
                                    false,
                                ));
                                self.migration.preview = None;
                            }
                            Err(e) => {
                                undo_migration(&mut self.workspace, &record.id);
                                self.migration.feedback = Some((format!("Could not save workspace: {e}"), true));
                            }
                        }
                    }
                });
        }

        show_feedback(ui, self.migration.feedback.as_ref());

        if !self.workspace.migrations.is_empty() {
            ui.add_space(14.0);
            ui.separator();
            ui.heading("Migration journal");
            let mut undo_id = None;
            for record in &self.workspace.migrations {
                ui.horizontal(|ui| {
                    let status = if record.undone { "Undone" } else { "Applied" };
                    ui.label(format!(
                        "{} · {} chat(s), {} preset(s) ({})",
                        record.source,
                        record.chat_ids.len(),
                        record.bot_ids.len(),
                        status
                    ));
                    if !record.undone && ui.small_button("Undo").clicked() {
                        undo_id = Some(record.id.clone());
                    }
                });
            }
            if let Some(id) = undo_id {
                if let Some((bots, chats)) = undo_migration(&mut self.workspace, &id) {
                    match storage::save(&self.data_path, &self.workspace) {
                        Ok(()) => {
                            self.rebuild_workspace_indexes();
                            self.migration.feedback = Some((
                                format!("Undid migration: removed {chats} chat(s) and {bots} preset(s)."),
                                false,
                            ));
                        }
                        Err(e) => self.migration.feedback = Some((format!("Could not save undo: {e}"), true)),
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_chatgpt_and_claude_exports_redacts_secrets_and_supports_clean_undo() {
        let chatgpt_json = r#"{
            "conversations": [{
                "title": "Job hunt email",
                "mapping": {
                    "n1": { "message": { "author": { "role": "user" }, "content": { "parts": ["Check Gmail with sk-1234567890abcdefghij"] } } },
                    "n2": { "message": { "author": { "role": "assistant" }, "content": { "parts": ["I can check LinkedIn and Gmail."] } } }
                }
            }],
            "gpts": [{ "name": "Resume Helper", "instructions": "Keep resumes concise." }]
        }"#;
        let preview = parse_export(SourceKind::ChatGpt, chatgpt_json, "").unwrap();
        assert_eq!(preview.chats.len(), 1);
        assert_eq!(preview.bots.len(), 1);
        assert_eq!(preview.redacted_secrets, 1);
        assert!(preview.chats[0].messages[0].text.contains("[REDACTED_SECRET]"));
        assert!(!preview.chats[0].messages[0].text.contains("sk-1234567890"));
        assert!(preview.detected_apps.contains(&"Gmail"));
        assert!(preview.detected_apps.contains(&"LinkedIn"));

        let mut ws = Workspace {
            bots: vec![Bot { id: "existing-bot".into(), name: "Silas".into(), ..Bot::default() }],
            ..Workspace::default()
        };
        let record = apply_preview(&mut ws, &preview, true, true);
        assert_eq!(ws.bots.len(), 2);
        assert_eq!(ws.chats.len(), 1);

        let removed = undo_migration(&mut ws, &record.id).unwrap();
        assert_eq!(removed, (1, 1));
        assert_eq!(ws.bots.len(), 1);
        assert_eq!(ws.bots[0].id, "existing-bot");
        assert!(ws.chats.is_empty());

        let claude_json = r#"{
            "conversations": [{ "name": "Weekly plan", "chat_messages": [{ "sender": "human", "text": "Plan my SEEK applications" }] }],
            "projects": [{ "name": "Briefing Bot", "prompt_template": "Write short briefs." }]
        }"#;
        let claude = parse_export(SourceKind::Claude, claude_json, "").unwrap();
        assert_eq!(claude.chats.len(), 1);
        assert_eq!(claude.bots.len(), 1);
        assert!(claude.detected_apps.contains(&"SEEK"));
    }
}
